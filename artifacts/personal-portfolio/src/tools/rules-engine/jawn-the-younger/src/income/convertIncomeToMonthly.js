// Turns pay received weekly, every two weeks, twice a month or monthly into a monthly amount (7 CFR 273.10(c)(2)(i)).
// Money is integer cents throughout; the exact product is kept as a fraction and rounded once to the cent and once to
// the whole dollar. An unknown pay frequency, or an agency method that needs facts not given, answers "unknown".
import { readFileSync } from 'node:fs';

// eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed rule file inside the repo, never built from a request
const CONVERSION = JSON.parse(readFileSync(new URL('../../rules/income-conversion/snap-monthly-income-conversion.json', import.meta.url), 'utf8'));
const FREQUENCIES = Object.keys(CONVERSION.federalMultipliers);

export const INCOME_CONVERSION_RULES = CONVERSION;

const roundHalfUp = (numerator, denominator) => (numerator * 2n + denominator) / (denominator * 2n);
const unknown = (reason, method) => ({ status: 'unknown', monthlyCents: null, monthlyWholeDollars: null, method, reason, citation: CONVERSION.citations.agencyChoice });

export function convertIncomeToMonthly({ amountCents, payFrequency, method = 'federal_multipliers', paymentsInMonth } = {}) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError('amountCents must be a non-negative whole number of cents.');
  }
  if (payFrequency === 'unknown') return unknown('The pay frequency is unknown, so the monthly amount cannot be worked out.', method);
  if (!FREQUENCIES.includes(payFrequency)) throw new RangeError(`payFrequency must be one of: ${[...FREQUENCIES, 'unknown'].join(', ')}.`);
  if (!CONVERSION.methods.includes(method)) throw new RangeError(`method must be one of: ${CONVERSION.methods.join(', ')}.`);
  let numerator;
  let denominator;
  let citation;
  if (method === 'federal_multipliers' || payFrequency === 'monthly') {
    ({ numerator, denominator, citation } = Object.entries(CONVERSION.federalMultipliers).find(([name]) => name === payFrequency)[1]);
  } else if (method === 'exact_monthly_figure') {
    if (!Number.isInteger(paymentsInMonth) || paymentsInMonth < 0 || paymentsInMonth > 31) {
      return unknown('The exact monthly figure needs the number of payments in the month.', method);
    }
    numerator = paymentsInMonth;
    denominator = 1;
    citation = CONVERSION.citations.agencyChoice;
  } else {
    return unknown('The agency public assistance conversion standard is not recorded here.', method);
  }
  const exact = BigInt(amountCents) * BigInt(numerator);
  // No rule caps pay. The only limit is exactness: a product past the safe integer range is refused, never rounded.
  if (exact > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('amountCents is too large to convert to a monthly amount exactly.');
  const divisor = BigInt(denominator);
  const monthlyCents = roundHalfUp(exact, divisor);
  const monthlyWholeDollars = roundHalfUp(exact, divisor * 100n);
  return {
    status: 'converted',
    payFrequency,
    method,
    exactMonthlyCents: { numerator: Number(exact), denominator },
    monthlyCents: Number(monthlyCents),
    monthlyWholeDollars: Number(monthlyWholeDollars),
    citation,
    roundingCitation: CONVERSION.citations.rounding,
  };
}
