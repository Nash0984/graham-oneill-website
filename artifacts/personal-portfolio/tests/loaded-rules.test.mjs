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
