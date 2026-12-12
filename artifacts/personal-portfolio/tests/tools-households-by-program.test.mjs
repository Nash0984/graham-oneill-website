// The SNAP household in households-by-program.js and the Medicaid and CHIP screen in medicaid-and-chip.js, run on the copied shared rules.
// Each case works its answer by hand from the rule figures: the 2026 HHS poverty guidelines (91 FR 1797: $15,960 for
// one person plus $5,680 for each other person; Alaska $19,950 plus $7,100) and CMS's table of MAGI income standards
// as of December 1, 2023. A limit a month is (standard + 5 for the highest group) x guideline / 1,200, rounded down.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { evaluateHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/household.js');
const { snapHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/households-by-program.js');
const { JURISDICTIONS, STANDARDS_IDS, medicaidAndChip } = await import('../src/tools/tax-credits-and-benefits-screening/medicaid-and-chip.js');
const { snapScreen, checkHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');

const person = (overrides = {}) => ({
  relationship: 'child', age: 6, monthsInHome: 12, number: 'ssn_work', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, ...overrides,
});
const roster = (people, overrides = {}) => ({ maritalStatus: 'single', taxpayer: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people, wagesCents: 2220000, ...overrides });
const screen = (input, code) => medicaidAndChip(input, evaluateHousehold(input), code);
const byKey = (result, key) => result.people.find((entry) => entry.key === key);

test('the jurisdiction list matches the copied income standards records, one for each State and DC', () => {
  assert.equal(JURISDICTIONS.length, 51);
  assert.deepEqual(JURISDICTIONS.map((entry) => `medicaid.magi-income-standards.${entry.code.toLowerCase()}`).sort(), [...STANDARDS_IDS].sort());
});

test('the sample family in Pennsylvania: the parent in the adult group, both children in Medicaid', () => {
  const result = screen(roster([person({ age: 4 }), person({ age: 7 })]), 'PA');
  const filer = byKey(result, 'filer');
  assert.equal(filer.familySize, 3);
  assert.equal(filer.guidelineCents, 2732000);
  assert.equal(filer.monthlyIncomeCents, 185000);
  // Parents 33% has no disregard because the adult group's 133% is higher: 33 x $27,320 / 1,200 = $751.30.
  assert.deepEqual(filer.groups.map((group) => [group.id, group.disregard, group.limitMonthlyCents, group.pass]), [['parents', 0, 75130, false], ['adults', 5, 314180, true]]);
  assert.equal(filer.result, 'medicaid');
  // Age 4: 162 x $27,320 / 1,200 = $3,688.20. CHIP 319%: $7,262.56.
  assert.deepEqual(byKey(result, 'person-0').groups.map((group) => [group.id, group.limitMonthlyCents]), [['children-1-to-5', 368820], ['chip-children', 726256]]);
  assert.equal(byKey(result, 'person-1').result, 'medicaid');
  assert.deepEqual(byKey(result, 'person-1').household, ['The filer', 'Person 1', 'Person 2']);
});

test('a single adult in a State without the adult group has no Medicaid group to test', () => {
  const result = screen(roster([], { taxpayer: { age: 30, number: 'ssn_work' }, wagesCents: 1200000 }), 'TX');
  assert.equal(byKey(result, 'filer').groups.length, 0);
  assert.equal(byKey(result, 'filer').result, 'not_likely');
  assert.match(byKey(result, 'filer').reason, /Texas has no Medicaid group/);
});

test('a pregnant woman counts herself and one expected baby: family of 2 in Pennsylvania', () => {
  const result = screen(roster([], { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, wagesCents: 4000000 }), 'PA');
  const filer = byKey(result, 'filer');
  assert.equal(filer.familySize, 2);
  assert.equal(filer.guidelineCents, 2164000);
  // 220 x $21,640 / 1,200 = $3,967.33; pay is $3,333.33 a month.
  assert.deepEqual(filer.groups.map((group) => [group.id, group.limitMonthlyCents, group.pass]), [['pregnant', 396733, true]]);
  assert.equal(filer.result, 'medicaid');
});

test('Alaska uses its own guideline: $2,250 a month passes 138% of $19,950', () => {
  const result = screen(roster([], { taxpayer: { age: 40, number: 'ssn_work' }, wagesCents: 2700000 }), 'AK');
  assert.equal(byKey(result, 'filer').guidelineCents, 1995000);
  assert.equal(byKey(result, 'filer').groups[0].limitMonthlyCents, 229425);
  assert.equal(byKey(result, 'filer').result, 'medicaid');
});

test('Minnesota covers infants up to age 2, so a 1-year-old uses the infant standard', () => {
  const result = screen(roster([person({ age: 1 })]), 'MN');
  assert.deepEqual(byKey(result, 'person-0').groups.map((group) => [group.id, group.standard]), [['infants', 283]]);
});

test('a child over the Medicaid limit but under the CHIP limit gets CHIP', () => {
  // Pennsylvania, 3 people, $50,000: $4,166.67 a month is over 138% ($3,141.80) and under 319% ($7,262.56).
  const result = screen(roster([person({ age: 4 }), person({ age: 10 })], { wagesCents: 5000000 }), 'PA');
  assert.equal(byKey(result, 'person-1').result, 'chip');
  assert.equal(byKey(result, 'filer').result, 'not_likely');
});

test('a roommate who keeps their own food is outside the SNAP household and their own income is not asked', () => {
  const input = roster([person({ age: 4 }), person({ relationship: 'not_related', age: 40, buysFoodTogether: false })]);
  const evaluation = evaluateHousehold(input);
  const snap = snapHousehold(input, evaluation);
  assert.equal(snap.size, 2);
  assert.deepEqual(snap.outside, ['Person 2']);
  const roommate = byKey(medicaidAndChip(input, evaluation, 'PA'), 'person-1');
  assert.equal(roommate.result, 'cant_tell');
  assert.deepEqual(roommate.household, ['Person 2']);
  assert.equal(roommate.monthlyIncomeCents, null);
});

test('a grandparent who shares meals joins the SNAP household; Medicaid at 65 uses rules this screen leaves out', () => {
  const input = roster([person({ age: 4 }), person({ relationship: 'parent', age: 70 })]);
  const evaluation = evaluateHousehold(input);
  assert.equal(snapHousehold(input, evaluation).size, 3);
  assert.equal(byKey(medicaidAndChip(input, evaluation, 'PA'), 'person-1').result, 'cant_tell');
});

test('a married couple and their child are one SNAP household and each other\'s Medicaid household', () => {
  const input = roster([person({ age: 2 })], { maritalStatus: 'married', spouse: { age: 33, number: 'ssn_work' } });
  const evaluation = evaluateHousehold(input);
  assert.equal(snapHousehold(input, evaluation).size, 3);
  assert.deepEqual(byKey(medicaidAndChip(input, evaluation, 'OH'), 'spouse').household, ['The filer', 'The spouse', 'Person 1']);
});

test('the SNAP screen uses the SNAP household size from the household table', () => {
  const base = { filingStatus: 'head_of_household', children: 1, wagesCents: 1200000, withheldCents: 0, rentCents: 80000, childCareCents: 0 };
  assert.equal(snapScreen(base).householdSize, 2);
  const withGrandparent = snapScreen({ ...base, snapHouseholdSize: 3 });
  assert.equal(withGrandparent.householdSize, 3);
  assert.ok(withGrandparent.maximumBenefitCents > snapScreen(base).maximumBenefitCents);
  assert.throws(() => checkHousehold({ ...base, snapHouseholdSize: 8 }), /SNAP household of 1 to 7/);
});
