// The fictional case the SNAP payment accuracy check starts with. Money in cents. The sample month is in
// fiscal year 2027, so the check reads the federal figures for the 48 States and DC (scope 'US') in force
// on October 1, 2026. The agency budgeted $1,850 a month in pay and issued $599; the reviewer verified
// $2,300 a month.
export const REVIEW = {
  fiscalYear: 2027,
  rulesInForceOn: '2026-10-01',
  periodName: 'October 2026 to September 2027',
};

export const SAMPLE_CASE = {
  issuedCents: 59900,
  householdSize: 3,
  elderlyOrDisabled: false,
  earnedCents: 230000,
  unearnedCents: 0,
  dependentCareCents: 0,
  childSupportCents: 0,
  medicalCents: 0,
  rentCents: 120000,
  utilitiesCents: 0,
  sameInBudgetMonth: false,
};

/** Highest monthly amount a visitor can enter in any field. */
export const MAXIMUM_MONTHLY_CENTS = 2000000;
export const MAXIMUM_HOUSEHOLD = 8;
