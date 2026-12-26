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
  /** The agency holds a household of this size to the net income limit under its own gross limit too. */
  netTest: boolean;
  /** What a reader should know where the agency's rule is of two minds on that, or null. */
  netNote: string | null;
  /** A higher limit that applies if a fact the intake leaves open is true, with the words for that fact, or null. */
  higher: { incomeLimitCents: number; when: string } | null;
  /** The limit on cash and bank accounts that applies, or null where the agency has no asset test for this household. */
  assetLimitCents: number | null;
  assetFail: boolean;
  /** What else a reader should know about the agency's income limit, or null. */
  note: string | null;
  /** The condition on the agency's raised asset limit, when the household's cash is over the federal one, or null. */
  assetNote: string | null;
  incomeSources: Source[];
  assetSources: Source[];
  netSources: Source[];
  chart: Source;
}
/** The shared rules' record of an agency's own limits, or null where it uses only the federal ones. */
export function limitsRecord(jurisdiction: string): {
  groups: { who: string; gross_income_limit_percent_of_poverty: number; gross_income_limit_monthly_cents_by_household_size: Record<string, number> | null }[];
  asset_limit_cents: number | null; asset_limit_with_an_elderly_or_disabled_member_cents: number | null; net_income_test_applies: boolean | null;
} | null;
export function snapLimits(household: {
  jurisdiction?: string; size: number; elderlyOrDisabled: boolean; everyMember?: boolean | null; everyAdult?: boolean | null; childCareCents?: number;
  earnedCents: number; grossCents: number; netLimitCents: number; liquidResourcesCents?: number;
}): SnapLimits;
