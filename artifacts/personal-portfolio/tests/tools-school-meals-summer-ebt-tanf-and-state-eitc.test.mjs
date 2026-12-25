// The school meals, Summer EBT, TANF and State earned income credit parts of the tax credits and benefits screening,
// checked at the edges the shared rules' own worked examples set: each figure the page shows must be the rule's.
import assert from 'node:assert/strict';
import test from 'node:test';

import TANF_RULES from '../src/tools/benefit-and-tax-rules/tanf-rules.json' with { type: 'json' };
import { RuleBook } from '../src/tools/benefit-and-tax-rules/rule-book.js';
import { plainCitation } from '../src/tools/tax-credits-and-benefits-screening/citations.js';
import { evaluateHousehold } from '../src/tools/tax-credits-and-benefits-screening/household.js';
import { PENNSYLVANIA_COUNTIES } from '../src/tools/tax-credits-and-benefits-screening/pennsylvania-counties.js';
import { JURISDICTIONS } from '../src/tools/tax-credits-and-benefits-screening/jurisdictions.js';
import { schoolMeals, summerEbt } from '../src/tools/tax-credits-and-benefits-screening/school-meals-and-summer-ebt.js';
import { hasDependentUnderThree, refundableFrom, stateEitc } from '../src/tools/tax-credits-and-benefits-screening/state-eitc.js';
import { tanf } from '../src/tools/tax-credits-and-benefits-screening/tanf.js';

const MONTHS = 12;
const child = (age, extra) => ({
  label: `Person, age ${age}`, relationship: 'child', age, monthsInHome: 12, number: 'ssn_work', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, ...extra,
});
/** A single parent with the given children; the people's keys are person-0, person-1 and so on. */
function family(children, monthlyCents, extra) {
  const roster = { maritalStatus: 'single', taxpayer: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people: children };
  return { input: { ...roster, wagesCents: monthlyCents * MONTHS, otherIncome: false, ...extra }, who: evaluateHousehold(roster) };
}
const NO_SNAP = { snapKeys: [] };
const NOT_CONSENTED = { snapKeys: null };
const inSchool = (age) => child(age, { inSchoolWithMeals: true });

test('school meals: a family of 4 in Pennsylvania is free to $3,575 a month and reduced price to $5,088', () => {
  const kids = [inSchool(7), child(4), child(2)];
  const result = (cents, place = 'PA') => { const { input, who } = family(kids, cents); return schoolMeals(input, who, place, NO_SNAP).people[0].result; };
  assert.equal(result(357500), 'free');
  assert.equal(result(357600), 'reduced-price');
  assert.equal(result(508800), 'reduced-price');
  assert.equal(result(508900), 'not-income-eligible');
  // Alaska and Hawaii have their own guidelines.
  assert.equal(result(446900, 'AK'), 'free');
  assert.equal(result(447000, 'AK'), 'reduced-price');
  assert.equal(result(585100, 'HI'), 'reduced-price');
  assert.equal(result(585200, 'HI'), 'not-income-eligible');
});

test('school meals: only children in a school that serves meals are checked, and the limits are the rule\'s', () => {
  const { input, who } = family([inSchool(7), child(4)], 300000);
  const meals = schoolMeals(input, who, 'PA', NO_SNAP);
  assert.deepEqual(meals.people.map((person) => person.key), ['person-0']);
  assert.deepEqual(meals.lines.map((line) => line.cents), [300000, 296000, 421200]);
  assert.equal(meals.lines[1].rule.id, 'free-and-reduced-price-meals.free-meals-income-eligibility-guideline-for-household-size.monthly');
  assert.equal(meals.lines[1].rule.versionFrom, '2026-07-01');
});

test('school meals: SNAP and the child\'s own status give free meals with no income test, and say how the child is certified', () => {
  const kids = [inSchool(9), child(12, { inSchoolWithMeals: true, headStart: false, homelessChild: true })];
  const { input, who } = family(kids, 900000);
  const snap = schoolMeals(input, who, 'PA', { snapKeys: ['filer', 'person-0', 'person-1'] }).people;
  assert.deepEqual(snap.map((person) => [person.result, person.certification]), [['free', 'required'], ['free', 'required']]);
  const noSnap = schoolMeals(input, who, 'PA', NO_SNAP).people;
  assert.deepEqual(noSnap.map((person) => [person.result, person.certification]), [['not-income-eligible', 'none'], ['free', 'allowed']]);
  // Without consent to the SNAP check, the screen says SNAP would change the answer.
  const unknown = schoolMeals(input, who, 'PA', NOT_CONSENTED).people[0];
  assert.equal(unknown.result, 'not-income-eligible');
  assert.match(unknown.reason, /did not consent to the SNAP check/);
});

test('school meals: income other than wages makes an income answer "can\'t tell", but not a categorical one', () => {
  const { input, who } = family([inSchool(7), child(8, { inSchoolWithMeals: true, fosterChild: true })], 200000, { otherIncome: true });
  const [first, foster] = schoolMeals(input, who, 'PA', NO_SNAP).people;
  assert.equal(first.result, 'cant_tell');
  assert.equal(foster.result, 'free');
  // Over the limits on wages alone, more income cannot help: full price stands.
  const high = family([inSchool(7)], 900000, { otherIncome: true });
  assert.equal(schoolMeals(high.input, high.who, 'PA', NO_SNAP).people[0].result, 'not-income-eligible');
});

test('Summer EBT: a child in a school lunch school is eligible to $5,088 a month for 4, and not at $5,089', () => {
  const kids = [inSchool(7), child(4), child(2)];
  const result = (cents) => { const { input, who } = family(kids, cents); return summerEbt(input, who, 'PA', NO_SNAP).people[0]; };
  assert.equal(result(508800).result, 'eligible');
  assert.equal(result(508800).streamlined, true, 'a child certified for reduced price meals needs no application');
  assert.equal(result(508900).result, 'not_likely');
});

test('Summer EBT: a child of 5 to 18 not in such a school turns on the State\'s compulsory school age only with SNAP', () => {
  const { input, who } = family([child(7), child(3)], 900000);
  const withSnap = summerEbt(input, who, 'PA', { snapKeys: ['filer', 'person-0', 'person-1'] }).people;
  assert.deepEqual(withSnap.map((person) => [person.key, person.result]), [['person-0', 'cant_tell']], 'a child under 5 not in school is not checked');
  assert.equal(summerEbt(input, who, 'PA', NO_SNAP).people[0].result, 'not_likely');
  assert.match(summerEbt(input, who, 'PA', NOT_CONSENTED).people[0].reason, /did not consent to the SNAP check/);
});

test('Summer EBT: the summer 2026 amount for each child is the rule\'s, by area', () => {
  const { input, who } = family([inSchool(7)], 100000);
  assert.deepEqual(summerEbt(input, who, 'PA', NO_SNAP).benefit, { year: 2026, lowCents: 12000, highCents: 12000 });
  assert.deepEqual(summerEbt(input, who, 'HI', NO_SNAP).benefit, { year: 2026, lowCents: 18900, highCents: 18900 });
  assert.deepEqual(summerEbt(input, who, 'AK', NO_SNAP).benefit, { year: 2026, lowCents: 16200, highCents: 25200 });
  assert.equal(summerEbt(input, who, 'PA', NO_SNAP).takesPart.id, 'summer-ebt.jurisdiction-takes-part');
});

test('TANF: every Pennsylvania county the intake offers has an allowance schedule in the rule, and no other name does', () => {
  const book = new RuleBook(TANF_RULES);
  const schedule = (county) => book.value('tanf.allowance-schedule.pa', { pennsylvania_county: county }, '2027-02-01');
  assert.equal(PENNSYLVANIA_COUNTIES.length, 67);
  for (const { code } of PENNSYLVANIA_COUNTIES) assert.ok(schedule(code) >= 1, code);
  assert.equal(schedule('camden'), 0);
});

test('TANF: Philadelphia, 3 people, at the rule\'s worked edges', () => {
  const result = (cents) => { const { input, who } = family([child(4), child(7)], cents); return tanf(input, who, 'PA', 'philadelphia'); };
  assert.equal(result(60000).result, 'may_be_eligible');
  assert.equal(result(60000).maximumGrantCents, 40300);
  assert.equal(result(67699).result, 'may_be_eligible');
  // $677 is not under the $587 standard of need after $90, so only a family on TANF in the last 4 months passes.
  assert.equal(result(67700).result, 'only_if_recent');
  assert.equal(result(78000).result, 'only_if_recent');
  assert.equal(result(80600).result, 'not_likely');
  assert.deepEqual(result(60000).lines.map((line) => line.cents), [60000, 58700, 40300]);
});

test('TANF: who is in the family, and the places and families the screen cannot check', () => {
  const bucks = family([child(4), child(7), child(18, { student: true })], 0);
  assert.equal(tanf(bucks.input, bucks.who, 'PA', 'bucks').familySize, 4);
  assert.equal(tanf(bucks.input, bucks.who, 'PA', 'bucks').maximumGrantCents, 51400);
  assert.equal(tanf(bucks.input, bucks.who, 'PA', '').result, 'needs_county');
  assert.equal(tanf(bucks.input, bucks.who, 'ID', '').result, 'not_held');
  const alone = family([], 0);
  assert.equal(tanf(alone.input, alone.who, 'PA', 'philadelphia').result, 'no_minor_child');
  const other = family([child(4)], 30000, { otherIncome: true });
  assert.equal(tanf(other.input, other.who, 'PA', 'philadelphia').result, 'cant_tell');
});

test('TANF outside Pennsylvania: an answer only where the income limit is confirmed, and no grant', () => {
  // The 2026 poverty guideline for 3 is $27,320, $2,276.67 a month: 50 percent is $1,138 and 115 percent is $2,618.
  const at = (place, cents, more = {}) => { const { input, who } = family([child(4), child(7)], cents, more); return tanf(input, who, place, ''); };
  for (const [place, passes, fails] of [['OH', 113800, 113900], ['WI', 261800, 261900]]) {
    assert.equal(at(place, passes).result, 'may_be_eligible', place);
    assert.equal(at(place, fails).result, 'not_likely', place);
    assert.equal(at(place, passes, { otherIncome: true }).result, 'cant_tell', `${place}: other income is not added`);
    assert.equal(at(place, passes).maximumGrantCents, null, place);
    assert.match(at(place, passes).lines[1].sources[0].label, /^(Ohio Rev\. Code 5107\.10|Wis\. Stat\. 49\.145)/, 'the limit shows its statute');
  }
  // The pinned release holds a percent of poverty for these that their own rules do not have, so neither pay gets an answer.
  const unconfirmed = JURISDICTIONS.map(({ code }) => code).filter((code) => !['PA', 'OH', 'WI'].includes(code));
  assert.equal(unconfirmed.length, 48);
  for (const place of unconfirmed) {
    for (const cents of [0, 25000, 500000]) {
      const result = at(place, cents);
      assert.equal(result.result, 'not_held', place);
      assert.equal(result.maximumGrantCents, null, place);
      assert.deepEqual(result.lines, [], place);
    }
  }
  assert.match(at('TX', 25000).reason, /^The screen has no confirmed TANF income limit for Texas yet, so it can't tell\.$/);
});

test('State EITC: the rule\'s own examples, and no figure where the rules hold none', () => {
  assert.equal(stateEitc('PA', 400000, 2, false).cents, 40000);
  assert.equal(stateEitc('NJ', 400000, 2, false).cents, 160000);
  assert.equal(stateEitc('ME', 400000, 2, false).cents, 100000);
  assert.equal(stateEitc('VT', 60000, 0, false).cents, 60000);
  assert.equal(stateEitc('OR', 400000, 2, true).cents, 48000);
  assert.equal(stateEitc('DC', 400000, 2, false).cents, 340000);
  for (const [code, children] of [['DC', 0], ['TX', 2], ['CA', 2], ['DE', 2]]) {
    const credit = stateEitc(code, 400000, children, false);
    assert.equal(credit.published, false, code);
    assert.equal(credit.cents, null, code);
  }
  assert.deepEqual(stateEitc('PA', 400000, 2, false).rules.map((rule) => rule.id), ['state-eitc.published', 'state-eitc.credit-amount', 'state-eitc.credit.pa']);
});

// Dec 18, 2026: a credit that is not refundable cannot go below the State tax owed, which the rules do not compute, so
// the results show its figure as "up to". Each State rule's own statement says which kind it is.
test('State EITC: whether the credit is refundable comes from the rule\'s own statement', () => {
  assert.equal(stateEitc('OH', 400000, 2, false).refundable, false);
  assert.equal(stateEitc('SC', 400000, 2, false).refundable, false);
  assert.equal(stateEitc('PA', 400000, 2, false).refundable, true);
  assert.equal(stateEitc('CA', 400000, 2, false).refundable, null);
  assert.equal(refundableFrom('30 percent of the federal credit. It is not refundable.'), false);
  assert.equal(refundableFrom('10 percent of the federal credit. It is refundable.'), true);
  assert.equal(refundableFrom('No word on refunds.'), null);
});

test('State EITC: a dependent under 3 on December 31 is one the return claims', () => {
  const baby = family([child(2), child(7)], 100000);
  assert.equal(hasDependentUnderThree(baby.input, baby.who), true);
  const older = family([child(3)], 100000);
  assert.equal(hasDependentUnderThree(older.input, older.who), false);
});

test('a citation loses the notes on how its text was read and keeps notes on the law', () => {
  assert.equal(plainCitation("55 Pa. Code 183.94(1) (text read 2026-12-12 in DingDuff's copy of the State code)"), '55 Pa. Code 183.94(1)');
  assert.equal(plainCitation("32 V.S.A. 5828b(a) (text read 2026-12-12 in a copy; line breaks joined; amended 2025, No. 71)"), '32 V.S.A. 5828b(a) (amended 2025, No. 71)');
  assert.equal(plainCitation('91 FR 17932 (Apr. 9, 2026), FR Doc. 2026-06842'), '91 FR 17932 (Apr. 9, 2026), FR Doc. 2026-06842');
  const shown = tanf(family([child(4)], 0).input, family([child(4)], 0).who, 'PA', 'philadelphia').rules.flatMap((rule) => rule.sources.map((source) => source.label));
  assert.deepEqual(shown.filter((label) => /read \d{4}|DingDuff|fetch tool/u.test(label)), []);
});
