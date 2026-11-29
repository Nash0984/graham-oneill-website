// Types for run-cost-share.js, so the site's pages type-check without compiling the copied qc_platform code.
import type { Source } from '../tax-credits-and-benefits-screening/run-screening.js';
export interface CostShareInput { rate2025Percent: number; rate2026Percent: number; benefitsCents: number }
export interface DelayTest { rateYear: number; startsInstead: number; clause: string; ratePercent: number; productPercent: number; delays: boolean }
export interface YearShare { rateYear: number; ratePercent: number; sharePct: number; tier: string; stateCostCents: number }
export interface FiscalYearResult { fiscalYear: number; status: 'not_started' | 'unclear' | 'in_effect'; choices: YearShare[]; elected: YearShare | null }
export interface CostShareResult { benefitsCents: number; tests: DelayTest[]; startFiscalYear: number | null; years: FiscalYearResult[]; nextRateYear: number }
export interface ShareStep { fromPercent: number; toPercent: number; sharePct: number }
export function tiersFor(fiscalYear: number): { minPer: number; sharePct: number }[];
export function checkInputs(input: CostShareInput): void;
export function delayTests(rates: Record<number, number>): DelayTest[];
export function stateCostShare(input: CostShareInput): CostShareResult;
export function shareSteps(topPercent?: number): ShareStep[];
export const LINKS: { statute: Source; publicLaw: Source; nationalRate: Source; stateRates: Source };
export const EXAMPLE: CostShareInput;
export const DELAY: { multiplier: number; atOrAbovePercent: number };
