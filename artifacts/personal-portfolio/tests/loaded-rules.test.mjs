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
