// Types for run-check.js, so the site's pages type-check without compiling the copied qc_platform code.
import type { Line, Source } from '../tax-credits-and-benefits-screening/run-screening.js';
export interface ReviewCase {
  issuedCents: number;
  householdSize: number;
  elderlyOrDisabled: boolean;
  earnedCents: number;
  unearnedCents: number;
  dependentCareCents: number;
  childSupportCents: number;
  medicalCents: number;
  rentCents: number;
  utilitiesCents: number;
  sameInBudgetMonth: boolean;
}
export interface PaymentAccuracyResult {
  issuedCents: number;
  correctCents: number;
  eligible: boolean;
  ineligibleReason: string | null;
  grossFail: boolean;
  netFail: boolean;
  differenceCents: number;
  finding: string;
  findingCode: 1 | 2 | 3 | 4;
  countsAsError: boolean | null;
  thresholdCents: number;
  comparisonII: 'not_applicable' | 'not_needed' | 'done' | 'required' | 'ineligible_unresolved' | 'threshold_unpublished';
  item71: 1 | 2 | 3 | 4 | 5 | null;
  lines: Line[];
}
export const FINDINGS: Record<1 | 2 | 3 | 4, string>;
export function checkCase(review: ReviewCase): ReviewCase;
export function toleranceCents(): number;
export function paymentAccuracyCheck(review: ReviewCase): PaymentAccuracyResult;
export const LINKS: { threshold: Source; thresholdRule: Source; errorAnalysis: Source; handbook310: Source };
