import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  checkMedicaidCommunityEngagement,
  checkMedicaidCommunityEngagementRules,
} from '../src/calculation/checkMedicaidCommunityEngagement.js';

const rules = checkMedicaidCommunityEngagementRules(JSON.parse(readFileSync(
  new URL('../rules/medicaid/medicaid-community-engagement-pl119-21.json', import.meta.url), 'utf8')));

// One fully known month of facts; each test changes only what it is about.
const month = (value, overrides = {}) => ({
  month: value,
  workHours: 0,
  communityServiceHours: 0,
  workProgramHours: 0,
  educationHours: 0,
  halfTimeEducation: false,
  monthlyIncomeCents: 0,
  hardships: [],
  ...overrides,
});
const applicant = (overrides = {}) => ({
  jurisdiction: 'MD',
  checkType: 'applicant',
  applicationMonth: '2027-02',
  age: 30,
  exclusions: [],
  deemed: [],
  releasedFromPublicInstitutionOn: null,
  seasonalWorker: false,
  sixMonthAverageIncomeCents: null,
  months: [month('2026-11'), month('2026-12'), month('2027-01')],
  ...overrides,
});

test('the rule file passes its validator and every rule names its citation', () => {
  for (const item of [...rules.qualifyingActivities, ...rules.specifiedExcludedIndividuals,
    ...rules.mandatoryDeemedCompliance, ...rules.optionalShortTermHardship]) {
    assert.match(item.citation, /CFR|SSA|U\.S\.C\./, `${item.code} needs a citation`);
  }
  assert.equal(rules.incomeTest.monthlyIncomeThresholdCents, rules.incomeTest.federalMinimumWageCents * rules.incomeTest.hoursMultiplier);
});

test('M1: 60 hours and $650 income meets the month through the income test (42 CFR 435.552(a)(6))', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', // 1 look-back month, so only January counts
    months: [month('2027-01', { workHours: 60, monthlyIncomeCents: 65000 })],
  }), rules);
  assert.equal(result.status, 'met');
  assert.equal(result.months[0].status, 'met');
  assert.equal(result.months[0].metBy, 'income');
});

test('$579.99 of income and 79 hours does not meet the month', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE',
    months: [month('2027-01', { workHours: 79, monthlyIncomeCents: 57999 })],
  }), rules);
  assert.equal(result.status, 'not_met');
  assert.equal(result.months[0].hoursShort, 1);
});

test('M2: half-time education with 0 hours meets the month (42 CFR 435.552(a)(4))', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    age: 22,
    jurisdiction: 'NE',
    months: [month('2027-01', { halfTimeEducation: true })],
  }), rules);
  assert.equal(result.status, 'met');
  assert.equal(result.months[0].metBy, 'half_time_education');
});

test('combination of work, service, program and education hours totaling 80 meets the month', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE',
    months: [month('2027-01', { workHours: 30, communityServiceHours: 20, workProgramHours: 10, educationHours: 20 })],
  }), rules);
  assert.equal(result.status, 'met');
  assert.equal(result.months[0].metBy, 'combination');
});

test('M3: Nebraska started May 1, 2026, so an August 2026 applicant is checked', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', applicationMonth: '2026-08', months: [month('2026-07')],
  }), rules);
  assert.equal(result.status, 'not_met');
  assert.equal(result.startDate, '2026-05-01');
});

test('Montana started July 1, 2026; Maryland uses the January 1, 2027 default', () => {
  const montana = checkMedicaidCommunityEngagement(applicant({ jurisdiction: 'MT', applicationMonth: '2026-06', months: [] }), rules);
  assert.equal(montana.status, 'not_in_effect');
  assert.equal(montana.startDate, '2026-07-01');
  // Maryland has no recorded start date, so before the January 1, 2027 latest start the answer is unknown:
  // a jurisdiction may start earlier (42 CFR 435.559(b)).
  const maryland = checkMedicaidCommunityEngagement(applicant({ applicationMonth: '2026-12', months: [] }), rules);
  assert.equal(maryland.status, 'unknown');
  assert.equal(maryland.startDate, '2027-01-01');
});

test('M4: a 24-year-old former foster youth is a specified excluded individual (42 CFR 435.554(c)(1))', () => {
  const result = checkMedicaidCommunityEngagement(applicant({ age: 24, exclusions: [{ code: 'former_foster_youth' }] }), rules);
  assert.equal(result.status, 'excluded');
  assert.match(result.reasons[0].citation, /435\.554\(c\)\(1\)/);
});

test('M5: age 64 with 40 hours a month is subject and short', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    age: 64, jurisdiction: 'NE', months: [month('2027-01', { workHours: 40 })],
  }), rules);
  assert.equal(result.status, 'not_met');
  assert.equal(result.months[0].hoursShort, 40);
});

test('M6: age 65 is not an applicable individual; age 18 is deemed to meet it', () => {
  assert.equal(checkMedicaidCommunityEngagement(applicant({ age: 65 }), rules).status, 'not_applicable');
  assert.equal(checkMedicaidCommunityEngagement(applicant({ age: 18 }), rules).status, 'deemed_met');
});

test('M7: medically frail needs only one of the five categories after Massachusetts v. Oz', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    exclusions: [{ code: 'medically_frail', category: 'serious_or_complex_medical_condition' }],
  }), rules);
  assert.equal(result.status, 'excluded');
  assert.match(result.reasons[0].citation, /Massachusetts v\. Oz/);
  const noCategory = checkMedicaidCommunityEngagement(applicant({ exclusions: [{ code: 'medically_frail' }] }), rules);
  assert.equal(noCategory.status, 'unknown', 'the category decides the exclusion, so it must be named');
});

test('an unknown age or an unknown hours figure gives unknown, never a guess', () => {
  const unknownAge = checkMedicaidCommunityEngagement(applicant({ age: null, jurisdiction: 'NE', months: [month('2027-01')] }), rules);
  assert.equal(unknownAge.status, 'unknown');
  const unknownHours = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', months: [month('2027-01', { workHours: 50, communityServiceHours: null })],
  }), rules);
  assert.equal(unknownHours.status, 'unknown');
  const knownEnough = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', months: [month('2027-01', { workHours: 90, communityServiceHours: null })],
  }), rules);
  assert.equal(knownEnough.status, 'met', 'a known 90 hours meets the month whatever the missing figure is');
});

test('look-back: Maryland has no recorded applicant look-back, so the result is unknown when 1, 2 and 3 months disagree', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    months: [month('2026-11'), month('2026-12'), month('2027-01', { workHours: 80 })],
  }), rules);
  assert.equal(result.status, 'unknown');
  assert.equal(result.lookBack.applicantMonths, null);
  const allMet = checkMedicaidCommunityEngagement(applicant({
    months: ['2026-11', '2026-12', '2027-01'].map((value) => month(value, { workHours: 80 })),
  }), rules);
  assert.equal(allMet.status, 'met', 'every possible look-back gives the same answer');
});

test('look-back: a missing required month is unknown', () => {
  const result = checkMedicaidCommunityEngagement(applicant({ jurisdiction: 'NE', months: [month('2026-12', { workHours: 80 })] }), rules);
  assert.equal(result.status, 'unknown');
  assert.deepEqual(result.requiredMonths, ['2027-01']);
});

test('renewal: Montana needs 3 months in the period, whether or not consecutive', () => {
  const months = ['2026-08', '2026-09', '2026-10', '2026-11'].map((value, index) => month(value, { workHours: index === 1 ? 10 : 80 }));
  const met = checkMedicaidCommunityEngagement({ ...applicant(), jurisdiction: 'MT', checkType: 'renewal', renewalMonth: '2026-12', applicationMonth: undefined, months }, rules);
  assert.equal(met.status, 'met');
  const shortMonths = months.map((entry, index) => (index < 2 ? { ...entry, workHours: 0 } : entry));
  const short = checkMedicaidCommunityEngagement({ ...applicant(), jurisdiction: 'MT', checkType: 'renewal', renewalMonth: '2026-12', reviewPeriodStart: '2026-08', applicationMonth: undefined,
    months: shortMonths }, rules);
  assert.equal(short.status, 'not_met');
  const noPeriod = checkMedicaidCommunityEngagement({ ...applicant(), jurisdiction: 'MT', checkType: 'renewal', renewalMonth: '2026-12', applicationMonth: undefined, months: shortMonths }, rules);
  assert.equal(noPeriod.status, 'unknown', 'months not listed are unknown, never a failure');
  const empty = checkMedicaidCommunityEngagement({ ...applicant(), jurisdiction: 'NE', checkType: 'renewal', renewalMonth: '2027-04', applicationMonth: undefined, months: [] }, rules);
  assert.equal(empty.status, 'unknown');
});

test('recently released from a public institution is deemed for 3 months (42 CFR 435.553(b))', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', releasedFromPublicInstitutionOn: '2026-10-15', months: [month('2027-01')],
  }), rules);
  assert.equal(result.months[0].status, 'deemed_met');
  const later = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', releasedFromPublicInstitutionOn: '2026-09-30', months: [month('2027-01')],
  }), rules);
  assert.equal(later.months[0].status, 'not_met');
  const stillInside = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', applicationMonth: '2027-04', releasedFromPublicInstitutionOn: '2027-03-20', months: [month('2027-03')],
  }), rules);
  assert.equal(stillInside.months[0].status, 'deemed_met', 'an inmate on the first day of the month is deemed for it');
  const releasedLater = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', applicationMonth: '2027-06', releasedFromPublicInstitutionOn: '2027-05-10', months: [month('2027-01')],
  }), rules);
  assert.equal(releasedLater.months[0].status, 'unknown', 'a release after the month says nothing certain about that month');
});

test('a seasonal worker meets the month through the 6-month average (42 CFR 435.552(a)(7))', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', seasonalWorker: true, sixMonthAverageIncomeCents: 60000, months: [month('2027-01')],
  }), rules);
  assert.equal(result.status, 'met');
  assert.equal(result.months[0].metBy, 'seasonal_income_average');
});

test('an optional hardship counts only where the jurisdiction elected it; unrecorded is unknown', () => {
  const result = checkMedicaidCommunityEngagement(applicant({
    jurisdiction: 'NE', months: [month('2027-01', { hardships: ['disaster_area'] })],
  }), rules);
  assert.equal(result.status, 'unknown');
});

test('hold-harmless through June 30, 2027 is reported, with the unrecorded election shown as unknown', () => {
  const result = checkMedicaidCommunityEngagement(applicant({ jurisdiction: 'NE', months: [month('2027-01')] }), rules);
  assert.equal(result.status, 'not_met');
  assert.equal(result.holdHarmless.through, '2027-06-30');
  assert.equal(result.holdHarmless.elected, null);
  assert.equal(result.holdHarmless.applies, 'unknown');
  const after = checkMedicaidCommunityEngagement(applicant({ jurisdiction: 'NE', applicationMonth: '2027-08', months: [month('2027-07')] }), rules);
  assert.equal(after.holdHarmless.applies, 'no');
});

test('territories are outside the rule and an unknown code is refused', () => {
  assert.equal(checkMedicaidCommunityEngagement(applicant({ jurisdiction: 'PR' }), rules).status, 'not_applicable');
  assert.throws(() => checkMedicaidCommunityEngagement(applicant({ jurisdiction: 'ZZ' }), rules), /jurisdiction/);
  assert.throws(() => checkMedicaidCommunityEngagement(applicant({ jurisdiction: undefined }), rules), /jurisdiction/);
});
