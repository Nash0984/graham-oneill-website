// The programs for a pregnant person whom regular Medicaid leaves out, from the shared rules
// (pregnancy.coverage-beyond-medicaid.<code>, 29 jurisdictions): each one's name, income limits, immigration status rule, cost and where
// to apply. Two questions on the intake lead here:
// - Income over the Medicaid limit, with a yes to the citizenship and status question. Twelve jurisdictions cover the pregnancy up to a
//   higher limit, in CHIP for pregnant women (42 U.S.C. 1397ll) or CHIP from conception to the end of pregnancy (42 CFR 457.10).
// - The status question left open or answered no. Twenty-seven cover a pregnancy whatever the status, or where status keeps the person out of Medicaid.
// The screen does not ask about other insurance, so every answer that rests on it says so. The expected baby counts in the family size.
//
// The records give the insurance rule as a sentence. For the twelve, WORDS gives it as it reads after "for someone with", and the page a
// family can open, each from the agency's own page. tests/tools-households-by-program.test.mjs checks both against the records.
import { MEDICAID_AND_CHIP_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { BENEFIT_RULES_DAY } from './households-by-program.js';

const BOOK = new RuleBook(MEDICAID_AND_CHIP_RULES);
export const PREGNANCY_PREFIX = 'pregnancy.coverage-beyond-medicaid.';
/** The day the agencies' pages, and the pages the shared records cite, were read. */
export const PREGNANCY_READ_ON = '2026-12-26';
const NO_OTHER_INSURANCE = 'no other health insurance';
const PREGNANCY_CARE_ONLY = 'It covers care for the pregnancy and the birth, not other health care.';
// Rhode Island covers a pregnant person under the same limit through CHIP with no other insurance, and through Medicaid with it
// (210-RICR-30-00-1.6(A)(2)), so nothing turns on insurance there.
const WORDS = {
  AL: { onlyWith: 'no comprehensive health coverage', source: { label: 'Alabama Department of Public Health, ALL Babies', url: 'https://www.alabamapublichealth.gov/allbabies/about.html', detail: null, checkedOn: PREGNANCY_READ_ON } },
  CA: { onlyWith: 'no other health insurance, or only insurance that leaves out maternity care or has a maternity deductible or copay over $500', source: { label: 'California DHCS, who qualifies for the Medi-Cal Access Program', url: 'https://www.dhcs.ca.gov/services/medi-cal-resources/medi-cal-eligibility-division/welcome-to-the-medi-cal-access-program-en-espanol/who-qualifies-for-mcap-en-espanol/', detail: null, checkedOn: PREGNANCY_READ_ON } },
  CO: { onlyWith: NO_OTHER_INSURANCE, source: { label: 'Colorado HCPF, Child Health Plan Plus', url: 'https://hcpf.colorado.gov/chp', detail: null, checkedOn: PREGNANCY_READ_ON } },
  KY: { onlyWith: 'no other health insurance, apart from limited plans', source: { label: 'Kentucky CHFS, KCHIP', url: 'https://kidshealth.ky.gov/Pages/KCHIP.aspx', detail: null, checkedOn: PREGNANCY_READ_ON } },
  LA: { onlyWith: 'no health insurance that covers prenatal care, and no State employee health plan open to them that does', covers: PREGNANCY_CARE_ONLY, source: { label: 'Louisiana Medicaid Eligibility Manual, LaCHIP Phase IV', url: 'https://ldh.la.gov/assets/medicaid/MedicaidEligibilityPolicy/H-3050m.pdf', detail: null, checkedOn: PREGNANCY_READ_ON } },
  MO: { onlyWith: 'no health insurance that covers prenatal care, delivery and care after the birth, and no affordable insurance open to them that does', source: { label: 'Missouri DSS, Show Me Healthy Babies', url: 'https://dss.mo.gov/eligibility-requirements-mo-healthnet-coverage', detail: null, checkedOn: PREGNANCY_READ_ON } },
  NE: { onlyWith: 'no health insurance that covers prenatal or maternity care', covers: PREGNANCY_CARE_ONLY, source: { label: 'Nebraska DHHS, 599 CHIP', url: 'https://dhhs.ne.gov/Documents/599%20CHIP%20one-pager.pdf', detail: null, checkedOn: PREGNANCY_READ_ON } },
  NJ: { onlyWith: 'no group health plan or Medicare', source: { label: 'New Jersey DMAHS, NJ FamilyCare for pregnant women', url: 'https://www.nj.gov/humanservices/dmahs/individuals-families/familycare/pregnant-women', detail: null, checkedOn: PREGNANCY_READ_ON } },
  RI: { onlyWith: null, source: { label: 'Rhode Island EOHHS, RIte Care', url: 'https://eohhs.ri.gov/consumer/families-children/health-care-programs', detail: null, checkedOn: PREGNANCY_READ_ON } },
  TX: { onlyWith: 'no other health insurance of any kind', covers: PREGNANCY_CARE_ONLY, source: { label: 'Texas HHS, CHIP Perinatal', url: 'https://www.hhs.texas.gov/services/health/medicaid-chip/medicaid-chip-programs-services/medicaid-pregnant-women-chip-perinatal', detail: null, checkedOn: PREGNANCY_READ_ON } },
  VA: { onlyWith: NO_OTHER_INSURANCE, source: { label: 'Cover Virginia, coverage in pregnancy', url: 'https://coverva.dmas.virginia.gov/learn/coverage-for-pregnant-individuals/cardinal-care-pregnancy-and-postpartum-coverage', detail: null, checkedOn: PREGNANCY_READ_ON } },
  WV: { onlyWith: NO_OTHER_INSURANCE, source: { label: 'WVCHIP, who qualifies', url: 'https://chip.wv.gov/media/38888/download', detail: null, checkedOn: PREGNANCY_READ_ON } },
};
/**
 * What a person should know before applying where sources disagree on the status rule, or the agency warns of what it does: in full
 * beside the answer (`full`), and in a line for the summary and the plan (`short`).
 */
const STATUS_NOTES = {
  AL: {
    full: 'Sources disagree on immigration status here: Alabama\'s agency says that since October 1, 2026 federal money covers only citizens, green card holders past the five-year wait, Cuban and Haitian entrants and citizens of the freely associated states, and CMS says status does not count for coverage from conception. Ask the agency.',
    short: 'Ask the agency how immigration status counts, since sources disagree.',
  },
  OK: {
    full: 'The agency says it tells law enforcement when it cannot verify a person\'s legal status, so talk to a legal aid office before applying.',
    short: 'Talk to a legal aid office first: the agency says it tells law enforcement when it cannot verify legal status.',
  },
};

/**
 * Where a jurisdiction has two groups, the part of the source's label that names the one for an open status, by program: the record
 * lists the other group's source first.
 */
const OPEN_STATUS_SOURCE = {
  CA: { 'Medi-Cal pregnancy coverage': 'Immigration Status and Changes to Medi-Cal Eligibility' },
  CO: { 'Cover All Coloradans': 'Cover All Coloradans' },
  NJ: { 'the New Jersey Supplemental Prenatal and Contraceptive Program': 'Communication 22-03' },
  RI: { 'RIte Care for pregnant people': '1.6(A)(2)(c)' },
  VA: { 'FAMIS Prenatal Coverage': 'M2310.100' },
};
/** The jurisdictions whose record says the rule prints no test on other insurance, so the answer says nothing of insurance. */
const NO_INSURANCE_TEST = new Set(['MA', 'NJ', 'OR', 'RI', 'WA']);
/** A name that does not read as a program without the record's brackets. */
const NAMES = { 'Unborn Child (Pregnant Woman)': 'the Unborn Child (Pregnant Woman) program' };

/** Nebraska's rule on a pregnant minor (477 NAC 19-005.01(D)) reads "minor"; there a person is one until 19 (Neb. Rev. Stat. 43-2101). */
export const MINOR_UNDER_AGE = 19;

/** The status rules under which a program covers someone whatever their status, or because their status keeps them out of Medicaid. */
const OPEN_STATUS = { any_status: true, only_people_medicaid_leaves_out_for_status: true, sources_disagree: true };
const FROM_CONCEPTION = 'chip_from_conception_to_end_of_pregnancy';

/** A record's name for a program as it reads in a sentence: without what it says in brackets or after a comma, and with "the" where it needs one. */
function nameOf(program) {
  if (Object.hasOwn(NAMES, program.program_name)) return NAMES[program.program_name];
  const name = program.program_name.replace(/ \([^)]*\)/gu, '').replace(/,.*$/u, '');
  return /(Program|Plan)$/u.test(name) ? `the ${name}` : name;
}
/** The cost as it reads after "Cost:", without a remark on the source, such as "(the page does not name 599 CHIP)", which stays in the record. */
const costOf = (words) => words?.replace(/ \(the page [^)]*\)/u, '').replace(/^No cost: (.*)\.$/u, 'None ($1).').replace(/^Free: (.*)\.$/u, 'Free ($1).').replace(/^No cost\.$/u, 'None.') ?? null;
/** Where to apply, as it reads after "Apply at". */
function placeOf(words) {
  if (/^(A|The) /u.test(words)) return `${words.charAt(0).toLowerCase()}${words.slice(1)}`;
  return /^[^,]*(Department of|Division|online application)/u.test(words) ? `the ${words}` : words;
}

const heldFor = (code) => (BOOK.rules.has(`${PREGNANCY_PREFIX}${code.toLowerCase()}`) ? BOOK.value(`${PREGNANCY_PREFIX}${code.toLowerCase()}`, {}, BENEFIT_RULES_DAY).programs : []);

function shown(code, program, sourceFor = {}) {
  const { sources } = BOOK.explain(`${PREGNANCY_PREFIX}${code.toLowerCase()}`, BENEFIT_RULES_DAY);
  const source = sources.find(({ label }) => label.includes(sourceFor[nameOf(program)] ?? '')) ?? sources[0];
  return {
    name: nameOf(program),
    fromConception: program.kind === FROM_CONCEPTION,
    upToPercent: program.income_up_to_percent_of_poverty,
    beforeTheBirthOnly: program.takes_applications_only_before_the_birth === true,
    onlyWith: null, covers: null,
    insuranceRule: NO_INSURANCE_TEST.has(code) ? null : program.other_insurance_rule,
    cost: costOf(program.cost),
    leavesOutAMinorsParents: program.leaves_out_the_income_of_a_pregnant_minors_parents === true,
    statusNote: STATUS_NOTES[code] ?? null,
    applyAt: placeOf(program.apply_at),
    source: { ...source, checkedOn: PREGNANCY_READ_ON },
  };
}

/** The program that covers a pregnancy over the Medicaid limit in this jurisdiction, for someone who meets Medicaid's status rules, or null. */
export function pregnancyProgramFor(jurisdictionCode) {
  const code = jurisdictionCode.toUpperCase();
  if (!Object.hasOwn(WORDS, code)) return null;
  const program = heldFor(code).find((entry) => entry.immigration_status_rule !== 'only_people_medicaid_leaves_out_for_status');
  return { ...shown(code, program), ...WORDS[code] };
}

/**
 * The program that covers a pregnancy where the person's status is open or keeps them out of Medicaid, or null. `isUnder` says whether
 * the family's income is at or under a percent of poverty, with the 5 points the programs add. `statusRule` is
 * the record's word for whom it takes.
 */
export function pregnancyProgramWhateverTheStatus(jurisdictionCode, isUnder) {
  const code = jurisdictionCode.toUpperCase();
  const program = heldFor(code).find((entry) => OPEN_STATUS[entry.immigration_status_rule]
    && isUnder(entry.income_up_to_percent_of_poverty) && (entry.income_above_percent_of_poverty === 0 || !isUnder(entry.income_above_percent_of_poverty)));
  return program ? { ...shown(code, program, OPEN_STATUS_SOURCE[code]), covers: WORDS[code]?.covers ?? null, statusRule: program.immigration_status_rule } : null;
}
