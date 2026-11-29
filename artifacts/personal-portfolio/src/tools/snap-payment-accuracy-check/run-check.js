// The SNAP payment accuracy check. A quality control reviewer verifies a household's circumstances for the
// sample month, works the benefit again on the FNS-380 worksheet and compares it with what the agency
// issued. This file hands the reviewer's facts to qc_platform's calc() and variance(), copied unchanged into
// ../rules-engine/qc-platform, and reads the error tolerance threshold from the same copied rules. It adds
// the links in check-sources.json to the worksheet lines. No policy figure lives here.
import { variance } from '../rules-engine/qc-platform/server/domain/calc.ts';
import { loadQcRuleSet } from '../rules-engine/qc-platform-rules.js';
import SOURCES from './check-sources.json' with { type: 'json' };
import { MAXIMUM_HOUSEHOLD, MAXIMUM_MONTHLY_CENTS, REVIEW } from './sample-case.js';

const RULES = loadQcRuleSet();
const CONTEXT = { rules: RULES, scope: { jurisdiction: 'US', rulesInForceOn: REVIEW.rulesInForceOn } };
const S = SOURCES;
const cite = (source) => ({ label: source.label, url: source.url, detail: null });

/** Item 8 of the FNS-380-1 review schedule, as qc_platform's rule qc.item8 codes it. */
export const FINDINGS = {
  1: 'Correct',
  2: 'Overissuance',
  3: 'Underissuance',
  4: 'Ineligible',
};

const MONEY_FIELDS = ['issuedCents', 'earnedCents', 'unearnedCents', 'dependentCareCents', 'childSupportCents', 'medicalCents', 'rentCents', 'utilitiesCents'];
const isWholeCents = (value) => Number.isInteger(value) && value >= 0 && value <= MAXIMUM_MONTHLY_CENTS;

/** Checks a case and returns it, or throws a RangeError that says what is wrong. */
export function checkCase(input) {
  if (!Number.isInteger(input.householdSize) || input.householdSize < 1 || input.householdSize > MAXIMUM_HOUSEHOLD) {
    throw new RangeError(`Choose 1 to ${MAXIMUM_HOUSEHOLD} people.`);
  }
  for (const field of MONEY_FIELDS) {
    if (!isWholeCents(input[field])) throw new RangeError(`${field} must be whole cents from $0 to $20,000 a month.`);
  }
  if (input.issuedCents === 0) throw new RangeError('A reviewed active case was issued SNAP: enter more than $0.');
  if (!input.elderlyOrDisabled && input.medicalCents > 0) throw new RangeError('Only a household with someone elderly or disabled gets a medical deduction.');
  return input;
}

/** The error tolerance threshold for the sample month, in cents, from the copied rule snap.param.tolerance. */
export function toleranceCents() {
  return RULES.resolve('snap.param.tolerance', CONTEXT.scope).rule.value;
}

const people = (size) => `${size} ${size === 1 ? 'person' : 'people'}`;
const money = (cents) => `$${(cents / 100).toLocaleString('en-US')}`;

/** Runs the review: the benefit the verified facts support, the variance and whether it counts as an error. */
export function paymentAccuracyCheck(input) {
  const review = checkCase(input);
  const facts = {
    hh: review.householdSize,
    ed: review.elderlyOrDisabled,
    cat: false,
    earned: review.earnedCents,
    unearned: review.unearnedCents,
    medical: review.medicalCents,
    depcare: review.dependentCareCents,
    child: review.childSupportCents,
    rent: review.rentCents,
    util: review.utilitiesCents,
    homeless: false,
  };
  // The agency side is the amount it issued (authorizedCents), so its own figures are not needed; the
  // reviewer's facts stand in for them. Comparison II, when the visitor says the budget month had the same
  // circumstances, uses the same facts, which records Item 71 as "Comparison I equaled Comparison II".
  const result = variance(facts, facts, CONTEXT, review.sameInBudgetMonth ? facts : undefined, review.issuedCents);
  const verified = result.b;
  const L = verified.L;
  const size = review.householdSize;
  const elderly = review.elderlyOrDisabled;
  const grossLines = [
    { label: 'Earned income', cents: L[1], sources: [], entered: true },
    { label: 'Unearned income', cents: L[9] - L[1], sources: [], entered: true },
    { label: 'Total gross income', cents: L[9], sources: [] },
    { label: elderly ? 'Gross income limit (not applied: someone elderly or disabled)' : `Gross income limit for ${people(size)} (130% of poverty)`, cents: L[10], sources: [cite(S.cola), cite(S.incomeLimits)] },
  ];
  const netLines = verified.grossFail ? [] : [
    { label: 'Earned income deduction (20% of earned income)', cents: L[11], sources: [cite(S.earnedIncomeDeduction)] },
    { label: `Standard deduction for ${people(size)}`, cents: L[13], sources: [cite(S.cola), cite(S.standardDeduction)] },
    ...(elderly ? [{ label: 'Medical deduction (costs over $35)', cents: L[15], sources: [cite(S.medicalDeduction)] }] : []),
    { label: 'Dependent care deduction', cents: L[17], sources: [cite(S.dependentCareDeduction)] },
    { label: 'Child support paid deduction', cents: L[19], sources: [cite(S.childSupportDeduction)] },
    { label: 'Income after these deductions', cents: L[22], sources: [] },
    { label: 'Rent or mortgage plus utilities', cents: L[24], sources: [], entered: true },
    { label: 'Half of income after deductions', cents: L[23], sources: [cite(S.shelterDeduction)] },
    { label: elderly ? 'Shelter deduction: costs over that half, no cap' : `Shelter deduction: costs over that half, up to ${money(L[27])}`, cents: L[29], sources: [cite(S.cola), cite(S.shelterDeduction)] },
    { label: 'Net income', cents: L[30], sources: [cite(S.netIncomeRounding)] },
    { label: `Net income limit for ${people(size)} (100% of poverty)`, cents: L[31], sources: [cite(S.cola), cite(S.incomeLimits)] },
    { label: 'Household share: 30% of net income, rounded up', cents: L[33], sources: [cite(S.householdShare)] },
    { label: `Maximum SNAP for ${people(size)}`, cents: L[32], sources: [cite(S.cola)] },
  ];
  const thresholdCents = toleranceCents();
  return {
    issuedCents: review.issuedCents,
    correctCents: verified.allot,
    eligible: verified.elig,
    ineligibleReason: verified.elig ? null : verified.reason,
    grossFail: verified.grossFail,
    netFail: verified.netFail,
    differenceCents: result.amt,
    finding: FINDINGS[result.code],
    findingCode: result.code,
    countsAsError: result.over,
    thresholdCents,
    comparisonII: result.comparisonII,
    item71: result.item71,
    lines: [
      ...grossLines,
      ...netLines,
      { label: 'Correct SNAP for the month', cents: verified.allot, sources: [] },
      { label: 'SNAP the agency issued', cents: review.issuedCents, sources: [cite(S.compareToAuthorized)] },
      { label: 'Difference', cents: result.amt, sources: [cite(S.errorAnalysis)] },
      { label: 'Error tolerance threshold', cents: thresholdCents, sources: [cite(S.thresholdTable), cite(S.thresholdRule)] },
    ],
  };
}

/** Links the page shows beside the finding. */
export const LINKS = {
  threshold: cite(S.thresholdTable),
  thresholdRule: cite(S.thresholdRule),
  errorAnalysis: cite(S.errorAnalysis),
  handbook310: cite(S.handbook310),
};
