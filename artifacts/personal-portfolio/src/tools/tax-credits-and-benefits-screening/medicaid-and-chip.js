// Screens each person for Medicaid and CHIP: their MAGI household from households-by-program.js, their family size,
// the 2026 HHS poverty guideline for it and the MAGI income standards of the jurisdiction where they live. Every
// eligibility decision is a rule copied from Nash0984/benefit-and-tax-rules and run by the shared engine:
// medicaid.magi.methods-apply-by-age (the age 65 limit), medicaid.dependent-child.fits and medicaid.caretaker-relative.fits,
// one medicaid.coverage-group.<group>.fits or chip.coverage-group.<group>.fits rule for each coverage group,
// medicaid.magi.group-gets-five-point-disregard, medicaid.magi.family-size, medicaid.magi.poverty-guideline-for-family-size
// and medicaid.magi-income-at-or-under-standard, with the figures in medicaid.magi-income-standards.<jurisdiction>. Those
// rules sit in medicaid-and-chip-rules.json, which loads only with this file. This file builds each rule's facts from
// the roster and the jurisdiction's record and reads the answers. What the screen does not ask (immigration status,
// other people's income, and the kind and amount of income other than wages when Part III says someone had it) stays
// here as the screen's own limits. tests/tools-households-by-program.test.mjs checks it.
import RULES from '../benefit-and-tax-rules/rules.json' with { type: 'json' };
import MEDICAID_AND_CHIP_RULES from '../benefit-and-tax-rules/medicaid-and-chip-rules.json' with { type: 'json' };
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { BENEFIT_RULES_DAY, CHILD_RELATIONSHIPS, OTHER_INCOME_NOT_ADDED, inMagiHousehold, isTaxUnitAdult, membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';

const BOOK = new RuleBook([...RULES, ...MEDICAID_AND_CHIP_RULES]);
const STANDARDS_PREFIX = 'medicaid.magi-income-standards.';
const MONTHS_PER_YEAR = 12;
const PERCENT_TIMES_MONTHS = 1200;
const DISREGARD_POINTS = 5;
const EXPECTED_BABIES = 1;
/** The ages of the adult group (19 to 64), for the note on a jurisdiction's Basic Health Program. */
const ADULT_AGES = { from: 19, under: 65 };

/**
 * Each coverage group the screen tests, in the order the results list them: the rule that says whether a person
 * fits it and the field of the jurisdiction's income standards record that holds its standard.
 */
const COVERAGE_GROUPS = [
  { program: 'medicaid', id: 'infants', rule: 'medicaid.coverage-group.infants.fits', standard: 'medicaid_infants_under_1', label: (standards) => `Infants under ${standards.medicaid_infants_under_age}` },
  { program: 'medicaid', id: 'children-1-to-5', rule: 'medicaid.coverage-group.children-1-to-5.fits', standard: 'medicaid_children_1_to_5', label: () => 'Children 1 to 5' },
  { program: 'medicaid', id: 'children-6-to-18', rule: 'medicaid.coverage-group.children-6-to-18.fits', standard: 'medicaid_children_6_to_18', label: () => 'Children 6 to 18' },
  { program: 'medicaid', id: 'young-adults', rule: 'medicaid.coverage-group.young-adults-19-and-20.fits', standard: 'medicaid_young_adults_19_and_20', label: () => 'Young adults 19 and 20' },
  { program: 'medicaid', id: 'pregnant', rule: 'medicaid.coverage-group.pregnant-women.fits', standard: 'medicaid_pregnant_women', label: () => 'Pregnant women' },
  { program: 'medicaid', id: 'parents', rule: 'medicaid.coverage-group.parents-and-caretaker-relatives.fits', standard: 'medicaid_parents_and_caretaker_relatives', label: () => 'Parents and other caretaker relatives' },
  { program: 'medicaid', id: 'adults', rule: 'medicaid.coverage-group.adult-group.fits', standard: 'medicaid_adult_group', label: () => 'The adult group, ages 19 to 64' },
  { program: 'chip', id: 'chip-children', rule: 'chip.coverage-group.children.fits', standard: 'chip_children', label: () => 'Children in CHIP' },
  { program: 'chip', id: 'chip-pregnant', rule: 'chip.coverage-group.pregnant-women.fits', standard: 'chip_pregnant_women', label: () => 'Pregnant women in CHIP' },
];

/**
 * Facts the screen does not ask, with the value it passes for each. The agency checks each one on the application.
 * - x_entitled_to_or_enrolled_in_medicare: false. The screen does not ask about Medicare; under 65 it comes mostly
 *   with disability benefits, which the screen also does not ask.
 * - x_enrolled_in_mandatory_medicaid_group: false, as the adult group rule's notes say for a screen that has not
 *   enrolled anyone.
 * - x_is_caretaker_of_child_without_coverage: false. The screen does not ask whether the children have coverage; it
 *   screens them for Medicaid and CHIP in the same household, and the family applies for them together.
 * - age_is_condition_of_eligibility: true, as the methods-by-age rule's notes say for a screen that tests no group for
 *   people 65 or older.
 */
const NOT_ASKED = {
  x_entitled_to_or_enrolled_in_medicare: false,
  x_enrolled_in_mandatory_medicaid_group: false,
  x_is_caretaker_of_child_without_coverage: false,
  age_is_condition_of_eligibility: true,
};

/**
 * Facts about a child that the screen does not ask, with the value it passes for each.
 * - child_expected_to_finish_school_before_19: true for an 18-year-old the roster marks as a full-time student. The
 *   screen does not ask when they finish.
 * - jurisdiction_counts_18_year_old_students: true. The State plan option is not in the income standards record; the
 *   screen counts such students so it does not miss their parents, and the agency applies its own plan.
 * - jurisdiction_dropped_deprivation_requirement: true, with child_deprived_of_parental_support false. The record does
 *   not say whether the jurisdiction dropped the deprivation requirement and the screen does not ask about the other
 *   parent; the screen treats the requirement as dropped, and the agency applies its own plan.
 * - x_qualifies_as_caretaker_under_jurisdiction_option: false. The record does not say whether the jurisdiction took
 *   paragraph (3) of the caretaker relative definition.
 */
const CHILD_NOT_ASKED = {
  child_expected_to_finish_school_before_19: true,
  jurisdiction_counts_18_year_old_students: true,
  jurisdiction_dropped_deprivation_requirement: true,
  child_deprived_of_parental_support: false,
  x_qualifies_as_caretaker_under_jurisdiction_option: false,
};
/** Stands in for the child when a person lives with no one else, so the parents group rule has every fact it reads. */
const NO_CHILD = { key: 'no-child', relation: 'not_related', livesHere: false, age: 0, student: false };

/** The ids of the copied jurisdiction income standards records, for the test that keeps jurisdictions.js in step. */
export const STANDARDS_IDS = MEDICAID_AND_CHIP_RULES.map((rule) => rule.id).filter((id) => id.startsWith(STANDARDS_PREFIX));
export { JURISDICTIONS };

const explain = (id) => BOOK.explain(id, BENEFIT_RULES_DAY);
const value = (id, facts) => BOOK.value(id, facts, BENEFIT_RULES_DAY);

/**
 * The caretaker relative facts for one adult and one child (42 CFR 435.4). The roster gives each person's relationship
 * to the filer only, so the filer and a spouse are the adults it can place. A child, grandchild, brother, sister,
 * niece or nephew makes the filer a listed relative (paragraph (1)); a great-grandchild would need the jurisdiction's
 * option, which the roster does not tell apart. The spouse of a listed relative is one too (paragraph (2)). The screen
 * does not ask who takes primary responsibility for the child's care: it takes the filer and a spouse, who claim or
 * keep the child, as doing so, and no one else.
 */
function caretakerFacts(adult, child) {
  return {
    ...CHILD_NOT_ASKED,
    x_is_listed_relative_of_child: isTaxUnitAdult(adult) && CHILD_RELATIONSHIPS.has(child.relation),
    child_lives_with_x: adult.livesHere && child.livesHere,
    x_has_primary_responsibility_for_child_care: isTaxUnitAdult(adult),
    child_age: child.age,
    child_is_full_time_secondary_student: child.student,
  };
}

/** Whether an adult is a caretaker relative of any child in the home (rule medicaid.caretaker-relative.fits). */
const isCaretakerRelative = (adult, members) => members.some((child) => child.key !== adult.key
  && value('medicaid.caretaker-relative.fits', caretakerFacts(adult, child)) === true);

/** The groups a person fits, each with its standard, from the coverage group rules and the jurisdiction's record. */
function groupsFor(member, members, standards) {
  const spouseRelation = { self: 'spouse', spouse: 'self' }[member.relation];
  const spouse = spouseRelation ? members.find((other) => other.relation === spouseRelation) : undefined;
  const person = {
    ...NOT_ASKED,
    age: member.age,
    x_is_pregnant: member.pregnant,
    // The roster asks whether a pregnancy ended in the last 6 months (for WIC). That is inside the 12-month postpartum
    // period of section 1902(e)(16) of the Social Security Act; where a jurisdiction kept 60 days, the agency checks the date.
    x_is_in_postpartum_period: member.postpartum && !member.pregnant,
    x_lives_with_spouse_who_is_caretaker_relative: Boolean(spouse?.livesHere && member.livesHere && isCaretakerRelative(spouse, members)),
    medicaid_infants_under_age: standards.medicaid_infants_under_age,
    chip_children_from_age: standards.chip_children_from_age,
    chip_children_under_age: standards.chip_children_under_age,
  };
  const others = members.filter((other) => other.key !== member.key);
  return COVERAGE_GROUPS.filter((group) => {
    // The jurisdiction covers a group when its record gives the group a whole-number standard (CMS lists N/A or No otherwise).
    const facts = { ...person, jurisdiction_covers_group: Number.isInteger(standards[group.standard]) };
    if (group.id !== 'parents') return value(group.rule, facts) === true;
    // The parents group rule reads one child: the person fits it if any child in the home makes it true.
    return (others.length > 0 ? others : [NO_CHILD]).some((child) => value(group.rule, { ...facts, ...caretakerFacts(member, child) }) === true);
  }).map((group) => ({ program: group.program, id: group.id, rule: group.rule, label: group.label(standards), standard: standards[group.standard] }));
}

/**
 * Why Medicaid cannot tell when someone had income other than wages: MAGI counts some kinds and leaves out others
 * (42 CFR 435.603(e)), and the intake asks neither the kind nor the amount.
 */
const OTHER_INCOME_FOR_MAGI = `${OTHER_INCOME_NOT_ADDED} Medicaid counts some kinds, such as Social Security and unemployment, and not others, such as child support and SSI.`;

/** Medicaid and CHIP for each person, with the household, income, standard and rule behind each answer. */
export function medicaidAndChip(input, evaluation, jurisdictionCode) {
  const code = jurisdictionCode.toLowerCase();
  const standardsId = `${STANDARDS_PREFIX}${code}`;
  const standards = value(standardsId, {});
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === jurisdictionCode.toUpperCase());
  const married = input.maritalStatus === 'married';
  const members = membersOf(input, evaluation);
  const place = { lives_in_alaska: code === 'ak', lives_in_hawaii: code === 'hi' };
  const otherIncome = input.otherIncome === true;

  const people = members.map((member) => {
    const household = members.filter((other) => inMagiHousehold(member, other, married));
    const family = {
      household_size: household.length, x_is_pregnant: member.pregnant, x_children_expected_to_deliver: member.pregnant ? EXPECTED_BABIES : 0,
    };
    const familySize = value('medicaid.magi.family-size', family);
    const guidelineCents = value('medicaid.magi.poverty-guideline-for-family-size', { ...family, ...place });
    const unknownIncome = household.filter((other) => !isTaxUnitAdult(other) && !other.claimedByFiler);
    const monthlyIncomeCents = household.some(isTaxUnitAdult) ? Math.round(input.wagesCents / MONTHS_PER_YEAR) : 0;
    const magiMethods = value('medicaid.magi.methods-apply-by-age', { ...NOT_ASKED, age: member.age }) === true;
    const groups = magiMethods ? groupsFor(member, members, standards) : [];
    // The highest standard among the groups the person fits in one program, which the disregard rule compares against.
    const highest = (program) => Math.max(0, ...groups.filter((group) => group.program === program).map((group) => group.standard));
    // Whether wages alone are at or under a group's limit. With other income, a pass on wages alone cannot be told.
    const tested = groups.map((group) => {
      const withDisregard = value('medicaid.magi.group-gets-five-point-disregard', {
        income_standard_percent_fpl: group.standard, highest_income_standard_percent_fpl: highest(group.program),
      }) === true;
      const points = group.standard + (withDisregard ? DISREGARD_POINTS : 0);
      const wagesPass = unknownIncome.length === 0 && value('medicaid.magi-income-at-or-under-standard', {
        household_monthly_magi_cents: monthlyIncomeCents, income_standard_percent_fpl: group.standard,
        group_has_highest_income_standard: withDisregard, ...family, ...place,
      }) === true;
      return {
        ...group, disregard: withDisregard ? DISREGARD_POINTS : 0,
        limitMonthlyCents: Math.floor((points * guidelineCents) / PERCENT_TIMES_MONTHS), wagesPass, pass: wagesPass && !otherIncome,
      };
    });
    const incomeNotKnown = unknownIncome.length > 0 || otherIncome;

    let result; let reason;
    if (!magiMethods) { result = 'cant_tell'; reason = 'Medicaid for people 65 or older uses other income and savings rules, which this screen does not cover.'; }
    else if (!member.citizenOrResident) { result = 'cant_tell'; reason = 'Medicaid and CHIP depend on immigration status, which this screen does not ask.'; }
    else if (unknownIncome.includes(member)) { result = 'cant_tell'; reason = 'This screen asks only the filer\'s wages, not this person\'s own income.'; }
    else if (unknownIncome.length > 0) { result = 'cant_tell'; reason = `Their Medicaid household includes ${unknownIncome.map((other) => other.label).join(' and ')}, whose income this screen does not ask.`; }
    else if (otherIncome && tested.some((group) => group.wagesPass)) { result = 'cant_tell'; reason = `Wages alone are at or under a limit they could use. ${OTHER_INCOME_FOR_MAGI}`; }
    else if (tested.some((group) => group.program === 'medicaid' && group.pass)) { result = 'medicaid'; reason = `Income is at or under the limit for ${tested.find((group) => group.program === 'medicaid' && group.pass).label.toLowerCase()}.`; }
    else if (tested.some((group) => group.program === 'chip' && group.pass)) { result = 'chip'; reason = 'Income is over the Medicaid limits but at or under the CHIP limit.'; }
    else if (tested.length === 0) { result = 'not_likely'; reason = `${jurisdiction.name} has no Medicaid group for adults like them who are not pregnant and not raising a child.`; }
    else { result = 'not_likely'; reason = `${otherIncome ? 'Wages alone are' : 'Income is'} over the limit for every group they could be in.`; }
    if (result === 'not_likely' && standards.basic_health_program_adults_up_to && member.age >= ADULT_AGES.from && member.age < ADULT_AGES.under) {
      reason += ` ${jurisdiction.name} covers adults up to ${standards.basic_health_program_adults_up_to}% of the poverty guideline through its Basic Health Program.`;
    }

    return {
      key: member.key, label: member.label, age: member.age, familySize, household: household.map((other) => other.label),
      monthlyIncomeCents: incomeNotKnown ? null : monthlyIncomeCents, guidelineCents,
      groups: tested.map(({ wagesPass, ...group }) => group), result, reason,
    };
  });

  return {
    jurisdiction, asOf: standards.as_of, people,
    rules: [
      standardsId, 'medicaid.magi-household.member', 'medicaid.magi.family-size', 'medicaid.magi.poverty-guideline-for-family-size',
      'medicaid.magi.methods-apply-by-age', 'medicaid.dependent-child.fits', 'medicaid.caretaker-relative.fits',
      ...COVERAGE_GROUPS.map((group) => group.rule), 'medicaid.magi.group-gets-five-point-disregard', 'medicaid.magi-income-at-or-under-standard',
    ].map(explain),
  };
}
