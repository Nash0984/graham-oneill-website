// The State cost share tool asks qc_platform's costShare() for each year's share, with the tiers in the copied
// rule snap.cost_share.tiers, and applies the rate-year and delay clauses of 7 U.S.C. 2013(a)(2)(B).
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { EXAMPLE, checkInputs, delayTests, shareSteps, stateCostShare, tiersFor } = await import('../src/tools/state-cost-share/run-cost-share.js');

test('the tiers are 0, 5, 10 and 15 percent at 6, 8 and 10 percent, from fiscal year 2028', () => {
  assert.deepEqual(tiersFor(2028), [{ minPer: 0, sharePct: 0 }, { minPer: 6, sharePct: 5 }, { minPer: 8, sharePct: 10 }, { minPer: 10, sharePct: 15 }]);
  assert.throws(() => tiersFor(2027), /No rule/, 'no State share before fiscal year 2028');
  assert.deepEqual(shareSteps().map((step) => step.sharePct), [0, 5, 10, 15]);
});

test('the national FY2025 rate of 10.62% puts a State at 15%, $150 million on $1 billion of benefits', () => {
  const result = stateCostShare(EXAMPLE);
  assert.equal(result.startFiscalYear, 2028);
  assert.equal(result.years[0].elected.sharePct, 15);
  assert.equal(result.years[0].elected.stateCostCents, 15_000_000_000);
  assert.equal(result.years[1].choices[0].rateYear, 2026, 'fiscal year 2029 uses the rate from three years before');
});

test('fiscal year 2028 uses whichever of the 2025 and 2026 rates costs the State less', () => {
  const result = stateCostShare({ rate2025Percent: 9.5, rate2026Percent: 5.99, benefitsCents: 100_000_000 });
  assert.equal(result.years[0].elected.rateYear, 2026);
  assert.equal(result.years[0].elected.sharePct, 0);
  assert.equal(result.years[1].choices[0].sharePct, 0);
  assert.equal(stateCostShare({ rate2025Percent: 6, rate2026Percent: 8, benefitsCents: 100 }).years[0].elected.sharePct, 5, 'exactly 6% is the 5% tier');
});

test('a rate times 1.5 at or above 20% delays the start, and 13.33% does not', () => {
  assert.deepEqual(delayTests({ 2025: 13.33, 2026: 5 }).map((t) => [t.productPercent, t.delays]), [[19.995, false], [7.5, false]]);
  assert.deepEqual(delayTests({ 2025: 13.34, 2026: 5 }).map((t) => t.delays), [true, false]);
  const early = stateCostShare({ rate2025Percent: 14, rate2026Percent: 9, benefitsCents: 100 });
  assert.equal(early.startFiscalYear, 2029);
  assert.deepEqual(early.years.map((year) => year.status), ['not_started', 'in_effect']);
  const late = stateCostShare({ rate2025Percent: 9, rate2026Percent: 14, benefitsCents: 100 });
  assert.equal(late.startFiscalYear, 2030);
  assert.deepEqual(late.years.map((year) => year.status), ['not_started', 'not_started']);
  const both = stateCostShare({ rate2025Percent: 14, rate2026Percent: 14, benefitsCents: 100 });
  assert.equal(both.startFiscalYear, null, 'the statute does not say which date controls');
  assert.deepEqual(both.years.map((year) => year.status), ['not_started', 'unclear']);
});

test('the tool refuses inputs it cannot work', () => {
  assert.throws(() => checkInputs({ ...EXAMPLE, rate2025Percent: 101 }), /2025 rate/);
  assert.throws(() => checkInputs({ ...EXAMPLE, rate2026Percent: 1.234 }), /2026 rate/);
  assert.throws(() => checkInputs({ ...EXAMPLE, benefitsCents: -1 }), /\$200 billion/);
});
