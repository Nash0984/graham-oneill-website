// Types for snap-income-and-asset-limits.js.
import type { Source } from './run-screening.js';

export interface SnapLimits {
  /** The percent of poverty the agency's own gross income limit is set at for this household, or null where it uses only the federal one. */
  percent: number | null;
  incomeLimitCents: number | null;
  /** Pay is at or under the agency's own gross income limit. */
  underIncome: boolean;
  /** Under the agency's own income and asset limits (7 CFR 273.2(j)(2)), so the federal gross income test does not apply. */
  categorical: boolean;
  /** The limit on cash and bank accounts that applies, or null where the agency has no asset test for this household. */
  assetLimitCents: number | null;
  assetFail: boolean;
  /** What else a reader should know about the agency's income limit, or null. */
  note: string | null;
  /** The condition on the agency's raised asset limit, when the household's cash is over the federal one, or null. */
  assetNote: string | null;
  incomeSources: Source[];
  assetSources: Source[];
  chart: Source;
}
export function snapLimits(household: {
  jurisdiction?: string; size: number; elderlyOrDisabled: boolean; childCareCents?: number; earnedCents: number; grossCents: number; liquidResourcesCents?: number;
}): SnapLimits;
