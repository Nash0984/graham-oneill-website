// The SNAP payment accuracy check hands the reviewer's facts to qc_platform's calc() and variance(). These
// tests check hand-worked cases against the FY2027 federal figures, the $59 error threshold on both sides of
// the line, and that every line built on a published figure links to its primary source.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { checkCase, paymentAccuracyCheck, toleranceCents } = await import('../src/tools/snap-payment-accuracy-check/run-check.js');
const { SAMPLE_CASE } = await import('../src/tools/snap-payment-accuracy-check/sample-case.js');

test('the sample case is a $162 overissuance that counts as an error', () => {
  // 3 people, $2,300 pay, $1,200 rent: 2,300 - 460 earned deduction - 217 standard = 1,623. Shelter 1,200 - 811.50 = 388.50.
  // Net 1,234.50 rounds to 1,235; 30% is 370.50, rounded up to 371; $808 - $371 = $437 correct, against $599 issued.
  const result = paymentAccuracyCheck(SAMPLE_CASE);
  assert.equal(result.correctCents, 43700);
  assert.equal(result.differenceCents, 16200);
  assert.equal(result.finding, 'Overissuance');
  assert.equal(result.countsAsError, true);
  assert.equal(result.comparisonII, 'required');
});

test('the FY2027 error tolerance threshold is $59, and only a difference over it counts', () => {
  assert.equal(toleranceCents(), 5900);
  assert.equal(paymentAccuracyCheck({ ...SAMPLE_CASE, issuedCents: 43700 + 5900 }).countsAsError, false, '$59 over is at the threshold');
  assert.equal(paymentAccuracyCheck({ ...SAMPLE_CASE, issuedCents: 43700 + 6000 }).countsAsError, true, '$60 over is above it');
  const under = paymentAccuracyCheck({ ...SAMPLE_CASE, issuedCents: 30000 });
  assert.equal(under.finding, 'Underissuance');
  assert.equal(under.differenceCents, 13700);
  assert.equal(paymentAccuracyCheck({ ...SAMPLE_CASE, issuedCents: 43700 }).finding, 'Correct');
});

test('a case over the gross income limit is ineligible, and the whole amount is the error', () => {
  const result = paymentAccuracyCheck({ ...SAMPLE_CASE, earnedCents: 400000 });
  assert.equal(result.eligible, false);
  assert.equal(result.finding, 'Ineligible');
  assert.equal(result.differenceCents, 59900);
  assert.equal(result.countsAsError, true);
});

test('a household with someone elderly or disabled skips the gross test and the shelter cap', () => {
  // $3,200 earned is over the $2,960 gross limit for 3, but an elderly or disabled household meets only the net test.
  const older = paymentAccuracyCheck({ ...SAMPLE_CASE, elderlyOrDisabled: true, earnedCents: 320000, rentCents: 250000, medicalCents: 13500 });
  assert.equal(older.grossFail, false);
  assert.equal(older.lines.find((line) => line.label.startsWith('Medical deduction')).cents, 10000, '$135 of costs less $35');
  assert.ok(older.lines.find((line) => line.label.startsWith('Shelter deduction')).cents > 76900, 'no $769 cap');
});

test('saying the budget month matched settles Comparison II', () => {
  assert.equal(paymentAccuracyCheck({ ...SAMPLE_CASE, sameInBudgetMonth: true }).comparisonII, 'done');
  assert.equal(paymentAccuracyCheck({ ...SAMPLE_CASE, sameInBudgetMonth: true }).item71, 4);
});

test('the check refuses a case it cannot work', () => {
  assert.throws(() => checkCase({ ...SAMPLE_CASE, householdSize: 9 }), /1 to 8/);
  assert.throws(() => checkCase({ ...SAMPLE_CASE, issuedCents: 0 }), /more than \$0/);
  assert.throws(() => checkCase({ ...SAMPLE_CASE, medicalCents: 100 }), /elderly or disabled/);
  assert.throws(() => checkCase({ ...SAMPLE_CASE, rentCents: -1 }), /whole cents/);
});

test('every line built on a published figure links to its primary source', () => {
  const allowed = /^https:\/\/(www\.ecfr\.gov|www\.usda\.gov|www\.fns\.usda\.gov)\//;
  const { lines } = paymentAccuracyCheck(SAMPLE_CASE);
  const figures = lines.filter((line) => /limit|deduction|share|Maximum|threshold|issued|Difference/.test(line.label) && !line.label.startsWith('Income after'));
  assert.ok(figures.length >= 9);
  for (const line of figures) {
    assert.ok(line.sources.length > 0, `${line.label} names a source`);
    for (const source of line.sources) assert.match(source.url, allowed, `${line.label}: ${source.url}`);
  }
  assert.ok(lines.find((line) => line.label === 'Error tolerance threshold').sources.some((source) => source.url === 'https://www.fns.usda.gov/snap/qc/ett'));
});
