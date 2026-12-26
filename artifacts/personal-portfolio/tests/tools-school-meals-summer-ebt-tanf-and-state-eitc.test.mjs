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
import { mostForChildCare, tanf } from '../src/tools/tax-credits-and-benefits-screening/tanf.js';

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
  assert.equal(result(508900).reason, 'Family income is over the reduced price meals limit, and no one in the family is known to get SNAP.');
  const other = family(kids, 508900, { otherIncome: true });
  assert.match(summerEbt(other.input, other.who, 'PA', NO_SNAP).people[0].reason, /^Wages alone are over the reduced price meals limit/u);
  const notInSchool = family([child(7)], 900000);
  assert.match(summerEbt(notInSchool.input, notInSchool.who, 'PA', NO_SNAP).people[0].reason, /^The child does not go to a school that serves school meals/u);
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
  assert.equal(tanf(bucks.input, bucks.who, 'GU', '').result, 'not_held', 'a place the shared rules hold no test for');
  const alone = family([], 0);
  assert.equal(tanf(alone.input, alone.who, 'PA', 'philadelphia').result, 'no_minor_child');
  const other = family([child(4)], 30000, { otherIncome: true });
  assert.equal(tanf(other.input, other.who, 'PA', 'philadelphia').result, 'cant_tell');
});

// Each pay is a monthly figure for one parent and two children. `sure` passes with no deductions; `most` is the highest pay
// that can pass with every deduction. Both come from the jurisdiction's own law or agency table, read December 25, 2026.
const at = (place, cents, more = {}) => { const { input, who } = family([child(4), child(7)], cents, more); return tanf(input, who, place, ''); };
const results = (place, ...pays) => pays.map((cents) => at(place, cents).result);

test('TANF outside Pennsylvania: a limit on gross pay alone decides both ways', () => {
  assert.deepEqual(results('WI', 261800, 261900), ['may_be_eligible', 'not_likely'], 'Wis. Stat. 49.145(3)(b): 115 percent of $2,276.67');
  assert.deepEqual(results('WA', 191100, 191200), ['may_be_eligible', 'not_likely'], 'WAC 388-478-0035: below $1,912');
  assert.deepEqual(results('IL', 113800, 113900), ['may_be_eligible', 'not_likely'], '89 Ill. Adm. Code 112.141(a): the deduction reaches 50 percent of $2,276.67');
  assert.deepEqual(results('NJ', 83900, 84000), ['may_be_eligible', 'not_likely'], 'N.J.A.C. 10:90-3.3 Schedule I: $839, with no deduction for a new applicant');
});

test('TANF outside Pennsylvania: pay between the two limits rests on deductions, so the screen can\'t tell', () => {
  // Ohio Adm. Code 5101:1-23-20(H): gross income to 50 percent of poverty, then countable income under the $663 standard.
  assert.deepEqual(results('OH', 66200, 66300, 113800, 113900), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  assert.match(at('OH', 113900).reason, /over Ohio's TANF income limit for a family of 3\. Ohio first takes off child care/);
  // Families First: net $1,549 and gross $2,866 for 3.
  assert.deepEqual(results('TN', 154800, 155000, 286600, 286700), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  // Fla. Stat. 414.085(1)(a): 185 percent of $2,276.67 is $4,211.83, and countable income under $303.
  assert.deepEqual(results('FL', 30200, 30300, 421100, 421200), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  // Louisiana compares only income after deductions with $484, so no pay is over a limit.
  assert.deepEqual(results('LA', 48300, 48400, 1500000), ['may_be_eligible', 'cant_tell', 'cant_tell']);
});

test('TANF outside Pennsylvania: where a later test has no figure, only no pay at all passes', () => {
  // Oklahoma Appendix C-1 Schedule IX: gross under $1,193. Georgia Appendix A: $784. Kentucky 921 KAR 2:016: $1,169.
  for (const [place, under, over] of [['OK', 119200, 119300], ['GA', 78400, 78500], ['KY', 116900, 117000]]) {
    assert.deepEqual(results(place, 0, 100, under, over), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely'], place);
  }
});

test('TANF outside Pennsylvania: other income is not added, and wages alone can still be too high', () => {
  for (const [place, passes, fails] of [['OH', 60000, 113900], ['WI', 261800, 261900], ['OK', 0, 119300]]) {
    assert.equal(at(place, passes, { otherIncome: true }).result, 'cant_tell', place);
    assert.match(at(place, fails, { otherIncome: true }).reason, /^Wages alone are over/, place);
  }
});

test('TANF in Illinois: each working parent gets the deduction, so two parents have a higher limit', () => {
  const roster = { maritalStatus: 'married', filesJointly: true, taxpayer: { age: 34, number: 'ssn_work' }, spouse: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people: [child(4)] };
  const pay = (cents) => tanf({ ...roster, wagesCents: cents * MONTHS, otherIncome: false }, evaluateHousehold(roster), 'IL', '');
  assert.equal(pay(100000).familySize, 3);
  const { lines, maximumGrantCents } = pay(100000);
  const most = lines.find((entry) => entry.label.startsWith('Highest earnings a month that can pass')).cents;
  assert.equal(most, 113833 + (113833 - maximumGrantCents));
  assert.deepEqual([113800, 113900, most + 100].map((cents) => pay(cents).result), ['may_be_eligible', 'cant_tell', 'not_likely']);
});

// The 23 jurisdictions whose rule works the agency's deductions itself. Each pay is worked by hand from the agency's own figures
// for one parent and two children: the highest pay that passes, then a dollar more.
const RENT = { rentCents: 100000 };
test('TANF where the rule takes the deductions off pay: the limit is one firm figure on each side', () => {
  for (const [place, passes, what] of [
    ['AR', 64100, 'TEA 2351 to 2352: $513 divided by 80 percent is $641.25, for every family size'],
    ['AK', 231600, '7 AAC 45.470 and 45.480: the 2027 need standard of $2,226 and $90'],
    ['CO', 51000, '9 CCR 2503-6: under the $421 need standard after $90'],
    ['DC', 96300, 'the $803 payment level and $160'],
    ['MS', 67000, 'under the $581 need standard after $90'],
    ['MO', 55800, '13 CSR 40-2.310: two thirds of pay over $120 is under 34.526 percent of $846'],
    ['NH', 170700, 'under $1,366 after 20 percent'],
    ['TX', 40100, 'two thirds of pay over $120 is under the $188 recognizable needs'],
    ['UT', 66700, 'under $568 after $100'],
  ]) {
    assert.deepEqual(results(place, passes, passes + 100), ['may_be_eligible', 'not_likely'], `${place}: ${what}`);
    assert.equal(at(place, passes).deductionsWorked, true, place);
  }
  assert.match(at('AR', 70000).reason, /^Earnings are over Arkansas's TANF income limit for a family of 3, after the deductions the agency takes off pay\. .* can still apply\.$/);
});

test('TANF where the rule reads something the intake does not ask: the answer holds whichever is true, or the screen can\'t tell and says why', () => {
  // Rhode Island: $865, or $800 in subsidized housing, after $525 and half of the rest.
  assert.deepEqual(results('RI', 212400, 212500, 225400, 225500), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  assert.equal(at('RI', 212500).reason, "At this pay, Rhode Island's TANF income test turns on whether the family lives in public or subsidized housing, which the intake does not say.");
  // Virginia: $482 in most places and $587 in Group III, after the $217 SNAP standard deduction and 20 percent.
  assert.deepEqual(results('VA', 81900, 82000, 95000, 95100), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  assert.match(at('VA', 82000).reason, /which city or county the family lives in/);
  // New York City: $389, rent to $400 and $150 off pay.
  const nyc = (cents, more) => at('NY', cents, { ...RENT, newYorkArea: 'new-york-city', ...more });
  assert.deepEqual([93800, 93900].map((cents) => nyc(cents).result), ['may_be_eligible', 'not_likely']);
  assert.match(nyc(93900).reason, /pays for its own heat has a higher limit/);
  assert.equal(nyc(60000, { rentCents: 0 }).result, 'not_likely', 'with no rent the standard is $389');
  assert.match(at('NY', 90000, RENT).reason, /which county the family lives in/);
  // Vermont counts housing to $490, or $540 in Chittenden County, so a family with $300 of rent may count more.
  const vermont = [130000, 148000, 152300, 152400].map((cents) => at('VT', cents, { rentCents: 30000 }).result);
  assert.deepEqual(vermont, ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  assert.match(at('VT', 148000, { rentCents: 30000 }).reason, /what the family pays for housing/);
});

test('TANF: a cost on the intake that the test leaves out turns "not likely" into "can\'t tell" only where it could matter', () => {
  const both = (place, cents, more) => [at(place, cents).result, at(place, cents, more).result];
  // DC takes $175 off for each of two children 2 or older: $1,100 less $160 and $350 is under $803, and $1,400 is not.
  assert.deepEqual(both('DC', 110000, { childCareCents: 35000 }), ['not_likely', 'cant_tell']);
  assert.deepEqual(both('DC', 140000, { childCareCents: 90000 }), ['not_likely', 'not_likely']);
  assert.match(at('DC', 110000, { childCareCents: 35000 }).reason, /may also count what the family pays for child care\. That could bring the family under the limit/);
  // Maine adds $300 when rent reaches half of the income it counts. $2,400 less $108 is $2,292; half comes off the first $2,277 of
  // it, the monthly poverty level for 3, which leaves about $1,154: over the $1,078 standard, and rent of $577 or more is half of it.
  assert.deepEqual([60000, 58000, 57000].map((rentCents) => at('ME', 240000, { rentCents }).result), ['cant_tell', 'cant_tell', 'not_likely']);
  assert.match(at('ME', 240000, { rentCents: 57000 }).reason, /housing costs reach half of its income has a higher limit/);
  // $2,700 leaves about $1,454, over $1,378, so the $300 does not reach it.
  assert.equal(at('ME', 270000, { rentCents: 200000 }).result, 'not_likely');
  // New York City: $950 less $150 is over $789, and under it with up to $90 for heat, the most there for 3 people. $1,200 is over both.
  const heat = (cents) => at('NY', cents, { ...RENT, newYorkArea: 'new-york-city', utilityKind: 'heating-and-cooling' }).result;
  assert.deepEqual([heat(95000), heat(120000)], ['cant_tell', 'not_likely']);
  // Pay over Utah's gross limit fails whatever comes off after it. Vermont takes no child care off.
  assert.equal(at('UT', 200000, { childCareCents: 200000 }).result, 'not_likely');
  assert.equal(at('VT', 200000, { ...RENT, childCareCents: 40000 }).result, 'not_likely');
  assert.doesNotMatch(at('VT', 200000, RENT).reason, /child care/);
});

test('TANF: the most each agency takes off for child care is its own, by the child\'s age where it goes by age', () => {
  const ages = [1, 4, 7];
  const held = Object.fromEntries(['AK', 'DC', 'MA', 'ME', 'MN', 'MO', 'RI', 'TX', 'VA'].map((code) => [code, mostForChildCare(code, ages)]));
  for (const [code, cents] of Object.entries(held)) assert.equal(cents, 55000, `${code}: $200 under 2 and $175 for each older child`);
  assert.equal(mostForChildCare('MT', ages), 60000, '$200 at any age');
  assert.equal(mostForChildCare('NH', ages), 57500, '$200 under 6 and $175 from 6');
  for (const code of ['MS', 'ND', 'NE']) assert.equal(mostForChildCare(code, ages), Infinity, `${code} has no cap`);
  // Mississippi, no cap: $1,074 less $90 and $450 of care is under $581 for 3, and less the $400 this screen once stopped at is not.
  assert.deepEqual([at('MS', 107400, { childCareCents: 45000 }).result, at('MS', 107400, { childCareCents: 40000 }).result], ['cant_tell', 'not_likely']);
});

test('TANF: Maine counts rent or mortgage, not utilities, toward half of income, and New York\'s heat goes by family size', () => {
  assert.equal(at('ME', 240000, { rentCents: 55000, utilityCostsCents: 20000 }).result, 'not_likely');
  // $1,040 less $150 is $890, over $789 by $101: over New York City's $90 for heat for 3 and under the $140 upstate counties can reach.
  const heat = (cents, newYorkArea) => at('NY', cents, { ...RENT, newYorkArea, utilityKind: 'heating-and-cooling' }).result;
  assert.equal(heat(104000, 'new-york-city'), 'not_likely');
});

test('TANF in Massachusetts: a family that pays no rent has the lower standard', () => {
  // $743 for 3 with no rent, after $200 off pay; with rent, public or subsidized housing decides.
  const limit = at('MA', 50000, { rentCents: 0 });
  const highest = limit.lines.find((entry) => entry.label.startsWith('Highest earnings a month that can pass')).cents;
  assert.equal(at('MA', highest, { rentCents: 0 }).result, 'may_be_eligible');
  assert.equal(at('MA', highest + 100, { rentCents: 0 }).result, 'not_likely');
  assert.equal(at('MA', highest + 100, RENT).result, 'cant_tell');
});

test('TANF for two adults: the screen tries one and two earners', () => {
  const roster = { maritalStatus: 'married', taxpayer: { age: 34, number: 'ssn_work' }, spouse: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people: [child(4)] };
  const pay = (cents, place) => tanf({ ...roster, wagesCents: cents * MONTHS, otherIncome: false }, evaluateHousehold(roster), place, '');
  // Utah: $568 for 3 after $100 for each worker.
  assert.deepEqual([66700, 66800, 76700, 76800].map((cents) => pay(cents, 'UT').result), ['may_be_eligible', 'cant_tell', 'cant_tell', 'not_likely']);
  assert.match(pay(66800, 'UT').reason, /whether one adult works or both/);
  assert.match(pay(150000, 'WY').reason, /whether the couple has a child in common/);
});

test('TANF: every jurisdiction answers for every family size, and more pay never helps', () => {
  const rank = { may_be_eligible: 0, cant_tell: 1, not_likely: 2 };
  for (const { code } of JURISDICTIONS.filter((entry) => entry.code !== 'PA')) {
    for (let children = 1; children <= 5; children += 1) {
      for (const married of [false, true]) {
        const roster = { maritalStatus: married ? 'married' : 'single', taxpayer: { age: 34, number: 'ssn_work' }, ...(married ? { spouse: { age: 34, number: 'ssn_work' } } : {}), keepsUpHome: true, people: Array.from({ length: children }, (_, index) => child(index + 1)) };
        const who = evaluateHousehold(roster);
        const answers = [0, 80000, 250000, 833300].map((cents) => tanf({ ...roster, ...RENT, newYorkArea: 'new-york-city', wagesCents: cents * MONTHS, otherIncome: false }, who, code, ''));
        const ranks = answers.map((answer) => rank[answer.result]);
        const what = `${code}, ${children} children, ${married ? 'two adults' : 'one adult'}`;
        assert.equal(ranks[0], 0, `${what}: a family with no income passes`);
        assert.deepEqual(ranks, [...ranks].sort(), what);
        for (const answer of answers) assert.doesNotMatch(answer.reason, /undefined|turns on ,|NaN/u, what);
      }
    }
  }
});

test('TANF: every jurisdiction has an income test, and the grant shows wherever the rules hold it', () => {
  assert.deepEqual(JURISDICTIONS.map(({ code }) => code).filter((code) => code !== 'PA' && at(code, 25000).result === 'not_held'), []);
  assert.match(at('GU', 25000).reason, /^The shared rules do not hold the figures for GU's TANF income test yet, so the screen can't tell\.$/);
  // Arkansas 20 CAR 502-519, Ohio's January 1, 2027 standard, Georgia Appendix A, Tennessee Families First and Louisiana FITAP.
  for (const [place, grant] of [['AR', 20400], ['TX', 38800], ['OH', 66300], ['GA', 28000], ['TN', 38700], ['LA', 48400], ['WI', null], ['NY', null], ['OK', null]]) {
    assert.equal(at(place, 25000).maximumGrantCents, grant, place);
  }
  assert.match(at('AR', 25000).lines.at(-1).sources[0].label, /^20 CAR 502-519/);
  for (const { code } of JURISDICTIONS) {
    for (const entry of at(code, 25000).lines.filter((line) => !line.entered)) {
      assert.ok(entry.sources.length > 0 && entry.sources.every((source) => source.url && !/xlsx|JAWN/.test(source.label)), `${code}: ${entry.label} names its law or agency page`);
    }
  }
});

test('State EITC: the rule\'s own examples, and no figure where the rules hold none', () => {
  assert.equal(stateEitc('PA', 400000, 2, false).cents, 40000);
  assert.equal(stateEitc('NJ', 400000, 2, false).cents, 160000);
  assert.equal(stateEitc('ME', 400000, 2, false).cents, 100000);
  assert.equal(stateEitc('VT', 60000, 0, false).cents, 60000);
  assert.equal(stateEitc('OR', 400000, 2, true).cents, 68000); // Oregon Laws 2026, chapter 142, section 3: 17 percent with a child under 3,
  assert.equal(stateEitc('OR', 400000, 2, false).cents, 56000); // and 14 percent without one.
  assert.equal(stateEitc('SC', 400000, 2, false).cents, 20000); // S.C. Code 12-6-3632: 125 percent, and no more than $200 from tax year 2026.
  assert.equal(stateEitc('SC', 10000, 0, false).cents, 12500);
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
  // A 2-year-old who lived here 3 months is not a dependent this return claims (26 U.S.C. 152(c)(1)(B)).
  const notClaimed = family([child(2, { monthsInHome: 3 }), child(7)], 100000);
  assert.equal(hasDependentUnderThree(notClaimed.input, notClaimed.who), false);
});

test('a citation loses the notes on how its text was read and keeps notes on the law', () => {
  assert.equal(plainCitation("55 Pa. Code 183.94(1) (text read 2026-12-12 in DingDuff's copy of the State code)"), '55 Pa. Code 183.94(1)');
  assert.equal(plainCitation("32 V.S.A. 5828b(a) (text read 2026-12-12 in a copy; line breaks joined; amended 2025, No. 71)"), '32 V.S.A. 5828b(a) (amended 2025, No. 71)');
  assert.equal(plainCitation('91 FR 17932 (Apr. 9, 2026), FR Doc. 2026-06842'), '91 FR 17932 (Apr. 9, 2026), FR Doc. 2026-06842');
  const shown = tanf(family([child(4)], 0).input, family([child(4)], 0).who, 'PA', 'philadelphia').rules.flatMap((rule) => rule.sources.map((source) => source.label));
  assert.deepEqual(shown.filter((label) => /read \d{4}|DingDuff|fetch tool/u.test(label)), []);
});
