// The tax credits and SNAP screening. The federal tax return for W-2 wages, for a single filer, a head of
// household or a married couple filing jointly with 0 to 5 children under 17, comes from the rules copied from
// Nash0984/benefit-and-tax-rules (../benefit-and-tax-rules). The same return is also worked a second way, from
// the IRS Tax Table, EIC Table and Schedule 8812 figures in federal-tax-rules-2026.json, and the two must
// agree line for line; any difference is listed in `crossCheck`. The SNAP screen works the FNS-380
// worksheet from the shared SNAP rules (../benefit-and-tax-rules/snap-worksheet-rules.json) with the federal
// figures for the 48 States and DC, Alaska or Hawaii, by where the household lives, and shows its lines with the sources in
// snap-sources.json. The medical deduction
// for an elderly or disabled member, the jurisdiction's standard utility allowance and expedited service within 7 days
// come from the shared rules too, through snap-rules.js. The gross income and asset limits the household's own SNAP agency uses
// come from snap-income-and-asset-limits.js. qc_platform's calc(), copied unchanged into
// ../rules-engine/qc-platform, works the same worksheet as the second way, with Alaska's and Hawaii's figures read apart from
// the shared rules (../rules-engine/snap-figures-alaska-and-hawaii.json), and any line where the two differ is listed in the screen's `crossCheck`.
import { calc } from '../rules-engine/qc-platform/server/domain/calc.ts';
import { loadSnapWorksheetRuleSet } from '../rules-engine/qc-platform-snap-worksheet-rules.js';
import { RULE_BOOK } from '../benefit-and-tax-rules/rule-book.js';
import { isStatusAnswer } from './household.js';
import { JURISDICTIONS } from './jurisdictions.js';
import RULES from './federal-tax-rules-2026.json' with { type: 'json' };
import SNAP_SOURCES from './snap-sources.json' with { type: 'json' };
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY } from './sample-family.js';
import {
  ALASKA, ALASKA_AREAS, ALASKA_UTILITY_REGIONS, NEW_YORK_AREAS, SNAP_RULES_DAY, SNAP_RULE_BOOK, elderlyOrDisabled, expeditedService, isUtilityKind, medicalDeduction,
  shownRule, snapBenefitArea, snapPlace, utilityAllowance,
} from './snap-rules.js';
import { snapLimits } from './snap-income-and-asset-limits.js';

const CENTS_PER_DOLLAR = 100;
const PERCENT = 100;
const BASIS_POINTS = 10_000;
const MONTHS_PER_YEAR = 12;
/** The most people a SNAP household from the household table can hold: the filer, a spouse and the most other people. */
const MAXIMUM_SNAP_HOUSEHOLD = 7;
const SOURCE = RULES.sources;

/** A source a visitor can open: its label, a link, and the part of it a line relies on. */
// Each source carries the day its file's figures were last read from it (checkedOn in the rules file).
const cite = (source, detail, checkedOn = RULES.checkedOn) => ({ label: source.label, url: source.url, detail: detail ?? null, checkedOn });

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
  if (household.statusAtFiling != null && !isStatusAnswer(household.statusAtFiling)) throw new RangeError('Answer the status question with yes, no or not sure.');
  if (!isWholeCents(household.wagesCents, RULES.limits.maximumWagesCents)) throw new RangeError('Enter wages from $0 to $100,000.');
  if (!isWholeCents(household.withheldCents, household.wagesCents)) throw new RangeError('Tax withheld cannot be more than the wages.');
  for (const [field, name] of [['rentCents', 'Rent'], ['childCareCents', 'Child care']]) {
    if (!isWholeCents(household[field], MAXIMUM_MONTHLY_COST_CENTS)) throw new RangeError(`${name} must be from $0 to $10,000 a month.`);
  }
  for (const [field, name] of [['medicalCents', 'Medical costs'], ['utilityCostsCents', 'Utilities']]) {
    if (household[field] !== undefined && !isWholeCents(household[field], MAXIMUM_MONTHLY_COST_CENTS)) throw new RangeError(`${name} must be from $0 to $10,000 a month.`);
  }
  if (household.liquidResourcesCents !== undefined && !isWholeCents(household.liquidResourcesCents, RULES.limits.maximumWagesCents)) throw new RangeError('Cash and bank accounts must be from $0 to $100,000.');
  if (household.utilityKind !== undefined && !isUtilityKind(household.utilityKind)) throw new RangeError('Choose the utilities the household pays.');
  if (household.newYorkArea != null && !NEW_YORK_AREAS.some((area) => area.id === household.newYorkArea)) throw new RangeError('Choose where in New York the household lives.');
  if (household.alaskaArea != null && !ALASKA_AREAS.some((area) => area.id === household.alaskaArea)) throw new RangeError('Choose which SNAP area of Alaska the household lives in.');
  if (household.alaskaUtilityRegion != null && !ALASKA_UTILITY_REGIONS.some((region) => region.id === household.alaskaUtilityRegion)) throw new RangeError('Choose which utility region of Alaska the household lives in.');
  if (household.snapMemberAges !== undefined && !(Array.isArray(household.snapMemberAges) && household.snapMemberAges.every((age) => Number.isInteger(age) && age >= 0))) {
    throw new RangeError('Ages must be whole numbers.');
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

/**
 * The refunded portion of the credits (26 CFR 1.24-3(c)(2) and 1.32-4(c)(2)): the refundable credits this screen works,
 * added up, over the income tax left after the credits that can only lower tax. The IRS pays it only when the filer, or
 * one spouse on a joint return, is a U.S. citizen, U.S. national or qualified alien on the day the return is filed. Tax
 * withheld from pay is not part of it (Example 8). Schedule 3-A works the same amount on lines 2, 5 and 6. This is the second
 * way, worked from the IRS tables' lines; the return shows the shared rule federal.refundable-credits.refunded-portion.
 */
export function refundedPortion({ taxCents, childCreditUsedCents, refundableChildCreditCents, eitcCents }) {
  return Math.max(0, eitcCents + refundableChildCreditCents - (taxCents - childCreditUsedCents));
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
  refundedPortionCents: 'federal.refundable-credits.refunded-portion',
};
/** The rule on how much of the refunded portion the IRS leaves out (26 CFR 1.24-3 and 1.32-4). */
const NOT_PAID_RULE_ID = 'federal.refundable-credits.refunded-portion-not-paid';

/** The final rule on the refunded portion, who is a qualified alien, and the schedule that asks. */
export const CREDIT_REFUND_SOURCES = [
  cite(SOURCE.creditRefundRule, RULES.creditRefund.ruleCitation, RULES.creditRefund.checkedOn),
  cite(SOURCE.qualifiedAlienStatute, RULES.creditRefund.qualifiedAlienCitation, RULES.creditRefund.checkedOn),
  cite(SOURCE.scheduleThreeA, RULES.creditRefund.scheduleCitation, RULES.creditRefund.checkedOn),
];

/** A line's rule: its id and the day its version starts, and its quoted sources as links. */
function ruleLine(id) {
  const explained = RULE_BOOK.explain(id, TAX_RULES_DAY);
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
    earned_income_credit_claimed: household.earnedCreditOpen !== false,
    // Credits and taxes this screen does not work.
    refundable_american_opportunity_credit: 0,
    refundable_adoption_credit: 0,
    other_nonrefundable_credits: 0,
    other_taxes_imposed_by_subtitle_a: 0,
  };
  const read = (key) => RULE_BOOK.value(TAX_RULE_IDS[key], facts, TAX_RULES_DAY);
  const worked = Object.fromEntries(Object.keys(TAX_RULE_IDS).map((key) => [key, read(key)]));
  if (household.earnedCreditOpen === false) worked.eitcCents = 0;
  const tables = tableReturn(household, eicChildren, ctcChildren, otherDependents);
  const second = { ...tables, refundedPortionCents: refundedPortion(tables) };
  const differences = Object.keys(second).filter((key) => second[key] !== worked[key]);
  const { standardDeductionCents, taxableCents, taxCents, childCreditCents, childCreditUsedCents, refundableChildCreditCents, eitcCents, refundedPortionCents } = worked;
  const taxOwedCents = taxCents - childCreditUsedCents;
  // Schedule 3-A: the refunded portion is paid on a yes. On a no it is not. While the answer is open it is left out of the
  // refund, and refundIfPaidCents says what the refund would be with it.
  const statusAtFiling = household.statusAtFiling ?? null;
  if (refundedPortionCents > 0 && statusAtFiling === null) throw new RangeError('Say whether the filer, or a spouse on a joint return, will be a U.S. citizen, U.S. national or qualified alien when the return is filed.');
  // The one question covers a citizen, a national or a qualified alien, and either spouse, and the rule gives each the same
  // answer, so a yes is read as the first. The taxpayer declares it on the return; an open answer declares nothing yet.
  const notPaidCents = RULE_BOOK.value(NOT_PAID_RULE_ID, {
    ...facts, declares_eligibility_for_refunded_portion: statusAtFiling === 'yes', us_citizen_or_national: statusAtFiling === 'yes', qualified_alien: false,
    spouse_us_citizen_or_national: false, spouse_qualified_alien: false,
  }, TAX_RULES_DAY);
  const refundIfPaidCents = eitcCents + refundableChildCreditCents + withheldCents - taxOwedCents;
  const refundCents = refundIfPaidCents - notPaidCents;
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
    statusAtFiling,
    refundedPortionCents,
    notPaidCents,
    refundIfPaidCents,
    refundCents,
    crossCheck: { agrees: differences.length === 0, differences },
    lines: [
      { label: 'W-2 wages', cents: wagesCents, sources: [], entered: true },
      { label: `Standard deduction, ${status.label.toLowerCase()}`, cents: standardDeductionCents, ...ruleLine(TAX_RULE_IDS.standardDeductionCents) },
      { label: 'Taxable income', cents: taxableCents, ...ruleLine(TAX_RULE_IDS.taxableCents) },
      { label: 'Income tax', cents: taxCents, ...ruleLine(TAX_RULE_IDS.taxCents) },
      { label: `${creditName} used against the tax`, cents: childCreditUsedCents, ...ruleLine(TAX_RULE_IDS.childCreditUsedCents) },
      { label: 'Tax owed after credits', cents: taxOwedCents, sources: [] },
      { label: 'Child Tax Credit paid as a refund', cents: refundableChildCreditCents, ...ruleLine(TAX_RULE_IDS.refundableChildCreditCents) },
      { label: 'Earned Income Tax Credit', cents: eitcCents, ...ruleLine(TAX_RULE_IDS.eitcCents) },
      ...(refundedPortionCents > 0 ? [{ label: 'Refunded portion of these two credits (Schedule 3-A, line 6)', cents: refundedPortionCents, ...ruleLine(TAX_RULE_IDS.refundedPortionCents), sources: CREDIT_REFUND_SOURCES }] : []),
      { label: 'Federal tax withheld', cents: withheldCents, sources: [], entered: true },
      ...(notPaidCents > 0 ? [{ label: statusAtFiling === 'no' ? 'Refunded portion the IRS does not pay' : 'Refunded portion left out until the status question is answered', cents: notPaidCents, ...ruleLine(NOT_PAID_RULE_ID), sources: CREDIT_REFUND_SOURCES }] : []),
      { label: refundCents >= 0 ? 'Refund' : 'Amount owed', cents: Math.abs(refundCents), sources: [] },
    ],
  };
}

export { SNAP_RULES_DAY };
const snapContexts = new Map();
/** What qc_platform's calc() reads for an area: the 48-State figures it holds, or Alaska's or Hawaii's in their place. */
function snapContext(area) {
  if (!snapContexts.has(area)) snapContexts.set(area, { rules: loadSnapWorksheetRuleSet(area), scope: { jurisdiction: 'US', rulesInForceOn: SNAP_RULES_DAY } });
  return snapContexts.get(area);
}
/** The words for each set of SNAP figures (rule snap.benefit-area). */
const SNAP_FIGURES_FOR = { alaska: 'Alaska', hawaii: 'Hawaii' };
const S = SNAP_SOURCES;
const snapCite = (source) => cite(source, null, SNAP_SOURCES.checkedOn);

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

/** The words for a utility allowance kind in a line label. */
const KIND_LABELS = {
  'heating-and-cooling': 'heating and cooling',
  limited: 'limited utilities',
  electricity: 'electricity',
  'gas-and-fuel': 'gas and fuel',
  water: 'water',
  sewage: 'sewer',
  trash: 'trash',
  telephone: 'telephone',
};

/** How the first line of the SNAP worksheet is worked out: it has no line above it. */
const MONTHLY_PAY_BASIS = { basis: 'The wages for the year, divided by 12' };
/** The federal gross income limit's percent of poverty (7 CFR 273.9(a)(1)). */
const FEDERAL_GROSS_PERCENT = 130;

/** The first test the household did not pass, or null: its pay, its cash and bank accounts, its income after costs, or a benefit that comes to $0. */
function snapFailedTest({ eligible, grossFail, netFail, limits }) {
  if (eligible) return null;
  // Under its agency's own income limit, only the asset limit kept a household from it.
  if (limits.assetFail && (limits.underIncome || !grossFail)) return 'assets';
  if (grossFail) return 'gross';
  return netFail ? 'net' : 'amount';
}

/**
 * A SNAP screen on the same pay, a month at a time. The refund is left out, as 26 U.S.C. 6409 requires. The medical
 * costs, utilities, cash and bank accounts and farmworker answers are optional: left out, the household has no elderly
 * or disabled member, pays no utilities apart from its rent, and gets no expedited service check.
 */
export function snapScreen(input) {
  const household = checkHousehold(input);
  const size = household.snapHouseholdSize ?? household.householdSize;
  const monthlyPayCents = Math.round(household.wagesCents / MONTHS_PER_YEAR);
  const jurisdiction = household.jurisdiction ?? '';
  if (jurisdiction === ALASKA && !household.alaskaArea) throw new RangeError('Choose which SNAP area of Alaska the household lives in.');
  const place = snapPlace({ jurisdiction, alaskaArea: household.alaskaArea });
  const area = snapBenefitArea(jurisdiction);
  const ed = elderlyOrDisabled({ memberAges: household.snapMemberAges, disabilityBenefits: household.disabilityBenefits === true });
  const medical = medicalDeduction({ jurisdiction, elderlyOrDisabled: ed.elderlyOrDisabled, medicalCents: household.medicalCents ?? 0 });
  const kind = household.utilityKind ?? 'none';
  const allowance = utilityAllowance({ jurisdiction, newYorkArea: household.newYorkArea ?? '', alaskaUtilityRegion: household.alaskaUtilityRegion ?? '', kind, size });
  // Where the shared rules hold the jurisdiction's allowance, the worksheet takes it in place of the costs; elsewhere
  // the household's own utility costs, which the intake asks for only then.
  const utilCents = kind === 'none' ? 0 : allowance.published ? allowance.allowanceCents : household.utilityCostsCents ?? 0;
  // The gross income and asset limits where the household lives. Under its agency's own limits it is categorically eligible.
  const limits = snapLimits({
    jurisdiction, size, elderlyOrDisabled: ed.elderlyOrDisabled, everyMember: ed.everyMember, everyAdult: ed.everyAdult, childCareCents: household.childCareCents,
    netLimitCents: SNAP_RULE_BOOK.value('snap.l31', { hh: size, ...place }, SNAP_RULES_DAY),
    earnedCents: monthlyPayCents, grossCents: monthlyPayCents, liquidResourcesCents: household.liquidResourcesCents,
  });
  // No income other than wages, not homeless, not the first month.
  const facts = {
    hh: size,
    ed: ed.elderlyOrDisabled,
    cat: limits.categorical,
    earned: monthlyPayCents,
    unearned: 0,
    medical: medical.worksheetMedicalCents,
    depcare: household.childCareCents,
    child: 0,
    rent: household.rentCents,
    util: utilCents,
    homeless: false,
    homeless_actual: false,
    initial: false,
  };
  const read = (id) => SNAP_RULE_BOOK.value(id, { ...facts, ...place }, SNAP_RULES_DAY);
  const worked = Object.fromEntries([...SNAP_LINES.map((n) => `snap.l${n}`), ...Object.keys(SNAP_OUTCOMES)].map((id) => [id, read(id)]));
  // The second way: qc_platform's calc() on the same facts and the same day.
  const { homeless_actual: homelessActual, ...calcInputs } = facts;
  const second = calc({ ...calcInputs, homelessActual }, snapContext(place.alaska_allotment_area ?? area));
  const secondById = {
    ...Object.fromEntries(SNAP_LINES.map((n) => [`snap.l${n}`, second.L[n]])),
    ...Object.fromEntries(Object.entries(SNAP_OUTCOMES).map(([id, field]) => [id, second[field]])),
  };
  const differences = Object.keys(worked).filter((id) => worked[id] !== secondById[id]);
  // Line 15 of both worksheets must equal the medical deduction rule's answer.
  if (worked['snap.l15'] !== medical.deductionCents || second.L[15] !== medical.deductionCents) differences.push('snap.medical-deduction');
  const L = (n) => worked[`snap.l${n}`];
  // The worksheet has no asset test and skips the net income test for a household under its agency's own limit, so a household
  // over its asset limit, or over the net limit where the agency keeps it, is not eligible whatever the worksheet says.
  const overNet = L(30) > L(31);
  const netFail = worked['snap.net-fail'] || (limits.categorical && limits.netTest && overNet);
  const eligible = worked['snap.eligible'] && !limits.assetFail && !netFail;
  const grossFail = worked['snap.gross-fail'];
  const benefitCents = eligible ? worked['snap.allotment'] : 0;
  const failedTest = snapFailedTest({ eligible, grossFail, netFail, limits });
  // Where who gets disability benefits is all that keeps a household from its agency's higher limit, the answer says so.
  const mayUseHigher = !eligible && limits.higher !== null && !(limits.netTest && overNet);
  // The agency's own limit, unless it is the federal one, or a member 60 or older or disabled lifts a household over it.
  const ownLimit = limits.percent !== null && limits.percent !== FEDERAL_GROSS_PERCENT && (limits.underIncome || !ed.elderlyOrDisabled);
  const placeName = JURISDICTIONS.find((entry) => entry.code === jurisdiction)?.name ?? '';
  const line = (label, id, sources, extra = {}) => ({ label, cents: worked[id], sources, ...extra, rule: snapRule(id) });
  const ruleLine = (label, cents, id, ruleFacts, keep) => ({ label, cents, ...shownRule(id, ruleFacts, keep) });
  const federalOnly = (source) => source.label.startsWith('7 CFR');
  // The allowance line links the paragraph that sets standard utility allowances and the State notice with the figure.
  const allowanceSources = (source) => !source.label.startsWith('7 CFR') || source.label === '7 CFR 273.9(d)(6)(iii)(A)';
  const people = `${size} ${size === 1 ? 'person' : 'people'}`;
  const edWords = `a member ${ed.age} or older or with disability benefits`;
  const grossLines = [
    line('Gross monthly pay', 'snap.l9', [], MONTHLY_PAY_BASIS),
    ownLimit
      ? { label: `Gross income limit for ${people} in ${placeName} (${limits.percent}% of poverty)`, cents: limits.incomeLimitCents, sources: [...limits.incomeSources, limits.chart, snapCite(S.categoricalEligibility)] }
      : line(ed.elderlyOrDisabled
        ? `Gross income limit for ${people} (130% of poverty), which does not apply with ${edWords}`
        : `Gross income limit for ${people} (130% of poverty)`, 'snap.l10', [snapCite(S.cola), snapCite(S.incomeLimits)]),
  ];
  const assetLines = limits.assetLimitCents === null || household.liquidResourcesCents === undefined ? [] : [
    { label: 'Cash and bank accounts', cents: household.liquidResourcesCents, sources: [], entered: true },
    { label: 'Limit on cash and bank accounts', cents: limits.assetLimitCents, sources: limits.assetSources },
  ];
  const medicalLines = !ed.elderlyOrDisabled ? [] : [
    medical.standard
      ? ruleLine(`Medical deduction: the State's standard, for costs over ${money(medical.thresholdCents)}`, medical.deductionCents, 'snap.medical-deduction', {})
      : ruleLine(`Medical costs over ${money(medical.thresholdCents)} (medical deduction)`, medical.deductionCents, 'snap.medical-deduction', {}, federalOnly),
  ];
  const utilityLines = kind === 'none' ? [] : [
    allowance.published
      ? ruleLine(`Standard utility allowance, ${KIND_LABELS[kind]}`, utilCents, 'snap.standard-utility-allowance', allowance.facts, allowanceSources)
      : { label: 'Utilities the household pays', cents: utilCents, sources: [], entered: true },
  ];
  const netLines = grossFail ? [] : [
    line('Earned income deduction (20% of pay)', 'snap.l11', [snapCite(S.earnedIncomeDeduction)]),
    line(`Standard deduction for ${people}`, 'snap.l13', [snapCite(S.cola), snapCite(S.standardDeduction)]),
    ...medicalLines,
    line('Child care (dependent care deduction)', 'snap.l17', [snapCite(S.dependentCareDeduction)]),
    line('Income after these deductions', 'snap.l22', []),
    { label: 'Rent or mortgage', cents: household.rentCents, sources: [], entered: true },
    ...utilityLines,
    line('Rent or mortgage plus utilities', 'snap.l24', []),
    line('Half of income after deductions', 'snap.l23', [snapCite(S.shelterDeduction)]),
    line(ed.elderlyOrDisabled
      ? `Shelter deduction: costs over that half, with no cap for ${edWords}`
      : `Shelter deduction: costs over that half, up to ${money(L(27))}`, 'snap.l29', [snapCite(S.cola), snapCite(S.shelterDeduction)]),
    line('Net income', 'snap.l30', [snapCite(S.netIncomeRounding)]),
    line(`Net income limit for ${people} (100% of poverty)${limits.categorical && !limits.netTest ? `, which does not apply under ${placeName}'s own limit` : ''}`, 'snap.l31', [...(limits.categorical ? limits.netSources : []), snapCite(S.cola), snapCite(S.incomeLimits)]),
    line('Household share: 30% of net income, rounded up', 'snap.l33', [snapCite(S.householdShare)]),
    line(`Maximum SNAP for ${people}`, 'snap.l32', [snapCite(S.cola)]),
    line('Estimated SNAP a month', 'snap.allotment', [], { cents: benefitCents }),
  ];
  // Expedited service: only when the intake gave the cash and bank accounts and the farmworker answer.
  const expedited = household.liquidResourcesCents === undefined || household.destituteFarmworker === undefined ? null : (() => {
    const rentAndUtilitiesCents = household.rentCents + utilCents;
    const answer = expeditedService({
      monthlyGrossIncomeCents: L(9),
      liquidResourcesCents: household.liquidResourcesCents,
      destituteFarmworker: household.destituteFarmworker,
      rentOrMortgageAndUtilitiesCents: rentAndUtilitiesCents,
    });
    return {
      ...answer,
      rule: shownRule('snap.exp.entitled').rule,
      issueRule: shownRule('snap.exp.issue-days').rule,
      lines: [
        line('Monthly gross income', 'snap.l9', [], MONTHLY_PAY_BASIS),
        ruleLine('Gross income limit for expedited service', answer.grossIncomeLimitCents, 'snap.exp.gross-income-max', {}),
        { label: 'Cash and bank accounts', cents: household.liquidResourcesCents, sources: [], entered: true },
        ruleLine('Cash and bank accounts limit for expedited service', answer.liquidResourcesLimitCents, 'snap.exp.liquid-resources-max', {}),
        { label: 'Rent or mortgage plus utilities, for expedited service', cents: rentAndUtilitiesCents, sources: [], entered: kind === 'none' || !allowance.published },
      ],
    };
  })();
  return {
    householdSize: size,
    monthlyPayCents,
    figuresFor: SNAP_FIGURES_FOR[area] ?? 'the 48 States and DC',
    eligible,
    grossFail,
    netFail,
    failedTest,
    placeName,
    limits: { ...limits, higher: mayUseHigher ? limits.higher : null },
    benefitCents,
    maximumBenefitCents: L(32),
    grossLimitCents: ownLimit ? limits.incomeLimitCents : L(10),
    federalGrossLimitCents: L(10),
    liquidResourcesCents: household.liquidResourcesCents ?? null,
    netLimitCents: L(31),
    elderlyOrDisabled: ed,
    medical: { deductionCents: medical.deductionCents, standard: medical.standard, thresholdCents: medical.thresholdCents },
    utilities: { kind, published: allowance.published, allowanceCents: allowance.allowanceCents, utilCents, jurisdiction, ...(kind === 'none' ? {} : shownRule('snap.standard-utility-allowance.published', allowance.facts)) },
    expedited,
    crossCheck: { agrees: differences.length === 0, differences },
    // Over the asset limit there is no amount to work out, so the lines stop there.
    lines: [...grossLines, ...assetLines, ...(limits.assetFail ? [] : netLines)],
  };
}

const AGENCY_DECIDES = 'The SNAP agency decides.';
/** Why the household is not likely to get SNAP, in words: for the SNAP check, for the summary's answer and for its next step. Null when it is likely. */
export function snapNotLikely(snap) {
  const answer = notLikelyOnTheAnswers(snap);
  const { higher } = snap.limits;
  if (!answer || !higher) return answer;
  return { ...answer, nextStep: `Apply anyway if ${higher.when}: ${snap.placeName}'s limit is then ${money(higher.incomeLimitCents)} a month, with no limit on cash and bank accounts. ${AGENCY_DECIDES}` };
}

function notLikelyOnTheAnswers(snap) {
  const people = `${snap.householdSize} ${snap.householdSize === 1 ? 'person' : 'people'}`;
  const place = snap.placeName;
  switch (snap.failedTest) {
    case 'gross':
      return {
        lead: `Their pay, ${money(snap.monthlyPayCents)} a month, is over the ${money(snap.grossLimitCents)} monthly limit for ${people}${place ? ` in ${place}` : ''}.`,
        answer: place ? `wages are over ${place}'s SNAP limit` : 'wages are over the federal SNAP limit, but many jurisdictions use a higher one',
        nextStep: place ? AGENCY_DECIDES : `Apply anyway: the limit where the family lives may be higher. ${AGENCY_DECIDES}`,
      };
    case 'assets':
      return {
        lead: `Their cash and bank accounts, ${money(snap.liquidResourcesCents)}, are over the ${money(snap.limits.assetLimitCents)} SNAP limit${place ? ` in ${place}` : ''}.`,
        answer: 'cash and bank accounts are over the SNAP limit',
        nextStep: AGENCY_DECIDES,
      };
    case 'net':
      return {
        lead: `After costs, their income is over the ${money(snap.netLimitCents)} monthly limit for ${people}.`,
        answer: 'income after costs is over the SNAP limit',
        nextStep: `${snap.limits.underIncome && snap.limits.netNote ? `${snap.limits.netNote} ` : ''}Higher rent, utility, child care or medical costs can change this. ${AGENCY_DECIDES}`,
      };
    case 'amount':
      return {
        lead: snap.monthlyPayCents > snap.grossLimitCents
          ? 'After costs, their income is too high for a SNAP amount.'
          : `Their pay is at or under the ${money(snap.grossLimitCents)} monthly limit for ${people}${place ? ` in ${place}` : ''}, but after costs their income is too high for a SNAP amount.`,
        answer: 'income after costs is too high for a SNAP amount',
        nextStep: `Higher rent, utility, child care or medical costs can change this. ${AGENCY_DECIDES}`,
      };
    default: return null;
  }
}

function money(cents) {
  return `$${(cents / CENTS_PER_DOLLAR).toLocaleString('en-US')}`;
}

/**
 * What the household gets at each level of yearly pay, from $0 up, with its other facts held as they are. On a no to the
 * status question the credits count only up to the tax they pay off. That part is always Earned Income Tax Credit: while
 * tax is left, the Child Tax Credit has been used up against it. On an open answer they count in full, as on a yes.
 */
export function payCurve(input, { stepCents = 100_000, topCents = RULES.limits.maximumWagesCents } = {}) {
  checkHousehold(input);
  const points = [];
  for (let wagesCents = 0; wagesCents <= topCents; wagesCents += stepCents) {
    const household = { ...input, wagesCents, withheldCents: 0 };
    const tax = taxReturn(household);
    const snap = snapScreen(household);
    const snapYearCents = snap.benefitCents * MONTHS_PER_YEAR;
    const paid = tax.statusAtFiling !== 'no' || tax.refundedPortionCents === 0;
    const eitcCents = paid ? tax.eitcCents : tax.taxOwedCents;
    const refundableChildCreditCents = paid ? tax.refundableChildCreditCents : 0;
    points.push({
      wagesCents,
      eitcCents,
      refundableChildCreditCents,
      snapYearCents,
      totalCents: eitcCents + refundableChildCreditCents + snapYearCents,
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
