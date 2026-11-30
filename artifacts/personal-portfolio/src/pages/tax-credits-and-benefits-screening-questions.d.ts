// Types for tax-credits-and-benefits-screening-questions.js.
import type { FilingStatus } from '@/tools/tax-credits-and-benefits-screening/run-screening.js';
export const FILING_STATUSES: { id: FilingStatus; label: string; needsChild: boolean }[];
export const LIMITS: { maximumChildren: number; maximumWagesCents: number };
