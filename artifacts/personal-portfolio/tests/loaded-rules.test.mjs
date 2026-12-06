import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

const ENGINE = '../src/tools/rules-engine/qc-platform/server/rules/';
const { LOADED_RULE_FILES, LOADED_RULE_RECORDS, loadRuleSetWithLoadedRules } = await import('../src/tools/rules-engine/loaded-rules.js');
const { QC_RULE_RECORDS } = await import('../src/tools/rules-engine/qc-platform-rules.js');
const { assertSnippetsIntact } = await import(`${ENGINE}integrity.ts`);
const { lintAll } = await import(`${ENGINE}lint.ts`);
const { evaluate } = await import(`${ENGINE}evaluate.ts`);

// The rules loaded from Graham's workbook, register and rule sheets go through the same checks qc_platform runs on
// its own rule files, together with them: lintAll on every record, the snippet hash check, and evaluation.

test('the priority programs load first', () => {
  assert.deepEqual(Object.keys(LOADED_RULE_FILES).slice(0, 6),
    ['tanf.json', 'liheap.json', 'wic.json', 'child-care-ccdf.json', 'medicaid.json', 'chip.json']);
  assert.ok(LOADED_RULE_RECORDS.length > 5000);
});

test('every loaded record passes the engine lint alongside the qc_platform rules', () => {
  assert.deepEqual(lintAll(loadRuleSetWithLoadedRules()), []);
});

test('no loaded rule reuses the id of a qc_platform rule', () => {
  const qc = new Set(QC_RULE_RECORDS.map((r) => r.id));
  assert.deepEqual(LOADED_RULE_RECORDS.filter((r) => qc.has(r.id)).map((r) => r.id), []);
});

test('every quoted passage matches its hash', () => {
  assert.doesNotThrow(() => assertSnippetsIntact(LOADED_RULE_RECORDS));
});

test('Arkansas TANF time limit is 12 months from April 1, 2024 (Act 266 of 2023)', () => {
  const rules = loadRuleSetWithLoadedRules();
  const scope = { rulesInForceOn: '2026-12-05', jurisdiction: 'AR' };
  const at = (months) => evaluate(rules, { tanfCountableMonths: months }, scope, ['fr_ar_tanf_state_time_limit']).values.fr_ar_tanf_state_time_limit;
  assert.equal(at(12), true);
  assert.equal(at(13), false);
  const rule = LOADED_RULE_RECORDS.find((r) => r.id === 'fr_ar_tanf_state_time_limit');
  assert.equal(rule.effective.from, '2024-04-01');
  assert.match(rule.source.citation, /Act 266 of 2023/);
});

test('WIC income limit for one person is $2,461 from July 1, 2026', () => {
  const rules = loadRuleSetWithLoadedRules();
  const value = (day) => evaluate(rules, {}, { rulesInForceOn: day, jurisdiction: 'US' }, ['workbook.wic.monthly_income_limit.hh1.us']).values['workbook.wic.monthly_income_limit.hh1.us'];
  assert.equal(value('2026-06-30'), 241300);
  assert.equal(value('2026-07-01'), 246100);
});

// The federal batch of official yearly figures Graham approved on 2026-12-06 (scripts/rules-loading/official_yearly_figures.py):
// each figure is checked on a fixed date, so a later edit that moves a figure or a date fails here.
const valueOn = (rules, id, day, facts = {}) => evaluate(rules, facts, { rulesInForceOn: day, jurisdiction: 'US' }, [id]).values[id];

test('SNAP gross income limit for one person follows the FNS COLA memo each fiscal year', () => {
  const rules = loadRuleSetWithLoadedRules();
  const id = 'workbook.zen_decision_table.gross_hh1.us';
  assert.equal(valueOn(rules, id, '2024-09-30'), 158000);
  assert.equal(valueOn(rules, id, '2025-09-30'), 163200);
  assert.equal(valueOn(rules, id, '2026-09-30'), 169600);
  assert.equal(valueOn(rules, id, '2026-10-01'), 172900);
});

test('FY2027 SNAP maximum allotments are the FNS figures, not $0 placeholders', () => {
  const rules = loadRuleSetWithLoadedRules();
  const want = [30600, 56200, 80800, 102300, 121700, 146300, 161600];
  want.forEach((cents, i) => assert.equal(valueOn(rules, `workbook.fiscal_year_config.fy2027.max_allotment.hh${i + 1}.us`, '2026-12-06'), cents));
});

test('100% of the poverty guideline differs for households of 6, 7 and 8', () => {
  const rules = loadRuleSetWithLoadedRules();
  const at = (n) => valueOn(rules, `workbook.qc_policy_thresholds.general.fpl_100_monthly_cents_hh${n}.us`, '2026-12-06');
  assert.deepEqual([at(6), at(7), at(8)], [369667, 417000, 464333]);
});

test('rules that had no end date still resolve after the newest published year', () => {
  const rules = loadRuleSetWithLoadedRules();
  assert.equal(valueOn(rules, 'workbook.constants.ssi_individual_benefit_rate.us', '2027-10-01'), 994);
  assert.equal(valueOn(rules, 'workbook.zen_decision_table.gross_hh1.us', '2027-10-01'), 172900);
});

test('SSI federal benefit rate changes in January, inside the fiscal year', () => {
  const rules = loadRuleSetWithLoadedRules();
  const id = 'workbook.fiscal_year_config.fy2026.ssi_federalbenefitrate.us';
  assert.equal(valueOn(rules, id, '2025-12-31'), 96700);
  assert.equal(valueOn(rules, id, '2026-01-01'), 99400);
});

test('federal EITC figures match the IRS revenue procedures', () => {
  const rules = loadRuleSetWithLoadedRules();
  assert.equal(valueOn(rules, 'workbook.eitc_bracket_params.2026.1.max_credit.us', '2026-06-30'), 442700);
  assert.equal(valueOn(rules, 'workbook.yaml.tax_eitc_max_credit_3plus_children_cents.us', '2025-06-30'), 804600);
  const ceiling = (agi) => valueOn(rules, 'fr_tax_eitc_agi_ceiling', '2025-06-30', { adjustedGrossIncome: agi });
  assert.equal(ceiling(6155500), true);
  assert.equal(ceiling(6155600), false);
  assert.equal(valueOn(rules, 'fr_tax_eitc_agi_ceiling', '2024-06-30', { adjustedGrossIncome: 5989900 }), true);
});

test('California CalEITC and YCTC limits name their figure, and no rule title holds template text', () => {
  const rules = loadRuleSetWithLoadedRules();
  const ca = (id, agi, day) => evaluate(rules, { adjustedGrossIncome: agi }, { rulesInForceOn: day, jurisdiction: 'CA' }, [id]).values[id];
  assert.equal(ca('fr_state_ca_tax_eitc_agi_ceiling', 3290000, '2025-06-30'), true);
  assert.equal(ca('fr_state_ca_tax_eitc_agi_ceiling', 3290100, '2025-06-30'), false);
  assert.equal(ca('fr_state_ca_tax_ctc_yctc_agi_ceiling', 3195000, '2024-06-30'), true);
  const caLimits = ['fr_state_ca_tax_eitc_agi_ceiling', 'fr_state_ca_tax_ctc_yctc_agi_ceiling'];
  const templated = LOADED_RULE_RECORDS.filter((r) => /\$\{/.test(r.title) || (caLimits.includes(r.id) && /\$\{/.test(r.notes ?? '')));
  assert.deepEqual(templated.map((r) => r.id), []);
});

test('every version from the official yearly figures quotes its primary source at tier 0', () => {
  const added = LOADED_RULE_RECORDS.filter((r) => (r.notes ?? '').includes('official yearly figures 2026-12-06'));
  assert.ok(added.length > 300);
  for (const r of added) {
    assert.equal(r.source.tier, 0, r.id);
    assert.ok(r.source.snippet && r.source.url.startsWith('https://'), r.id);
    assert.equal(r.changedAt, '2026-12-06', r.id);
  }
});

test('a workbook Z3 rule evaluates in the engine', () => {
  const rules = loadRuleSetWithLoadedRules();
  const scope = { rulesInForceOn: '2026-01-15', jurisdiction: 'AL' };
  const pass = (income) => evaluate(rules, { monthlyGrossIncome: income, federalPovertyLevel: 1305 }, scope, ['fr_al_snap_gross_income_130fpl']).values.fr_al_snap_gross_income_130fpl;
  assert.equal(pass(1696), true);
  assert.equal(pass(1697), false);
});

// The engine runs on the whole loaded set: every rule resolves in its own jurisdiction on its own start date, every
// parameter evaluates to its stored value, and every logic rule evaluates to true or false from sample facts.
function sampleFacts(expr, facts = {}, want = 'number') {
  if (expr === null || typeof expr !== 'object') return facts;
  if ('fact' in expr) {
    if (!(expr.fact in facts)) facts[expr.fact] = want === 'bool' ? false : 1;
    return facts;
  }
  const args = expr.args ?? [];
  if (['and', 'or', 'not'].includes(expr.op)) args.forEach((a) => sampleFacts(a, facts, 'bool'));
  else if (expr.op === 'if') { sampleFacts(args[0], facts, 'bool'); args.slice(1).forEach((a) => sampleFacts(a, facts, want)); }
  else if (['eq', 'ne'].includes(expr.op)) {
    const kind = args.some((a) => typeof a === 'boolean' || ['and', 'or', 'not', 'eq', 'ne', 'lt', 'le', 'gt', 'ge'].includes(a?.op)) ? 'bool' : 'number';
    args.forEach((a) => sampleFacts(a, facts, kind));
  } else args.forEach((a) => sampleFacts(a, facts, 'number'));
  return facts;
}

test('the engine runs every loaded rule', () => {
  const rules = loadRuleSetWithLoadedRules();
  const failed = [];
  let tests = 0;
  for (const rule of LOADED_RULE_RECORDS) {
    const scope = { rulesInForceOn: rule.effective.from, jurisdiction: rule.jurisdiction };
    try {
      const facts = rule.kind === 'parameter' ? {} : sampleFacts(rule.expr, {}, 'bool');
      const value = evaluate(rules, facts, scope, [rule.id]).values[rule.id];
      if (rule.kind === 'parameter') assert.deepEqual(value, rule.value);
      else { assert.equal(typeof value, 'boolean'); tests += 1; }
    } catch (error) {
      failed.push(`${rule.id} (${rule.jurisdiction}): ${error.message.split('\n')[0]}`);
    }
  }
  assert.deepEqual(failed, []);
  assert.ok(tests > 1000);
});

test('a rule that divides in its source keeps real division (TANF work participation rate of 50%)', () => {
  const rules = loadRuleSetWithLoadedRules();
  const id = 'ontology.tanf_work_participation_rate';
  const rule = LOADED_RULE_RECORDS.find((r) => r.id === id);
  const scope = { rulesInForceOn: rule.effective.from, jurisdiction: rule.jurisdiction };
  const met = (participating) => evaluate(rules, { participating_families: participating, total_tanf_families: 100, tanf_state_participation_rate_met: false }, scope, [id]).values[id];
  assert.equal(met(49), true);
  assert.equal(met(50), false);
  assert.equal(met(99), false);
});

test('versions of one rule run one after another', () => {
  const byRule = new Map();
  for (const r of LOADED_RULE_RECORDS) {
    const key = `${r.id} ${r.jurisdiction}`;
    byRule.set(key, [...(byRule.get(key) ?? []), r]);
  }
  for (const [key, versions] of byRule) {
    versions.sort((a, b) => a.effective.from.localeCompare(b.effective.from));
    for (let i = 1; i < versions.length; i += 1) assert.ok(versions[i - 1].effective.to < versions[i].effective.from, key);
  }
});

test('rules the proof task matched carry the quote and the official link', () => {
  const quoted = LOADED_RULE_RECORDS.filter((r) => r.source.verifiedBy?.startsWith('Proof task'));
  assert.ok(quoted.length > 3000);
  for (const r of quoted) {
    assert.equal(r.source.tier, 0, r.id);
    assert.match(r.source.url, /^https?:\/\//, r.id);
    assert.ok(r.source.snippet && r.source.snippetHash, r.id);
  }
});
