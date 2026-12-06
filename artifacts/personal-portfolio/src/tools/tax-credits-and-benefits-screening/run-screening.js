// The tax credits and SNAP screening. The federal tax return follows the IRS worksheets for W-2 wages:
// the Tax Table, the EIC Table and Schedule 8812, for a single filer, a head of household or a married couple
// filing jointly with 0 to 5 children under 17. The figures come from federal-tax-rules-2026.json. The SNAP
// screen asks qc_platform's calc(), copied unchanged into ../rules-engine/qc-platform, with the federal
// figures for the 48 States and DC, and shows its worksheet lines with the sources in snap-sources.json.
import { calc } from '../rules-engine/qc-platform/server/domain/calc.ts';
import { loadSnapWorksheetRuleSet } from '../rules-engine/qc-platform-snap-worksheet-rules.js';
import RULES from './federal-tax-rules-2026.json' with { type: 'json' };
import SNAP_SOURCES from './snap-sources.json' with { type: 'json' };
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY } from './sample-family.js';

const CENTS_PER_DOLLAR = 100;
const PERCENT = 100;
const BASIS_POINTS = 10_000;
const MONTHS_PER_YEAR = 12;
const SOURCE = RULES.sources;

/** A source a visitor can open: its label, a link, and the part of it a line relies on. */
const cite = (source, detail) => ({ label: source.label, url: source.url, detail: detail ?? null });

/** Rounds a non-negative amount, given in cents times `scale`, to whole dollars, half up, as the IRS tables do. */
const toDollars = (amount, scale) => {
  const unit = CENTS_PER_DOLLAR * scale;
  return Math.floor((amount + unit / 2) / unit) * CENTS_PER_DOLLAR;
};

const isWholeCents = (value, maximum) => Number.isInteger(value) && value >= 0 && value <= maximum;

/** Checks a household and returns it with its filing status rules, or throws a RangeError that says what is wrong. */
export function checkHousehold(household) {
  const status = RULES.filingStatuses[household.filingStatus];
  if (!status) throw new RangeError('Choose single, head of household or married filing jointly.');
  if (!Number.isInteger(household.children) || household.children < 0 || household.children > RULES.limits.maximumChildren) {
    throw new RangeError(`Choose 0 to ${RULES.limits.maximumChildren} children.`);
  }
  if (status.needsChild && household.children === 0) throw new RangeError('Head of household needs a qualifying child.');
  for (const field of ['eicChildren', 'ctcChildren', 'otherDependents']) {
    const value = household[field];
    if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > RULES.limits.maximumChildren)) throw new RangeError(`Choose 0 to ${RULES.limits.maximumChildren} for ${field}.`);
  }
  if (!isWholeCents(household.wagesCents, RULES.limits.maximumWagesCents)) throw new RangeError('Enter wages from $0 to $100,000.');
  if (!isWholeCents(household.withheldCents, household.wagesCents)) throw new RangeError('Tax withheld cannot be more than the wages.');
  for (const [field, name] of [['rentCents', 'Rent'], ['childCareCents', 'Child care']]) {
    if (!isWholeCents(household[field], MAXIMUM_MONTHLY_COST_CENTS)) throw new RangeError(`${name} must be from $0 to $10,000 a month.`);
  }
  return { ...household, status, householdSize: status.adults + household.children };
}

/** The Tax Table row's midpoint for a taxable income, in cents. */
function taxTableMidpoint(taxableCents) {
  const row = RULES.taxTable.rows.find((entry) => taxableCents >= entry.fromCents && taxableCents < entry.toCents);
  if (!row) throw new RangeError('This tool covers taxable income under $100,000, the top of the Tax Table.');
  const from = row.widthCents ? row.fromCents + Math.floor((taxableCents - row.fromCents) / row.widthCents) * row.widthCents : row.fromCents;
  const to = row.widthCents ? from + row.widthCents : row.toCents;
  return (from + to) / 2;
}

/** Tax on taxable income from the Tax Table, using the filing status's rates. */
export function taxFromTable(taxableCents, filingStatus = SAMPLE_FAMILY.filingStatus) {
  const midpoint = taxTableMidpoint(taxableCents);
  const bracket = RULES.filingStatuses[filingStatus].brackets.filter((entry) => midpoint > entry.overCents).at(-1);
  return toDollars(bracket.baseCents * PERCENT + (midpoint - bracket.overCents) * bracket.ratePercent, PERCENT);
}

/** The EIC Table's figures for a number of children; the last column covers three or more. */
const eicFor = (children) => {
  const columns = RULES.earnedIncomeCredit.byChildren;
  return columns[Math.min(children, columns.length - 1)];
};

/** The EIC Table amount for earned income, figured at the $50 row's midpoint. */
export function earnedIncomeCredit(earnedCents, children = SAMPLE_FAMILY.children, joint = false) {
  const eic = eicFor(children);
  const width = RULES.earnedIncomeCredit.tableRowWidthCents;
  const threshold = joint ? eic.thresholdPhaseoutCents.joint : eic.thresholdPhaseoutCents.other;
  const end = joint ? eic.completedPhaseoutCents.joint : eic.completedPhaseoutCents.other;
  if (earnedCents < CENTS_PER_DOLLAR || earnedCents >= end) return 0;
  const rowStart = earnedCents < width ? CENTS_PER_DOLLAR : Math.floor(earnedCents / width) * width;
  const rowEnd = earnedCents < width ? width : rowStart + width;
  const midpoint = (rowStart + rowEnd) / 2;
  if (midpoint < eic.earnedIncomeAmountCents) {
    return Math.min(eic.maximumCreditCents, toDollars(midpoint * eic.creditRateBasisPoints, BASIS_POINTS));
  }
  if (midpoint <= threshold) return eic.maximumCreditCents;
  const credit = eic.maximumCreditCents * BASIS_POINTS - (midpoint - threshold) * eic.phaseoutRateBasisPoints;
  return credit > 0 ? toDollars(credit, BASIS_POINTS) : 0;
}

/** The federal return for W-2 wages, line by line, each line with the sources it relies on. */
export function taxReturn(input) {
  const household = checkHousehold(input);
  const { status, children, wagesCents, withheldCents } = household;
  const joint = household.filingStatus === 'married_filing_jointly';
  const ctc = RULES.childTaxCredit;
  // A household table gives the counts the credits use. A plain child count gives the same number to each.
  const eicChildren = household.eicChildren ?? children;
  const ctcChildren = household.ctcChildren ?? children;
  const otherDependents = household.otherDependents ?? 0;
  const eic = eicFor(eicChildren);
  const taxableCents = Math.max(0, wagesCents - status.standardDeductionCents);
  const taxCents = taxFromTable(taxableCents, household.filingStatus);
  const childCreditCents = ctc.perChildCents * ctcChildren + ctc.otherDependentCents * otherDependents;
  const childCreditUsedCents = Math.min(childCreditCents, taxCents);
  const earnedOverFloorCents = Math.max(0, wagesCents - ctc.earnedIncomeFloorCents);
  const refundableChildCreditCents = Math.min(
    childCreditCents - childCreditUsedCents,
    ctc.refundablePerChildCents * ctcChildren,
    toDollars(earnedOverFloorCents * ctc.refundableRatePercent, PERCENT),
  );
  const eitcCents = household.earnedCreditOpen === false ? 0 : earnedIncomeCredit(wagesCents, eicChildren, joint);
  const taxOwedCents = taxCents - childCreditUsedCents;
  const refundCents = eitcCents + refundableChildCreditCents + withheldCents - taxOwedCents;
  const revProc = (detail) => cite(SOURCE.revProc, detail);
  const instructions = (detail) => cite(SOURCE.form1040Instructions, detail);
  const childCreditSources = [
    ...(ctcChildren ? [revProc(ctc.citation), cite(SOURCE.childCreditStatute, ctc.statuteCitation)] : []),
    ...(otherDependents ? [cite(SOURCE.childCreditStatute, ctc.otherDependentCitation)] : []),
  ];
  const creditName = otherDependents ? 'Child Tax Credit and credit for other dependents' : 'Child Tax Credit';
  return {
    filingStatus: household.filingStatus,
    children,
    wagesCents,
    withheldCents,
    standardDeductionCents: status.standardDeductionCents,
    taxableCents,
    taxCents,
    childCreditCents,
    childCreditUsedCents,
    refundableChildCreditCents,
    eicChildren,
    ctcChildren,
    otherDependents,
    eitcCents,
    taxOwedCents,
    refundCents,
    lines: [
      { label: 'W-2 wages', cents: wagesCents, sources: [], entered: true },
      { label: `Standard deduction, ${status.label.toLowerCase()}`, cents: status.standardDeductionCents, sources: [revProc(status.standardDeductionCitation)] },
      { label: 'Taxable income', cents: taxableCents, sources: [] },
      { label: 'Income tax', cents: taxCents, sources: [revProc(status.bracketCitation), instructions(RULES.taxTable.citation)] },
      { label: `${creditName} used against the tax`, cents: childCreditUsedCents, sources: childCreditSources },
      { label: 'Tax owed after credits', cents: taxOwedCents, sources: [] },
      { label: 'Child Tax Credit paid as a refund', cents: refundableChildCreditCents, sources: ctcChildren ? childCreditSources : [] },
      { label: 'Earned Income Tax Credit', cents: eitcCents, sources: [revProc(eic.citation), cite(SOURCE.eitcStatute, RULES.earnedIncomeCredit.statuteCitation), instructions(RULES.earnedIncomeCredit.tableCitation)] },
      { label: 'Federal tax withheld', cents: withheldCents, sources: [], entered: true },
      { label: refundCents >= 0 ? 'Refund' : 'Amount owed', cents: Math.abs(refundCents), sources: [] },
    ],
  };
}

const SNAP_RULES = loadSnapWorksheetRuleSet();
const SNAP_CONTEXT = { rules: SNAP_RULES, scope: { jurisdiction: 'US', rulesInForceOn: SAMPLE_FAMILY.screeningRulesOn } };
const S = SNAP_SOURCES;

/** A SNAP screen on the same pay, a month at a time. The refund is left out, as 26 U.S.C. 6409 requires. */
export function snapScreen(input) {
  const household = checkHousehold(input);
  const size = household.householdSize;
  const monthlyPayCents = Math.round(household.wagesCents / MONTHS_PER_YEAR);
  const result = calc({
    hh: size,
    ed: false,
    cat: false,
    earned: monthlyPayCents,
    unearned: 0,
    medical: 0,
    depcare: household.childCareCents,
    child: 0,
    rent: household.rentCents,
    util: 0,
    homeless: false,
  }, SNAP_CONTEXT);
  const L = result.L;
  const people = `${size} ${size === 1 ? 'person' : 'people'}`;
  const grossLines = [
    { label: 'Gross monthly pay', cents: L[9], sources: [] },
    { label: `Gross income limit for ${people} (130% of poverty)`, cents: L[10], sources: [cite(S.cola), cite(S.incomeLimits)] },
  ];
  const netLines = result.grossFail ? [] : [
    { label: 'Earned income deduction (20% of pay)', cents: L[11], sources: [cite(S.earnedIncomeDeduction)] },
    { label: `Standard deduction for ${people}`, cents: L[13], sources: [cite(S.cola), cite(S.standardDeduction)] },
    { label: 'Child care (dependent care deduction)', cents: L[17], sources: [cite(S.dependentCareDeduction)] },
    { label: 'Income after these deductions', cents: L[22], sources: [] },
    { label: 'Rent, utilities included', cents: L[24], sources: [], entered: true },
    { label: 'Half of income after deductions', cents: L[23], sources: [cite(S.shelterDeduction)] },
    { label: `Shelter deduction: rent over that half, up to ${money(L[27])}`, cents: L[29], sources: [cite(S.cola), cite(S.shelterDeduction)] },
    { label: 'Net income', cents: L[30], sources: [cite(S.netIncomeRounding)] },
    { label: `Net income limit for ${people} (100% of poverty)`, cents: L[31], sources: [cite(S.cola), cite(S.incomeLimits)] },
    { label: 'Household share: 30% of net income, rounded up', cents: L[33], sources: [cite(S.householdShare)] },
    { label: `Maximum SNAP for ${people}`, cents: L[32], sources: [cite(S.cola)] },
    { label: 'Estimated SNAP a month', cents: result.allot, sources: [] },
  ];
  return {
    householdSize: size,
    monthlyPayCents,
    eligible: result.elig,
    grossFail: result.grossFail,
    netFail: result.netFail,
    ineligibleReason: result.elig ? null : result.reason,
    benefitCents: result.allot,
    maximumBenefitCents: L[32],
    grossLimitCents: L[10],
    netLimitCents: L[31],
    lines: [...grossLines, ...netLines],
  };
}

function money(cents) {
  return `$${(cents / CENTS_PER_DOLLAR).toLocaleString('en-US')}`;
}

/** What the household gets at each level of yearly pay, from $0 up, with its other facts held as they are. */
export function payCurve(input, { stepCents = 100_000, topCents = RULES.limits.maximumWagesCents } = {}) {
  checkHousehold(input);
  const points = [];
  for (let wagesCents = 0; wagesCents <= topCents; wagesCents += stepCents) {
    const household = { ...input, wagesCents, withheldCents: 0 };
    const tax = taxReturn(household);
    const snap = snapScreen(household);
    const snapYearCents = snap.benefitCents * MONTHS_PER_YEAR;
    points.push({
      wagesCents,
      eitcCents: tax.eitcCents,
      refundableChildCreditCents: tax.refundableChildCreditCents,
      snapYearCents,
      totalCents: tax.eitcCents + tax.refundableChildCreditCents + snapYearCents,
    });
  }
  return points;
}

export const LINKS = {
  refundNotCounted: cite(SOURCE.refundNotCounted, RULES.refundNotCounted.citation),
  consentToShare: cite(SOURCE.consentToShare, RULES.consentToShare.citation),
  refundNotCountedMonths: RULES.refundNotCounted.months,
};

/** The filing statuses a visitor can choose, in the order the page shows them. */
export const FILING_STATUSES = Object.entries(RULES.filingStatuses).map(([id, status]) => ({ id, label: status.label, needsChild: Boolean(status.needsChild) }));
