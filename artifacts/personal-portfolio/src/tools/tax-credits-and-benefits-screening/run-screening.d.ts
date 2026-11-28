// Types for run-screening.js, so the site's pages type-check without compiling the copied qc_platform code.
export interface ReturnLine { label: string; cents: number; citation: string | null }
export interface TaxReturn {
  wagesCents: number;
  standardDeductionCents: number;
  taxableCents: number;
  taxCents: number;
  childCreditCents: number;
  childCreditUsedCents: number;
  refundableChildCreditCents: number;
  eitcCents: number;
  taxOwedCents: number;
  refundCents: number;
  lines: ReturnLine[];
}
export interface SnapScreen {
  monthlyPayCents: number;
  eligible: boolean;
  ineligibleReason: string | null;
  benefitCents: number;
  maximumBenefitCents: number;
  grossLimitCents: number | null;
  maximumCitation: string | null;
  grossLimitCitation: string | null;
}
export function taxFromTable(taxableCents: number): number;
export function earnedIncomeCredit(earnedCents: number): number;
export function taxReturn(wagesCents: number): TaxReturn;
export function snapScreen(wagesCents: number): SnapScreen;
export const EIC_CURVE: { phaseInEndCents: number; plateauEndCents: number; endCents: number; maximumCents: number };
export const CITATIONS: { refundNotCounted: string; consentToShare: string; refundNotCountedMonths: number };
