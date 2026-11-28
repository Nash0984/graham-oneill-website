// The tax credits and benefits screening. The federal tax return follows the IRS worksheets for a head of
// household with two qualifying children: the Tax Table, the EIC Table and Schedule 8812. The figures come
// from federal-tax-rules-2026.json. The SNAP screen asks qc_platform's calc(), copied unchanged into
// ../rules-engine/qc-platform, with the federal figures for the 48 States and DC.
import { calc } from '../rules-engine/qc-platform/server/domain/calc.ts';
import { loadQcRuleSet } from '../rules-engine/qc-platform-rules.js';
import RULES from './federal-tax-rules-2026.json' with { type: 'json' };
import { SAMPLE_FAMILY } from './sample-family.js';

const CENTS_PER_DOLLAR = 100;
const PERCENT = 100;
const BASIS_POINTS = 10_000;
const MONTHS_PER_YEAR = 12;
const CHILDREN = RULES.earnedIncomeCredit.qualifyingChildren;

/** Rounds a non-negative amount, given in cents times `scale`, to whole dollars, half up, as the IRS tables do. */
const toDollars = (amount, scale) => {
  const unit = CENTS_PER_DOLLAR * scale;
  return Math.floor((amount + unit / 2) / unit) * CENTS_PER_DOLLAR;
};

/** The Tax Table row's midpoint for a taxable income, in cents. */
function taxTableMidpoint(taxableCents) {
  const row = RULES.taxTable.rows.find((entry) => taxableCents >= entry.fromCents && taxableCents < entry.toCents);
  if (!row) throw new Error('This tool covers taxable income under $100,000, the top of the Tax Table.');
  const from = row.widthCents ? row.fromCents + Math.floor((taxableCents - row.fromCents) / row.widthCents) * row.widthCents : row.fromCents;
  const to = row.widthCents ? from + row.widthCents : row.toCents;
  return (from + to) / 2;
}

/** Tax on taxable income from the Tax Table, using the head of household rates. */
export function taxFromTable(taxableCents) {
  if (taxableCents > RULES.taxRates.upToCents) throw new Error('This tool covers the 10% and 12% rates only.');
  const midpoint = taxTableMidpoint(taxableCents);
  const bracket = RULES.taxRates.brackets.filter((entry) => midpoint > entry.overCents).at(-1);
  return toDollars(bracket.baseCents * PERCENT + (midpoint - bracket.overCents) * bracket.ratePercent, PERCENT);
}

/** The EIC Table amount for two qualifying children, figured at the $50 row's midpoint. */
export function earnedIncomeCredit(earnedCents) {
  const eic = RULES.earnedIncomeCredit;
  if (earnedCents < CENTS_PER_DOLLAR || earnedCents >= eic.completedPhaseoutCents) return 0;
  const rowStart = earnedCents < eic.tableRowWidthCents ? CENTS_PER_DOLLAR : Math.floor(earnedCents / eic.tableRowWidthCents) * eic.tableRowWidthCents;
  const rowEnd = earnedCents < eic.tableRowWidthCents ? eic.tableRowWidthCents : rowStart + eic.tableRowWidthCents;
  const midpoint = (rowStart + rowEnd) / 2;
  if (midpoint < eic.earnedIncomeAmountCents) return toDollars(midpoint * eic.creditRatePercent, PERCENT);
  if (midpoint <= eic.thresholdPhaseoutCents) return eic.maximumCreditCents;
  const credit = eic.maximumCreditCents * BASIS_POINTS - (midpoint - eic.thresholdPhaseoutCents) * eic.phaseoutRateBasisPoints;
  return credit > 0 ? toDollars(credit, BASIS_POINTS) : 0;
}

/** The federal return for W-2 wages, line by line. */
export function taxReturn(wagesCents) {
  const ctc = RULES.childTaxCredit;
  const taxableCents = Math.max(0, wagesCents - RULES.standardDeduction.cents);
  const taxCents = taxFromTable(taxableCents);
  const childCreditCents = ctc.perChildCents * CHILDREN;
  const childCreditUsedCents = Math.min(childCreditCents, taxCents);
  const earnedOverFloorCents = Math.max(0, wagesCents - ctc.earnedIncomeFloorCents);
  const refundableChildCreditCents = Math.min(
    childCreditCents - childCreditUsedCents,
    ctc.refundablePerChildCents * CHILDREN,
    toDollars(earnedOverFloorCents * ctc.refundableRatePercent, PERCENT),
  );
  const eitcCents = earnedIncomeCredit(wagesCents);
  const taxOwedCents = taxCents - childCreditUsedCents;
  const refundCents = eitcCents + refundableChildCreditCents + SAMPLE_FAMILY.withheldCents - taxOwedCents;
  return {
    wagesCents,
    standardDeductionCents: RULES.standardDeduction.cents,
    taxableCents,
    taxCents,
    childCreditCents,
    childCreditUsedCents,
    refundableChildCreditCents,
    eitcCents,
    taxOwedCents,
    refundCents,
    lines: [
      { label: 'W-2 wages', cents: wagesCents, citation: null },
      { label: 'Standard deduction', cents: RULES.standardDeduction.cents, citation: RULES.standardDeduction.citation },
      { label: 'Taxable income', cents: taxableCents, citation: null },
      { label: 'Tax', cents: taxCents, citation: `${RULES.taxRates.citation}; ${RULES.taxTable.citation}` },
      { label: 'Child Tax Credit used against the tax', cents: childCreditUsedCents, citation: RULES.childTaxCredit.citation },
      { label: 'Child Tax Credit paid as a refund', cents: refundableChildCreditCents, citation: RULES.childTaxCredit.citation },
      { label: 'Earned Income Tax Credit', cents: eitcCents, citation: `${RULES.earnedIncomeCredit.citation}; ${RULES.earnedIncomeCredit.tableCitation}` },
      { label: 'Refund', cents: refundCents, citation: null },
    ],
  };
}

const SNAP_RULES = loadQcRuleSet();
const SNAP_CONTEXT = { rules: SNAP_RULES, scope: { jurisdiction: 'US', rulesInForceOn: SAMPLE_FAMILY.screeningRulesOn } };

/** A SNAP screen on the same pay, a month at a time. The refund is left out, as 26 U.S.C. 6409 requires. */
export function snapScreen(wagesCents) {
  const monthlyPayCents = Math.round(wagesCents / MONTHS_PER_YEAR);
  const result = calc({
    hh: SAMPLE_FAMILY.householdSize,
    ed: false,
    cat: false,
    earned: monthlyPayCents,
    unearned: 0,
    medical: 0,
    depcare: 0,
    child: 0,
    rent: SAMPLE_FAMILY.rentCents,
    util: 0,
    homeless: false,
  }, SNAP_CONTEXT);
  const citationOf = (id) => result.trace.find((entry) => entry.id === id)?.citation ?? null;
  return {
    monthlyPayCents,
    eligible: result.elig,
    ineligibleReason: result.elig ? null : result.reason,
    benefitCents: result.allot,
    maximumBenefitCents: result.L[32],
    grossLimitCents: result.trace.find((entry) => entry.id === 'snap.param.gross_limit')?.value?.[String(SAMPLE_FAMILY.householdSize)] ?? null,
    maximumCitation: citationOf('snap.param.tfp'),
    grossLimitCitation: citationOf('snap.param.gross_limit'),
  };
}

/** Points along the two-child EIC curve for the step 2 picture, from $0 to where the credit ends. */
export const EIC_CURVE = {
  phaseInEndCents: RULES.earnedIncomeCredit.earnedIncomeAmountCents,
  plateauEndCents: RULES.earnedIncomeCredit.thresholdPhaseoutCents,
  endCents: RULES.earnedIncomeCredit.completedPhaseoutCents,
  maximumCents: RULES.earnedIncomeCredit.maximumCreditCents,
};

export const CITATIONS = {
  refundNotCounted: RULES.refundNotCounted.citation,
  consentToShare: RULES.consentToShare.citation,
  refundNotCountedMonths: RULES.refundNotCounted.months,
};
