// The WIC and LIHEAP checks in wic-and-liheap.js, run on the copied shared rules and engine. Each case works its answer
// by hand from the rule figures. WIC: the 2026/2027 income eligibility guidelines (91 FR 23050), 185 percent of the 2026
// HHS poverty guideline rounded up to a dollar, then divided by 12 and rounded up: $4,212 a month for 3 in the 48 States
// and DC, $3,337 for 2, $4,171 for 2 in Alaska. LIHEAP: the 2026 poverty guideline ($27,320 for 3, $33,000 for 4) and 60
// percent of State median income for fiscal year 2027 (Pennsylvania: $77,809 for 4), from ACF's LIHEAP IM 2026-01.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { evaluateHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/household.js');
const { wic, liheap } = await import('../src/tools/tax-credits-and-benefits-screening/wic-and-liheap.js');

const person = (overrides = {}) => ({
  relationship: 'child', age: 6, monthsInHome: 12, number: 'ssn_work', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, ...overrides,
});
const roster = (people, overrides = {}) => ({ maritalStatus: 'single', taxpayer: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people, wagesCents: 2220000, otherIncome: false, ...overrides });
/** No consent to the SNAP or Medicaid check, so neither result is known. */
const NOT_KNOWN = { snapKeys: null, medicaidKeys: null };
const wicFor = (input, code, known = NOT_KNOWN) => wic(input, evaluateHousehold(input), code, known);
const liheapFor = (input, code, snapLikely = null) => liheap(input, evaluateHousehold(input), code, snapLikely);
const byKey = (result, key) => result.people.find((entry) => entry.key === key);

test('the sample family in Pennsylvania: only the 4-year-old is in a WIC group, and $1,850 a month is under $4,212', () => {
  const result = wicFor(roster([person({ age: 4 }), person({ age: 7 })]), 'PA');
  assert.deepEqual(result.people.map((entry) => [entry.key, entry.category]), [['person-0', 'child']]);
  const child = byKey(result, 'person-0');
  assert.equal(child.familySize, 3);
  assert.equal(child.guidelineCents, 421200);
  assert.equal(child.result, 'wic');
  assert.equal(result.monthlyIncomeCents, 185000);
});

test('a pregnant woman alone counts one expected baby: family of 2, $3,333 a month is under $3,337', () => {
  const result = wicFor(roster([], { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, wagesCents: 4000000 }), 'PA');
  const filer = byKey(result, 'filer');
  assert.equal(filer.category, 'pregnant');
  assert.equal(filer.familySize, 2);
  assert.equal(filer.guidelineCents, 333700);
  assert.equal(filer.result, 'wic');
});

test('Alaska uses its own guideline: a pregnant woman alone has a $4,171 limit a month', () => {
  const result = wicFor(roster([], { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, wagesCents: 4000000 }), 'AK');
  assert.equal(byKey(result, 'filer').guidelineCents, 417100);
});

test('breastfeeding, a recent birth and an infant each name their WIC group from the person\'s answers and age', () => {
  const nursing = wicFor(roster([person({ age: 0 })], { taxpayer: { age: 30, number: 'ssn_work', breastfeeding: true } }), 'OH');
  assert.equal(byKey(nursing, 'filer').category, 'breastfeeding');
  assert.equal(byKey(nursing, 'person-0').category, 'infant');
  const afterBirth = wicFor(roster([person({ age: 0 })], { taxpayer: { age: 30, number: 'ssn_work', postpartum: true } }), 'OH');
  assert.equal(byKey(afterBirth, 'filer').category, 'postpartum');
  const neither = wicFor(roster([person({ age: 5 })]), 'OH');
  assert.deepEqual(neither.people, []);
});

test('over the WIC income limit, a SNAP or Medicaid result counts only when the taxpayer consented to that check', () => {
  // Pennsylvania, 3 people, $60,000: $5,000 a month is over $4,212.
  const input = roster([person({ age: 2 }), person({ age: 8 })], { wagesCents: 6000000 });
  const unknown = byKey(wicFor(input, 'PA'), 'person-0');
  assert.equal(unknown.result, 'not_likely');
  assert.match(unknown.reason, /did not consent to the SNAP or Medicaid check/u);
  const consentedButNo = byKey(wicFor(input, 'PA', { snapKeys: [], medicaidKeys: [] }), 'person-0');
  assert.equal(consentedButNo.result, 'not_likely');
  assert.doesNotMatch(consentedButNo.reason, /consent/u);
  const throughMedicaid = byKey(wicFor(input, 'PA', { snapKeys: [], medicaidKeys: ['person-0'] }), 'person-0');
  assert.equal(throughMedicaid.result, 'wic');
  assert.match(throughMedicaid.reason, /through Medicaid/u);
});

test('a roommate whose income is not asked: under the limit is "can\'t tell", over it is not likely', () => {
  const roommate = person({ relationship: 'not_related', age: 40 });
  assert.equal(byKey(wicFor(roster([person({ age: 3 }), roommate]), 'PA'), 'person-0').result, 'cant_tell');
  assert.equal(byKey(wicFor(roster([person({ age: 3 }), roommate], { wagesCents: 9000000 }), 'PA'), 'person-0').result, 'not_likely');
});

test('each WIC line names its rule and version, and the income limit links to its Federal Register source', () => {
  const child = byKey(wicFor(roster([person({ age: 4 })]), 'PA'), 'person-0');
  const limit = child.lines.find((entry) => entry.rule);
  assert.equal(limit.rule.id, 'wic.monthly-income-eligibility-guideline-for-family-size');
  assert.equal(limit.rule.versionFrom, '2026-07-01');
  assert.ok(limit.sources.some((source) => source.url.startsWith('https://www.govinfo.gov/')));
});

test('LIHEAP for the sample family: $22,200 is under 110 percent of the $27,320 guideline, every State\'s floor', () => {
  const result = liheapFor(roster([person({ age: 4 }), person({ age: 7 })]), 'PA');
  assert.equal(result.householdSize, 3);
  assert.equal(result.result, 'within');
  assert.match(result.reason, /110 percent/u);
  assert.deepEqual(result.lines.filter((entry) => entry.rule).map((entry) => [entry.rule.id, entry.cents]), [
    ['fpl.annual.guideline-for-household', 2732000],
    ['liheap.sixty-percent-of-state-median-income-for-household', 6535900],
  ]);
});

test('LIHEAP in Pennsylvania for 4: $77,809 is at 60 percent of State median income; $90,000 is over it', () => {
  const couple = { maritalStatus: 'married', spouse: { age: 33, number: 'ssn_work' } };
  const atLimit = liheapFor(roster([person({ age: 4 }), person({ age: 7 })], { ...couple, wagesCents: 7780900 }), 'PA');
  assert.equal(atLimit.result, 'within');
  assert.match(atLimit.reason, /Pennsylvania sets its own limit/u);
  const over = liheapFor(roster([person({ age: 4 }), person({ age: 7 })], { ...couple, wagesCents: 9000000 }), 'PA');
  assert.equal(over.result, 'not_likely');
  assert.match(over.reason, /does not ask/u);
  // With the SNAP check consented to and finding the household likely, the categorical rule puts it within the limits.
  assert.equal(liheapFor(roster([person({ age: 4 }), person({ age: 7 })], { ...couple, wagesCents: 9000000 }), 'PA', true).result, 'through_snap');
});

test('LIHEAP says it cannot tell where ACF publishes no State median income figures', () => {
  const result = liheapFor(roster([]), 'GU');
  assert.equal(result.result, 'cant_tell');
  assert.match(result.reason, /publishes no LIHEAP State median income figures/u);
});

test('LIHEAP cannot tell when the household includes someone whose income is not asked and pay alone is within the limit', () => {
  assert.equal(liheapFor(roster([person({ relationship: 'not_related', age: 40 })]), 'PA').result, 'cant_tell');
});

test('WIC with income other than wages on the intake: under the limit on wages alone is "can\'t tell", over it is not likely', () => {
  const sample = wicFor(roster([person({ age: 4 }), person({ age: 7 })], { otherIncome: true }), 'PA');
  const child = byKey(sample, 'person-0');
  assert.equal(child.result, 'cant_tell');
  assert.equal(child.reason.split('. ')[0], 'Wages alone are under the WIC guideline for their family size');
  assert.match(child.reason, /income other than wages, which this screen does not add up/u);
  assert.equal(sample.monthlyIncomeCents, null);
  assert.match(sample.incomeNotKnown, /income other than wages/u);
  assert.equal(child.lines.some((entry) => entry.entered), false, 'no wages line stands in for income that is not known');
  // $60,000: $5,000 a month is over $4,212 on wages alone.
  const over = byKey(wicFor(roster([person({ age: 2 }), person({ age: 8 })], { wagesCents: 6000000, otherIncome: true }), 'PA', { snapKeys: [], medicaidKeys: [] }), 'person-0');
  assert.equal(over.result, 'not_likely');
  assert.equal(over.reason, 'Wages alone are over the WIC guideline for their family size.');
  // Medicaid found likely still meets the WIC income test, whatever the other income.
  const throughMedicaid = byKey(wicFor(roster([person({ age: 2 })], { otherIncome: true }), 'PA', { snapKeys: [], medicaidKeys: ['person-0'] }), 'person-0');
  assert.equal(throughMedicaid.result, 'wic');
});

test('LIHEAP with income other than wages on the intake: within on wages alone is "can\'t tell", over is not likely', () => {
  const sample = liheapFor(roster([person({ age: 4 }), person({ age: 7 })], { otherIncome: true }), 'PA');
  assert.equal(sample.result, 'cant_tell');
  assert.match(sample.reason, /^Wages alone are within the federal maximum\. Someone in the household had income other than wages/u);
  assert.equal(sample.yearlyIncomeCents, null);
  assert.equal(sample.lines.some((entry) => entry.entered), false);
  const couple = { maritalStatus: 'married', spouse: { age: 33, number: 'ssn_work' }, wagesCents: 9000000, otherIncome: true };
  const over = liheapFor(roster([person({ age: 4 }), person({ age: 7 })], couple), 'PA', false);
  assert.equal(over.result, 'not_likely');
  assert.match(over.reason, /^Wages alone are over the federal maximum/u);
});
