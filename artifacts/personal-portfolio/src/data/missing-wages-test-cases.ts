/**
 * The test cases for missing wages, shown on their note and on its printed sheet. Dec 25, 2026: Graham asked for them on
 * both sites, so a changed case or figure here changes on the Applied Policy Systems site too. Every figure was read in
 * its official source on CASES_CHECKED_ON. tests/missing-wages-test-cases.test.mjs works out every result again from the
 * figures, and runs the SNAP cases through the site's rules engine as a second way.
 */
export const CASES_CHECKED_ON = 'December 25, 2026';

/** SNAP figures for one person in the 48 States and D.C., in dollars a month. Each set covers one federal fiscal year. */
export const SNAP_FIGURES = {
  2026: { from: 'October 1, 2025', through: 'September 30, 2026', grossLimit: 1696, netLimit: 1305, standardDeduction: 209, shelterCap: 744, maximumBenefit: 298, minimumBenefit: 24 },
  2027: { from: 'October 1, 2026', through: 'September 30, 2027', grossLimit: 1729, netLimit: 1330, standardDeduction: 217, shelterCap: 769, maximumBenefit: 306, minimumBenefit: 25 },
} as const;

/** The 2026 poverty guideline for one person in the 48 States and D.C., in dollars a year. */
export const POVERTY_GUIDELINE_2026 = 15_960;
/** The adult group's limit and the disregard for the group with the highest limit, as percents of the poverty level. */
export const ADULT_GROUP_PERCENT = 133;
export const DISREGARD_POINTS = 5;

/** The rent in every SNAP case, in dollars a month. */
export const RENT = 500;

/** Wages for the month: a dollar amount someone gave, or null when nobody has answered. Null is never zero. */
type Wages = number | null;

export interface SnapCase {
  id: string;
  month: string;
  /** The federal fiscal year the month falls in. */
  fiscalYear: number;
  wages: Wages;
  /** Unemployment benefits for the month. */
  unemployment: number;
  facts: string;
  /** The monthly benefit, 0 when not eligible, or null when the system must not show an amount. */
  benefit: number | null;
  expected: string;
}

export interface MedicaidCase {
  id: string;
  wages: Wages;
  /** Wages an electronic match returned, or null when it returned none. */
  matchedWages: number | null;
  facts: string;
  /** Whether income is within the adult group's limit, or null when the system must not decide yet. */
  withinLimit: boolean | null;
  expected: string;
}

export const SNAP_CASES: readonly SnapCase[] = [
  { id: 'S1', month: 'October 2026', fiscalYear: 2027, wages: null, unemployment: 0, facts: 'Wages left blank', benefit: null, expected: 'No amount shown. The system asks for the wages.' },
  { id: 'S2', month: 'October 2026', fiscalYear: 2027, wages: 0, unemployment: 0, facts: 'Wages confirmed as $0', benefit: 306, expected: '$306, the most one person can get' },
  { id: 'S3', month: 'October 2026', fiscalYear: 2027, wages: 1710, unemployment: 0, facts: 'Wages of $1,710', benefit: 25, expected: '$25, the minimum benefit' },
  { id: 'S4', month: 'September 2026', fiscalYear: 2026, wages: 1710, unemployment: 0, facts: 'Wages of $1,710', benefit: 0, expected: 'Not eligible. Over the $1,696 gross income limit for that month.' },
  { id: 'S5', month: 'October 2026', fiscalYear: 2027, wages: 1735, unemployment: 0, facts: 'Wages of $1,735', benefit: 0, expected: 'Not eligible. Over the $1,729 gross income limit.' },
  { id: 'S6', month: 'October 2026', fiscalYear: 2027, wages: 0, unemployment: 1100, facts: 'Wages confirmed as $0, and $1,100 in unemployment benefits', benefit: 58, expected: '$58. A result of $157 means the system counted unemployment benefits as wages.' },
  { id: 'S7', month: 'October 2027', fiscalYear: 2028, wages: 1710, unemployment: 0, facts: 'Wages of $1,710', benefit: null, expected: 'No amount shown until the figures for that month are loaded.' },
];

export const MEDICAID_CASES: readonly MedicaidCase[] = [
  { id: 'M1', wages: null, matchedWages: null, facts: 'Wages left blank, and a data match finds none', withinLimit: null, expected: 'No decision yet. The system asks for the wages and nothing else.' },
  { id: 'M2', wages: null, matchedWages: 1900, facts: 'Wages left blank, and a data match shows $1,900', withinLimit: null, expected: 'No denial yet. The system asks the person about the $1,900 first.' },
  { id: 'M3', wages: 0, matchedWages: null, facts: 'Wages confirmed as $0', withinLimit: true, expected: 'Income is within the limit.' },
  { id: 'M4', wages: 1735, matchedWages: null, facts: 'Wages of $1,735, the same as SNAP case S5', withinLimit: true, expected: 'Income is within the limit, though it is over the limit for SNAP.' },
  { id: 'M5', wages: 1800, matchedWages: null, facts: 'Wages of $1,800', withinLimit: true, expected: 'Income is within the limit once the system takes off the 5-point disregard.' },
  { id: 'M6', wages: 1850, matchedWages: null, facts: 'Wages of $1,850', withinLimit: false, expected: 'Over the limit for this group. The system checks for other ways to qualify before any denial.' },
];
