// Screens each child for free or reduced price school meals and for Summer EBT. Each decision and figure comes from a
// rule copied from Nash0984/benefit-and-tax-rules, run by the copied engine: school meals from
// free-and-reduced-price-meals.eligibility, .categorically-eligible and .direct-certification (7 CFR 245.2, 245.3 and
// 245.6) with the July 2026 to June 2027 income guidelines; Summer EBT from summer-ebt.eligible-child,
// summer-ebt.streamlined-certification, summer-ebt.jurisdiction-takes-part and summer-ebt.summer-benefit-per-child
// (7 CFR 292). This file only turns the roster into each rule's facts and reads the answers. The rules sit in
// school-meals-and-summer-ebt-rules.json, which loads only with this file.
//
// A fact the intake does not know is run both ways, and when the answers differ the result is "can't tell" with the
// reason: income other than wages (run again with more income than any limit), and whether a child of 5 to 18 is of
// compulsory school age in their State. Without consent to the SNAP check, no one is taken to get SNAP, and the reason
// says when SNAP would change the answer. tests/tools-school-meals-summer-ebt-tanf-and-state-eitc.test.mjs checks it.
import { SCHOOL_MEALS_AND_SUMMER_EBT_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { withPlainCitations } from './citations.js';
import { BENEFIT_RULES_DAY, SCHOOL_QUESTIONS_UNDER_AGE, homeOf, isTaxUnitAdult } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';

const BOOK = new RuleBook(SCHOOL_MEALS_AND_SUMMER_EBT_RULES);
const MONTHS_PER_YEAR = 12;
/**
 * The Summer EBT benefit FNS has published last is for summer 2026 (91 FR 21396); the summer 2027 amounts were not out
 * when the rule was read, so the screen shows the 2026 amount, read on a day of 2026.
 */
export const SUMMER_BENEFIT_YEAR = 2026;
const SUMMER_BENEFIT_DAY = `${SUMMER_BENEFIT_YEAR}-07-01`;
/** The summer the eligibility rules read on BENEFIT_RULES_DAY cover: the one after the 2026/2027 school year. */
export const SUMMER_EBT_SUMMER = 2027;
/**
 * The youngest and oldest compulsory school ages among the States. Whether a child is "school aged" for Summer EBT
 * follows the law of their own State (7 CFR 292.2), which no rule holds, so for a child between these ages who is not
 * in a school that serves meals the screen tries both answers.
 */
const YOUNGEST_SCHOOL_AGE = 5;
const OLDEST_SCHOOL_AGE = 18;
/** More income a month than any guideline reaches: when the answer with it differs, the family's income decides. */
const ANY_INCOME_CENTS = 100_000_000;
/** Summer EBT benefit areas the rule reads; Alaska has three, and the notice does not say which places are in each. */
const ALASKA_AREAS = ['alaska-urban', 'alaska-rural-1', 'alaska-rural-2'];

const explain = (id, day = BENEFIT_RULES_DAY) => withPlainCitations(BOOK.explain(id, day));
const value = (id, facts, day = BENEFIT_RULES_DAY) => BOOK.value(id, facts, day);
const lineRule = (id, day) => { const explained = explain(id, day); return { id, title: explained.title, versionFrom: explained.inForceFrom }; };
const line = (label, cents, id, day) => ({ label, cents, sources: explain(id, day).sources, rule: lineRule(id, day) });

const placeFacts = (code) => ({ lives_in_alaska: code === 'AK', lives_in_hawaii: code === 'HI' });

/** The statuses that make a child categorically eligible, as the rules name them, with the intake's words. */
const STATUSES = [
  { field: 'fosterChild', fact: 'child_is_foster_child', words: 'a foster child' },
  { field: 'homelessChild', fact: 'child_is_homeless_child', words: 'a homeless child' },
  { field: 'migrantChild', fact: 'child_is_migrant_child', words: 'a migrant child' },
  { field: 'runawayChild', fact: 'child_is_runaway_child', words: 'in a runaway and homeless youth program' },
  { field: 'headStart', fact: 'child_is_head_start_child', words: 'in Head Start' },
];
const statusFacts = (member) => Object.fromEntries(STATUSES.map((status) => [status.fact, Boolean(member[status.field])]));
const statusWords = (member) => STATUSES.filter((status) => member[status.field]).map((status) => status.words);

/** The programs the intake does not ask about: no one is known to get FDPIR, TANF, Medicaid or another approved program. */
const NOT_ASKED = {
  household_member_receives_fdpir: false,
  household_member_receives_tanf_assistance: false,
  household_member_receives_medicaid: false,
  summer_ebt_agency_approved_to_use_medicaid: false,
  household_member_receives_another_means_tested_program_approved_by_the_secretary: false,
};

/** The answers a rule gives with each value a fact the intake may not know can take: both when it is null. */
function answers(id, base, unknowns) {
  let combos = [base];
  for (const [fact, known] of Object.entries(unknowns)) combos = combos.flatMap((facts) => (known === null ? [true, false] : [known]).map((choice) => ({ ...facts, [fact]: choice })));
  return new Set(combos.map((facts) => value(id, facts)));
}
const only = (set) => (set.size === 1 ? [...set][0] : null);

/** What the family and the place give every child's facts. */
function familyOf(input, evaluation, jurisdictionCode) {
  const code = jurisdictionCode.toUpperCase();
  const { home, incomeNotKnown } = homeOf(input, evaluation, 'family');
  const monthlyIncomeCents = Math.round(input.wagesCents / MONTHS_PER_YEAR);
  return {
    code,
    jurisdiction: JURISDICTIONS.find((entry) => entry.code === code) ?? { code, name: code },
    home,
    incomeNotKnown,
    monthlyIncomeCents,
    facts: { household_size: home.length, gross_monthly_income: monthlyIncomeCents, ...placeFacts(code), ...NOT_ASKED },
  };
}

/** Whether the family gets SNAP, as far as the screen knows: null when the taxpayer did not consent to the SNAP check. */
const snapFor = (member, snapKeys) => (snapKeys === null ? null : snapKeys.includes(member.key));
const children = (home) => home.filter((member) => !isTaxUnitAdult(member) && member.age < SCHOOL_QUESTIONS_UNDER_AGE);

const NOT_CONSENTED_SNAP = 'A child whose family gets SNAP gets free meals whatever the income; the taxpayer did not consent to the SNAP check, so that is not known.';

/**
 * The school meals result for one child: free, reduced-price, not-income-eligible or cant_tell, with the reason and
 * how the child is certified. `snapKeys` holds who is in a SNAP household the SNAP check found likely, or null when the
 * taxpayer did not consent to that check; the answer is then worked as if no one gets SNAP, and the reason says so.
 */
function mealsFor(member, family, snapKeys) {
  const snap = snapFor(member, snapKeys);
  const facts = { ...family.facts, ...statusFacts(member), household_member_receives_snap: snap === true };
  const onWages = value('free-and-reduced-price-meals.eligibility', facts);
  const onAnyIncome = value('free-and-reduced-price-meals.eligibility', { ...facts, gross_monthly_income: ANY_INCOME_CENTS });
  const categorical = value('free-and-reduced-price-meals.categorically-eligible', facts) === true;
  const size = family.home.length;

  let result = onWages;
  let reason;
  if (categorical && snap === true) reason = 'The family may get SNAP, which the SNAP check found likely; once it does, the child gets free meals whatever the income.';
  else if (categorical) reason = `The child is ${statusWords(member).join(' and ')}, so they get free meals whatever the family's income.`;
  else if (onWages !== onAnyIncome && family.incomeNotKnown) {
    result = 'cant_tell';
    reason = `Wages alone are within the ${onWages === 'free' ? 'free' : 'reduced price'} meals limit for a family of ${size}. ${family.incomeNotKnown}`;
  } else if (onWages === 'free') reason = `Family income is at or under the free meals limit for a family of ${size}.`;
  else if (onWages === 'reduced-price') reason = `Family income is over the free meals limit and at or under the reduced price limit for a family of ${size}.`;
  else reason = `${family.incomeNotKnown ? 'Wages alone are' : 'Family income is'} over the reduced price limit for a family of ${size}, so the child pays full price.`;
  if (result !== 'free' && snap === null && value('free-and-reduced-price-meals.eligibility', { ...facts, household_member_receives_snap: true }) === 'free') reason += ` ${NOT_CONSENTED_SNAP}`;

  return { result, reason, certification: value('free-and-reduced-price-meals.direct-certification', facts) };
}

/** Free or reduced price school meals for each child the intake says goes to a school that serves them. */
export function schoolMeals(input, evaluation, jurisdictionCode, known) {
  const family = familyOf(input, evaluation, jurisdictionCode);
  const guidelineFacts = { household_size: family.home.length, ...placeFacts(family.code) };
  const freeCents = value('free-and-reduced-price-meals.free-meals-income-eligibility-guideline-for-household-size.monthly', guidelineFacts);
  const reducedCents = value('free-and-reduced-price-meals.reduced-price-meals-income-eligibility-guideline-for-household-size.monthly', guidelineFacts);
  const people = children(family.home).filter((member) => member.inSchoolWithMeals).map((member) => ({
    key: member.key, label: member.label, age: member.age, ...mealsFor(member, family, known.snapKeys),
  }));
  return {
    jurisdiction: family.jurisdiction,
    familySize: family.home.length,
    family: family.home.map((member) => member.label),
    monthlyIncomeCents: family.incomeNotKnown ? null : family.monthlyIncomeCents,
    incomeNotKnown: family.incomeNotKnown,
    people,
    lines: [
      ...(family.incomeNotKnown ? [] : [{ label: 'Family income a month: wages divided by 12', cents: family.monthlyIncomeCents, sources: [], entered: true }]),
      line(`Free meals limit a month for a family of ${family.home.length}`, freeCents, 'free-and-reduced-price-meals.free-meals-income-eligibility-guideline-for-household-size.monthly'),
      line(`Reduced price meals limit a month for a family of ${family.home.length}`, reducedCents, 'free-and-reduced-price-meals.reduced-price-meals-income-eligibility-guideline-for-household-size.monthly'),
    ],
    rules: [
      'free-and-reduced-price-meals.eligibility', 'free-and-reduced-price-meals.categorically-eligible', 'free-and-reduced-price-meals.direct-certification',
      'free-and-reduced-price-meals.free-meals-income-eligibility-guideline-for-household-size.monthly',
      'free-and-reduced-price-meals.reduced-price-meals-income-eligibility-guideline-for-household-size.monthly',
    ].map((id) => explain(id)),
  };
}

/** The Summer EBT benefit area for a jurisdiction, or null for Alaska, whose three areas the notice does not map. */
const benefitArea = (code) => {
  if (code === 'AK') return null;
  return code === 'HI' ? 'hawaii' : 'contiguous';
};

/** Whether a child is of compulsory school age: false outside every State's range, unknown (null) inside it. */
const schoolAged = (member) => (member.age < YOUNGEST_SCHOOL_AGE || member.age > OLDEST_SCHOOL_AGE ? false : null);

/** Summer EBT for each child in a school that serves meals or of an age some State's compulsory school age covers. */
export function summerEbt(input, evaluation, jurisdictionCode, known) {
  const family = familyOf(input, evaluation, jurisdictionCode);
  const area = benefitArea(family.code);
  const benefits = (area ? [area] : ALASKA_AREAS).map((entry) => value('summer-ebt.summer-benefit-per-child', { summer_ebt_benefit_area: entry }, SUMMER_BENEFIT_DAY));
  const candidates = children(family.home).filter((member) => member.inSchoolWithMeals || schoolAged(member) === null);
  const people = candidates.map((member) => {
    const snap = snapFor(member, known.snapKeys);
    const meals = member.inSchoolWithMeals ? mealsFor(member, family, known.snapKeys) : null;
    const facts = {
      ...family.facts, ...statusFacts(member), household_member_receives_snap: snap === true,
      child_enrolled_in_nslp_or_sbp_participating_school: member.inSchoolWithMeals,
    };
    const ageUnknown = { child_is_school_aged: schoolAged(member) };
    const onWages = answers('summer-ebt.eligible-child', facts, ageUnknown);
    const onAnyIncome = answers('summer-ebt.eligible-child', { ...facts, gross_monthly_income: ANY_INCOME_CENTS }, ageUnknown);
    const eligible = only(onWages);
    const categorical = value('summer-ebt.categorically-eligible', facts) === true;
    const certified = meals !== null && (meals.result === 'free' || meals.result === 'reduced-price');
    const streamlined = only(answers('summer-ebt.streamlined-certification', {
      ...facts, child_certified_for_free_or_reduced_price_meals: certified,
      summer_ebt_agency_has_state_level_fdpir_data: false, summer_ebt_agency_has_state_level_tanf_data: false, summer_ebt_agency_has_state_level_data_for_the_childs_program: false,
    }, ageUnknown)) === true;

    let result; let reason;
    if (eligible === null) {
      result = 'cant_tell';
      reason = `The child could get Summer EBT without going to a school that serves meals only if a child of ${member.age} is of compulsory school age in ${family.jurisdiction.name}, which the screen does not hold.`;
    } else if (onAnyIncome.size > 1 || only(onAnyIncome) !== eligible) {
      if (family.incomeNotKnown) { result = 'cant_tell'; reason = `Wages alone ${eligible ? 'are within' : 'are over'} the reduced price meals limit. ${family.incomeNotKnown}`; }
      else if (eligible) { result = 'eligible'; reason = 'The child goes to a school that serves school meals, and family income is within the reduced price meals limit.'; }
      else { result = 'not_likely'; reason = 'Family income is over the reduced price meals limit, and no one in the family is known to get SNAP.'; }
    } else if (eligible && categorical && snap === true) {
      result = 'eligible'; reason = 'The family may get SNAP, which the SNAP check found likely; once it does, the child is eligible whatever the income.';
    } else if (eligible) {
      result = 'eligible'; reason = `The child is ${statusWords(member).join(' and ')}, so they are eligible whatever the family's income.`;
    } else {
      result = 'not_likely';
      const why = member.inSchoolWithMeals
        ? `${family.incomeNotKnown ? 'Wages alone are' : 'Family income is'} over the reduced price meals limit`
        : 'The child does not go to a school that serves school meals';
      reason = `${why}, and no one in the family is known to get SNAP.`;
    }
    const withSnap = answers('summer-ebt.eligible-child', { ...facts, household_member_receives_snap: true }, ageUnknown);
    if (result !== 'eligible' && snap === null && withSnap.has(true)) {
      reason += ' A school-aged child whose family gets SNAP is eligible whatever the income; the taxpayer did not consent to the SNAP check, so that is not known.';
    }
    const howEnrolled = streamlined
      ? `Enrolled with no application${snap === true ? ' once the family gets SNAP' : ' once the school certifies the child for free or reduced price meals'}.`
      : 'The family applies to the Summer EBT agency.';
    return { key: member.key, label: member.label, age: member.age, result, reason, streamlined, howEnrolled: result === 'not_likely' ? '' : howEnrolled };
  });

  return {
    jurisdiction: family.jurisdiction,
    summer: SUMMER_EBT_SUMMER,
    familySize: family.home.length,
    family: family.home.map((member) => member.label),
    incomeNotKnown: family.incomeNotKnown,
    people,
    benefit: { year: SUMMER_BENEFIT_YEAR, lowCents: Math.min(...benefits), highCents: Math.max(...benefits) },
    takesPart: explain('summer-ebt.jurisdiction-takes-part'),
    lines: [
      line(
        area ? `Summer EBT for each child, summer ${SUMMER_BENEFIT_YEAR}` : `Summer EBT for each child in urban Alaska, summer ${SUMMER_BENEFIT_YEAR}`,
        benefits[0], 'summer-ebt.summer-benefit-per-child', SUMMER_BENEFIT_DAY,
      ),
    ],
    rules: [
      explain('summer-ebt.eligible-child'), explain('summer-ebt.categorically-eligible'), explain('summer-ebt.streamlined-certification'),
      explain('summer-ebt.jurisdiction-takes-part'), explain('summer-ebt.summer-benefit-per-child', SUMMER_BENEFIT_DAY),
    ],
  };
}
