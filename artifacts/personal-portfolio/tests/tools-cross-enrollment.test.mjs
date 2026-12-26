// The cross-enrollment summary in cross-enrollment.js: every program the one visit checks, side by side, and the
// federal links where one program's result opens another. Each answer must be the same program check's answer the
// results screen shows, and a check the taxpayer did not consent to must stay unchecked.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

import { crossEnrollment, planStep, summaryLead, PROGRAMS } from '../src/tools/tax-credits-and-benefits-screening/cross-enrollment.js';
import { evaluateHousehold } from '../src/tools/tax-credits-and-benefits-screening/household.js';
import { snapHousehold } from '../src/tools/tax-credits-and-benefits-screening/households-by-program.js';
import { JURISDICTIONS } from '../src/tools/tax-credits-and-benefits-screening/jurisdictions.js';
import { SAMPLE_HOUSEHOLD } from '../src/tools/tax-credits-and-benefits-screening/sample-family.js';

const { snapNotLikely, snapScreen } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');

const child = (age, extra) => ({
  relationship: 'child', age, monthsInHome: 12, number: 'ssn_work', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, ...extra,
});
/** The sample family: a single parent, 34, with a 4-year-old and a 7-year-old whose school serves meals, $22,200 in wages. */
const roster = { maritalStatus: 'single', taxpayer: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people: [child(4), child(7, { inSchoolWithMeals: true })] };
const who = evaluateHousehold(roster);
const input = { ...roster, wagesCents: 2220000, otherIncome: false };
const memberKeys = snapHousehold(roster, who).memberKeys;
const ALL = Object.fromEntries(PROGRAMS.map(({ id }) => [id, true]));
const snapLikely = { likely: true, notLikely: null, benefitCents: 53900, otherIncome: false, expeditedDays: null, memberKeys };
const visit = (overrides) => ({ input, who, jurisdiction: 'PA', county: 'philadelphia', uses: ALL, snap: snapLikely, referralAgency: null, ...overrides });
const row = (summary, id) => summary.rows.find((entry) => entry.id === id);

test('the sample family with every consent: six of seven programs look likely, and TANF does not', () => {
  const summary = crossEnrollment(visit());
  assert.deepEqual(summary.rows.map((entry) => [entry.id, entry.outcome]), [
    ['snap', 'likely'], ['medicaidAndChip', 'likely'], ['wic', 'likely'], ['liheap', 'likely'],
    ['schoolMeals', 'likely'], ['summerEbt', 'likely'], ['tanf', 'not_likely'],
  ]);
  assert.equal(summary.checked, 7);
  assert.equal(summary.likely, 6);
  assert.equal(row(summary, 'snap').answer, 'about $539 a month');
  assert.equal(summaryLead(summary), 'The intake checked 7 of 7 benefits programs: the family may qualify for 6.');
});

test('the SNAP result opens school meals with no application, Summer EBT and WIC, each with its law', () => {
  const summary = crossEnrollment(visit());
  assert.equal(row(summary, 'schoolMeals').nextStep, 'No application once the family gets SNAP: the school district certifies from SNAP records.');
  assert.deepEqual(summary.links.map((link) => [link.id, link.source.label]), [
    ['wic', '7 CFR 246.7(d)(2)(vi)'], ['schoolMeals', '42 U.S.C. 1758(b)(4)'], ['summerEbt', '7 CFR 292.2'],
  ]);
  assert.match(row(summary, 'wic').opensFrom, /^Once they get SNAP, that meets WIC's income test\.$/);
});

test('an adult over the Medicaid limit in DC: the summary and the family\'s plan say where to apply', () => {
  const alone = { maritalStatus: 'single', taxpayer: { age: 40, number: 'ssn_work' }, keepsUpHome: true, people: [] };
  const single = row(crossEnrollment(visit({ input: { ...alone, wagesCents: 2300000, otherIncome: false }, who: evaluateHousehold(alone), jurisdiction: 'DC', county: '' })), 'medicaidAndChip');
  assert.equal(single.outcome, 'cant_tell');
  assert.equal(single.answer, 'income is over the Medicaid limit, but the Healthy DC Plan may cover the one person');
  assert.equal(planStep(single), 'Apply for the Healthy DC Plan at DC Health Link.');
  // $45,000 for 3: the children are under DC's limit and the parent is over it.
  const family = row(crossEnrollment(visit({ input: { ...input, wagesCents: 4500000 }, jurisdiction: 'DC', county: '' })), 'medicaidAndChip');
  assert.equal(family.outcome, 'likely');
  assert.equal(family.answer, '2 of 3 people, and the Healthy DC Plan may cover 1 of 3 people');
  assert.match(family.nextStep, / For an adult over the Medicaid limit: apply for the Healthy DC Plan at DC Health Link\.$/u);
  assert.match(planStep(family), /^Apply at the Medicaid office .* apply for the Healthy DC Plan at DC Health Link\.$/u);
  // The same family elsewhere gets the usual words.
  const elsewhere = row(crossEnrollment(visit({ input: { ...input, wagesCents: 4500000 } })), 'medicaidAndChip');
  assert.equal(elsewhere.answer, '2 of 3 people');
  assert.equal(planStep(elsewhere), 'Apply at the Medicaid office where you live or at HealthCare.gov.');
});

test('a pregnancy over the Medicaid limit: the summary and the family\'s plan name the CHIP program, where to apply and the insurance question', () => {
  const health = (jurisdiction, wagesCents, people = [], taxpayer = { age: 28, number: 'ssn_work', pregnant: true }, referralAgency = null) => {
    const home = { maritalStatus: 'single', taxpayer, keepsUpHome: true, people };
    return row(crossEnrollment(visit({ input: { ...home, wagesCents, otherIncome: false }, who: evaluateHousehold(home), jurisdiction, county: '', referralAgency })), 'medicaidAndChip');
  };
  const alone = health('AL', 4500000);
  assert.equal(alone.outcome, 'likely');
  assert.equal(alone.answer, 'the one person, if they have no comprehensive health coverage');
  assert.equal(alone.nextStep, 'Apply for ALL Babies at the ALL Babies online application, or the paper application to ALL Kids. The application asks about other health insurance. Ask the agency how immigration status counts, since sources disagree.');
  assert.equal(planStep(alone), 'Apply for ALL Babies at the ALL Babies online application, or the paper application to ALL Kids. Say what other health insurance you have. Ask the agency how immigration status counts, since sources disagree.');
  // $57,000 is under California's $57,562 for the 7-year-old, who counts 2 people, so the family also applies for Medicaid.
  const family = health('CA', 5700000, [child(7)]);
  assert.equal(family.outcome, 'likely');
  assert.match(family.nextStep, /^The household applies with the Medicaid agency/u);
  // Rhode Island covers a pregnancy with or without other insurance, so nothing turns on it.
  const rhodeIsland = health('RI', 4500000);
  assert.equal(rhodeIsland.answer, 'the one person');
  assert.equal(planStep(rhodeIsland), 'Apply for RIte Care for pregnant people at HealthSource RI.');
  // A signed referral stays in the next step.
  assert.match(health('VA', 4000000, [], undefined, 'the Example Food Bank').nextStep, /^Referral ready for the Example Food Bank, .* For the pregnancy: apply for FAMIS MOMS at Cover Virginia\. The application asks about other health insurance\.$/u);
  // A pregnant minor in Nebraska: the parents' income is over the limit and does not count.
  const nebraska = health('NE', 9000000, [child(16, { pregnant: true })], { age: 45, number: 'ssn_work' });
  assert.equal(nebraska.outcome, 'cant_tell');
  assert.equal(nebraska.answer, "the family's income is over the Medicaid limit, but 599 CHIP may cover 1 of 2 people");
  assert.equal(planStep(nebraska), 'Apply for 599 CHIP at iServe Nebraska. Say what other health insurance you have.');
});

test('over the Medicaid limit with the status question open, the family is sent to the program that may cover the pregnancy, not to Medicaid first', () => {
  const health = (jurisdiction, wagesCents, people = []) => {
    const home = { maritalStatus: 'single', taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, keepsUpHome: true, statusAtFiling: 'not_sure', people };
    return row(crossEnrollment(visit({ input: { ...home, wagesCents, otherIncome: false }, who: evaluateHousehold(home), jurisdiction, county: '' })), 'medicaidAndChip');
  };
  const california = health('CA', 6000000);
  assert.equal(california.outcome, 'cant_tell');
  assert.equal(california.answer, "the family's income is over the Medicaid limit, but the Medi-Cal Access Program may cover the one person");
  assert.equal(planStep(california), 'Apply for the Medi-Cal Access Program at Covered California. Say what other health insurance you have.');
  // Under the limit, status is what Medicaid turns on, so the Medicaid office comes first.
  assert.match(health('CA', 3000000).answer, /^Medicaid turns on immigration status/u);
  assert.match(planStep(health('CA', 3000000)), /^Apply at the Medicaid office/u);
  // Oregon's rule prints no test on other insurance, so the plan does not ask for it.
  assert.doesNotMatch(`${health('OR', 3000000).nextStep} ${planStep(health('OR', 3000000))}`, /insurance/u);
});

test('no result has a full stop in the middle or counts "1 of 1", in any jurisdiction, for a pregnant person or an adult over the limit', () => {
  const families = [
    { people: [], taxpayer: { age: 28, number: 'ssn_work', pregnant: true } },
    { people: [child(7)], taxpayer: { age: 28, number: 'ssn_work', pregnant: true } },
    { people: [child(1), child(7)], taxpayer: { age: 34, number: 'ssn_work' } },
    { people: [], taxpayer: { age: 45, number: 'ssn_work' } },
  ];
  const seen = new Set();
  for (const { code } of JURISDICTIONS) for (const family of families) for (const wagesCents of [2000000, 3000000, 4450000, 6000000, 8000000]) for (const statusAtFiling of ['yes', 'not_sure', 'no']) {
    const home = { maritalStatus: 'single', keepsUpHome: true, statusAtFiling, ...family };
    const summary = crossEnrollment(visit({ input: { ...home, wagesCents, otherIncome: false }, who: evaluateHousehold(home), jurisdiction: code, county: '' }));
    for (const { id, answer, outcome } of summary.rows) {
      assert.doesNotMatch(answer, /[a-z]\. [A-Z]|\.$/u, `${code} ${id}: ${answer}`);
      assert.doesNotMatch(answer, /\b(\d+) of (the )?\1\b/u, `${code} ${id}: ${answer}`);
      if (id === 'medicaidAndChip') seen.add(`${outcome}: ${answer}`);
    }
  }
  // Each way the Medicaid and CHIP answer can read, once.
  for (const words of [
    'likely: the one person', 'likely: both people', 'likely: the one person, if they have no other health insurance of any kind',
    'cant_tell: Medicaid turns on immigration status, and Moms & Babies may cover the one person',
    'likely: 1 of 2 people, and Moms & Babies may cover the pregnancy',
    'cant_tell: income is over the Medicaid limit, but MinnesotaCare may cover the one person',
  ]) assert.ok(seen.has(words), `${words}\n${[...seen].filter((each) => each.startsWith(words.slice(0, 14))).slice(0, 12).join('\n')}`);
});

test('without the SNAP consent, no program is opened through SNAP', () => {
  const summary = crossEnrollment(visit({ uses: { ...ALL, snap: false } }));
  assert.equal(row(summary, 'snap').outcome, 'not_consented');
  assert.equal(summary.links.some((link) => /SNAP/.test(link.words)), false);
  assert.equal(row(summary, 'schoolMeals').nextStep, 'The family fills out the school meals application.');
  // Medicaid still meets WIC's income test, and the school meals certification still enrolls the child in Summer EBT.
  assert.deepEqual(summary.links.map((link) => link.words), [
    "Once they get Medicaid, that meets WIC's income test.", 'Once the school certifies the child for free or reduced price meals, the child is enrolled with no application.',
  ]);
});

test('no consent to use: nothing is checked, and the lead says so', () => {
  const summary = crossEnrollment(visit({ uses: null }));
  assert.equal(summary.checked, 0);
  assert.ok(summary.rows.every((entry) => entry.outcome === 'not_consented'));
  assert.equal(summaryLead(summary), 'No benefits checks ran because the taxpayer did not consent to the site using return information for them. The tax return still goes ahead.');
});

test('no State in the intake: SNAP still runs on federal figures, and the State programs wait for the place', () => {
  const summary = crossEnrollment(visit({ jurisdiction: '' }));
  assert.equal(row(summary, 'snap').outcome, 'likely');
  assert.ok(summary.rows.filter((entry) => entry.id !== 'snap').every((entry) => entry.outcome === 'needs_place'));
});

test('other income: the SNAP amount is on wages alone and counts as can\'t tell', () => {
  const summary = crossEnrollment(visit({ input: { ...input, otherIncome: true }, snap: { ...snapLikely, otherIncome: true } }));
  assert.equal(row(summary, 'snap').outcome, 'cant_tell');
  assert.equal(row(summary, 'snap').answer, 'on wages alone, about $539 a month');
});

test('a signed consent to disclose makes the referral the next step for SNAP and Medicaid', () => {
  const agency = 'the Pennsylvania agency that runs SNAP, Medicaid and TANF';
  const summary = crossEnrollment(visit({ referralAgency: agency }));
  assert.equal(row(summary, 'snap').nextStep, `Referral ready for ${agency}, on the signed consent to disclose.`);
  assert.equal(row(summary, 'medicaidAndChip').nextStep, `Referral ready for ${agency}, on the signed consent to disclose.`);
});

test('the family\'s plan tells the family what to do for each program, with no application where SNAP or the school does the work', () => {
  const plan = Object.fromEntries(crossEnrollment(visit({ referralAgency: 'the agency' })).rows.map((entry) => [entry.id, planStep(entry)]));
  assert.equal(plan.snap, 'Apply at the SNAP office where you live.');
  assert.equal(plan.schoolMeals, 'Once you get SNAP, your child gets free school meals. You do not need to apply.');
  assert.match(plan.summerEbt, /your child is signed up once you get SNAP/);
  assert.ok(Object.values(plan).every((words) => !/consent|referral|the family|the household/i.test(words)));
  const noSnap = crossEnrollment(visit({ uses: { ...ALL, snap: false } }));
  assert.equal(planStep(row(noSnap, 'schoolMeals')), "Fill out the school meals form from your child's school.");
});

test('when SNAP is not likely, the summary gives the SNAP check\'s own reason and next step', () => {
  const at = (extra) => {
    const snap = snapScreen({ ...SAMPLE_HOUSEHOLD, ...extra });
    return row(crossEnrollment(visit({ snap: { ...snapLikely, likely: snap.eligible, notLikely: snapNotLikely(snap), benefitCents: snap.benefitCents } })), 'snap');
  };
  const over = at({ wagesCents: 6000000 });
  assert.deepEqual([over.outcome, over.answer, over.nextStep], ['not_likely', 'wages are over Pennsylvania\'s SNAP limit', 'The SNAP agency decides.']);
  assert.equal(at({ wagesCents: 4500000 }).answer, 'income after costs is too high for a SNAP amount');
  assert.equal(at({ jurisdiction: 'KS', liquidResourcesCents: 500000 }).answer, 'cash and bank accounts are over the SNAP limit');
  const unplaced = at({ wagesCents: 4500000, jurisdiction: '' });
  assert.match(unplaced.answer, /federal SNAP limit, but many jurisdictions use a higher one/);
  assert.match(unplaced.nextStep, /^Apply anyway/);
});

test('where the rules hold no TANF income limit, TANF is not checked, and the lead does not count it as can\'t tell', () => {
  // The rules hold a test for the 50 States and DC. Guam is not among the places the intake offers, so it stands in for a place with none.
  const summary = crossEnrollment(visit({ jurisdiction: 'GU', county: '', uses: { snap: true, tanf: true } }));
  assert.equal(row(summary, 'tanf').outcome, 'not_held');
  assert.equal(summary.checked, 1);
  assert.equal(summary.cantTell, 0);
  assert.equal(summaryLead(summary), 'The intake checked 1 of 7 benefits programs: the family may qualify for 1.');
});

test('TANF reads the rent and where in New York the family lives', () => {
  const at = (extra) => row(crossEnrollment(visit({ input: { ...input, wagesCents: 900 * 12 * 100, ...extra }, jurisdiction: 'NY', county: '' })), 'tanf').outcome;
  // New York City counts rent to $400 for 3: $389 + $400 + $150 off pay, so pay under $939 passes, and with no rent pay under $539.
  assert.equal(at({ rentCents: 100000, newYorkArea: 'new-york-city' }), 'likely');
  assert.equal(at({ rentCents: 0, newYorkArea: 'new-york-city' }), 'not_likely');
  assert.equal(at({ rentCents: 100000, newYorkArea: 'rest-of-state' }), 'cant_tell');
});

test('a consent signed only for checks that cannot run says so, and never says no consent was signed', () => {
  const onlyWic = Object.fromEntries(PROGRAMS.map(({ id }) => [id, id === 'wic']));
  const summary = crossEnrollment(visit({ jurisdiction: '', uses: onlyWic }));
  assert.equal(row(summary, 'wic').outcome, 'needs_place');
  assert.equal(summary.checked, 0);
  assert.equal(summary.consented, 1);
  assert.equal(summaryLead(summary), 'The taxpayer signed a consent to use, but none of the selected checks could run. Each row explains why.');
  const onlyTanf = crossEnrollment(visit({ jurisdiction: 'GU', county: '', uses: Object.fromEntries(PROGRAMS.map(({ id }) => [id, id === 'tanf'])) }));
  assert.equal(summaryLead(onlyTanf), 'The taxpayer signed a consent to use, but none of the selected checks could run. Each row explains why.');
});

test('a member who may be an ineligible non-citizen: SNAP can\'t tell, and no other program counts SNAP (7 CFR 273.4, 273.11(c))', () => {
  const summary = crossEnrollment(visit({ snap: { ...snapLikely, noncitizen: true } }));
  assert.equal(row(summary, 'snap').outcome, 'cant_tell');
  assert.match(row(summary, 'snap').answer, /may not be an eligible non-citizen/u);
  assert.equal(summary.links.some((link) => /SNAP/u.test(link.opens ?? '') && link.id === 'schoolMeals'), false);
  assert.doesNotMatch(row(summary, 'schoolMeals').nextStep, /SNAP records/u);
});
