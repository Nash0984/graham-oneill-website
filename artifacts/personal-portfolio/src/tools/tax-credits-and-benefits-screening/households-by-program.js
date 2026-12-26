// Splits one household roster into the SNAP household (7 CFR 273.1) and each person's Medicaid MAGI household
// (42 CFR 435.603(f)). Each decision comes from a rule copied from Nash0984/benefit-and-tax-rules:
// snap.household.same-household and medicaid.magi-household.member. This file only turns the roster into each
// rule's facts and reads the answers. medicaid-and-chip.js tests each person's income against the Medicaid and CHIP
// standards. tests/tools-households-by-program.test.mjs checks both.
import { RULE_BOOK } from '../benefit-and-tax-rules/rule-book.js';
import { SAMPLE_FAMILY } from './sample-family.js';
import { statusLeftOpen } from './household.js';

/** The day the SNAP and Medicaid rules are read on: the month the sample family files. */
export const BENEFIT_RULES_DAY = SAMPLE_FAMILY.screeningRulesOn;
/** A child under this age is under the parental control of the adults raising them, for the SNAP household (7 CFR 273.1). */
export const DEPENDENT_CHILD_UNDER_AGE = 18;
export const CHILD_RELATIONSHIPS = new Set(['child', 'descendant', 'sibling', 'sibling_descendant']);
/**
 * The intake asks whether a person goes to a school that serves school meals, and the statuses that make a child
 * categorically eligible for free school meals and Summer EBT, of each person under this age, who may still be in school.
 */
export const SCHOOL_QUESTIONS_UNDER_AGE = 21;
/**
 * What a result says when the intake says someone in the household had income other than wages. The intake
 * asks only whether there was any, not how much, so an answer that wages alone would pass cannot be told.
 */
export const OTHER_INCOME_NOT_ADDED = 'Someone in the household had income other than wages, which this screen does not add up.';
/** Days from the day a pregnancy ends to the last of the 60 days of the postpartum period, which begins that day (42 CFR 435.4). */
const POSTPARTUM_DAYS_AFTER_END = 59;
/**
 * The first day a pregnancy can have ended for the 60-day postpartum period to reach the month the rules are read
 * in: the period runs to the last day of the month its 60th day falls in, so it reaches that month when the 60th day
 * is on or after the month's first day. Medicaid and CHIP read it.
 */
export const POSTPARTUM_PERIOD_FROM = (() => {
  const [year, month] = BENEFIT_RULES_DAY.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1 - POSTPARTUM_DAYS_AFTER_END)).toISOString().slice(0, 10);
})();
export const POSTPARTUM_PERIOD_FROM_WORDS = new Date(`${POSTPARTUM_PERIOD_FROM}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });


const explain = (id) => RULE_BOOK.explain(id, BENEFIT_RULES_DAY);
const value = (id, facts) => RULE_BOOK.value(id, facts, BENEFIT_RULES_DAY);

/** Each person in the household, the filer and a spouse first, with what the program rules need to know. */
export function membersOf(input, evaluation) {
  const married = input.maritalStatus === 'married';
  // Breastfeeding is asked for WIC; a pregnancy that ended in the last 6 months for WIC, Medicaid and CHIP, and whether it
  // ended on or after POSTPARTUM_PERIOD_FROM for Medicaid and CHIP.
  const afterBirth = (who) => ({
    breastfeeding: Boolean(who.breastfeeding), postpartum: Boolean(who.postpartum), inPostpartumPeriod: Boolean(who.postpartum && who.inPostpartumPeriod),
  });
  const members = [{ key: 'filer', label: 'The filer', age: input.taxpayer.age, relation: 'self', livesHere: true, student: false,
    pregnant: Boolean(input.taxpayer.pregnant), ...afterBirth(input.taxpayer), claimedByFiler: false, buysFood: true, citizenOrResident: !statusLeftOpen(input) }];
  if (married && input.spouse) {
    members.push({ key: 'spouse', label: 'The spouse', age: input.spouse.age, relation: 'spouse', livesHere: true, student: false,
      pregnant: Boolean(input.spouse.pregnant), ...afterBirth(input.spouse), claimedByFiler: false, buysFood: true, citizenOrResident: !statusLeftOpen(input) });
  }
  input.people.forEach((person, index) => {
    members.push({
      key: `person-${index}`, label: evaluation.people[index]?.label ?? `Person ${index + 1}`, age: person.age, relation: person.relationship,
      livesHere: person.monthsInHome > 0, student: Boolean(person.student), pregnant: Boolean(person.pregnant), ...afterBirth(person),
      claimedByFiler: Boolean(evaluation.people[index]?.dependentChild), buysFood: person.buysFoodTogether !== false,
      citizenOrResident: person.citizenOrResident !== false, ...schoolOf(person),
    });
  });
  return members;
}

export const isTaxUnitAdult = (member) => member.relation === 'self' || member.relation === 'spouse';

/**
 * What the intake says of a child's school and of the statuses that make a child categorically eligible for free
 * school meals and Summer EBT (7 CFR 245.2 and 292.2), for school meals and Summer EBT. Each is false when not asked.
 */
function schoolOf(person) {
  return {
    inSchoolWithMeals: Boolean(person.inSchoolWithMeals), fosterChild: Boolean(person.fosterChild), homelessChild: Boolean(person.homelessChild),
    migrantChild: Boolean(person.migrantChild), runawayChild: Boolean(person.runawayChild), headStart: Boolean(person.headStart),
  };
}

/**
 * Everyone in the home, the people whose own income the intake does not ask (not the taxpayer, a spouse or a dependent
 * the return claims), and why the home's income is not known, or null when wages are all of it. `group` names the
 * program's household in the sentence, such as "family". WIC, LIHEAP, school meals and Summer EBT read it.
 */
export function homeOf(input, evaluation, group) {
  const home = membersOf(input, evaluation).filter((member) => member.livesHere);
  const unasked = home.filter((member) => !isTaxUnitAdult(member) && !member.claimedByFiler);
  const why = [
    unasked.length > 0 ? `The ${group} includes ${unasked.map((other) => other.label).join(' and ')}, whose income this screen does not ask.` : '',
    input.otherIncome === true ? OTHER_INCOME_NOT_ADDED : '',
  ].filter(Boolean).join(' ');
  return { home, incomeNotKnown: why || null };
}

/** How person b is related to person a, as far as the roster says: each person's relationship is to the filer. */
function relation(a, b) {
  const parentOfFilerChild = (adult, other) => isTaxUnitAdult(adult) && other.relation === 'child';
  return {
    spouses: isTaxUnitAdult(a) && isTaxUnitAdult(b) && a.key !== b.key,
    bIsChildOfA: parentOfFilerChild(a, b) || (a.relation === 'parent' && b.relation === 'self'),
    bIsParentOfA: parentOfFilerChild(b, a) || (b.relation === 'parent' && a.relation === 'self'),
    siblings: (a.relation === 'child' && b.relation === 'child') || (a.relation === 'sibling' && b.relation === 'self') || (a.relation === 'self' && b.relation === 'sibling'),
  };
}

/** Whether two people who share the home must be one SNAP household (rule snap.household.same-household). */
function sameSnapHousehold(a, b) {
  const link = relation(a, b);
  const [older, younger] = a.age >= b.age ? [a, b] : [b, a];
  const olderIsParent = older === a ? link.bIsChildOfA : link.bIsParentOfA;
  const relative = younger.relation !== 'not_related';
  return value('snap.household.same-household', {
    living_together: a.livesHere && b.livesHere,
    purchase_prepare_food_together: a.buysFood && b.buysFood,
    spouses: link.spouses,
    older_is_natural_adoptive_or_step_parent: olderIsParent,
    younger_age: younger.age,
    younger_is_foster_child: false,
    younger_under_parental_control_of_older: relative && younger.age < DEPENDENT_CHILD_UNDER_AGE && isTaxUnitAdult(older),
  }) === true;
}

/** The filer's SNAP household: everyone the rule puts with the filer or with someone already in it. */
export function snapHousehold(input, evaluation) {
  const members = membersOf(input, evaluation);
  const inside = [members[0]];
  let grew = true;
  while (grew) {
    grew = false;
    for (const member of members) {
      if (!inside.includes(member) && inside.some((other) => sameSnapHousehold(other, member))) { inside.push(member); grew = true; }
    }
  }
  return {
    size: inside.length,
    members: inside.map((member) => member.label),
    memberKeys: inside.map((member) => member.key),
    outside: members.filter((member) => !inside.includes(member)).map((member) => member.label),
    rule: explain('snap.household.same-household'),
  };
}

/** Whether y is in x's Medicaid MAGI household (rule medicaid.magi-household.member). */
export function inMagiHousehold(x, y, married) {
  const link = relation(x, y);
  const xFiles = isTaxUnitAdult(x);
  const claimer = x.claimedByFiler;
  return value('medicaid.magi-household.member', {
    x_expects_to_file: xFiles,
    x_expects_to_be_claimed: claimer,
    x_is_spouse_or_child_of_claimer: claimer && x.relation === 'child',
    x_claimed_by_one_parent_living_with_both_parents: false,
    x_parents_expect_to_file_jointly: claimer && x.relation === 'child' && married,
    x_claimer_is_non_custodial_parent: false,
    x_age: x.age,
    x_full_time_student: x.student,
    state_elects_age_21_for_full_time_students: false,
    y_is_x: x.key === y.key,
    y_is_spouse_living_with_x: link.spouses,
    x_expects_to_claim_y: xFiles && y.claimedByFiler,
    y_is_x_claimer: claimer && y.relation === 'self',
    x_claimer_expects_to_claim_y: claimer && y.claimedByFiler,
    y_is_spouse_living_with_x_claimer: claimer && y.relation === 'spouse',
    y_lives_with_x: x.livesHere && y.livesHere,
    y_is_child_of_x: link.bIsChildOfA,
    y_is_parent_of_x: link.bIsParentOfA,
    y_is_sibling_of_x: link.siblings,
    y_age: y.age,
    y_full_time_student: y.student,
  }) === true;
}

/** A count of people out of those checked, as it reads in a sentence: "the one person", "both people", "all 3 people" or "2 of 3 people". */
export const someOf = (likely, of, who) => {
  if (likely !== of) return `${likely} of ${of} ${who}`;
  return `${{ 1: 'the one', 2: 'both' }[of] ?? `all ${of}`} ${who}`;
};
export const someOfPeople = (likely, of) => someOf(likely, of, of === 1 ? 'person' : 'people');
