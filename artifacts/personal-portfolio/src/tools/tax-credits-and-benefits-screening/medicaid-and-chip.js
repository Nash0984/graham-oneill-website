// Screens each person for Medicaid and CHIP: their MAGI household from households-by-program.js, their family size,
// the 2026 HHS poverty guideline for it and the MAGI income standards of the jurisdiction where they live. Each decision
// comes from a rule copied from Nash0984/benefit-and-tax-rules: medicaid.magi.family-size,
// medicaid.magi.poverty-guideline-for-family-size and medicaid.magi-income-at-or-under-standard, with the figures in
// medicaid.magi-income-standards.<jurisdiction>. Those rules sit in medicaid-and-chip-rules.json, which loads only
// with this file. tests/tools-households-by-program.test.mjs checks it.
import RULES from '../benefit-and-tax-rules/rules.json' with { type: 'json' };
import MEDICAID_AND_CHIP_RULES from '../benefit-and-tax-rules/medicaid-and-chip-rules.json' with { type: 'json' };
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { BENEFIT_RULES_DAY, CHILD_RELATIONSHIPS, DEPENDENT_CHILD_UNDER_AGE, inMagiHousehold, isTaxUnitAdult, membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';

const BOOK = new RuleBook([...RULES, ...MEDICAID_AND_CHIP_RULES]);
const STANDARDS_PREFIX = 'medicaid.magi-income-standards.';
const MONTHS_PER_YEAR = 12;
const PERCENT_TIMES_MONTHS = 1200;
const DISREGARD_POINTS = 5;
const ADULT_GROUP_FROM_AGE = 19;
const ADULT_GROUP_UNDER_AGE = 65;
const CHILD_UNDER_AGE = 19;
const YOUNG_ADULT_UNDER_AGE = 21;
const CHILDREN_1_TO_5_UNDER_AGE = 6;
const EXPECTED_BABIES = 1;

/** The ids of the copied jurisdiction income standards records, for the test that keeps jurisdictions.js in step. */
export const STANDARDS_IDS = MEDICAID_AND_CHIP_RULES.map((rule) => rule.id).filter((id) => id.startsWith(STANDARDS_PREFIX));
export { JURISDICTIONS };

const explain = (id) => BOOK.explain(id, BENEFIT_RULES_DAY);
const value = (id, facts) => BOOK.value(id, facts, BENEFIT_RULES_DAY);

/** The groups a person could be in and the income standard of each, from the jurisdiction's record. */
function groupsFor(member, isCaretaker, standards) {
  const groups = [];
  const add = (program, id, label, standard) => { if (Number.isInteger(standard)) groups.push({ program, id, label, standard }); };
  const { age } = member;
  if (age < standards.medicaid_infants_under_age) add('medicaid', 'infants', `Infants under ${standards.medicaid_infants_under_age}`, standards.medicaid_infants_under_1);
  else if (age < CHILDREN_1_TO_5_UNDER_AGE) add('medicaid', 'children-1-to-5', 'Children 1 to 5', standards.medicaid_children_1_to_5);
  else if (age < CHILD_UNDER_AGE) add('medicaid', 'children-6-to-18', 'Children 6 to 18', standards.medicaid_children_6_to_18);
  if (age >= CHILD_UNDER_AGE && age < YOUNG_ADULT_UNDER_AGE) add('medicaid', 'young-adults', 'Young adults 19 and 20', standards.medicaid_young_adults_19_and_20);
  if (member.pregnant) add('medicaid', 'pregnant', 'Pregnant women', standards.medicaid_pregnant_women);
  if (isCaretaker) add('medicaid', 'parents', 'Parents and other caretaker relatives', standards.medicaid_parents_and_caretaker_relatives);
  if (age >= ADULT_GROUP_FROM_AGE && age < ADULT_GROUP_UNDER_AGE && !member.pregnant) add('medicaid', 'adults', 'The adult group, ages 19 to 64', standards.medicaid_adult_group);
  if (age >= standards.chip_children_from_age && age < standards.chip_children_under_age) add('chip', 'chip-children', 'Children in CHIP', standards.chip_children);
  if (member.pregnant) add('chip', 'chip-pregnant', 'Pregnant women in CHIP', standards.chip_pregnant_women);
  return groups;
}

/** Medicaid and CHIP for each person, with the household, income, standard and rule behind each answer. */
export function medicaidAndChip(input, evaluation, jurisdictionCode) {
  const code = jurisdictionCode.toLowerCase();
  const standardsId = `${STANDARDS_PREFIX}${code}`;
  const standards = value(standardsId, {});
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === jurisdictionCode.toUpperCase());
  const married = input.maritalStatus === 'married';
  const members = membersOf(input, evaluation);
  const caretakerChild = members.some((member) => member.livesHere && CHILD_RELATIONSHIPS.has(member.relation)
    && (member.age < DEPENDENT_CHILD_UNDER_AGE || (member.age === DEPENDENT_CHILD_UNDER_AGE && member.student)));
  const place = { lives_in_alaska: code === 'ak', lives_in_hawaii: code === 'hi' };

  const people = members.map((member) => {
    const household = members.filter((other) => inMagiHousehold(member, other, married));
    const family = {
      household_size: household.length, x_is_pregnant: member.pregnant, x_children_expected_to_deliver: member.pregnant ? EXPECTED_BABIES : 0,
    };
    const familySize = value('medicaid.magi.family-size', family);
    const guidelineCents = value('medicaid.magi.poverty-guideline-for-family-size', { ...family, ...place });
    const unknownIncome = household.filter((other) => !isTaxUnitAdult(other) && !other.claimedByFiler);
    const monthlyIncomeCents = household.some(isTaxUnitAdult) ? Math.round(input.wagesCents / MONTHS_PER_YEAR) : 0;
    const groups = groupsFor(member, isTaxUnitAdult(member) && caretakerChild, standards);
    const highest = { medicaid: Math.max(0, ...groups.filter((g) => g.program === 'medicaid').map((g) => g.standard)),
      chip: Math.max(0, ...groups.filter((g) => g.program === 'chip').map((g) => g.standard)) };
    const tested = groups.map((group) => {
      const withDisregard = group.standard === highest[group.program];
      const points = group.standard + (withDisregard ? DISREGARD_POINTS : 0);
      return {
        ...group, disregard: withDisregard ? DISREGARD_POINTS : 0,
        limitMonthlyCents: Math.floor((points * guidelineCents) / PERCENT_TIMES_MONTHS),
        pass: unknownIncome.length === 0 && value('medicaid.magi-income-at-or-under-standard', {
          household_monthly_magi_cents: monthlyIncomeCents, income_standard_percent_fpl: group.standard,
          group_has_highest_income_standard: withDisregard, ...family, ...place,
        }) === true,
      };
    });

    let result; let reason;
    if (member.age >= ADULT_GROUP_UNDER_AGE) { result = 'cant_tell'; reason = 'Medicaid for people 65 or older uses other income and savings rules, which this screen does not cover.'; }
    else if (!member.citizenOrResident) { result = 'cant_tell'; reason = 'Medicaid and CHIP depend on immigration status, which this screen does not ask.'; }
    else if (unknownIncome.includes(member)) { result = 'cant_tell'; reason = 'This screen asks only the filer\'s wages, not this person\'s own income.'; }
    else if (unknownIncome.length > 0) { result = 'cant_tell'; reason = `Their Medicaid household includes ${unknownIncome.map((other) => other.label).join(' and ')}, whose income this screen does not ask.`; }
    else if (tested.some((group) => group.program === 'medicaid' && group.pass)) { result = 'medicaid'; reason = `Income is at or under the limit for ${tested.find((group) => group.program === 'medicaid' && group.pass).label.toLowerCase()}.`; }
    else if (tested.some((group) => group.program === 'chip' && group.pass)) { result = 'chip'; reason = 'Income is over the Medicaid limits but at or under the CHIP limit.'; }
    else if (tested.length === 0) { result = 'not_likely'; reason = `${jurisdiction.name} has no Medicaid group for adults like them who are not pregnant and not raising a child.`; }
    else { result = 'not_likely'; reason = 'Income is over the limit for every group they could be in.'; }
    if (result === 'not_likely' && standards.basic_health_program_adults_up_to && member.age >= ADULT_GROUP_FROM_AGE && member.age < ADULT_GROUP_UNDER_AGE) {
      reason += ` ${jurisdiction.name} covers adults up to ${standards.basic_health_program_adults_up_to}% of the poverty guideline through its Basic Health Program.`;
    }

    return {
      key: member.key, label: member.label, age: member.age, familySize, household: household.map((other) => other.label),
      monthlyIncomeCents: unknownIncome.length > 0 ? null : monthlyIncomeCents, guidelineCents, groups: tested, result, reason,
    };
  });

  return {
    jurisdiction, asOf: standards.as_of, people,
    rules: [standardsId, 'medicaid.magi-household.member', 'medicaid.magi.family-size', 'medicaid.magi.poverty-guideline-for-family-size', 'medicaid.magi-income-at-or-under-standard'].map(explain),
  };
}
