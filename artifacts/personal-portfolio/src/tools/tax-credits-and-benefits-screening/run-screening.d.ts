// Types for run-screening.js, so the site's pages type-check without compiling the copied qc_platform code.
export type FilingStatus = 'single' | 'head_of_household' | 'married_filing_jointly';
export interface Household {
  filingStatus: FilingStatus;
  children: number;
  wagesCents: number;
  withheldCents: number;
  rentCents: number;
  childCareCents: number;
  /** Counts from the household table. Left out, each credit uses `children`. */
  eicChildren?: number;
  ctcChildren?: number;
  otherDependents?: number;
  earnedCreditOpen?: boolean;
  /** People in the SNAP household from the household table (rule snap.household.same-household). Left out, the filer, a spouse and the children. */
  snapHouseholdSize?: number;
  /**
   * Part III: whether anyone in the household had income other than wages. The return and the SNAP screen still use
   * wages only; the results say what that leaves unknown. Left out, no one did.
   */
  otherIncome?: boolean;
}
export interface Source { label: string; url: string; detail: string | null }
/** versionFrom: the latest start day among the line's rule and the rules it reads, so a line shows when its figures took effect. */
export interface LineRule { id: string; title: string; versionFrom: string }
export interface Line { label: string; cents: number; sources: Source[]; entered?: boolean; rule?: LineRule }
export interface TaxReturn {
  filingStatus: FilingStatus;
  children: number;
  wagesCents: number;
  withheldCents: number;
  standardDeductionCents: number;
  taxableCents: number;
  taxCents: number;
  childCreditCents: number;
  childCreditUsedCents: number;
  refundableChildCreditCents: number;
  eicChildren: number;
  ctcChildren: number;
  otherDependents: number;
  eitcCents: number;
  taxOwedCents: number;
  refundCents: number;
  /** The same return worked from the IRS tables; `differences` names any line where the two ways disagree. */
  crossCheck: { agrees: boolean; differences: string[] };
  lines: Line[];
}
export interface SnapScreen {
  householdSize: number;
  monthlyPayCents: number;
  eligible: boolean;
  grossFail: boolean;
  netFail: boolean;
  ineligibleReason: string | null;
  benefitCents: number;
  maximumBenefitCents: number;
  grossLimitCents: number;
  netLimitCents: number;
  /** The same worksheet worked by qc_platform's calc(); `differences` names each shared rule whose value the two ways disagree on. */
  crossCheck: { agrees: boolean; differences: string[] };
  lines: Line[];
}
export interface PayPoint { wagesCents: number; eitcCents: number; refundableChildCreditCents: number; snapYearCents: number; totalCents: number }
export function checkHousehold(household: Household): Household & { householdSize: number };
export function taxFromTable(taxableCents: number, filingStatus?: FilingStatus): number;
export function earnedIncomeCredit(earnedCents: number, children?: number, joint?: boolean): number;
export function taxReturn(household: Household): TaxReturn;
export function snapScreen(household: Household): SnapScreen;
export function payCurve(household: Household, options?: { stepCents?: number; topCents?: number }): PayPoint[];
export const LINKS: { refundNotCounted: Source; consentToShare: Source; refundNotCountedMonths: number };
export const FILING_STATUSES: { id: FilingStatus; label: string; needsChild: boolean }[];
export const TAX_RULES_DAY: string;
export const SNAP_RULES_DAY: string;
export const TAX_RULE_IDS: Record<'standardDeductionCents' | 'taxableCents' | 'taxCents' | 'childCreditCents' | 'childCreditUsedCents' | 'refundableChildCreditCents' | 'eitcCents', string>;
