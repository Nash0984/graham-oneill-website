// The four jurisdictions that run a Basic Health Program (42 U.S.C. 18051) for adults whose income is over the Medicaid
// limit and at or under 200 percent of the poverty guideline, as CMS lists them. A person the Medicaid check calls "not
// likely" is pointed to the program here, since the screen does not check the program's other rules, such as other
// coverage. The shared rules hold the 200 percent for New York and Minnesota and not yet for DC and Oregon, so the ages,
// the percent and where to apply come from each agency's own page, read December 26, 2026.
// tests/tools-households-by-program.test.mjs checks the yearly amounts against the ones the agencies print.
const LAST_AGE = 64;
const PROGRAMS = {
  DC: { name: 'the Healthy DC Plan', fromAge: 21, upToPercent: 200, applyAt: 'DC Health Link', source: { label: 'DC Health Link, Healthy DC Plan', url: 'https://dchealthlink.com/HealthyDCPlan-new-applicants', detail: null } },
  MN: { name: 'MinnesotaCare', fromAge: 19, upToPercent: 200, applyAt: 'MNsure', source: { label: 'Minnesota DHS, MinnesotaCare', url: 'https://mn.gov/dhs/minnesotacare/apply-now', detail: null } },
  NY: { name: 'the Essential Plan', fromAge: 19, upToPercent: 200, applyAt: 'NY State of Health', source: { label: 'NY State of Health, Essential Plan', url: 'https://info.nystateofhealth.ny.gov/EssentialPlan', detail: null } },
  OR: { name: 'OHP Bridge', fromAge: 19, upToPercent: 200, applyAt: "Oregon's ONE website", source: { label: 'Oregon Health Authority, OHP Bridge', url: 'https://www.oregon.gov/oha/hsd/ohp/pages/bridge.aspx', detail: null } },
};

/** The program that may cover this adult, with its yearly income limit for the family size `guidelineCents` is for, or null. */
export function basicHealthProgramFor(jurisdictionCode, { age, yearlyIncomeCents, guidelineCents }) {
  const code = jurisdictionCode.toUpperCase();
  if (!Object.hasOwn(PROGRAMS, code)) return null;
  const program = PROGRAMS[code];
  const limitCents = Math.round((guidelineCents * program.upToPercent) / 100);
  if (age < program.fromAge || age > LAST_AGE || yearlyIncomeCents > limitCents) return null;
  return { name: program.name, ages: `${program.fromAge} to ${LAST_AGE}`, limitCents, applyAt: program.applyAt, source: program.source };
}
