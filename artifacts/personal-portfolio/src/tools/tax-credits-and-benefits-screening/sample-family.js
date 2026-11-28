// The fictional family the tax credits and benefits screening walks through. Money in cents. The family
// files a federal tax year 2026 return at a free tax site in February 2027. The SNAP screen uses the
// federal figures for the 48 States and DC (scope 'US') in force that month.
export const SAMPLE_FAMILY = {
  id: 'parent-and-two-children-tax-year-2026',
  taxYear: 2026,
  filingStatus: 'Head of household',
  people: 'A parent and two children, ages 4 and 7',
  householdSize: 3,
  withheldCents: 0,
  rentCents: 100000,
  filedMonthName: 'February 2027',
  screeningRulesOn: '2027-02-01',
  refundMonth: '2027-03',
  wagesCents: 2220000,
};

/** W-2 wages a visitor can pick, with the sample family's own wages first. */
export const WAGE_CHOICES = [
  { cents: 2220000, label: '$22,200', note: 'The sample family' },
  { cents: 900000, label: '$9,000', note: 'Part of the year' },
  { cents: 3000000, label: '$30,000', note: 'The credit gets smaller' },
  { cents: 4500000, label: '$45,000', note: 'Over the SNAP limit' },
];
