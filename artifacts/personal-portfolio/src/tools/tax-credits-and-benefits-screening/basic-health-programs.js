// The four jurisdictions that run a Basic Health Program (42 U.S.C. 18051) for adults whose income is over the Medicaid
// limit and at or under 200 percent of the poverty guideline, as CMS lists them. A person the Medicaid check calls "not
// likely" is pointed to the program here, since the screen does not check the program's other rules, such as other
// coverage. The percent comes from the shared rules, with DC's and Oregon's ages: basic-health-program.standards.<code>, or the
// jurisdiction's income standards record. The shared rules hold no ages for Minnesota and New York and do not say where to
// apply, so those come from each agency's own page, read December 26, 2026.
// tests/tools-households-by-program.test.mjs checks the yearly amounts against the ones the agencies print.
import { MEDICAID_AND_CHIP_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { BENEFIT_RULES_DAY } from './households-by-program.js';

const BOOK = new RuleBook(MEDICAID_AND_CHIP_RULES);
const ADULTS = { fromAge: 19, lastAge: 64 };
const PROGRAMS = {
  DC: { name: 'the Healthy DC Plan', applyAt: 'DC Health Link', source: { label: 'DC Health Link, Healthy DC Plan', url: 'https://dchealthlink.com/HealthyDCPlan-new-applicants', detail: null, checkedOn: '2026-12-26' } },
  MN: { ...ADULTS, name: 'MinnesotaCare', applyAt: 'MNsure', source: { label: 'Minnesota DHS, MinnesotaCare', url: 'https://mn.gov/dhs/minnesotacare/apply-now', detail: null, checkedOn: '2026-12-26' } },
  NY: { ...ADULTS, name: 'the Essential Plan', applyAt: 'NY State of Health', source: { label: 'NY State of Health, Essential Plan', url: 'https://info.nystateofhealth.ny.gov/EssentialPlan', detail: null, checkedOn: '2026-12-26' } },
  OR: { name: 'OHP Bridge', applyAt: "Oregon's ONE website", source: { label: 'Oregon Health Authority, OHP Bridge', url: 'https://www.oregon.gov/oha/hsd/ohp/pages/bridge.aspx', detail: null, checkedOn: '2026-12-26' } },
};

/** The ages and percent of poverty the shared rules hold for a jurisdiction's program. */
function standardsOf(code) {
  const own = `basic-health-program.standards.${code.toLowerCase()}`;
  if (BOOK.rules.has(own)) {
    const held = BOOK.value(own, {}, BENEFIT_RULES_DAY);
    return { fromAge: held.age_from, lastAge: held.age_through, upToPercent: held.income_up_to_percent_of_poverty };
  }
  return { upToPercent: BOOK.value(`medicaid.magi-income-standards.${code.toLowerCase()}`, {}, BENEFIT_RULES_DAY).basic_health_program_adults_up_to };
}

/** The program that may cover this adult, with its yearly income limit for the family size `guidelineCents` is for, or null. */
export function basicHealthProgramFor(jurisdictionCode, { age, yearlyIncomeCents, guidelineCents }) {
  const code = jurisdictionCode.toUpperCase();
  if (!Object.hasOwn(PROGRAMS, code)) return null;
  const program = { ...PROGRAMS[code], ...standardsOf(code) };
  const limitCents = Math.round((guidelineCents * program.upToPercent) / 100);
  if (age < program.fromAge || age > program.lastAge || yearlyIncomeCents > limitCents) return null;
  return { name: program.name, ages: `${program.fromAge} to ${program.lastAge}`, limitCents, applyAt: program.applyAt, source: program.source };
}
