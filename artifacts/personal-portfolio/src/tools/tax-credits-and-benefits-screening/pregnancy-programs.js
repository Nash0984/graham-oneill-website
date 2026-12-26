// The CHIP programs that cover a pregnancy when income is over the Medicaid limit, one for each jurisdiction that has one:
// its name, the insurance it allows, what it covers and where to apply, from each agency's own page, read December 26,
// 2026. Seven cover pregnant women in CHIP (42 U.S.C. 1397ll; the income limit is chip_pregnant_women in the shared
// income standards). Five cover the pregnancy from conception to its end (42 CFR 457.10) at a limit over their Medicaid
// limit; that limit is in chip.param.conception-to-end-of-pregnancy-income-percent-by-jurisdiction. The other
// jurisdictions with coverage from conception stop at or under their Medicaid or CHIP limit for pregnant women, so it adds
// no one here. The screen does not ask about other insurance, so every answer that rests on it says so. The expected baby
// counts in the family size for all twelve, as it does in Medicaid.
// tests/tools-households-by-program.test.mjs checks that no jurisdiction is missing and the dollar limits agencies print.
const NO_OTHER_INSURANCE = 'no other health insurance';
const PREGNANCY_CARE_ONLY = 'It covers care for the pregnancy and the birth, not other health care.';
const PROGRAMS = {
  AL: { name: 'ALL Babies', fromConception: true, onlyWith: 'no comprehensive health coverage', applyAt: 'the ALL Babies website', source: { label: 'Alabama Department of Public Health, ALL Babies', url: 'https://www.alabamapublichealth.gov/allbabies/about.html', detail: null } },
  CA: { name: 'the Medi-Cal Access Program', fromConception: true, onlyWith: 'no other health insurance, or only insurance that leaves out maternity care or has a maternity deductible or copay over $500', applyAt: 'Covered California', source: { label: 'California DHCS, who qualifies for the Medi-Cal Access Program', url: 'https://www.dhcs.ca.gov/services/medi-cal-resources/medi-cal-eligibility-division/welcome-to-the-medi-cal-access-program-en-espanol/who-qualifies-for-mcap-en-espanol/', detail: null } },
  CO: { name: 'Child Health Plan Plus (CHP+)', onlyWith: NO_OTHER_INSURANCE, applyAt: 'Colorado PEAK', source: { label: 'Colorado HCPF, Child Health Plan Plus', url: 'https://hcpf.colorado.gov/chp', detail: null } },
  KY: { name: "the Kentucky Children's Health Insurance Program (KCHIP)", onlyWith: NO_OTHER_INSURANCE, applyAt: 'kynect', source: { label: 'Kentucky CHFS, KCHIP', url: 'https://kidshealth.ky.gov/Pages/KCHIP.aspx', detail: null } },
  LA: { name: 'LaCHIP Phase IV', fromConception: true, onlyWith: 'no health insurance that covers prenatal care, and no State employee health plan open to them that does', covers: PREGNANCY_CARE_ONLY, applyAt: 'MyMedicaid.la.gov', source: { label: 'Louisiana Medicaid Eligibility Manual, LaCHIP Phase IV', url: 'https://ldh.la.gov/assets/medicaid/MedicaidEligibilityPolicy/H-3050m.pdf', detail: null } },
  // Missouri takes the application only before the birth.
  MO: { name: 'Show Me Healthy Babies', beforeTheBirthOnly: true, onlyWith: 'no health insurance that covers prenatal care, delivery and care after the birth, and no affordable insurance open to them that does', applyAt: 'the Missouri Family Support Division', source: { label: 'Missouri DSS, Show Me Healthy Babies', url: 'https://dss.mo.gov/eligibility-requirements-mo-healthnet-coverage', detail: null } },
  NE: { name: '599 CHIP', fromConception: true, onlyWith: 'no health insurance that covers prenatal or maternity care', covers: PREGNANCY_CARE_ONLY, leavesOutAMinorsParents: true, applyAt: 'iServe Nebraska', source: { label: 'Nebraska DHHS, 599 CHIP', url: 'https://dhhs.ne.gov/Documents/599%20CHIP%20one-pager.pdf', detail: null } },
  NJ: { name: 'NJ FamilyCare', onlyWith: NO_OTHER_INSURANCE, applyAt: 'njfamilycare.org', source: { label: 'New Jersey DMAHS, NJ FamilyCare for pregnant women', url: 'https://www.nj.gov/humanservices/dmahs/individuals-families/familycare/pregnant-women', detail: null } },
  // Rhode Island covers a pregnant person with other insurance through Medicaid up to the same limit (210-RICR-30-00-1).
  RI: { name: 'RIte Care', onlyWith: null, applyAt: 'HealthSource RI', source: { label: 'Rhode Island EOHHS, RIte Care', url: 'https://eohhs.ri.gov/consumer/families-children/health-care-programs', detail: null } },
  TX: { name: 'CHIP Perinatal', fromConception: true, onlyWith: 'no other health insurance of any kind', covers: PREGNANCY_CARE_ONLY, applyAt: 'YourTexasBenefits.com', source: { label: 'Texas HHS, CHIP Perinatal', url: 'https://www.hhs.texas.gov/services/health/medicaid-chip/medicaid-chip-programs-services/medicaid-pregnant-women-chip-perinatal', detail: null } },
  VA: { name: 'FAMIS MOMS', onlyWith: NO_OTHER_INSURANCE, applyAt: 'Cover Virginia', source: { label: 'Cover Virginia, coverage in pregnancy', url: 'https://coverva.dmas.virginia.gov/learn/coverage-for-pregnant-individuals/cardinal-care-pregnancy-and-postpartum-coverage', detail: null } },
  WV: { name: 'WVCHIP', onlyWith: NO_OTHER_INSURANCE, applyAt: 'WV PATH', source: { label: 'WVCHIP, who qualifies', url: 'https://chip.wv.gov/media/38888/download', detail: null } },
};

/** Nebraska's rule on a pregnant minor (477 NAC 19-005.01(D)) reads "minor"; there a person is one until 19 (Neb. Rev. Stat. 43-2101). */
export const MINOR_UNDER_AGE = 19;

/** The program that covers a pregnancy over the Medicaid limit in this jurisdiction, or null. */
export function pregnancyProgramFor(jurisdictionCode) {
  const code = jurisdictionCode.toUpperCase();
  return Object.hasOwn(PROGRAMS, code) ? { fromConception: false, beforeTheBirthOnly: false, covers: null, leavesOutAMinorsParents: false, ...PROGRAMS[code] } : null;
}
