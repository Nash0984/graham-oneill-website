// The fictional family the tax credits and SNAP screening starts with, and the limits on what a visitor
// can change. Money in cents. The family files a federal tax year 2026 return at a free tax site in
// February 2027. The SNAP screen uses the federal figures for the 48 States and DC (scope 'US') in force
// that month.
export const SAMPLE_FAMILY = {
  id: 'parent-and-two-children-tax-year-2026',
  taxYear: 2026,
  filingStatus: 'head_of_household',
  /** Schedule 3-A's status question: the parent is a U.S. citizen. */
  statusAtFiling: 'yes',
  children: 2,
  childAges: 'ages 4 and 7',
  wagesCents: 2220000,
  withheldCents: 0,
  /** Rent a month, with the utilities included in it, so the household pays none apart from rent. */
  rentCents: 100000,
  childCareCents: 0,
  /** Part III: no one in the household had income other than wages, and no one gets disability benefits. */
  otherIncome: false,
  disabilityBenefits: false,
  /** Not a destitute migrant or seasonal farmworker household. */
  destituteFarmworker: false,
  utilityKind: 'none',
  /** Cash on hand and money in checking and savings accounts. */
  liquidResourcesCents: 20000,
  jurisdiction: 'PA',
  filedMonthName: 'February 2027',
  screeningRulesOn: '2027-02-01',
  refundMonth: '2027-03',
};

/** The household fields a visitor can set, with the sample family's values. */
export const SAMPLE_HOUSEHOLD = {
  filingStatus: SAMPLE_FAMILY.filingStatus,
  statusAtFiling: SAMPLE_FAMILY.statusAtFiling,
  children: SAMPLE_FAMILY.children,
  wagesCents: SAMPLE_FAMILY.wagesCents,
  withheldCents: SAMPLE_FAMILY.withheldCents,
  rentCents: SAMPLE_FAMILY.rentCents,
  childCareCents: SAMPLE_FAMILY.childCareCents,
  otherIncome: SAMPLE_FAMILY.otherIncome,
  disabilityBenefits: SAMPLE_FAMILY.disabilityBenefits,
  destituteFarmworker: SAMPLE_FAMILY.destituteFarmworker,
  utilityKind: SAMPLE_FAMILY.utilityKind,
  liquidResourcesCents: SAMPLE_FAMILY.liquidResourcesCents,
  jurisdiction: SAMPLE_FAMILY.jurisdiction,
};

/** Quick picks for W-2 wages, with the sample family's own wages first. */
export const WAGE_CHOICES = [
  { cents: 2220000, label: '$22,200', note: 'The sample family' },
  { cents: 900000, label: '$9,000', note: 'Part of the year' },
  { cents: 3000000, label: '$30,000', note: 'The credit gets smaller' },
  { cents: 4500000, label: '$45,000', note: 'Over the SNAP limit for 3' },
];

/** Highest monthly rent, child care, medical costs or utilities a visitor can enter. */
export const MAXIMUM_MONTHLY_COST_CENTS = 1000000;
