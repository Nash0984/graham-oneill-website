// Screens each person for Medicaid and CHIP: their MAGI household from households-by-program.js, their family size,
// the 2026 HHS poverty guideline for it and the MAGI income standards of the jurisdiction where they live. Every
// eligibility decision is a rule copied from Nash0984/benefit-and-tax-rules and run by the shared engine:
// medicaid.magi.methods-apply-by-age (the age 65 limit), medicaid.dependent-child.fits and medicaid.caretaker-relative.fits,
// one medicaid.coverage-group.<group>.fits or chip.coverage-group.<group>.fits rule for each coverage group (Minnesota's
// young adults read medicaid.mn.income-limit-percent.young-adults-19-to-20), medicaid.magi.group-gets-five-point-disregard, medicaid.magi.family-size, medicaid.magi.poverty-guideline-for-family-size
// and medicaid.magi-income-at-or-under-standard, with the figures in medicaid.magi-income-standards.<jurisdiction>. Those
// rules sit in medicaid-and-chip-rules.json, which loads only with this file. This file builds each rule's facts from
// the roster and the jurisdiction's record and reads the answers. What the screen does not ask (immigration status,
// other people's income, the kind and amount of income other than wages when the intake says someone had it, and
// coverage while pregnant) stays here as the screen's own limits: NOT_ASKED, CHILD_NOT_ASKED and the facts it tries
// both ways, NOT_ASKED_WHILE_PREGNANT and ELECTIONS. The CHIP programs that cover a pregnancy over the Medicaid limit, with
// the insurance each allows, are in pregnancy-programs.js. tests/tools-households-by-program.test.mjs checks it.
import { RULES, MEDICAID_AND_CHIP_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { basicHealthProgramFor } from './basic-health-programs.js';
import { BENEFIT_RULES_DAY, CHILD_RELATIONSHIPS, OTHER_INCOME_NOT_ADDED, inMagiHousehold, isTaxUnitAdult, membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';
import { MINOR_UNDER_AGE, PREGNANCY_PREFIX, PREGNANCY_READ_ON, pregnancyProgramFor, pregnancyProgramWhateverTheStatus } from './pregnancy-programs.js';

const BOOK = new RuleBook([...RULES, ...MEDICAID_AND_CHIP_RULES]);
const STANDARDS_PREFIX = 'medicaid.magi-income-standards.';
const MONTHS_PER_YEAR = 12;
const PERCENT_TIMES_MONTHS = 1200;
const DISREGARD_POINTS = 5;
const EXPECTED_BABIES = 1;
/** CHIP covers children under 19 at most (42 CFR 457.320(a)(2)). */
const CHIP_CHILD_UNDER_AGE = 19;

/**
 * Each coverage group the screen tests, in the order the results list them: the rule that says whether a person
 * fits it and the field of the jurisdiction's income standards record that holds its standard. Each rule reads its
 * own coverage fact, jurisdiction_covers_ and the field's name. The mandatory groups of 42 CFR part 435 subpart B are
 * the ones the adult group rule's x_eligible_for_mandatory_medicaid_group speaks of (435.119(b)(4)).
 */
const COVERAGE_GROUPS = [
  { program: 'medicaid', id: 'infants', rule: 'medicaid.coverage-group.infants.fits', standard: 'medicaid_infants_under_1', mandatory: true, label: (standards) => `Infants under ${standards.medicaid_infants_under_age}` },
  { program: 'medicaid', id: 'children-1-to-5', rule: 'medicaid.coverage-group.children-1-to-5.fits', standard: 'medicaid_children_1_to_5', mandatory: true, label: () => 'Children 1 to 5' },
  { program: 'medicaid', id: 'children-6-to-18', rule: 'medicaid.coverage-group.children-6-to-18.fits', standard: 'medicaid_children_6_to_18', mandatory: true, label: () => 'Children 6 to 18' },
  { program: 'medicaid', id: 'young-adults', rule: 'medicaid.coverage-group.young-adults-19-and-20.fits', standard: 'medicaid_young_adults_19_and_20', mandatory: false, label: () => 'Young adults 19 and 20' },
  { program: 'medicaid', id: 'pregnant', rule: 'medicaid.coverage-group.pregnant-women.fits', standard: 'medicaid_pregnant_women', mandatory: true, label: () => 'Pregnant women' },
  { program: 'medicaid', id: 'parents', rule: 'medicaid.coverage-group.parents-and-caretaker-relatives.fits', standard: 'medicaid_parents_and_caretaker_relatives', mandatory: true, label: () => 'Parents and other caretaker relatives' },
  { program: 'medicaid', id: 'adults', rule: 'medicaid.coverage-group.adult-group.fits', standard: 'medicaid_adult_group', mandatory: false, label: () => 'The adult group, ages 19 to 64' },
  { program: 'chip', id: 'chip-children', rule: 'chip.coverage-group.children.fits', standard: 'chip_children', mandatory: false, label: () => 'Children in CHIP' },
  { program: 'chip', id: 'chip-pregnant', rule: 'chip.coverage-group.pregnant-women.fits', standard: 'chip_pregnant_women', mandatory: false, label: () => 'Pregnant women in CHIP' },
];
const MEDICAID_GROUPS = COVERAGE_GROUPS.filter((group) => group.program === 'medicaid' && group.id !== 'adults');
const ADULT_GROUP = COVERAGE_GROUPS.find((group) => group.id === 'adults');
const CHIP_GROUPS = COVERAGE_GROUPS.filter((group) => group.program === 'chip');
/** The group CHIP from conception to the end of pregnancy makes where its limit is over Medicaid's. */
const CHIP_CONCEPTION = 'chip-conception';
const CHIP_IN_PREGNANCY = new Set(['chip-pregnant', CHIP_CONCEPTION]);

/**
 * Standards a jurisdiction's income standards record lacks, read from a rule of the jurisdiction's own. CMS's table has
 * no footnote for Minnesota's young adults 19 and 20, so the young adults group rule's notes send an app to Minnesota's
 * own standard (Minnesota DHS Eligibility Policy Manual 2.2.3.3).
 */
const JURISDICTION_STANDARD_RULES = { mn: { medicaid_young_adults_19_and_20: 'medicaid.mn.income-limit-percent.young-adults-19-to-20' } };

/**
 * Where CHIP covers only some children, by a fact the screen does not ask, so the answer over the Medicaid limit is "can't
 * tell". California has two such programs (its letter I 26-12, April 20, 2026): one for children under 19 in three
 * counties, and one for a child under 2 whose parent had the Medi-Cal Access Program while pregnant. `rule` gives the limit
 * by age, county and that coverage, 5 points included. The program names are not in it, so their words are here.
 */
const CHIP_FOR_SOME_CHILDREN = {
  ca: {
    rule: 'workbook.chip-income-limit.fpl-pct.ca',
    /** San Francisco, one of the three counties. */
    oneOfTheCounties: '06075',
    inSomeCounties: "In San Francisco, San Mateo and Santa Clara counties, the County Children's Health Initiative Program covers children under 19",
    forSomeInfants: 'In any county, the Medi-Cal Access Infant Program covers a child under 2 whose parent had the Medi-Cal Access Program while pregnant.',
    source: { label: "California DHCS, CHIP programs and who they cover", url: 'https://www.dhcs.ca.gov/services/medi-cal/eligibility/letters/Documents/I-26-12.pdf', detail: null, checkedOn: '2026-12-26' },
  },
};
const CHIP_CHILDREN = 'chip-children';

/**
 * Facts the screen does not ask, with the value it passes for each. The agency checks each one on the application.
 * - x_entitled_to_or_enrolled_in_medicare: false. The screen does not ask about Medicare; under 65 it comes mostly
 *   with disability benefits, which the screen also does not ask.
 * - x_enrolled_in_mandatory_medicaid_group: false, as the adult group rule's notes say for a screen that has not
 *   enrolled anyone. x_eligible_for_mandatory_medicaid_group beside it is worked out from the mandatory groups.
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
 * Facts the screen cannot settle, which it tries both ways: a group whose answer differs between them is one the
 * person may fit, and an answer that rests on it is "can't tell".
 * - x_was_eligible_for_and_received_medicaid_while_pregnant and x_was_eligible_for_and_received_chip_while_pregnant:
 *   the screen does not ask what coverage someone had while pregnant.
 * - jurisdiction_elected_medicaid_12_month_postpartum_coverage and jurisdiction_elected_chip_12_month_postpartum_coverage:
 *   read from the jurisdiction's income standards record (elected_medicaid_12_month_postpartum_coverage and
 *   elected_chip_12_month_postpartum_coverage) where it holds them; CMS's table, and so every record copied, does not.
 */
const NOT_ASKED_WHILE_PREGNANT = ['x_was_eligible_for_and_received_medicaid_while_pregnant', 'x_was_eligible_for_and_received_chip_while_pregnant'];
const ELECTIONS = ['jurisdiction_elected_medicaid_12_month_postpartum_coverage', 'jurisdiction_elected_chip_12_month_postpartum_coverage'];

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

/**
 * The day of the copy read for each page behind a jurisdiction's own limits that the site's link check does not hold
 * (source-link-checks.json, December 19, 2026).
 */
const STANDARDS_READ_ON = {
  'https://health.alaska.gov/media/v2lj15gi/240131_pr_pregnantwomenmedicaid.pdf': '2026-12-25',
  'https://www.macpac.gov/wp-content/uploads/2026/01/EXHIBIT-36.-Medicaid-Income-Eligibility-Levels-as-a-Percentage-of-the-Federal-Poverty-Level-for-Non-Aged-Non-Disabled-Non-Pregnant-Adults-by-State-2025.pdf': '2026-12-25',
  'https://www.macpac.gov/wp-content/uploads/2026/12/EXHIBIT-36.-Medicaid-Income-Eligibility-Levels-as-a-Percentage-of-the-FPL-for-Non-Aged-Non-Disabled.pdf': '2026-12-24',
  'https://www.macpac.gov/wp-content/uploads/2026/12/EXHIBIT-35.-Medicaid-and-CHIP-Income-Eligibility-as-a-Percentage-of-the-FPL-for-Children-Preg-Women.pdf': '2026-12-25',
  'https://www.azahcccs.gov/shared/Downloads/News/2024/FactSheet_KidsCareExpansion_ParentsAsPaidCaregivers.pdf': '2026-12-23',
  'https://dhcf.dc.gov/sites/default/files/dc/sites/dhcf/publication/attachments/MDL_25-02-Medicaid_PCR_and_CA_Income_Change_Eff_01_01_26_1.pdf': '2026-12-24',
  'https://dhcf.dc.gov/sites/default/files/dc/sites/dhcf/publication/attachments/02-19-2026%20BAC%20Presentation.pdf': '2026-12-22',
  'https://www.medicaid.gov/medicaid/spa/downloads/IA-25-0019.pdf': '2026-12-12',
  'https://www.medicaid.gov/medicaid/spa/downloads/IA-25-0018.pdf': '2026-12-12',
  'https://www.medicaid.gov/medicaid/spa/downloads/ND-24-0007.pdf': '2026-10-25',
  'https://www.nd.gov/dhs/policymanuals/51003/Content/510-03-85-40.htm': '2026-12-18',
  'https://www.medicaid.gov/medicaid/spa/downloads/NV-25-0006.pdf': '2026-12-12',
  'https://www.medicaid.gov/medicaid/spa/downloads/OR-24-0006.pdf': '2026-12-12',
  'https://www.medicaid.gov/CHIP/Downloads/OR-24-0141andOR-24-0140.pdf': '2026-11-07',
  'https://www.tn.gov/content/dam/tn/tenncare/documents/PregnancyMAGI.pdf': '2026-09-24',
  'https://www.medicaid.gov/medicaid/section-1115-demonstrations/downloads/tn-tenncare-iii-demo-aprvl-amndmnt-5.pdf': '2026-10-14',
  'https://www.tn.gov/content/dam/tn/tenncare/archive/leg0924.pdf': '2025-11-24',
  'https://www.tn.gov/content/dam/tn/tenncare/documents/CaretakerRelativeMAGI.pdf': '2026-10-12',
  'https://lawfilesext.leg.wa.gov/Law/WSR/2024/19/24-19-037.htm': '2026-12-20',
  'https://www.hca.wa.gov/free-or-low-cost-health-care/i-help-others-apply-and-access-apple-health/wac-182-505-0100-monthly-income-standards-magi-based-programs': '2026-11-09',
};
/** A rule with its sources, each with the day it was read where this file knows it; the others take the site's own link check. */
const explain = (id) => {
  const explained = BOOK.explain(id, BENEFIT_RULES_DAY);
  const readOn = (url) => (id.startsWith(PREGNANCY_PREFIX) ? PREGNANCY_READ_ON : STANDARDS_READ_ON[url.split('#')[0]]);
  return { ...explained, sources: explained.sources.map((source) => (readOn(source.url) ? { ...source, checkedOn: readOn(source.url) } : source)) };
};
const value = (id, facts) => BOOK.value(id, facts, BENEFIT_RULES_DAY);
const RULES_BY_ID = new Map([...RULES, ...MEDICAID_AND_CHIP_RULES].map((rule) => [rule.id, rule]));
const factsReadCache = new Map();
/** Every fact a rule reads, through the rules it refers to, so only those are tried both ways. */
function factsRead(id) {
  if (!factsReadCache.has(id)) {
    const read = new Set();
    const walk = (node) => {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === 'object') {
        if (typeof node.fact === 'string') read.add(node.fact);
        if (typeof node.ref === 'string') factsRead(node.ref).forEach((fact) => read.add(fact));
        Object.values(node).forEach(walk);
      }
    };
    for (const version of RULES_BY_ID.get(id)?.versions ?? []) walk(version.logic);
    factsReadCache.set(id, read);
  }
  return factsReadCache.get(id);
}
/** A rule's answers for every true or false value of the facts not known, given in `notKnown`. */
const answersOver = (id, facts, [first, ...rest]) => (first === undefined
  ? [value(id, facts)] : [false, true].flatMap((each) => answersOver(id, { ...facts, [first]: each }, rest)));
/** A rule's answer, or null when it turns on a fact the screen does not know. */
function answer(id, facts, notKnown) {
  const read = factsRead(id);
  const answers = new Set(answersOver(id, facts, notKnown.filter((fact) => read.has(fact))));
  return answers.size === 1 ? [...answers][0] : null;
}
/** True, false, or null (not known), for a fact some of whose cases are not known: true if any case is, null if any is not known. */
const anyOf = (values) => {
  if (values.includes(true)) return true;
  return values.includes(null) ? null : false;
};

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

/** What a child's CHIP limit rests on where CHIP covers only some children: the most it can be, and whether a parent's coverage while pregnant can raise it. */
function someChildrenLimit({ rule, oneOfTheCounties }, age) {
  const percent = (county, parentHadIt) => value(rule, { age, county_fips: county, born_to_a_mother_in_the_medi_cal_access_program: parentHadIt });
  return { percent: percent(oneOfTheCounties, false), restsOnParent: percent('', true) > percent('', false) };
}

/** Whether an adult is a caretaker relative of any child in the home (rule medicaid.caretaker-relative.fits). */
const isCaretakerRelative = (adult, members) => members.some((child) => child.key !== adult.key
  && value('medicaid.caretaker-relative.fits', caretakerFacts(adult, child)) === true);

/** A group's standard: the jurisdiction's record, or the jurisdiction's own rule where the record lacks it. */
function standardOf(group, standards, code) {
  const rule = JURISDICTION_STANDARD_RULES[code]?.[group.standard];
  return rule ? value(rule, {}) : standards[group.standard];
}

/**
 * The facts every coverage group rule reads about one person. The pregnancy facts:
 * - x_is_in_postpartum_period is the 60-day period of 42 CFR 435.4, which runs to the end of the month of its 60th day.
 *   It is true when the roster says a pregnancy ended in the last 6 months, on or after POSTPARTUM_PERIOD_FROM.
 * - x_is_in_12_month_postpartum_period is true for any pregnancy that ended in the last 6 months: the 12-month period
 *   (section 1902(e)(16) of the Social Security Act) runs to the end of the month of its twelfth month. Breastfeeding
 *   alone does not say when the pregnancy ended, so it counts for WIC only.
 */
function personFacts(member, members, standards, code) {
  const spouseRelation = { self: 'spouse', spouse: 'self' }[member.relation];
  const spouse = spouseRelation ? members.find((other) => other.relation === spouseRelation) : undefined;
  const covers = Object.fromEntries(COVERAGE_GROUPS.map((group) => [`jurisdiction_covers_${group.standard}`, Number.isInteger(standardOf(group, standards, code))]));
  const elections = Object.fromEntries(ELECTIONS.map((fact) => [fact, standards[fact.slice('jurisdiction_'.length)]]).filter(([, elected]) => typeof elected === 'boolean'));
  return {
    facts: {
      ...NOT_ASKED,
      ...covers,
      ...elections,
      age: member.age,
      x_is_pregnant: member.pregnant,
      x_is_in_postpartum_period: member.postpartum && member.inPostpartumPeriod,
      x_is_in_12_month_postpartum_period: member.postpartum,
      x_lives_with_spouse_who_is_caretaker_relative: Boolean(spouse?.livesHere && member.livesHere && isCaretakerRelative(spouse, members)),
      medicaid_infants_under_age: standards.medicaid_infants_under_age,
      chip_children_from_age: standards.chip_children_from_age,
      chip_children_under_age: standards.chip_children_under_age,
    },
    notKnown: [...NOT_ASKED_WHILE_PREGNANT, ...ELECTIONS.filter((fact) => !(fact in elections))],
  };
}

/** Whether a person fits a group: true, false or null when it turns on a fact the screen does not know. */
function fits(group, facts, notKnown, member, members) {
  if (group.id !== 'parents') return answer(group.rule, facts, notKnown);
  // The parents group rule reads one child: the person fits it if any child in the home makes it true.
  const others = members.filter((other) => other.key !== member.key);
  return anyOf((others.length > 0 ? others : [NO_CHILD]).map((child) => answer(group.rule, { ...facts, ...caretakerFacts(member, child) }, notKnown)));
}

/**
 * Why Medicaid cannot tell when someone had income other than wages: MAGI counts some kinds and leaves out others
 * (42 CFR 435.603(e)), and the intake asks neither the kind nor the amount.
 */
/** A group's label inside a sentence: its first letter in lower case, so CHIP stays in capitals. */
const lowerFirst = (label) => `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
const upperFirst = (name) => `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
/** What a pregnancy program covers, when that is less than full care, and the insurance it allows, which the screen does not ask about. */
const programWords = (program) => [
  program.covers,
  program.onlyWith === null ? 'It covers someone with or without other health insurance.' : `It is only for someone with ${program.onlyWith}. This screen does not ask about other insurance.`,
  program.cost && `Cost: ${lowerFirst(program.cost)}`,
  program.statusNote?.full,
].filter(Boolean).join(' ');
/** Whom a program covers when the person's status is open. Where sources disagree, the note after it says on what. */
const FOR_WHOM = {
  any_status: 'can cover a pregnancy at this income whatever the person\'s immigration status',
  only_people_medicaid_leaves_out_for_status: 'can cover a pregnancy at this income for someone whose immigration status keeps them out of Medicaid',
  sources_disagree: 'may cover a pregnancy at this income',
};
/** The same for a person whose status is open: the program can cover the pregnancy whatever the status, or because the status keeps them out of Medicaid. */
const whateverTheStatusWords = (program) => [
  `${upperFirst(program.name)} ${FOR_WHOM[program.statusRule]}.`,
  program.covers,
  program.insuranceRule && `Its rule on other insurance, which this screen does not ask about: ${lowerFirst(program.insuranceRule)}`,
  program.cost && `Cost: ${lowerFirst(program.cost)}`,
  program.statusNote?.full,
].filter(Boolean).join(' ');
const DOLLARS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

const OTHER_INCOME_FOR_MAGI = `${OTHER_INCOME_NOT_ADDED} Medicaid counts some kinds, such as Social Security and unemployment, and not others, such as child support and SSI.`;

/** Medicaid and CHIP for each person, with the household, income, standard and rule behind each answer. */
export function medicaidAndChip(input, evaluation, jurisdictionCode) {
  const code = jurisdictionCode.toLowerCase();
  const standardsId = `${STANDARDS_PREFIX}${code}`;
  const standards = value(standardsId, {});
  const pregnancyProgram = pregnancyProgramFor(code);
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === jurisdictionCode.toUpperCase());
  const married = input.maritalStatus === 'married';
  const members = membersOf(input, evaluation);
  const place = { lives_in_alaska: code === 'ak', lives_in_hawaii: code === 'hi' };
  const otherIncome = input.otherIncome === true;
  const someChildren = CHIP_FOR_SOME_CHILDREN[code];

  const people = members.map((member) => {
    const household = members.filter((other) => inMagiHousehold(member, other, married));
    const family = {
      household_size: household.length, x_is_pregnant: member.pregnant, x_children_expected_to_deliver: member.pregnant ? EXPECTED_BABIES : 0,
    };
    const familySize = value('medicaid.magi.family-size', family);
    const guidelineCents = value('medicaid.magi.poverty-guideline-for-family-size', { ...family, ...place });
    const unknownIncome = household.filter((other) => !isTaxUnitAdult(other) && !other.claimedByFiler);
    const monthlyIncomeCents = household.some((other) => isTaxUnitAdult(other)) ? Math.round(input.wagesCents / MONTHS_PER_YEAR) : 0;
    const magiMethods = value('medicaid.magi.methods-apply-by-age', { ...NOT_ASKED, age: member.age }) === true;
    const { facts, notKnown } = personFacts(member, members, standards, code);
    if (someChildren) facts.chip_children_under_age = CHIP_CHILD_UNDER_AGE;

    /** The groups among `groups` the person fits or may fit, each with its standard and whether `known` it fits. */
    const fitting = (groups, extra, extraNotKnown) => groups.map((group) => ({ group, fit: fits(group, { ...facts, ...extra }, [...notKnown, ...extraNotKnown], member, members) }))
      .filter(({ fit }) => fit !== false)
      .map(({ group, fit }) => ({ program: group.program, id: group.id, rule: group.rule, mandatory: group.mandatory, label: group.label(standards), standard: standardOf(group, standards, code), fitsKnown: fit === true && !(someChildren && group.id === CHIP_CHILDREN) }));
    // Whether wages alone are at or under each group's limit. The 5 point disregard goes to the highest standard among
    // the groups the person fits in one program (42 CFR 435.603(d)(4)); a group the person only may fit counts as theirs
    // when its own limit is worked, so each answer holds whether or not it applies. With other income, a pass on wages
    // alone cannot be told.
    const tested = (groups) => groups.map((group) => {
      const known = groups.filter((other) => other.program === group.program && (other.fitsKnown || other === group));
      const highest = Math.max(...known.map((other) => other.standard));
      const withDisregard = value('medicaid.magi.group-gets-five-point-disregard', {
        income_standard_percent_fpl: group.standard, highest_income_standard_percent_fpl: highest,
      }) === true;
      const points = group.standard + (withDisregard ? DISREGARD_POINTS : 0);
      const wagesPass = unknownIncome.length === 0 && value('medicaid.magi-income-at-or-under-standard', {
        magi_income: monthlyIncomeCents, income_standard_percent_fpl: group.standard,
        group_has_highest_income_standard: withDisregard, ...family, ...place,
      }) === true;
      return {
        ...group, disregard: withDisregard ? DISREGARD_POINTS : 0,
        limitMonthlyCents: Math.floor((points * guidelineCents) / PERCENT_TIMES_MONTHS), wagesPass, pass: wagesPass && !otherIncome,
      };
    });
    /** True when wages pass a group the person surely fits, null when only a group they may fit, false otherwise. */
    const passOn = (groups) => anyOf(groups.filter((group) => group.wagesPass).map((group) => (group.fitsKnown ? true : null)));
    /** A fact for a rule: its value, or the fact goes in the not-known list. */
    const asFact = (name, known) => (known === null ? [{}, [name]] : [{ [name]: known }, []]);

    let groups = [];
    if (magiMethods) {
      // The Medicaid groups other than the adult group, then the adult group, which leaves out a person eligible for and
      // enrolled in a mandatory group (x_eligible_for_mandatory_medicaid_group: wages pass a mandatory group they fit).
      const others = fitting(MEDICAID_GROUPS, {}, []);
      const eligibleFor = (medicaid) => passOn(medicaid.filter((group) => group.mandatory));
      // The adult group's limit and disregard rest on whether the person fits it, and whether they are eligible for a
      // mandatory group rests on the disregard, so the first pass tries the adult group with that fact both ways.
      const firstPass = tested([...others, ...fitting([ADULT_GROUP], {}, ['x_eligible_for_mandatory_medicaid_group'])]);
      const [eligibleFact, eligibleNotKnown] = asFact('x_eligible_for_mandatory_medicaid_group', eligibleFor(firstPass));
      const medicaid = tested([...others, ...fitting([ADULT_GROUP], eligibleFact, eligibleNotKnown)]);
      // CHIP leaves out a person found eligible or potentially eligible for Medicaid (42 CFR 457.310(b)(2)(i)): true when
      // wages pass a Medicaid group they fit. With income other than wages, wages stand in; the answer is "can't tell" then.
      const [foundFact, foundNotKnown] = asFact('x_found_eligible_or_potentially_eligible_for_medicaid', passOn(medicaid));
      const chipGroups = CHIP_GROUPS.filter((group) => member.pregnant || !(CHIP_IN_PREGNANCY.has(group.id) && pregnancyProgram?.beforeTheBirthOnly));
      // CHIP from conception is for the pregnancy of someone not found eligible for Medicaid. The child to be born is the one
      // it covers, so its 5 point disregard does not turn on the pregnant person's own CHIP group.
      const conception = pregnancyProgram?.fromConception && member.pregnant && foundFact.x_found_eligible_or_potentially_eligible_for_medicaid !== true
        ? [{ program: 'chip', id: CHIP_CONCEPTION, rule: `${PREGNANCY_PREFIX}${code}`, mandatory: false, label: 'Pregnancy, from conception to its end', standard: pregnancyProgram.upToPercent, fitsKnown: foundNotKnown.length === 0 }] : [];
      groups = [...medicaid, ...tested(fitting(chipGroups, foundFact, foundNotKnown)), ...tested(conception)];
    }
    const incomeNotKnown = unknownIncome.length > 0 || otherIncome;
    const passing = (program) => groups.find((group) => group.program === program && group.pass && group.fitsKnown);
    const mayPass = groups.find((group) => group.pass && !group.fitsKnown);
    const inPregnancy = groups.find((group) => CHIP_IN_PREGNANCY.has(group.id) && group.pass && group.fitsKnown);
    const forAnyChild = groups.some((group) => group.id === CHIP_CHILDREN && group.pass && group.fitsKnown);

    // With the status question open or answered no, a pregnancy can still be covered, whatever the status or because of it.
    const openStatusProgram = member.pregnant && !member.citizenOrResident && !incomeNotKnown
      ? pregnancyProgramWhateverTheStatus(code, (percent) => value('medicaid.magi-income-at-or-under-standard', {
        magi_income: monthlyIncomeCents, income_standard_percent_fpl: percent, group_has_highest_income_standard: true, ...family, ...place,
      }) === true) : null;

    // Wages over every Medicaid group's limit rule Medicaid out before status does.
    const overMedicaid = !groups.some((group) => group.program === 'medicaid' && group.wagesPass);

    let result; let reason; let program = null;
    if (!magiMethods) { result = 'cant_tell'; reason = 'Medicaid for people 65 or older uses other income and savings rules, which this screen does not cover.'; }
    else if (!member.citizenOrResident) {
      result = 'cant_tell'; program = openStatusProgram;
      const why = program && overMedicaid ? 'Income is over the Medicaid limit.' : 'Medicaid and CHIP depend on which immigration status a person has, and this screen does not ask that.';
      reason = `${why}${program ? ` ${whateverTheStatusWords(program)}` : ''}`;
    }
    else if (unknownIncome.includes(member)) { result = 'cant_tell'; reason = 'This screen asks only the filer\'s wages, not this person\'s own income.'; }
    else if (unknownIncome.length > 0) { result = 'cant_tell'; reason = `Their Medicaid household includes ${unknownIncome.map((other) => other.label).join(' and ')}, whose income this screen does not ask.`; }
    else if (otherIncome && groups.some((group) => group.wagesPass)) { result = 'cant_tell'; reason = `Wages alone are at or under a limit they could use. ${OTHER_INCOME_FOR_MAGI}`; }
    else if (passing('medicaid')) { result = 'medicaid'; reason = `Income is at or under the limit for ${lowerFirst(passing('medicaid').label)}.`; }
    else if (inPregnancy && !forAnyChild) {
      result = 'chip'; program = pregnancyProgram;
      reason = `Income is over the Medicaid limit but at or under the limit for ${program.name}, ${jurisdiction.name}'s CHIP coverage in pregnancy${member.pregnant ? '' : ' and after it'}. ${programWords(program)}`;
    }
    else if (mayPass?.id === CHIP_CHILDREN) {
      const limit = someChildrenLimit(someChildren, member.age);
      result = 'cant_tell';
      reason = `Income is over the Medicaid limit. ${someChildren.inSomeCounties} up to ${limit.percent}% of the poverty guideline. ${limit.restsOnParent ? `${someChildren.forSomeInfants} This screen does not ask about either.` : 'This screen does not ask the county.'}`;
    }
    else if (mayPass) {
      const programName = mayPass.program === 'chip' ? 'CHIP' : 'Medicaid';
      const election = `jurisdiction_elected_${mayPass.program}_12_month_postpartum_coverage`;
      result = 'cant_tell';
      reason = `Income is at or under the limit for ${lowerFirst(mayPass.label)}, which covers the 12 months after a pregnancy only for someone who had ${programName} while pregnant, where the jurisdiction chose 12 months. This screen does not ask the first${election in facts ? '' : `, and its record for ${jurisdiction.name} does not say the second`}.`;
    }
    else if (passing('chip')) { result = 'chip'; reason = 'Income is over the Medicaid limits but at or under the CHIP limit.'; }
    else if (groups.length === 0) { result = 'not_likely'; reason = `${jurisdiction.name} has no Medicaid group for adults like them who are not pregnant and not raising a child.`; }
    else { result = 'not_likely'; reason = `${otherIncome ? 'Wages alone are' : 'Income is'} over the limit for every group they could be in.`; }
    // Nebraska leaves the parents' income out for a pregnant minor, and this screen does not ask for the minor's own.
    if (result === 'not_likely' && member.pregnant && pregnancyProgram?.leavesOutAMinorsParents && member.age < MINOR_UNDER_AGE && !isTaxUnitAdult(member) && household.some((other) => isTaxUnitAdult(other))) {
      result = 'cant_tell'; program = pregnancyProgram;
      reason = `The family's income is over the Medicaid limit, but ${program.name} does not count the income of a pregnant minor's parents. ${programWords(program)}`;
    }
    // Over the Medicaid limit is not the end of it where the jurisdiction runs a Basic Health Program.
    const otherProgram = result === 'not_likely' ? basicHealthProgramFor(code, { age: member.age, yearlyIncomeCents: input.wagesCents, guidelineCents }) : null;
    if (otherProgram) {
      reason += ` ${upperFirst(otherProgram.name)} may cover them: it is for adults ${otherProgram.ages} with no other coverage and income up to ${DOLLARS.format(otherProgram.limitCents / 100)} a year for a family of ${familySize}. This screen does not check that plan's other rules.`;
    }

    return {
      key: member.key, label: member.label, age: member.age, familySize, household: household.map((other) => other.label),
      monthlyIncomeCents: incomeNotKnown ? null : monthlyIncomeCents, guidelineCents,
      groups: groups.map(({ wagesPass, mandatory, ...group }) => group), result, reason, overMedicaid, otherProgram, pregnancyProgram: program, source: mayPass?.id === CHIP_CHILDREN && result === 'cant_tell' ? someChildren.source : null,
    };
  });

  return {
    jurisdiction, asOf: standards.as_of, people,
    rules: [
      standardsId, ...Object.values(JURISDICTION_STANDARD_RULES[code] ?? {}), 'medicaid.magi-household.member', 'medicaid.magi.family-size', 'medicaid.magi.poverty-guideline-for-family-size',
      'medicaid.magi.methods-apply-by-age', 'medicaid.dependent-child.fits', 'medicaid.caretaker-relative.fits',
      ...COVERAGE_GROUPS.map((group) => group.rule), ...(BOOK.rules.has(`${PREGNANCY_PREFIX}${code}`) && members.some((member) => member.pregnant) ? [`${PREGNANCY_PREFIX}${code}`] : []), 'medicaid.magi.group-gets-five-point-disregard', 'medicaid.magi-income-at-or-under-standard',
    ].map(explain),
  };
}
