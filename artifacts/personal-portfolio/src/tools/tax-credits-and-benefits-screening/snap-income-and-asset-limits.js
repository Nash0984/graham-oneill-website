// The SNAP gross income and asset limits where the household lives. 7 CFR 273.2(j)(2) lets a SNAP agency count a household as
// categorically eligible through a benefit paid for with TANF money, such as a brochure, at up to 200 percent of the poverty
// guideline. USDA calls it broad-based categorical eligibility. 42 of the 51 jurisdictions the intake offers use it. There a
// household under the agency's own limit passes the income tests, and in most of them no asset test applies. A household
// over that limit, or in a jurisdiction without the option, follows the federal limits: 130 percent of poverty, unless a
// member is 60 or older or disabled, then net income at 100 percent, and the asset limits of 7 CFR 273.8.
//
// The shared rules hold each percent, and not the dollar limits, the household types or every asset limit, so
// snap-income-and-asset-limits.json holds them as the agencies print them, read December 26, 2026. Agencies round the same
// percent differently, so the figures are the printed ones and never worked out here. Alabama, Georgia, Oklahoma and South
// Carolina use the federal 130 percent, and Arkansas's chart still has last year's 165 percent column, so those five have
// USDA's figures. Rhode Island's, Kentucky's and Arkansas's own manuals also mention the net income limit, which the
// federal rule takes off a categorically eligible household, so the screen does not apply it.
// tests/tools-snap-income-and-asset-limits.test.mjs checks every figure against the poverty guideline and USDA's chart.
import LIMITS from './snap-income-and-asset-limits.json' with { type: 'json' };

const CENTS_PER_DOLLAR = 100;
const dated = (source) => ({ ...source, detail: null, checkedOn: LIMITS.checkedOn });
/** The household types a limit can be for, as the agencies name them. The first type listed that fits a household sets its limit. */
const FITS = {
  all: () => true,
  elderlyOrDisabled: (household) => household.elderlyOrDisabled,
  dependentCare: (household) => household.childCareCents > 0,
  earned: (household) => household.earnedCents > 0,
};
const inCents = (dollars, elderlyOrDisabled) => (elderlyOrDisabled ? dollars.elderlyOrDisabled : dollars.standard) * CENTS_PER_DOLLAR;

/**
 * The limits for one household. `underIncome` is true when its pay is under its agency's own income limit, and `categorical` when
 * its cash and bank accounts are too, so the federal gross and net income tests do not apply to it (7 CFR 273.2(j)(2)(v)).
 * `liquidResourcesCents` is undefined when the intake did not give the cash and bank accounts; no asset test runs then.
 */
export function snapLimits({ jurisdiction = '', size, elderlyOrDisabled, childCareCents = 0, earnedCents, grossCents, liquidResourcesCents }) {
  const option = Object.hasOwn(LIMITS.jurisdictions, jurisdiction) ? LIMITS.jurisdictions[jurisdiction] : null;
  const group = option?.groups.find((entry) => FITS[entry.who]({ elderlyOrDisabled, childCareCents, earnedCents })) ?? null;
  const incomeLimitCents = group ? group.monthlyDollars[size - 1] * CENTS_PER_DOLLAR : null;
  const optionAssetsCents = option?.assetLimitDollars ? inCents(option.assetLimitDollars, elderlyOrDisabled) : null;
  const underIncome = group !== null && grossCents <= incomeLimitCents;
  // The asset limit that applies: the agency's own under its income limit, or the federal one.
  const assetLimitCents = underIncome ? optionAssetsCents : inCents(LIMITS.regularAssetLimitDollars, elderlyOrDisabled);
  const assetFail = assetLimitCents !== null && liquidResourcesCents !== undefined && liquidResourcesCents > assetLimitCents;
  const categorical = underIncome && !assetFail;
  return {
    percent: group?.percent ?? null,
    incomeLimitCents,
    underIncome,
    categorical,
    assetLimitCents,
    assetFail,
    note: option?.note ?? null,
    // An agency that raises the asset limit only for a time says so, once a household needs the raised part.
    assetNote: categorical && option.assetNote && liquidResourcesCents > inCents(LIMITS.regularAssetLimitDollars, elderlyOrDisabled) ? option.assetNote : null,
    incomeSources: option ? option.sources.map(dated) : [],
    assetSources: underIncome ? option.sources.map(dated) : [dated(LIMITS.regularAssetSource)],
    chart: dated(LIMITS.chart),
  };
}
