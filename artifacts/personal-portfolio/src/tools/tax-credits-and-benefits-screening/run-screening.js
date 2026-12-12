// The tax credits and SNAP screening. The federal tax return for W-2 wages, for a single filer, a head of
// household or a married couple filing jointly with 0 to 5 children under 17, comes from the rules copied from
// Nash0984/benefit-and-tax-rules (../benefit-and-tax-rules). The same return is also worked a second way, from
// the IRS Tax Table, EIC Table and Schedule 8812 figures in federal-tax-rules-2026.json, and the two must
// agree line for line; any difference is listed in `crossCheck`. The SNAP screen works the FNS-380
// worksheet from the shared SNAP rules (../benefit-and-tax-rules/snap-worksheet-rules.json) with the federal
// figures for the 48 States and DC, and shows its lines with the sources in snap-sources.json. qc_platform's
// calc(), copied unchanged into ../rules-engine/qc-platform, works the same worksheet as the second way, and
// any line where the two differ is listed in the screen's `crossCheck`.
import { calc } from '../rules-engine/qc-platform/server/domain/calc.ts';
import { loadSnapWorksheetRuleSet } from '../rules-engine/qc-platform-snap-worksheet-rules.js';
import { RULE_BOOK, RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import SNAP_WORKSHEET_RULES from '../benefit-and-tax-rules/snap-worksheet-rules.json' with { type: 'json' };
import RULES from './federal-tax-rules-2026.json' with { type: 'json' };
import SNAP_SOURCES from './snap-sources.json' with { type: 'json' };
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY } from './sample-family.js';

const CENTS_PER_DOLLAR = 100;
const PERCENT = 100;
const BASIS_POINTS = 10_000;
const MONTHS_PER_YEAR = 12;
/** The most people a SNAP household from the household table can hold: the filer, a spouse and the most other people. */
const MAXIMUM_SNAP_HOUSEHOLD = 7;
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
  if (household.snapHouseholdSize !== undefined && (!Number.isInteger(household.snapHouseholdSize) || household.snapHouseholdSize < 1 || household.snapHouseholdSize > MAXIMUM_SNAP_HOUSEHOLD)) {
    throw new RangeError(`Choose a SNAP household of 1 to ${MAXIMUM_SNAP_HOUSEHOLD} people.`);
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

/** The return worked from the IRS tables in federal-tax-rules-2026.json: the second way, kept as a check. */
function tableReturn(household, eicChildren, ctcChildren, otherDependents) {
  const { status, wagesCents } = household;
  const joint = household.filingStatus === 'married_filing_jointly';
  const ctc = RULES.childTaxCredit;
  const taxableCents = Math.max(0, wagesCents - status.standardDeductionCents);
  const taxCents = taxFromTable(taxableCents, household.filingStatus);
  const childCreditCents = ctc.perChildCents * ctcChildren + ctc.otherDependentCents * otherDependents;
  const childCreditUsedCents = Math.min(childCreditCents, taxCents);
  const refundableChildCreditCents = Math.min(
    childCreditCents - childCreditUsedCents,
    ctc.refundablePerChildCents * ctcChildren,
    toDollars(Math.max(0, wagesCents - ctc.earnedIncomeFloorCents) * ctc.refundableRatePercent, PERCENT),
  );
  const eitcCents = household.earnedCreditOpen === false ? 0 : earnedIncomeCredit(wagesCents, eicChildren, joint);
  return { standardDeductionCents: status.standardDeductionCents, taxableCents, taxCents, childCreditCents, childCreditUsedCents, refundableChildCreditCents, eitcCents };
}

/** Tax year 2026: the day the rules are read for. */
export const TAX_RULES_DAY = `${SAMPLE_FAMILY.taxYear}-12-31`;

/** The ids of the shared rules each line of the return reads. */
export const TAX_RULE_IDS = {
  standardDeductionCents: 'federal.income-tax.standard-deduction',
  taxableCents: 'federal.income-tax.taxable-income',
  taxCents: 'federal.income-tax.regular-tax',
  childCreditCents: 'federal.ctc.credit-before-tax-limit',
  childCreditUsedCents: 'federal.ctc.credit-used-against-tax',
  refundableChildCreditCents: 'federal.ctc.additional-child-tax-credit',
  eitcCents: 'federal.eitc.credit-amount',
};

/** A line's rule: its id and the day its version starts, and its quoted sources as links. */
function ruleLine(key) {
  const explained = RULE_BOOK.explain(TAX_RULE_IDS[key], TAX_RULES_DAY);
  const seen = new Set();
  const sources = explained.sources
    .filter((source) => !seen.has(`${source.label}|${source.url}`) && seen.add(`${source.label}|${source.url}`))
    .map((source) => ({ label: source.label, url: source.url, detail: null }));
  return { rule: { id: explained.id, title: explained.title, versionFrom: explained.inForceFrom }, sources };
}

/** The federal return for W-2 wages, line by line, each line with the shared rule it reads and that rule's sources. */
export function taxReturn(input) {
  const household = checkHousehold(input);
  const { status, children, wagesCents, withheldCents } = household;
  // A household table gives the counts the credits use. A plain child count gives the same number to each.
  const eicChildren = household.eicChildren ?? children;
  const ctcChildren = household.ctcChildren ?? children;
  const otherDependents = household.otherDependents ?? 0;
  const facts = {
    filing_status: household.filingStatus,
    adjusted_gross_income: wagesCents,
    modified_adjusted_gross_income: wagesCents,
    earned_income: wagesCents,
    eitc_qualifying_children: eicChildren,
    ctc_qualifying_children: ctcChildren,
    other_dependents: otherDependents,
  };
  const read = (key) => RULE_BOOK.value(TAX_RULE_IDS[key], facts, TAX_RULES_DAY);
  const worked = Object.fromEntries(Object.keys(TAX_RULE_IDS).map((key) => [key, read(key)]));
  if (household.earnedCreditOpen === false) worked.eitcCents = 0;
  const second = tableReturn(household, eicChildren, ctcChildren, otherDependents);
  const differences = Object.keys(second).filter((key) => second[key] !== worked[key]);
  const { standardDeductionCents, taxableCents, taxCents, childCreditCents, childCreditUsedCents, refundableChildCreditCents, eitcCents } = worked;
  const taxOwedCents = taxCents - childCreditUsedCents;
  const refundCents = eitcCents + refundableChildCreditCents + withheldCents - taxOwedCents;
  const creditName = otherDependents ? 'Child Tax Credit and credit for other dependents' : 'Child Tax Credit';
  return {
    filingStatus: household.filingStatus,
    children,
    wagesCents,
    withheldCents,
    standardDeductionCents,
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
    crossCheck: { agrees: differences.length === 0, differences },
    lines: [
      { label: 'W-2 wages', cents: wagesCents, sources: [], entered: true },
      { label: `Standard deduction, ${status.label.toLowerCase()}`, cents: standardDeductionCents, ...ruleLine('standardDeductionCents') },
      { label: 'Taxable income', cents: taxableCents, ...ruleLine('taxableCents') },
      { label: 'Income tax', cents: taxCents, ...ruleLine('taxCents') },
      { label: `${creditName} used against the tax`, cents: childCreditUsedCents, ...ruleLine('childCreditUsedCents') },
      { label: 'Tax owed after credits', cents: taxOwedCents, sources: [] },
      { label: 'Child Tax Credit paid as a refund', cents: refundableChildCreditCents, ...ruleLine('refundableChildCreditCents') },
      { label: 'Earned Income Tax Credit', cents: eitcCents, ...ruleLine('eitcCents') },
      { label: 'Federal tax withheld', cents: withheldCents, sources: [], entered: true },
      { label: refundCents >= 0 ? 'Refund' : 'Amount owed', cents: Math.abs(refundCents), sources: [] },
    ],
  };
}

/** February 2027, the month the family files: the day the SNAP rules are read for (fiscal year 2027 figures). */
export const SNAP_RULES_DAY = SAMPLE_FAMILY.screeningRulesOn;
const SNAP_RULE_BOOK = new RuleBook(SNAP_WORKSHEET_RULES);
const SNAP_CONTEXT = { rules: loadSnapWorksheetRuleSet(), scope: { jurisdiction: 'US', rulesInForceOn: SNAP_RULES_DAY } };
const S = SNAP_SOURCES;

/** The FNS-380 worksheet lines qc_platform's calc() returns, by line number. Each is the shared rule snap.l<number>. */
const SNAP_LINES = [1, 9, 10, 11, 12, 13, 14, 15, 17, 19, 21, 22, 23, 24, 25, 26, 27, 29, 30, 31, 32, 33, 34];

/** The shared rules the screen reads besides the lines, with the field of calc()'s result that answers the same question. */
const SNAP_OUTCOMES = {
  'snap.gross-fail': 'grossFail',
  'snap.net-fail': 'netFail',
  'snap.eligible': 'elig',
  'snap.allotment': 'allot',
  'snap.ineligible-reason': 'reason',
};

/** A SNAP line's rule: its id, title and the day its version starts. */
function snapRule(id) {
  const explained = SNAP_RULE_BOOK.explain(id, SNAP_RULES_DAY);
  return { id: explained.id, title: explained.title, versionFrom: explained.inForceFrom };
}

/** A SNAP screen on the same pay, a month at a time. The refund is left out, as 26 U.S.C. 6409 requires. */
export function snapScreen(input) {
  const household = checkHousehold(input);
  const size = household.snapHouseholdSize ?? household.householdSize;
  const monthlyPayCents = Math.round(household.wagesCents / MONTHS_PER_YEAR);
  // No elderly or disabled member, no categorical eligibility, no other income or costs, not homeless, not the first month.
  const facts = {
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
    homeless_actual: false,
    initial: false,
  };
  const read = (id) => SNAP_RULE_BOOK.value(id, facts, SNAP_RULES_DAY);
  const worked = Object.fromEntries([...SNAP_LINES.map((n) => `snap.l${n}`), ...Object.keys(SNAP_OUTCOMES)].map((id) => [id, read(id)]));
  // The second way: qc_platform's calc() on the same facts and the same day.
  const { homeless_actual: homelessActual, ...calcInputs } = facts;
  const second = calc({ ...calcInputs, homelessActual }, SNAP_CONTEXT);
  const secondById = {
    ...Object.fromEntries(SNAP_LINES.map((n) => [`snap.l${n}`, second.L[n]])),
    ...Object.fromEntries(Object.entries(SNAP_OUTCOMES).map(([id, field]) => [id, second[field]])),
  };
  const differences = Object.keys(worked).filter((id) => worked[id] !== secondById[id]);
  const L = (n) => worked[`snap.l${n}`];
  const eligible = worked['snap.eligible'];
  const grossFail = worked['snap.gross-fail'];
  const benefitCents = worked['snap.allotment'];
  const line = (label, id, sources, extra = {}) => ({ label, cents: worked[id], sources, ...extra, rule: snapRule(id) });
  const people = `${size} ${size === 1 ? 'person' : 'people'}`;
  const grossLines = [
    line('Gross monthly pay', 'snap.l9', []),
    line(`Gross income limit for ${people} (130% of poverty)`, 'snap.l10', [cite(S.cola), cite(S.incomeLimits)]),
  ];
  const netLines = grossFail ? [] : [
    line('Earned income deduction (20% of pay)', 'snap.l11', [cite(S.earnedIncomeDeduction)]),
    line(`Standard deduction for ${people}`, 'snap.l13', [cite(S.cola), cite(S.standardDeduction)]),
    line('Child care (dependent care deduction)', 'snap.l17', [cite(S.dependentCareDeduction)]),
    line('Income after these deductions', 'snap.l22', []),
    line('Rent, utilities included', 'snap.l24', [], { entered: true }),
    line('Half of income after deductions', 'snap.l23', [cite(S.shelterDeduction)]),
    line(`Shelter deduction: rent over that half, up to ${money(L(27))}`, 'snap.l29', [cite(S.cola), cite(S.shelterDeduction)]),
    line('Net income', 'snap.l30', [cite(S.netIncomeRounding)]),
    line(`Net income limit for ${people} (100% of poverty)`, 'snap.l31', [cite(S.cola), cite(S.incomeLimits)]),
    line('Household share: 30% of net income, rounded up', 'snap.l33', [cite(S.householdShare)]),
    line(`Maximum SNAP for ${people}`, 'snap.l32', [cite(S.cola)]),
    line('Estimated SNAP a month', 'snap.allotment', []),
  ];
  return {
    householdSize: size,
    monthlyPayCents,
    eligible,
    grossFail,
    netFail: worked['snap.net-fail'],
    ineligibleReason: eligible ? null : worked['snap.ineligible-reason'],
    benefitCents,
    maximumBenefitCents: L(32),
    grossLimitCents: L(10),
    netLimitCents: L(31),
    crossCheck: { agrees: differences.length === 0, differences },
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
