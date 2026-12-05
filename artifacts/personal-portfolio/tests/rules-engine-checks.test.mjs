import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

const ENGINE = '../src/tools/rules-engine/qc-platform/server/rules/';
const { QC_RULE_FILES, QC_RULE_RECORDS, loadQcRuleSet } = await import('../src/tools/rules-engine/qc-platform-rules.js');
const { assertSnippetsIntact } = await import(`${ENGINE}integrity.ts`);
const { lintAll } = await import(`${ENGINE}lint.ts`);
const { RuleSet } = await import(`${ENGINE}ruleset.ts`);

// The site runs qc_platform's rules engine with every one of its rule files. These are the checks qc_platform runs on
// the same files (test/medicaid_chip_rule_source.test.ts): every record passes lintAll, and every quoted passage
// matches its hash, as rules/load.ts requires before it builds a rule set.

test('the site carries every qc_platform rule file', () => {
  assert.equal(Object.keys(QC_RULE_FILES).length, 24);
  assert.ok(QC_RULE_RECORDS.length > 1000);
});

test('every copied rule record passes the engine lint', () => {
  assert.deepEqual(lintAll(new RuleSet(QC_RULE_RECORDS)), []);
});

test('every quoted passage matches its hash, as the engine requires before loading', () => {
  assert.doesNotThrow(() => assertSnippetsIntact(QC_RULE_RECORDS));
});

test('the rule set builds with the delivered jurisdiction tree', () => {
  assert.ok(loadQcRuleSet());
});

test('the 20% earned income deduction cites 7 CFR 273.9(d)(2)', () => {
  const rule = QC_RULE_RECORDS.find((r) => r.id === 'snap.param.earned_ded_pct');
  assert.match(rule.source.citation, /^7 CFR 273\.9\(d\)\(2\);/);
});
