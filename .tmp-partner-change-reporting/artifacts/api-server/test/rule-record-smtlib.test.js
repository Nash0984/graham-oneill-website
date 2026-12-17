import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  compileRuleRecordToSmtLib,
  selectActiveRuleVersion,
} from '../src/eligibility/rule-record-smtlib.js';
import {
  assertLiveZ3Allowed,
  createRuleRecordResolver,
  evaluateRuleRecord,
  verifyProofAttestedExplanation,
} from '../src/eligibility/rule-record-engine.js';
import {closeZ3Pool, prewarmZ3Pool} from '../src/eligibility/z3-engine.js';

const sha256 = text =>
  crypto.createHash('sha256').update(text, 'utf8').digest('hex');

// Real 2025 Federal EITC 4-file rule chain from Nash0984/benefit-and-tax-rules
const realEitcScreenRule = {
  format: 'rule-record/1',
  id: 'federal.eitc.income-and-investment-screen',
  title: 'Federal EITC income and investment screen',
  program: 'eitc',
  jurisdiction: 'US',
  kind: 'test',
  unit: 'bool',
  inputs: [
    {fact: 'adjustedGrossIncomeCents', unit: 'see facts.json'},
    {fact: 'investmentIncomeCents', unit: 'see facts.json'},
    {fact: 'marriedFilingJointly', unit: 'see facts.json'},
    {fact: 'qualifyingChildrenCount', unit: 'see facts.json'},
  ],
  versions: [
    {
      effective: {from: '2025-01-01', to: '2025-12-31'},
      status: 'active',
      logic: {
        expr: {
          op: 'and',
          args: [
            {op: 'ge', args: [{fact: 'qualifyingChildrenCount'}, 0]},
            {
              op: 'lt',
              args: [
                {fact: 'adjustedGrossIncomeCents'},
                {
                  op: 'if',
                  args: [
                    {fact: 'marriedFilingJointly'},
                    {
                      op: 'lookup',
                      table: 'federal.eitc.agi-limit.joint',
                      key: {fact: 'qualifyingChildrenCount'},
                      clamp: 3,
                    },
                    {
                      op: 'lookup',
                      table: 'federal.eitc.agi-limit.nonjoint',
                      key: {fact: 'qualifyingChildrenCount'},
                      clamp: 3,
                    },
                  ],
                },
              ],
            },
            {
              op: 'le',
              args: [
                {fact: 'investmentIncomeCents'},
                {ref: 'federal.eitc.investment-income-limit'},
              ],
            },
          ],
        },
      },
      legal_basis: [
        {
          citation:
            'Internal Revenue Service, Earned Income and Earned Income Tax Credit (EITC) Tables, tax year 2025',
          role: 'sets',
          quote:
            'Tax year 2025 EITC table values. This check covers only adjusted gross income and investment income limits.',
          quote_sha256:
            '6343b17b8d7b203373ab7676511e337c628d265ae03127664dbd0e9f6bb0765e',
        },
      ],
      evidence: {tier: 0},
    },
  ],
};

const realEitcJointTable = {
  format: 'rule-record/1',
  id: 'federal.eitc.agi-limit.joint',
  program: 'eitc',
  jurisdiction: 'US',
  kind: 'parameter',
  unit: 'json',
  versions: [
    {
      effective: {from: '2025-01-01', to: '2025-12-31'},
      status: 'active',
      value: {0: 2621400, 1: 5755400, 2: 6443000, 3: 6867500},
      legal_basis: [
        {
          citation:
            'Internal Revenue Service, Earned Income and Earned Income Tax Credit (EITC) Tables, tax year 2025',
          role: 'sets',
          quote:
            'Tax year 2025 EITC table values. All dollar thresholds are converted to whole cents; child-count tables use 0, 1, 2, and 3+ qualifying children.',
          quote_sha256:
            'cd9cacda6cd9328e9a1944115246e65640768a6ef04b8423987f06712ad192e0',
        },
      ],
      evidence: {tier: 0},
    },
  ],
};

const realEitcNonJointTable = {
  ...structuredClone(realEitcJointTable),
  id: 'federal.eitc.agi-limit.nonjoint',
  versions: [
    {
      ...structuredClone(realEitcJointTable.versions[0]),
      value: {0: 1910400, 1: 5043400, 2: 5731000, 3: 6155500},
    },
  ],
};

const realEitcInvestmentLimit = {
  ...structuredClone(realEitcJointTable),
  id: 'federal.eitc.investment-income-limit',
  unit: 'cents',
  versions: [
    {
      ...structuredClone(realEitcJointTable.versions[0]),
      value: 1195000,
    },
  ],
};

const incomeCeilingRule = {
  format: 'rule-record/1',
  id: 'eitc.income-ceiling.three-or-more-children.not-joint',
  title: 'Federal EITC income ceiling',
  program: 'eitc',
  jurisdiction: 'US',
  kind: 'test',
  unit: 'bool',
  inputs: [{fact: 'adjusted_gross_income', unit: 'cents'}],
  versions: [
    {
      effective: {from: '2025-01-01'},
      status: 'active',
      logic: {
        expr: {
          op: 'le',
          args: [{fact: 'adjusted_gross_income'}, 6_155_500],
        },
      },
      legal_basis: [
        {
          citation: 'Rev. Proc. 2024-40, section 2.06',
          role: 'sets',
          quote:
            '| Completed Phaseout Amount (All other filing statuses) | $50,434 | $57,310 | $61,555 | $19,104 |',
          quote_sha256:
            'fc5f8cf1ebb495d77a4223b0368dff58bb0c3e654f18ca5c6d6c717c584d11e3',
        },
      ],
      evidence: {tier: 0},
    },
  ],
};

before(async () => {
  await prewarmZ3Pool();
});

after(async () => {
  await closeZ3Pool();
});

test('shared rule-record/1 expression compiles with active dates and verified legal quote hash', () => {
  const compiled = compileRuleRecordToSmtLib(incomeCeilingRule, {
    effectiveOn: '2025-06-30',
    facts: {adjusted_gross_income: 6_155_500},
  });

  assert.equal(compiled.status, 'ready');
  assert.equal(compiled.resultSort, 'Bool');
  assert.equal(compiled.resultKind, 'Bool');
  assert.equal(
    compiled.quoteHashes[0].quoteSha256,
    incomeCeilingRule.versions[0].legal_basis[0].quote_sha256,
  );
  assert.match(
    compiled.script,
    /\(assert \(= rule_result \(<= fact_[a-f0-9]{12} 6155500\)\)\)/,
  );
  assert.doesNotMatch(compiled.script, /get-value/);
});

test('shared rule-record/1 compiler blocks missing facts and changed quote text', () => {
  const missing = compileRuleRecordToSmtLib(incomeCeilingRule, {
    effectiveOn: '2025-06-30',
    facts: {},
  });
  assert.equal(missing.status, 'unresolved');
  assert.equal(missing.reasonCode, 'REQUIRED_FACTS_MISSING_OR_INVALID');
  assert.deepEqual(missing.missingFacts, ['adjusted_gross_income']);

  const changed = structuredClone(incomeCeilingRule);
  changed.versions[0].legal_basis[0].quote += ' altered';
  const tampered = compileRuleRecordToSmtLib(changed, {
    effectiveOn: '2025-06-30',
    facts: {adjusted_gross_income: 6_155_500},
  });
  assert.equal(tampered.status, 'unresolved');
  assert.equal(tampered.reasonCode, 'RULE_QUOTE_HASH_MISMATCH');
});

test('active version selection rejects overlapping or malformed active dates', () => {
  const overlapping = structuredClone(incomeCeilingRule);
  overlapping.versions.push(structuredClone(overlapping.versions[0]));
  assert.equal(
    selectActiveRuleVersion(overlapping, '2025-06-30').reasonCode,
    'RULE_VERSION_CONFLICT',
  );

  const malformed = structuredClone(incomeCeilingRule);
  malformed.versions.push({
    ...structuredClone(malformed.versions[0]),
    effective: {from: '2025-02-30'},
  });
  assert.equal(
    selectActiveRuleVersion(malformed, '2025-06-30').reasonCode,
    'RULE_VERSION_INVALID',
  );
});

test('real 4-file 2025 Federal EITC rule chain proves eligibility, minimal denials, and exact cliff thresholds', async () => {
  const resolveRule = createRuleRecordResolver([
    realEitcScreenRule,
    realEitcJointTable,
    realEitcNonJointTable,
    realEitcInvestmentLimit,
  ]);

  const eligible = await evaluateRuleRecord(realEitcScreenRule, {
    effectiveOn: '2025-06-30',
    facts: {
      adjustedGrossIncomeCents: 6_155_400,
      investmentIncomeCents: 1_000_000,
      marriedFilingJointly: false,
      qualifyingChildrenCount: 3,
    },
    resolveRule,
  });
  assert.equal(eligible.status, 'resolved');
  assert.equal(eligible.value, true);
  assert.equal(eligible.solver.proofVerified, true);

  const deniedAgi = await evaluateRuleRecord(realEitcScreenRule, {
    effectiveOn: '2025-06-30',
    facts: {
      adjustedGrossIncomeCents: 6_155_500,
      investmentIncomeCents: 1_000_000,
      marriedFilingJointly: false,
      qualifyingChildrenCount: 4, // clamps to 3
    },
    resolveRule,
  });
  assert.equal(deniedAgi.status, 'resolved');
  assert.equal(deniedAgi.value, false);
  assert.equal(deniedAgi.solver.denialExplanations[0].minimal, true);
  assert.ok(
    deniedAgi.solver.denialExplanations[0].core.includes(
      'fact:adjustedGrossIncomeCents',
    ),
  );
  const agiCliff = deniedAgi.solver.counterfactuals.find(
    c => c.fact === 'adjustedGrossIncomeCents',
  );
  assert.equal(agiCliff.status, 'optimal');
  assert.equal(agiCliff.to, 6_155_499);
  assert.equal(agiCliff.change, '-1');

  const deniedInvestment = await evaluateRuleRecord(realEitcScreenRule, {
    effectiveOn: '2025-06-30',
    facts: {
      adjustedGrossIncomeCents: 4_000_000,
      investmentIncomeCents: 1_195_100,
      marriedFilingJointly: true,
      qualifyingChildrenCount: 3,
    },
    resolveRule,
  });
  assert.equal(deniedInvestment.status, 'resolved');
  assert.equal(deniedInvestment.value, false);
  assert.ok(
    deniedInvestment.solver.denialExplanations[0].core.includes(
      'fact:investmentIncomeCents',
    ),
  );
  const invCliff = deniedInvestment.solver.counterfactuals.find(
    c => c.fact === 'investmentIncomeCents',
  );
  assert.equal(invCliff.status, 'optimal');
  assert.equal(invCliff.to, 1_195_000);
  assert.equal(invCliff.change, '-100');

  const negativeChildren = await evaluateRuleRecord(realEitcScreenRule, {
    effectiveOn: '2025-06-30',
    facts: {
      adjustedGrossIncomeCents: 1_000_000,
      investmentIncomeCents: 0,
      marriedFilingJointly: false,
      qualifyingChildrenCount: -1,
    },
    resolveRule,
  });
  assert.equal(negativeChildren.status, 'resolved');
  assert.equal(negativeChildren.value, false);
});

test('pct rounding modes, decimal rate refs, and lookupAddl evaluate accurately in live Z3', async () => {
  const quote =
    'SNAP 20 percent earned income deduction and household table extension.';
  const basis = [
    {citation: '7 CFR 273.9', role: 'sets', quote, quote_sha256: sha256(quote)},
  ];

  const rateRule = {
    format: 'rule-record/1',
    id: 'snap.param.earned-ded-pct',
    unit: 'percent',
    versions: [
      {
        effective: {from: '2025-01-01'},
        status: 'active',
        value: 12.5,
        legal_basis: basis,
        evidence: {tier: 0},
      },
    ],
  };
  const pctRule = {
    format: 'rule-record/1',
    id: 'snap.calc.pct-test',
    unit: 'cents',
    inputs: [{fact: 'earned_cents', unit: 'cents'}],
    versions: [
      {
        effective: {from: '2025-01-01'},
        status: 'active',
        logic: {
          expr: {
            op: 'pct',
            of: {fact: 'earned_cents'},
            rate: {ref: 'snap.param.earned-ded-pct'},
            mode: 'half-up',
            step: 100,
          },
        },
        legal_basis: basis,
        evidence: {tier: 0},
      },
    ],
  };
  const tableRule = {
    format: 'rule-record/1',
    id: 'snap.param.max-allotment',
    unit: 'json',
    versions: [
      {
        effective: {from: '2025-01-01'},
        status: 'active',
        value: {1: 29200, 2: 53600, 8: 175600},
        legal_basis: basis,
        evidence: {tier: 0},
      },
    ],
  };
  const addlRule = {
    format: 'rule-record/1',
    id: 'snap.param.max-allotment-addl',
    unit: 'cents',
    versions: [
      {
        effective: {from: '2025-01-01'},
        status: 'active',
        value: 22000,
        legal_basis: basis,
        evidence: {tier: 0},
      },
    ],
  };
  const lookupAddlRule = {
    format: 'rule-record/1',
    id: 'snap.calc.max-allotment',
    unit: 'cents',
    inputs: [{fact: 'household_size', unit: 'count'}],
    versions: [
      {
        effective: {from: '2025-01-01'},
        status: 'active',
        logic: {
          expr: {
            op: 'lookupAddl',
            table: 'snap.param.max-allotment',
            addl: 'snap.param.max-allotment-addl',
            key: {fact: 'household_size'},
            from: 8,
          },
        },
        legal_basis: basis,
        evidence: {tier: 0},
      },
    ],
  };

  const resolveRule = createRuleRecordResolver([
    rateRule,
    pctRule,
    tableRule,
    addlRule,
    lookupAddlRule,
  ]);

  const pctRes = await evaluateRuleRecord(pctRule, {
    effectiveOn: '2025-06-30',
    facts: {earned_cents: 100_400}, // 12.5% = 12550 -> half-up to $100 step (100 cents) = 12600
    resolveRule,
  });
  assert.equal(pctRes.status, 'resolved');
  assert.equal(pctRes.value, 12_600);

  const hh10 = await evaluateRuleRecord(lookupAddlRule, {
    effectiveOn: '2025-06-30',
    facts: {household_size: 10}, // 175600 + 2 * 22000 = 219600
    resolveRule,
  });
  assert.equal(hh10.status, 'resolved');
  assert.equal(hh10.value, 219_600);
});

test('runtime safety gate excludes deterministic partner operations and verifies attested quotes', async () => {
  assert.throws(
    () => assertLiveZ3Allowed('monthly_work_requirement_status'),
    err => err.code === 'LIVE_Z3_EXCLUDED_OPERATION',
  );
  await assert.rejects(
    () =>
      evaluateRuleRecord(incomeCeilingRule, {
        effectiveOn: '2025-06-30',
        facts: {adjusted_gross_income: 6_155_500},
        operation: 'snap_ledger_math',
      }),
    err => err.code === 'LIVE_Z3_EXCLUDED_OPERATION',
  );

  const evaluation = await evaluateRuleRecord(incomeCeilingRule, {
    effectiveOn: '2025-06-30',
    facts: {adjusted_gross_income: 6_155_500},
  });

  const valid = verifyProofAttestedExplanation({
    explanation: 'Your adjusted gross income meets the 2025 EITC ceiling.',
    evaluation,
    quotedExcerpts: [incomeCeilingRule.versions[0].legal_basis[0].quote],
  });
  assert.equal(valid.allowed, true);
  assert.equal(valid.attestedQuoteCount, 1);

  const unattested = verifyProofAttestedExplanation({
    explanation: 'Your income qualifies.',
    evaluation,
    quotedExcerpts: ['Fabricated statutory quote not in verified rule record.'],
  });
  assert.equal(unattested.allowed, false);
  assert.equal(unattested.reasonCode, 'UNATTESTED_QUOTE_EXCERPT');

  const unproven = verifyProofAttestedExplanation({
    explanation: 'AI thinks you qualify.',
    evaluation: {status: 'unresolved'},
  });
  assert.equal(unproven.allowed, false);
  assert.equal(unproven.reasonCode, 'MISSING_VERIFIED_SYMBOLIC_PROOF');
});
