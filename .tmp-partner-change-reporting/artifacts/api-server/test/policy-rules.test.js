// End-to-end tests for the unified Z3 policy rule-package lifecycle, authority verification,
// boundary proofs, production independent approval, precedence conflicts, withdrawal,
// solver-failure fail-closed behavior, and VITA tax calculation integration.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {dispatchPartnerApi} from '../src/partner-api.js';
import {
  calculateFederalAndStateTax,
  calculateVitaReturn,
} from '../src/eligibility/vita-workflow.js';
import {evaluatePolicyDecision} from '../src/eligibility/policy-engine.js';
import {
  sha256Text,
  validatePolicyPackageDefinition,
  verifyQuoteHash,
} from '../src/eligibility/policy-rules.js';
import {closeZ3Pool} from '../src/eligibility/z3-engine.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

let pg;
let rawQ;
let q;
const env = {
  OWNER_SETUP_CODE: crypto.randomBytes(24).toString('hex'),
  PUBLIC_ORIGIN: 'https://portal.test',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
let adminCookie;
let coordinatorCookie;
let preparerCookie;
let reviewerCookie;

async function call(method, path, body, cookie, customEnv = env) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  return handle(
    {
      method,
      path,
      body,
      headers,
      ip: '127.0.0.1',
      agencyKey: customEnv.AGENCY_KEY || env.AGENCY_KEY,
    },
    q,
    customEnv,
  );
}

function makeTaxPackage(overrides = {}) {
  return {
    name: 'Maryland VITA Simple Tax Package',
    packageKey: 'vita.us_md.simple',
    family: 'tax_calculation',
    programCode: 'VITA',
    jurisdictionCode: 'US-MD',
    version: '2026.1',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    precedence: 10,
    facts: [
      {
        name: 'tax_year',
        type: 'integer',
        unit: 'YEAR',
        description: 'Tax year of the return',
      },
      {
        name: 'filing_status',
        type: 'enum',
        unit: 'ENUM',
        values: [
          'single',
          'married_joint',
          'married_separate',
          'head_of_household',
        ],
        description: 'Filing status',
      },
      {
        name: 'wages_cents',
        type: 'integer',
        unit: 'USD_CENTS',
        description: 'W-2 wages in cents',
      },
      {
        name: 'federal_withholding_cents',
        type: 'integer',
        unit: 'USD_CENTS',
        description: 'Federal withholding in cents',
      },
      {
        name: 'qualifying_children',
        type: 'integer',
        unit: 'COUNT',
        description: 'Qualifying children count',
      },
    ],
    outputs: [
      {
        name: 'taxable_income_cents',
        type: 'integer',
        unit: 'USD_CENTS',
        description: 'Taxable income after deduction',
      },
      {
        name: 'eitc_eligible',
        type: 'boolean',
        unit: 'BOOLEAN',
        description: 'EITC eligibility indicator',
      },
      {
        name: 'estimated_refund_cents',
        type: 'integer',
        unit: 'USD_CENTS',
        description: 'Estimated refund in cents',
      },
    ],
    expressions: {
      taxable_income_cents: {
        op: 'max',
        left: {op: 'const', type: 'integer', unit: 'USD_CENTS', value: 0},
        right: {
          op: 'sub',
          left: {op: 'fact', name: 'wages_cents'},
          right: {
            op: 'if',
            condition: {
              op: 'eq',
              left: {op: 'fact', name: 'filing_status'},
              right: {
                op: 'const',
                type: 'enum',
                unit: 'ENUM',
                values: [
                  'single',
                  'married_joint',
                  'married_separate',
                  'head_of_household',
                ],
                value: 'head_of_household',
              },
            },
            then: {
              op: 'const',
              type: 'integer',
              unit: 'USD_CENTS',
              value: 2415000,
            },
            else: {
              op: 'const',
              type: 'integer',
              unit: 'USD_CENTS',
              value: 1610000,
            },
          },
        },
      },
      eitc_eligible: {
        op: 'and',
        values: [
          {
            op: 'gt',
            left: {op: 'fact', name: 'wages_cents'},
            right: {op: 'const', type: 'integer', unit: 'USD_CENTS', value: 0},
          },
          {
            op: 'lte',
            left: {op: 'fact', name: 'wages_cents'},
            right: {
              op: 'const',
              type: 'integer',
              unit: 'USD_CENTS',
              value: 5043400,
            },
          },
          {
            op: 'gte',
            left: {op: 'fact', name: 'qualifying_children'},
            right: {op: 'const', type: 'integer', unit: 'COUNT', value: 1},
          },
        ],
      },
      estimated_refund_cents: {
        op: 'add',
        left: {op: 'fact', name: 'federal_withholding_cents'},
        right: {
          op: 'if',
          condition: {
            op: 'and',
            values: [
              {
                op: 'gt',
                left: {op: 'fact', name: 'wages_cents'},
                right: {
                  op: 'const',
                  type: 'integer',
                  unit: 'USD_CENTS',
                  value: 0,
                },
              },
              {
                op: 'lte',
                left: {op: 'fact', name: 'wages_cents'},
                right: {
                  op: 'const',
                  type: 'integer',
                  unit: 'USD_CENTS',
                  value: 5043400,
                },
              },
              {
                op: 'gte',
                left: {op: 'fact', name: 'qualifying_children'},
                right: {op: 'const', type: 'integer', unit: 'COUNT', value: 1},
              },
            ],
          },
          then: {
            op: 'const',
            type: 'integer',
            unit: 'USD_CENTS',
            value: 300000,
          },
          else: {op: 'const', type: 'integer', unit: 'USD_CENTS', value: 0},
        },
      },
    },
    examples: [
      {
        name: 'HOH with 1 child under EITC limit',
        facts: {
          tax_year: 2026,
          filing_status: 'head_of_household',
          wages_cents: 2400000,
          federal_withholding_cents: 180000,
          qualifying_children: 1,
        },
        expectedOutputs: {
          taxable_income_cents: 0,
          eitc_eligible: true,
          estimated_refund_cents: 480000,
        },
      },
      {
        name: 'Single filer above deduction with 0 children',
        facts: {
          tax_year: 2026,
          filing_status: 'single',
          wages_cents: 2000000,
          federal_withholding_cents: 100000,
          qualifying_children: 0,
        },
        expectedOutputs: {
          taxable_income_cents: 390000,
          eitc_eligible: false,
          estimated_refund_cents: 100000,
        },
      },
    ],
    ...overrides,
  };
}

async function createUserAndSignIn(
  username,
  displayName,
  role,
  programs,
  password,
) {
  const created = await call(
    'POST',
    '/v1/staff/users',
    {username, displayName, role, programs},
    adminCookie,
  );
  assert.equal(created.status, 201);
  const signedIn = await call('POST', '/v1/staff/sign-in', {
    username,
    password: created.body.temporaryPassword,
  });
  assert.equal(signedIn.status, 200);
  const cookie = signedIn.headers['Set-Cookie'].split(';')[0];
  const pwd = await call(
    'POST',
    '/v1/staff/password',
    {
      currentPassword: created.body.temporaryPassword,
      newPassword: password,
    },
    cookie,
  );
  assert.equal(pwd.status, 200);
  return cookie;
}

before(async () => {
  pg = new PGlite();
  rawQ = async (text, params = []) => (await pg.query(text, params)).rows;
  rawQ.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'director',
    displayName: 'Program Director',
    password: 'correct horse battery staple rules',
  });
  adminCookie = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'director',
      password: 'correct horse battery staple rules',
    })
  ).cookie;

  coordinatorCookie = await createUserAndSignIn(
    'sitecoord',
    'VITA Site Coordinator',
    'vita_site_coordinator',
    ['vita'],
    'copper lantern harbor orchard stone',
  );
  preparerCookie = await createUserAndSignIn(
    'preparer1',
    'VITA Preparer',
    'vita_preparer',
    ['vita'],
    'silver cedar meadow compass quartz',
  );
  reviewerCookie = await createUserAndSignIn(
    'reviewer1',
    'VITA Reviewer',
    'vita_quality_reviewer',
    ['vita'],
    'amber velvet ridge canyon birch',
  );
});

after(async () => {
  await pg.close();
  await closeZ3Pool();
});

test('JavaScript tax calculator cannot bypass the shared Z3 rule engine', () => {
  assert.throws(
    () =>
      calculateFederalAndStateTax({
        wages: 24000,
        filingStatus: 'single',
        taxYear: 2026,
      }),
    /verified, published rule package/i,
  );
});

test('live Z3 packages reject partner-reporting operational rule families', () => {
  for (const family of [
    'monthly_compliance',
    'partner_report',
    'consent',
    'staff_access',
    'deadline',
    'workflow_gate',
  ]) {
    const errors = validatePolicyPackageDefinition(makeTaxPackage({family}));
    assert.ok(
      errors.some(error => error.startsWith('family must be one of ')),
      family,
    );
  }
});

test('only admin and vita_site_coordinator can manage policy rule packages', async () => {
  assert.equal(
    (await call('GET', '/v1/staff/vita/rule-packages', null, preparerCookie))
      .status,
    403,
  );
  assert.equal(
    (await call('GET', '/v1/staff/vita/rule-packages', null, reviewerCookie))
      .status,
    403,
  );
  assert.equal(
    (await call('GET', '/v1/staff/vita/rule-packages', null, coordinatorCookie))
      .status,
    200,
  );
  assert.equal(
    (await call('GET', '/v1/staff/vita/rule-packages', null, adminCookie))
      .status,
    200,
  );
});

test('full lifecycle: draft -> source -> verify -> Z3 validate -> approve -> publish -> calculate -> withdraw', async () => {
  // Record IRS certs for preparer and reviewer.
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/vita/certifications',
        {
          username: 'preparer1',
          certificationTier: 'basic',
          expiresOn: '2027-04-15',
        },
        coordinatorCookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/vita/certifications',
        {
          username: 'reviewer1',
          certificationTier: 'advanced',
          expiresOn: '2027-04-15',
        },
        coordinatorCookie,
      )
    ).status,
    201,
  );

  // Create a VITA return before any published rule package exists -> calculation pauses with 409.
  const createdReturn = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-TAX-1',
      jurisdictionCode: 'US-MD',
      taxYear: 2026,
      filingStatus: 'head_of_household',
      returnData: {
        wages: 24000,
        federalWithholding: 1800,
        qualifyingChildren: 1,
      },
    },
    preparerCookie,
  );
  assert.equal(createdReturn.status, 201);
  const returnId = createdReturn.body.taxReturn.id;

  const pausedCalc = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/calculate`,
    {},
    preparerCookie,
  );
  assert.equal(pausedCalc.status, 409);
  assert.equal(pausedCalc.body.code, 'RULE_PACKAGE_UNAVAILABLE');

  // 1. Coordinator creates draft package.
  const draft = await call(
    'POST',
    '/v1/staff/vita/rule-packages',
    {definition: makeTaxPackage()},
    coordinatorCookie,
  );
  assert.equal(draft.status, 201);
  const pkgId = draft.body.package.id;

  // Draft cannot affect live decisions or be approved without verified source + validation.
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/calculate`,
        {},
        preparerCookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/rule-packages/${pkgId}/approve`,
        {},
        adminCookie,
      )
    ).status,
    409,
  );

  // 2. Attach official primary source.
  const src = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/sources`,
    {
      sourceUrl: 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf',
      issuer: 'Internal Revenue Service',
      title: 'Rev. Proc. 2025-32 Inflation Adjusted Items for 2026',
      citation: 'Rev. Proc. 2025-32; 26 U.S.C. 63; 26 U.S.C. 32',
      exactExcerpt:
        'For taxable years beginning in 2026, the standard deduction amounts under section 63(c)(2) are adjusted for inflation.',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-12-31',
    },
    coordinatorCookie,
  );
  assert.equal(src.status, 201);
  const srcId = src.body.source.id;
  assert.equal(
    src.body.source.quoteSha256,
    sha256Text(src.body.source.exactExcerpt),
  );
  assert.equal(
    verifyQuoteHash(src.body.source.exactExcerpt, src.body.source.quoteSha256),
    true,
  );
  assert.equal(
    verifyQuoteHash(
      `${src.body.source.exactExcerpt} changed`,
      src.body.source.quoteSha256,
    ),
    false,
  );

  // Pending source blocks approval.
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/rule-packages/${pkgId}/approve`,
        {},
        adminCookie,
      )
    ).status,
    409,
  );

  // 3. Verify source.
  const reviewed = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/sources/${srcId}/review`,
    {
      status: 'verified',
      reason: 'Confirmed against official IRS Rev. Proc. 2025-32 PDF.',
    },
    adminCookie,
  );
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.body.source.status, 'verified');

  // 4. Run Z3 boundary validation.
  const validated = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/validate`,
    {},
    coordinatorCookie,
  );
  assert.equal(validated.status, 200);
  assert.equal(validated.body.validation.allPassed, true);
  assert.equal(validated.body.validation.results.length, 2);

  // 5. Production mode enforces independent approval through live HTTP dispatch (author cannot self-approve).
  const prodEnv = {...env, NODE_ENV: 'production'};
  let capturedStatus = null;
  let capturedBody = null;
  const fakeRes = {
    status(code) {
      capturedStatus = code;
      return this;
    },
    set() {
      return this;
    },
    type() {
      return this;
    },
    send(payload) {
      capturedBody =
        typeof payload === 'string' ? JSON.parse(payload) : payload;
      return this;
    },
    json(payload) {
      capturedBody = payload;
      return this;
    },
  };
  await dispatchPartnerApi(
    {
      method: 'POST',
      path: `/v1/staff/vita/rule-packages/${pkgId}/approve`,
      headers: {cookie: coordinatorCookie, host: DEFAULT_TEST_AGENCY.hostname},
      body: Buffer.from('{}'),
    },
    fakeRes,
    '127.0.0.1',
    {env: prodEnv, query: rawQ},
  );
  assert.equal(capturedStatus, 409);
  assert.equal(capturedBody.code, 'INDEPENDENT_APPROVAL_REQUIRED');

  // Second authorized person (admin) approves in production.
  const approved = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/approve`,
    {},
    adminCookie,
    prodEnv,
  );
  assert.equal(approved.status, 200);
  assert.equal(approved.body.package.status, 'approved');

  // 6. Publish package.
  const published = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/publish`,
    {},
    adminCookie,
  );
  assert.equal(published.status, 200);
  assert.equal(published.body.package.status, 'published');

  // 7. Live VITA tax calculation now resolves through Z3 with proof & package identity!
  const calc = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/calculate`,
    {},
    preparerCookie,
  );
  assert.equal(calc.status, 200);
  assert.equal(calc.body.taxReturn.status, 'calculated');
  assert.equal(calc.body.taxReturn.rulePackageId, pkgId);
  assert.equal(calc.body.taxReturn.calculation.outputs.eitc_eligible, true);
  assert.equal(
    calc.body.taxReturn.calculation.outputs.estimated_refund_cents,
    480000,
  );
  assert.equal(calc.body.taxReturn.z3CreditVerification.proofVerified, true);

  const denial = await evaluatePolicyDecision(q, {
    family: 'tax_calculation',
    programCode: 'VITA',
    jurisdictionCode: 'US-MD',
    effectiveOn: '2026-06-30',
    facts: {
      tax_year: 2026,
      filing_status: 'single',
      wages_cents: 2_000_000,
      federal_withholding_cents: 100_000,
      qualifying_children: 0,
    },
  });
  assert.equal(denial.status, 'resolved');
  assert.equal(denial.outputs.eitc_eligible, false);
  assert.equal(denial.solver.denialExplanations[0].minimal, true);
  assert.ok(
    denial.solver.denialExplanations[0].core.includes(
      'fact_qualifying_children',
    ),
  );
  assert.ok(
    denial.solver.denialExplanations[0].core.includes('rule_eitc_eligible'),
  );
  const childShift = denial.solver.counterfactuals.find(
    item => item.fact === 'qualifying_children',
  );
  assert.equal(childShift.status, 'optimal');
  assert.equal(childShift.to, 1);
  assert.equal(childShift.absoluteChange, '1');

  const benefitCliff = await evaluatePolicyDecision(q, {
    family: 'tax_calculation',
    programCode: 'VITA',
    jurisdictionCode: 'US-MD',
    effectiveOn: '2026-06-30',
    facts: {
      tax_year: 2026,
      filing_status: 'head_of_household',
      wages_cents: 6_000_000,
      federal_withholding_cents: 180_000,
      qualifying_children: 1,
    },
  });
  assert.equal(benefitCliff.status, 'resolved');
  const wageShift = benefitCliff.solver.counterfactuals.find(
    item => item.fact === 'wages_cents',
  );
  assert.equal(benefitCliff.outputs.eitc_eligible, false);
  assert.equal(wageShift.status, 'optimal');
  assert.equal(wageShift.to, 5_043_400);
  assert.equal(wageShift.change, '-956600');
  assert.equal(wageShift.unit, 'USD_CENTS');
  assert.equal(wageShift.proofVerified, true);

  const sourceNumericId = Number(srcId.slice(3));
  await q('update policy_rule_sources set exact_excerpt = $1 where id = $2', [
    `${src.body.source.exactExcerpt} Altered after verification.`,
    sourceNumericId,
  ]);
  const alteredEvidence = await evaluatePolicyDecision(q, {
    family: 'tax_calculation',
    programCode: 'VITA',
    jurisdictionCode: 'US-MD',
    effectiveOn: '2026-06-30',
    facts: {
      tax_year: 2026,
      filing_status: 'head_of_household',
      wages_cents: 2_400_000,
      federal_withholding_cents: 180_000,
      qualifying_children: 1,
    },
  });
  assert.equal(alteredEvidence.status, 'unresolved');
  assert.equal(alteredEvidence.reasonCode, 'RULE_SOURCE_INTEGRITY_FAILURE');
  await q('update policy_rule_sources set exact_excerpt = $1 where id = $2', [
    src.body.source.exactExcerpt,
    sourceNumericId,
  ]);

  // 8. Solver failure never falls back to JavaScript; returns 409 unresolved.
  const failedSolver = await calculateVitaReturn(
    q,
    returnId,
    {username: 'preparer1', role: 'vita_preparer'},
    async () => ({status: 'unknown', uniqueness: null, proof: null}),
  );
  assert.equal(failedSolver.errorStatus, 409);
  assert.equal(failedSolver.code, 'SOLVER_NO_UNIQUE_RESULT');

  // 9. Overlapping same-precedence publication is rejected.
  const dup = await call(
    'POST',
    '/v1/staff/vita/rule-packages',
    {
      definition: makeTaxPackage({version: '2026.2'}),
    },
    coordinatorCookie,
  );
  assert.equal(dup.status, 201);
  const dupId = dup.body.package.id;
  const dupSrc = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${dupId}/sources`,
    {
      sourceUrl: 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf',
      issuer: 'Internal Revenue Service',
      title: 'Rev. Proc. 2025-32',
      citation: 'Rev. Proc. 2025-32',
      exactExcerpt: 'Standard deduction and EITC thresholds for 2026.',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-12-31',
    },
    coordinatorCookie,
  );
  await call(
    'POST',
    `/v1/staff/vita/rule-packages/${dupId}/sources/${dupSrc.body.source.id}/review`,
    {
      status: 'verified',
      reason: 'Verified against IRS primary source.',
    },
    adminCookie,
  );
  await call(
    'POST',
    `/v1/staff/vita/rule-packages/${dupId}/validate`,
    {},
    coordinatorCookie,
  );
  await call(
    'POST',
    `/v1/staff/vita/rule-packages/${dupId}/approve`,
    {},
    adminCookie,
  );
  const conflict = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${dupId}/publish`,
    {},
    adminCookie,
  );
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, 'RULE_PACKAGE_PRECEDENCE_CONFLICT');

  // 10. Missing required facts pause evaluation cleanly.
  const missingFacts = await evaluatePolicyDecision(q, {
    family: 'tax_calculation',
    programCode: 'VITA',
    jurisdictionCode: 'US-MD',
    effectiveOn: '2026-12-31',
    facts: {tax_year: 2026, filing_status: 'single'},
    projectDeclaredFacts: true,
  });
  assert.equal(missingFacts.status, 'unresolved');
  assert.equal(missingFacts.reasonCode, 'REQUIRED_FACTS_MISSING_OR_INVALID');

  // 11. Withdrawing the published package immediately pauses live calculation again.
  const withdrawn = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/withdraw`,
    {
      reason: 'Superseded by updated IRS guidance requiring revision.',
    },
    adminCookie,
  );
  assert.equal(withdrawn.status, 200);
  assert.equal(withdrawn.body.package.status, 'withdrawn');

  const afterWithdraw = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/calculate`,
    {},
    preparerCookie,
  );
  assert.equal(afterWithdraw.status, 409);
  assert.equal(afterWithdraw.body.code, 'RULE_PACKAGE_UNAVAILABLE');
});

test('validator rejects enum output value-set mismatches and VITA return accepts blank optional marylandCounty', async () => {
  const badEnum = await call(
    'POST',
    '/v1/staff/vita/rule-packages',
    {
      definition: {
        name: 'Mismatched Enum Output Package',
        packageKey: 'benefit.test.bad_enum',
        family: 'benefit_eligibility',
        programCode: 'SNAP',
        jurisdictionCode: 'US',
        version: '2026.1',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        precedence: 10,
        facts: [
          {name: 'flag', type: 'boolean', unit: 'BOOLEAN', description: 'Flag'},
        ],
        outputs: [
          {
            name: 'outcome',
            type: 'enum',
            unit: 'ENUM',
            values: ['eligible', 'ineligible'],
            description: 'Outcome',
          },
        ],
        expressions: {
          outcome: {
            op: 'const',
            type: 'enum',
            unit: 'ENUM',
            values: ['ineligible', 'eligible'],
            value: 'eligible',
          },
        },
        examples: [
          {
            name: 'Case',
            facts: {flag: true},
            expectedOutputs: {outcome: 'eligible'},
          },
        ],
      },
    },
    coordinatorCookie,
  );
  assert.equal(badEnum.status, 422);

  const blankCounty = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-TAX-BLANK-COUNTY',
      jurisdictionCode: 'US-PA',
      taxYear: 2026,
      filingStatus: 'single',
      returnData: {wages: 18000, marylandCounty: '', qualifyingChildren: 0},
    },
    preparerCookie,
  );
  assert.equal(blankCounty.status, 201);
});
