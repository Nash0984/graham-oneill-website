// The State cost share tool. From fiscal year 2028 a State pays part of its SNAP benefit costs, set by its
// payment error rate (7 U.S.C. 2013(a)(2), added by Public Law 119-21 section 10105). The share for one
// rate comes from qc_platform's costShare(), copied unchanged into ../rules-engine/qc-platform, with the
// tiers in its rule snap.cost_share.tiers. Which year's rate applies, and the delay for a high rate, come
// from cost-share-rules.json, because costshare.ts leaves them out.
import { costShare } from '../rules-engine/qc-platform/server/domain/costshare.ts';
import { loadQcRuleSet } from '../rules-engine/qc-platform-rules.js';
import LAW from './cost-share-rules.json' with { type: 'json' };

const RULES = loadQcRuleSet();
const MAXIMUM_BENEFITS_CENTS = 20_000_000_000_000;
const HUNDREDTHS = 100;
const cite = (source) => ({ label: source.label, url: source.url, detail: null });

/** The tiers in force in a fiscal year, from the copied rule; fiscal year N starts on October 1 of N - 1. */
export function tiersFor(fiscalYear) {
  return RULES.resolve('snap.cost_share.tiers', { jurisdiction: 'US', rulesInForceOn: `${fiscalYear - 1}-10-01` }).rule.value;
}

const isRate = (value) => Number.isFinite(value) && value >= 0 && value <= 100 && Math.round(value * HUNDREDTHS) === value * HUNDREDTHS;

/** Checks the inputs, or throws a RangeError that says what is wrong. */
export function checkInputs({ rate2025Percent, rate2026Percent, benefitsCents }) {
  for (const [rate, year] of [[rate2025Percent, 2025], [rate2026Percent, 2026]]) {
    if (!isRate(rate)) throw new RangeError(`Enter the fiscal year ${year} rate from 0 to 100 percent, to two decimal places.`);
  }
  if (!Number.isInteger(benefitsCents) || benefitsCents < 0 || benefitsCents > MAXIMUM_BENEFITS_CENTS) {
    throw new RangeError('Enter a year of benefits from $0 to $200 billion.');
  }
}

/** The delayed implementation tests in clause (iii): rate times 1.5, at or above 20 percent. */
export function delayTests(rates) {
  return LAW.delay.tests.map((test) => {
    const rate = rates[test.rateYear];
    // Whole-number arithmetic: the rate in hundredths of a percent times the multiplier in tenths, so 13.33 x 1.5
    // stays 19.995 and is not rounded up to 20.
    const multiplierTenths = Math.round(LAW.delay.multiplier * 10);
    const productThousandths = Math.round(rate * HUNDREDTHS) * multiplierTenths;
    const productPercent = productThousandths / 1000;
    const delays = productThousandths >= LAW.delay.atOrAbovePercent * 1000;
    return { ...test, ratePercent: rate, productPercent, delays };
  });
}

/** The State share for fiscal years 2028 and 2029, which the 2025 and 2026 rates decide. */
export function stateCostShare(input) {
  checkInputs(input);
  const rates = { 2025: input.rate2025Percent, 2026: input.rate2026Percent };
  const tests = delayTests(rates);
  const delayed = tests.filter((test) => test.delays);
  // Both tests can be met. The statute gives each its own date and does not say which controls, so the
  // years between the two dates are left undecided rather than guessed.
  const earliestStart = delayed.length === 0 ? LAW.firstFiscalYear : Math.min(...delayed.map((test) => test.startsInstead));
  const latestStart = delayed.length === 0 ? LAW.firstFiscalYear : Math.max(...delayed.map((test) => test.startsInstead));
  const shareFor = (fiscalYear, rateYear) => {
    const share = costShare(rates[rateYear], input.benefitsCents, tiersFor(fiscalYear));
    return { rateYear, ratePercent: share.per, sharePct: share.sharePct, tier: share.tier, stateCostCents: share.stateCost };
  };
  const status = (fiscalYear) => (fiscalYear < earliestStart ? 'not_started' : fiscalYear < latestStart ? 'unclear' : 'in_effect');
  const choices = LAW.fiscalYear2028RateChoices.map((rateYear) => shareFor(LAW.firstFiscalYear, rateYear));
  const elected = choices.reduce((best, choice) => (choice.stateCostCents < best.stateCostCents ? choice : best), choices[0]);
  const laterYear = LAW.firstFiscalYear + 1;
  return {
    benefitsCents: input.benefitsCents,
    tests,
    startFiscalYear: earliestStart === latestStart ? earliestStart : null,
    years: [
      { fiscalYear: LAW.firstFiscalYear, status: status(LAW.firstFiscalYear), choices, elected },
      { fiscalYear: laterYear, status: status(laterYear), choices: [shareFor(laterYear, laterYear - LAW.laterYearsRateLag)], elected: null },
    ],
    nextRateYear: laterYear + 1 - LAW.laterYearsRateLag,
  };
}

/** The State share at each payment error rate from 0 to `topPercent`, for the chart. */
export function shareSteps(topPercent = 15) {
  const tiers = [...tiersFor(LAW.firstFiscalYear)].sort((a, b) => a.minPer - b.minPer);
  return tiers.map((tier, index) => ({ fromPercent: tier.minPer, toPercent: tiers[index + 1]?.minPer ?? topPercent, sharePct: tier.sharePct }));
}

export const LINKS = {
  statute: cite(LAW.sources.statute),
  publicLaw: cite(LAW.sources.publicLaw),
  nationalRate: cite(LAW.sources.nationalRate),
  stateRates: cite(LAW.sources.stateRates),
};
export const EXAMPLE = LAW.example;
export const DELAY = LAW.delay;
