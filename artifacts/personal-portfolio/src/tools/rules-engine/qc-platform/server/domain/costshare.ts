// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Works out the State share of SNAP benefit costs from a payment error rate and tier table, returning the share, tier and State cost in cents.
 * @module domain/costshare
 * @see 7 USC 2013(a)(2)(B)
 * @remarks
 * Data handled: none - aggregate rates and dollars only.
 * Access: none - pure computation.
 */
/**
 * Tier cutoffs and shares come from the `costShareTiers` parameter (fiscal-year versioned).
 * NOT MODELLED: the caller passes the rate. The statute uses the rate of the third fiscal year before the year being shared (FY2030 uses FY2027).
 */
export interface CostShare {
  per: number;
  sharePct: number;
  benefitCosts: number;
  stateCost: number;
  tier: string;
}

export interface CostShareTier {
  minPer: number;
  sharePct: number;
}
const fmt = (n: number) => `${n}%`;

/** `benefitCosts` and the returned `stateCost` are whole cents. */
export function costShare(
  perPercent: number,
  benefitCosts: number,
  tiers: CostShareTier[],
): CostShare {
  if (!tiers.length) throw new RangeError("No cost-share tiers are defined");
  if (!Number.isFinite(perPercent) || perPercent < 0)
    throw new RangeError("PER must be a non-negative number of percent");
  if (!Number.isInteger(benefitCosts) || benefitCosts < 0)
    throw new RangeError(
      "Benefit costs must be a non-negative whole number of cents",
    );
  const sorted = [...tiers].sort((a, b) => a.minPer - b.minPer);
  const i = sorted.reduce((hit, t, k) => (perPercent >= t.minPer ? k : hit), 0);
  const sharePct = sorted[i].sharePct;
  const next = sorted[i + 1];
  const tier = next
    ? `${fmt(sorted[i].minPer)} to below ${fmt(next.minPer)}`
    : `${fmt(sorted[i].minPer)} or more`;
  return {
    per: perPercent,
    sharePct,
    benefitCosts,
    stateCost: Math.round((benefitCosts * sharePct) / 100),
    tier,
  };
}
