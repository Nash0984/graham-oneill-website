// The tax credits and benefits screening works the federal return in run-screening.js and asks qc_platform's
// calc() for the SNAP screen. These tests check every wage choice against the hand-worked answers in
// expected-results.json, and the Tax Table method against rows of the IRS's own 2025 table.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { earnedIncomeCredit, snapScreen, taxFromTable, taxReturn } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');
const { WAGE_CHOICES } = await import('../src/tools/tax-credits-and-benefits-screening/sample-family.js');
const EXPECTED = JSON.parse(readFileSync(new URL('../src/tools/tax-credits-and-benefits-screening/expected-results.json', import.meta.url), 'utf8'));

test('each wage choice gives the hand-worked return and SNAP screen', () => {
  assert.deepEqual(WAGE_CHOICES.map((choice) => choice.cents).sort(), EXPECTED.families.map((family) => family.wagesCents).sort());
  for (const expected of EXPECTED.families) {
    const result = taxReturn(expected.wagesCents);
    for (const key of ['taxableCents', 'taxCents', 'eitcCents', 'childCreditUsedCents', 'refundableChildCreditCents', 'refundCents']) {
      assert.equal(result[key], expected[key], `${key}: ${expected.work}`);
    }
    const snap = snapScreen(expected.wagesCents);
    assert.equal(snap.eligible, expected.snapEligible, expected.work);
    assert.equal(snap.benefitCents, expected.snapBenefitCents, expected.work);
    assert.equal(snap.maximumBenefitCents, 80800);
    assert.equal(snap.grossLimitCents, 296000);
  }
});

test('the Tax Table method gives the IRS table rows at the 10% rate', () => {
  for (const row of EXPECTED.irsTableChecks) assert.equal(taxFromTable(row.taxableCents), row.taxCents, row.what);
});

test('the EIC Table method gives $10 on the first row, the full credit on the plateau and nothing past the phaseout', () => {
  assert.equal(earnedIncomeCredit(0), 0);
  assert.equal(earnedIncomeCredit(2000), 1000);
  assert.equal(earnedIncomeCredit(2000000), 731600);
  assert.equal(earnedIncomeCredit(5862900), 0);
});

test('every line of the return that uses a federal figure names its source', () => {
  const { lines } = taxReturn(3000000);
  for (const label of ['Standard deduction', 'Tax', 'Earned Income Tax Credit']) {
    assert.match(lines.find((line) => line.label === label).citation, /Rev\. Proc\. 2025-32|Form 1040/);
  }
});
