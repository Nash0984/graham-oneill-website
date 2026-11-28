import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { calculateSnapBenefit, valueForSize } from '../src/calculation/calculateSnapBenefit.js';
import { loadRuleSets, findRuleSet, validateRuleSet } from '../src/calculation/snapRules.js';

const ruleSets = loadRuleSets(fileURLToPath(new URL('../rules/', import.meta.url)));
const rules = findRuleSet(ruleSets, 'SNAP', '2026-01-15');

const baseFacts = {
  householdSize: 1,
  hasElderlyOrDisabledMember: false,
  categoricallyEligible: false,
  earnedIncome: 0,
  unearnedIncome: 0,
  dependentCare: 0,
  medicalExpenses: 0,
  shelterCosts: 0,
  initialMonth: true,
};

// Each row was worked out by hand from the fiscal year 2026 tables and 7 CFR 273.9 and 273.10.
const cases = [
  { name: 'one person, wages $1,200', facts: { earnedIncome: 1200 }, benefit: 72, net: 751, share: 226, outcome: 'benefit' },
  { name: 'one person, wages $1,350', facts: { earnedIncome: 1350 }, benefit: 36, net: 871, share: 262, outcome: 'benefit' },
  { name: 'one person, wages $640', facts: { earnedIncome: 640 }, benefit: 207, net: 303, share: 91, outcome: 'benefit' },
  { name: 'one person, wages $900', facts: { earnedIncome: 900 }, benefit: 144, net: 511, share: 154, outcome: 'benefit' },
  { name: 'one person, wages $1,950 is over the gross limit', facts: { earnedIncome: 1950 }, benefit: 0, outcome: 'not_eligible_gross' },
  { name: 'income above the former fixed input ceiling is still evaluated by policy', facts: { earnedIncome: 1000001 }, benefit: 0, outcome: 'not_eligible_gross' },
  { name: 'gross income exactly at the limit passes the gross test', facts: { earnedIncome: 1696 }, benefit: 0, outcome: 'no_benefit_initial_month' },
  { name: 'one dollar over the gross limit fails', facts: { earnedIncome: 1697 }, benefit: 0, outcome: 'not_eligible_gross' },
  { name: 'three people, wages $2,000', facts: { householdSize: 3, earnedIncome: 2000 }, benefit: 367, net: 1391, share: 418, outcome: 'benefit' },
  { name: 'nine people use the per-member increments', facts: { householdSize: 9, earnedIncome: 0 }, benefit: 2007, net: 0, share: 0, outcome: 'benefit' },
  {
    name: 'elderly or disabled member: medical costs and uncapped shelter',
    facts: { hasElderlyOrDisabledMember: true, unearnedIncome: 1000, medicalExpenses: 135, shelterCosts: 800 },
    benefit: 226,
    net: 237,
    share: 72,
    outcome: 'benefit',
  },
  {
    name: 'no elderly or disabled member: same costs, medical ignored, shelter capped by half-income rule',
    facts: { unearnedIncome: 1000, medicalExpenses: 135, shelterCosts: 800 },
    benefit: 181,
    net: 387,
    share: 117,
    outcome: 'benefit',
  },
  { name: 'shelter deduction is capped at $744', facts: { earnedIncome: 500, shelterCosts: 2000 }, benefit: 298, net: 0, share: 0, outcome: 'benefit' },
  { name: 'first month under $10 issues nothing', facts: { earnedIncome: 1480 }, benefit: 0, outcome: 'no_benefit_initial_month' },
  { name: 'first month of $12 is issued', facts: { earnedIncome: 1450 }, benefit: 12, outcome: 'benefit' },
  { name: 'after the first month a one person household gets the $24 minimum', facts: { earnedIncome: 1480, initialMonth: false }, benefit: 24, outcome: 'benefit' },
  { name: 'categorically eligible households skip the income tests', facts: { earnedIncome: 3000, categoricallyEligible: true, initialMonth: false }, benefit: 24, outcome: 'benefit' },
  { name: 'dependent care lowers net income', facts: { householdSize: 2, earnedIncome: 1500, dependentCare: 200 }, benefit: 308, net: 791, share: 238, outcome: 'benefit' },
];

for (const row of cases) {
  test(`calculation: ${row.name}`, () => {
    const result = calculateSnapBenefit({ ...baseFacts, ...row.facts }, rules);
    assert.equal(result.outcome, row.outcome);
    assert.equal(result.benefit, row.benefit);
    if (row.net !== undefined) assert.equal(result.netIncome, row.net);
    if (row.share !== undefined) assert.equal(result.householdShare, row.share);
    assert.equal(result.eligible, row.benefit > 0);
  });
}

test('every step names a regulation', () => {
  const result = calculateSnapBenefit({ ...baseFacts, earnedIncome: 1200, shelterCosts: 900, dependentCare: 50 }, rules);
  assert.ok(result.steps.length >= 6);
  for (const step of result.steps) {
    assert.match(step.cite, /^(7 CFR 273\.|FNS SNAP Fiscal Year 2026)/);
    assert.ok(step.title && step.rule && step.calculation && step.result);
  }
  assert.deepEqual(result.steps.map((step) => step.number), result.steps.map((_, index) => index + 1));
});

test('the same facts always give the same answer', () => {
  const facts = { ...baseFacts, earnedIncome: 1234, shelterCosts: 650 };
  assert.deepEqual(calculateSnapBenefit(facts, rules), calculateSnapBenefit(facts, rules));
});

test('facts that are not whole numbers in range are refused', () => {
  assert.throws(() => calculateSnapBenefit({ ...baseFacts, earnedIncome: -1 }, rules), RangeError);
  assert.throws(() => calculateSnapBenefit({ ...baseFacts, earnedIncome: 12.5 }, rules), RangeError);
  assert.throws(() => calculateSnapBenefit({ ...baseFacts, householdSize: 0 }, rules), RangeError);
  assert.throws(() => calculateSnapBenefit({ ...baseFacts, initialMonth: 'yes' }, rules), TypeError);
});

test('maximum safe whole-dollar inputs remain exact and are evaluated by policy', () => {
  const result = calculateSnapBenefit({ ...baseFacts, earnedIncome: Number.MAX_SAFE_INTEGER }, rules);
  assert.equal(result.grossIncome, Number.MAX_SAFE_INTEGER);
  assert.equal(result.outcome, 'not_eligible_gross');
});

test('deduction subtotals larger than the safe integer range do not corrupt net income', () => {
  const result = calculateSnapBenefit({
    ...baseFacts,
    hasElderlyOrDisabledMember: true,
    medicalExpenses: Number.MAX_SAFE_INTEGER,
    dependentCare: Number.MAX_SAFE_INTEGER,
  }, rules);
  assert.equal(result.netIncome, 0);
  assert.equal(result.householdShare, 0);
});

test('allotment caps and additional-person amounts come from the dated policy data', () => {
  const fy2027 = findRuleSet(ruleSets, 'SNAP', '2026-10-01');
  // Pub. L. 119-21 sec. 10101 caps the add-on at 200 percent from October 1, 2025: 3.8 x $994 = $3,777 for FY2026.
  // The earlier test asserted $3,969 (no cap), which encoded the missing statute cap.
  assert.equal(valueForSize(rules.maximumAllotment, 17), 3751);
  assert.equal(valueForSize(rules.maximumAllotment, 18), 3777);
  assert.equal(valueForSize(rules.maximumAllotment, 20), 3777);
  assert.equal(valueForSize(fy2027.maximumAllotment, 17), 3866);
  assert.equal(valueForSize(fy2027.maximumAllotment, 18), 3887);
  assert.equal(valueForSize(fy2027.maximumAllotment, 50), 3887);
  assert.equal(calculateSnapBenefit({ ...baseFacts, householdSize: 18 }, rules).benefit, 3777);
  assert.equal(calculateSnapBenefit({ ...baseFacts, householdSize: 18 }, fy2027).benefit, 3887);
  assert.throws(() => valueForSize(fy2027.grossMonthlyIncomeLimit, Number.MAX_SAFE_INTEGER), RangeError);
});

test('the minimum-benefit household threshold is read from policy parameters', () => {
  const fy2027 = findRuleSet(ruleSets, 'SNAP', '2026-10-01');
  const facts = { ...baseFacts, householdSize: 2, earnedIncome: 3000,
    categoricallyEligible: true, initialMonth: false };
  assert.equal(calculateSnapBenefit(facts, fy2027).benefit, fy2027.minimumBenefit);
  assert.equal(calculateSnapBenefit(facts, { ...fy2027, minimumBenefitHouseholdSize: 1 }).benefit, 0);
});

test('rule sets are chosen by effective date', () => {
  assert.equal(findRuleSet(ruleSets, 'SNAP', '2025-10-01')?.id, 'snap-fy2026-48-states-dc');
  assert.equal(findRuleSet(ruleSets, 'snap', '2025-10-01')?.id, 'snap-fy2026-48-states-dc');
  assert.equal(findRuleSet(ruleSets, 'SNAP', '2026-09-30')?.id, 'snap-fy2026-48-states-dc');
  assert.equal(findRuleSet(ruleSets, 'SNAP', '2026-10-01')?.id, 'snap-fy2027-48-states-dc');
  assert.equal(findRuleSet(ruleSets, 'SNAP', '2027-09-30')?.id, 'snap-fy2027-48-states-dc');
  assert.equal(findRuleSet(ruleSets, 'SNAP', '2025-09-30'), null);
  assert.equal(findRuleSet(ruleSets, 'SNAP', '2027-10-01'), null);
});

test('rule sets do not overlap', () => {
  const sorted = [...ruleSets].sort((a, b) => a.effective.from.localeCompare(b.effective.from));
  for (let index = 1; index < sorted.length; index += 1) {
    assert.ok(sorted[index - 1].effective.to < sorted[index].effective.from);
  }
});

test('fiscal year 2027 gives a different answer for the same facts', () => {
  const fy2027 = findRuleSet(ruleSets, 'SNAP', '2026-11-03');
  const result = calculateSnapBenefit({ ...baseFacts, earnedIncome: 1200 }, fy2027);
  // 20% = 240, standard deduction 217: net 743, share ceil(222.9) = 223, 306 - 223 = 83
  assert.equal(result.netIncome, 743);
  assert.equal(result.householdShare, 223);
  assert.equal(result.benefit, 83);
  assert.equal(result.ruleSetId, 'snap-fy2027-48-states-dc');
  assert.equal(fy2027.minimumBenefit, 25);
  assert.equal(fy2027.maximumExcessShelterDeduction, 769);
  assert.equal(fy2027.grossMonthlyIncomeLimit.bySize['1'], 1729);
  assert.equal(fy2027.netMonthlyIncomeLimit.bySize['1'], 1330);
});

test('an incomplete rule set is reported', () => {
  const problems = validateRuleSet({ id: 'broken', effective: { from: '2025-10-01', to: '2026-09-30' } });
  assert.ok(problems.length > 5);
  assert.ok(problems.some((problem) => problem.includes('maximumAllotment')));
});

test('fiscal year 2026 table values match the FNS memo', () => {
  assert.equal(rules.grossMonthlyIncomeLimit.bySize['1'], 1696);
  assert.equal(rules.netMonthlyIncomeLimit.bySize['1'], 1305);
  assert.equal(rules.maximumAllotment.bySize['1'], 298);
  assert.equal(rules.maximumAllotment.bySize['4'], 994);
  assert.equal(rules.standardDeduction.bySize['1'], 209);
  assert.equal(rules.minimumBenefit, 24);
  assert.equal(rules.maximumExcessShelterDeduction, 744);
});

test('rounds the earned income deduction and half of income to whole dollars at each step (7 CFR 273.10(e)(1)(ii)(A))', () => {
  const fy2027 = findRuleSet(ruleSets, 'SNAP', '2026-11-01');
  const result = calculateSnapBenefit({ ...baseFacts, householdSize: 2, earnedIncome: 1227, shelterCosts: 784, initialMonth: false }, fy2027);
  // 20% of $1,227 is $245.40 and rounds to $245. Half of the $765 left after the standard deduction is $382.50 and rounds to $383.
  // The shelter deduction is $784 - $383 = $401 and net income is $765 - $401 = $364, so the benefit is $562 - $110 = $452.
  // A State that keeps cents and rounds once gets net income $363 and a benefit of $453. 7 CFR 273.10(e)(1)(ii) leaves that choice to the State.
  assert.equal(result.netIncome, 364);
  assert.equal(result.benefit, 452);
});
