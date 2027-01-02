// Hourly Raise and Extra-Shift Benefit Cliff Explorer.
// Reuses the site's pinned rules-jawn screening modules (run-screening.js and state-eitc.js) so every
// tax credit, SNAP deduction, BBCE limit, and state EITC comes from the same dated rule book.
import {
  SNAP_RULES_DAY,
  TAX_RULES_DAY,
  snapScreen,
  taxReturn,
  type AlaskaArea,
  type AlaskaUtilityRegion,
  type Household,
  type NewYorkArea,
  type UtilityKind,
} from '../tax-credits-and-benefits-screening/run-screening.js';
import { stateEitc } from '../tax-credits-and-benefits-screening/state-eitc.js';
import { JURISDICTIONS } from '../tax-credits-and-benefits-screening/jurisdictions.js';
import { ALASKA, NEW_YORK } from '../tax-credits-and-benefits-screening/snap-answers.js';
import { utilityAllowance } from '../tax-credits-and-benefits-screening/snap-rules.js';
import { RULES, MEDICAID_AND_CHIP_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { BENEFIT_RULES_DAY } from '../tax-credits-and-benefits-screening/households-by-program.js';
import SOURCES_FILE from './sources.json' with { type: 'json' };

const MEDICAID_BOOK = new RuleBook([...RULES, ...MEDICAID_AND_CHIP_RULES]);
const MEDICAID_DISREGARD_POINTS = 5;
const PERCENT_TIMES_MONTHS = 1200;

export { SNAP_RULES_DAY, TAX_RULES_DAY };
export const CHECKED_ON = SOURCES_FILE.checkedOn;

export interface CliffSource {
  label: string;
  url: string;
  detail: string;
  checkedOn: string;
}

export type SourceKey = keyof typeof SOURCES_FILE.sources;

export const getSource = (key: SourceKey): CliffSource => ({
  ...SOURCES_FILE.sources[key],
  checkedOn: CHECKED_ON,
});

export const ALL_SOURCES: CliffSource[] = (Object.keys(SOURCES_FILE.sources) as SourceKey[]).map(getSource);

export const WEEKS_PER_YEAR = 52;
export const MONTHS_PER_YEAR = 12;
export const MAXIMUM_ANNUAL_WAGES_CENTS = 10_000_000; // $100,000 cap of the IRS Tax Table in run-screening.js
export const FICA_BASIS_POINTS = 765; // 7.65% employee OASDI (6.2%) + Medicare (1.45%), 26 U.S.C. 3101

export type CliffFilingStatus = 'single' | 'head_of_household' | 'married_filing_jointly';

export interface CliffBaseParams {
  jurisdiction: string;
  filingStatus: CliffFilingStatus;
  children: number;
  rentCents: number;
  childCareCents: number;
  utilityKind: UtilityKind;
  utilityCostsCents: number;
  newYorkArea?: NewYorkArea | null;
  alaskaArea?: AlaskaArea | null;
  alaskaUtilityRegion?: AlaskaUtilityRegion | null;
  elderlyOrDisabled: boolean;
  includeFica: boolean;
  applyOvertimeOver40?: boolean;
}

export interface SnapshotResult {
  wagesCents: number;
  hourlyWageCents: number;
  weeklyHours: number;
  federalTaxOwedCents: number;
  federalEitcCents: number;
  refundableCtcCents: number;
  stateEitcCents: number;
  stateEitcCashCents: number;
  stateEitcRefundable: boolean | null;
  stateEitcPublished: boolean;
  ficaCents: number;
  snapMonthlyCents: number;
  snapAnnualCents: number;
  snapEligible: boolean;
  snapFailedTest: string | null;
  snapGrossLimitMonthlyCents: number;
  snapNetLimitMonthlyCents: number;
  snapUsesBbce: boolean;
  netAnnualCents: number;
  netMonthlyCents: number;
  monthlyPayAndSnapCents: number;
  totalCreditsAnnualCents: number;
  placeName: string;
  ruleRefs: { id: string; title: string; versionFrom: string }[];
}

export const effectiveWeeklyHours = (weeklyHours: number, applyOvertimeOver40 = false): number =>
  applyOvertimeOver40 && weeklyHours > 40 ? 40 + 1.5 * (weeklyHours - 40) : weeklyHours;

export const annualWagesFromHourly = (
  hourlyWageCents: number,
  weeklyHours: number,
  applyOvertimeOver40 = false,
): number => Math.round(hourlyWageCents * effectiveWeeklyHours(weeklyHours, applyOvertimeOver40) * WEEKS_PER_YEAR);

export function needsActualUtilityCost(
  base: Pick<CliffBaseParams, 'jurisdiction' | 'utilityKind' | 'newYorkArea' | 'alaskaUtilityRegion' | 'filingStatus' | 'children'>,
): boolean {
  if (base.utilityKind === 'none') return false;
  const adults = base.filingStatus === 'married_filing_jointly' ? 2 : 1;
  const children = base.filingStatus === 'head_of_household' ? Math.max(1, base.children) : base.children;
  const size = Math.min(7, adults + children);
  const allowance = utilityAllowance({
    jurisdiction: base.jurisdiction,
    newYorkArea: base.jurisdiction === NEW_YORK ? (base.newYorkArea ?? 'new-york-city') : '',
    alaskaUtilityRegion: base.jurisdiction === ALASKA ? (base.alaskaUtilityRegion ?? 'central') : '',
    kind: base.utilityKind,
    size,
  });
  return !allowance.published;
}

function normalizeHouseholdInput(base: CliffBaseParams, wagesCents: number): Household {
  const adults = base.filingStatus === 'married_filing_jointly' ? 2 : 1;
  const children = base.filingStatus === 'head_of_household' ? Math.max(1, base.children) : base.children;
  const snapHouseholdSize = Math.min(7, adults + children);
  const memberAges = Array.from({ length: snapHouseholdSize }, (_, index) => (index < adults ? 34 : 7));
  return {
    filingStatus: base.filingStatus,
    children,
    eicChildren: children,
    ctcChildren: children,
    otherDependents: 0,
    statusAtFiling: 'yes',
    earnedCreditOpen: true,
    wagesCents,
    withheldCents: 0,
    rentCents: base.rentCents,
    childCareCents: children > 0 ? base.childCareCents : 0,
    utilityKind: base.utilityKind,
    utilityCostsCents: base.utilityCostsCents,
    liquidResourcesCents: 0,
    disabilityBenefits: base.elderlyOrDisabled,
    jurisdiction: base.jurisdiction,
    newYorkArea: base.jurisdiction === NEW_YORK ? (base.newYorkArea ?? 'new-york-city') : null,
    alaskaArea: base.jurisdiction === ALASKA ? (base.alaskaArea ?? 'alaska-urban') : null,
    alaskaUtilityRegion: base.jurisdiction === ALASKA ? (base.alaskaUtilityRegion ?? 'central') : null,
    snapHouseholdSize,
    snapMemberAges: memberAges,
  };
}

/** Evaluates federal tax credits, refundable state EITC, FICA, and SNAP at a specific hourly wage and weekly schedule. */
export function evaluateSnapshot(
  base: CliffBaseParams,
  hourlyWageCents: number,
  weeklyHours: number,
): SnapshotResult {
  const wagesCents = annualWagesFromHourly(hourlyWageCents, weeklyHours, Boolean(base.applyOvertimeOver40));
  if (wagesCents < 0 || wagesCents > MAXIMUM_ANNUAL_WAGES_CENTS) {
    throw new RangeError('Annual wages must stay between $0 and $100,000 for the pinned IRS Tax Table.');
  }
  const input = normalizeHouseholdInput(base, wagesCents);
  const tax = taxReturn(input);
  const snap = snapScreen(input);
  const sEitc = stateEitc(base.jurisdiction, tax.eitcCents, input.eicChildren ?? input.children, false);
  const stateEitcCents = sEitc.published && sEitc.cents ? Number(sEitc.cents) : 0;
  // Non-refundable state EITCs (OH, SC, UT) cannot exceed unmodeled state income tax, so exclude them from cash totals.
  const stateEitcCashCents = sEitc.refundable === false ? 0 : stateEitcCents;
  const ficaCents = base.includeFica ? Math.round((wagesCents * FICA_BASIS_POINTS) / 10_000) : 0;
  const snapAnnualCents = snap.benefitCents * MONTHS_PER_YEAR;
  const totalCreditsAnnualCents = tax.eitcCents + tax.refundableChildCreditCents + stateEitcCashCents;
  const netAnnualCents = wagesCents - tax.taxOwedCents + totalCreditsAnnualCents + snapAnnualCents - ficaCents;
  const monthlyPayAndSnapCents = Math.round((wagesCents - tax.taxOwedCents - ficaCents) / MONTHS_PER_YEAR) + snap.benefitCents;
  const placeName = JURISDICTIONS.find((entry) => entry.code === base.jurisdiction)?.name ?? base.jurisdiction;

  const ruleRefs = [
    ...tax.lines.flatMap((line: { rule?: { id: string; title: string; versionFrom: string } }) => (line.rule ? [line.rule] : [])),
    ...snap.lines.flatMap((line: { rule?: { id: string; title: string; versionFrom: string } }) => (line.rule ? [line.rule] : [])),
  ];

  return {
    wagesCents,
    hourlyWageCents,
    weeklyHours,
    federalTaxOwedCents: tax.taxOwedCents,
    federalEitcCents: tax.eitcCents,
    refundableCtcCents: tax.refundableChildCreditCents,
    stateEitcCents,
    stateEitcCashCents,
    stateEitcRefundable: sEitc.refundable ?? null,
    stateEitcPublished: Boolean(sEitc.published),
    ficaCents,
    snapMonthlyCents: snap.benefitCents,
    snapAnnualCents,
    snapEligible: Boolean(snap.eligible),
    snapFailedTest: snap.failedTest ?? null,
    snapGrossLimitMonthlyCents: snap.grossLimitCents,
    snapNetLimitMonthlyCents: snap.netLimitCents,
    snapUsesBbce: Boolean(snap.limits?.categorical),
    netAnnualCents,
    netMonthlyCents: Math.round(netAnnualCents / MONTHS_PER_YEAR),
    monthlyPayAndSnapCents,
    totalCreditsAnnualCents,
    placeName,
    ruleRefs,
  };
}

export interface MedicaidThresholdCheck {
  familySize: number;
  adultGroupLabel: string | null;
  adultLimitPctFpl: number | null;
  adultLimitMonthlyCents: number | null;
  adultLimitAnnualCents: number | null;
  currentAdultPass: boolean | null;
  proposedAdultPass: boolean | null;
  adultCrossed: boolean;
  childLimitPctFpl: number | null;
  childLimitMonthlyCents: number | null;
  proposedChildPass: boolean | null;
}

/** Checks adult/parent and child Medicaid/CHIP income thresholds using the pinned rule book, without adding a dollar value. */
export function checkMedicaidThreshold(
  base: CliffBaseParams,
  currentWagesCents: number,
  proposedWagesCents: number,
): MedicaidThresholdCheck {
  const code = base.jurisdiction.toLowerCase();
  const adults = base.filingStatus === 'married_filing_jointly' ? 2 : 1;
  const children = base.filingStatus === 'head_of_household' ? Math.max(1, base.children) : base.children;
  const familySize = adults + children;
  const family = { household_size: familySize, x_is_pregnant: false, x_children_expected_to_deliver: 0 };
  const place = { lives_in_alaska: code === 'ak', lives_in_hawaii: code === 'hi' };
  const standards = MEDICAID_BOOK.value(`medicaid.magi-income-standards.${code}`, {}, BENEFIT_RULES_DAY) as Record<string, number | null>;
  const guidelineCents = Number(MEDICAID_BOOK.value('medicaid.magi.poverty-guideline-for-family-size', { ...family, ...place }, BENEFIT_RULES_DAY));

  const adultCandidates: { pct: number; label: string }[] = [];
  if (Number.isInteger(standards.medicaid_adult_group)) {
    adultCandidates.push({ pct: standards.medicaid_adult_group as number, label: 'expansion adult' });
  }
  if (children > 0 && Number.isInteger(standards.medicaid_parents_and_caretaker_relatives)) {
    adultCandidates.push({ pct: standards.medicaid_parents_and_caretaker_relatives as number, label: 'parent or caretaker' });
  }
  adultCandidates.sort((a, b) => b.pct - a.pct);
  const adultStandard = adultCandidates[0] ?? null;

  const passes = (wagesCents: number, pct: number): boolean => MEDICAID_BOOK.value('medicaid.magi-income-at-or-under-standard', {
    magi_income: Math.round(wagesCents / MONTHS_PER_YEAR),
    income_standard_percent_fpl: pct,
    group_has_highest_income_standard: true,
    ...family,
    ...place,
  }, BENEFIT_RULES_DAY) === true;

  const adultLimitPctFpl = adultStandard ? adultStandard.pct + MEDICAID_DISREGARD_POINTS : null;
  const adultLimitMonthlyCents = adultLimitPctFpl !== null ? Math.floor((adultLimitPctFpl * guidelineCents) / PERCENT_TIMES_MONTHS) : null;
  const adultLimitAnnualCents = adultLimitMonthlyCents !== null ? adultLimitMonthlyCents * MONTHS_PER_YEAR : null;
  const currentAdultPass = adultStandard ? passes(currentWagesCents, adultStandard.pct) : null;
  const proposedAdultPass = adultStandard ? passes(proposedWagesCents, adultStandard.pct) : null;

  let childStandardPct: number | null = null;
  if (children > 0) {
    const childCandidates = [standards.medicaid_children_6_to_18, standards.chip_children].filter((value): value is number => Number.isInteger(value));
    if (childCandidates.length > 0) childStandardPct = Math.max(...childCandidates);
  }
  const childLimitPctFpl = childStandardPct !== null ? childStandardPct + MEDICAID_DISREGARD_POINTS : null;
  const childLimitMonthlyCents = childLimitPctFpl !== null ? Math.floor((childLimitPctFpl * guidelineCents) / PERCENT_TIMES_MONTHS) : null;
  const proposedChildPass = childStandardPct !== null ? passes(proposedWagesCents, childStandardPct) : null;

  return {
    familySize,
    adultGroupLabel: adultStandard?.label ?? null,
    adultLimitPctFpl,
    adultLimitMonthlyCents,
    adultLimitAnnualCents,
    currentAdultPass,
    proposedAdultPass,
    adultCrossed: currentAdultPass === true && proposedAdultPass === false,
    childLimitPctFpl,
    childLimitMonthlyCents,
    proposedChildPass,
  };
}

export interface PayComparison {
  current: SnapshotResult;
  proposed: SnapshotResult;
  medicaid: MedicaidThresholdCheck;
  grossDeltaAnnualCents: number;
  grossDeltaMonthlyCents: number;
  netDeltaAnnualCents: number;
  netDeltaMonthlyCents: number;
  monthlyPayAndSnapDeltaCents: number;
  snapDeltaMonthlyCents: number;
  creditsDeltaAnnualCents: number;
  taxAndFicaDeltaAnnualCents: number;
  effectiveLossRatePct: number;
  keepPer100Dollars: number;
  flags: {
    netLoss: boolean;
    snapGrossCliff: boolean;
    snapLost: boolean;
    steepPhaseout: boolean;
    medicaidAdultLost: boolean;
  };
}

export function comparePayChange(
  base: CliffBaseParams,
  currentHourlyCents: number,
  currentHours: number,
  proposedHourlyCents: number,
  proposedHours: number,
): PayComparison {
  const current = evaluateSnapshot(base, currentHourlyCents, currentHours);
  const proposed = evaluateSnapshot(base, proposedHourlyCents, proposedHours);
  const medicaid = checkMedicaidThreshold(base, current.wagesCents, proposed.wagesCents);
  const grossDeltaAnnualCents = proposed.wagesCents - current.wagesCents;
  const netDeltaAnnualCents = proposed.netAnnualCents - current.netAnnualCents;
  const monthlyPayAndSnapDeltaCents = proposed.monthlyPayAndSnapCents - current.monthlyPayAndSnapCents;
  const snapDeltaMonthlyCents = proposed.snapMonthlyCents - current.snapMonthlyCents;
  const creditsDeltaAnnualCents = proposed.totalCreditsAnnualCents - current.totalCreditsAnnualCents;
  const taxAndFicaDeltaAnnualCents = (proposed.federalTaxOwedCents + proposed.ficaCents) - (current.federalTaxOwedCents + current.ficaCents);
  const effectiveLossRatePct = grossDeltaAnnualCents > 0
    ? Math.round((1 - netDeltaAnnualCents / grossDeltaAnnualCents) * 1000) / 10
    : 0;
  const keepPer100Dollars = grossDeltaAnnualCents > 0
    ? Math.round((netDeltaAnnualCents / grossDeltaAnnualCents) * 100)
    : 0;

  const snapLost = current.snapEligible && !proposed.snapEligible;
  return {
    current,
    proposed,
    medicaid,
    grossDeltaAnnualCents,
    grossDeltaMonthlyCents: Math.round(grossDeltaAnnualCents / MONTHS_PER_YEAR),
    netDeltaAnnualCents,
    netDeltaMonthlyCents: Math.round(netDeltaAnnualCents / MONTHS_PER_YEAR),
    monthlyPayAndSnapDeltaCents,
    snapDeltaMonthlyCents,
    creditsDeltaAnnualCents,
    taxAndFicaDeltaAnnualCents,
    effectiveLossRatePct,
    keepPer100Dollars,
    flags: {
      netLoss: grossDeltaAnnualCents > 0 && netDeltaAnnualCents < 0,
      snapGrossCliff: snapLost && proposed.snapFailedTest === 'gross',
      snapLost,
      steepPhaseout: grossDeltaAnnualCents > 0 && effectiveLossRatePct >= 50,
      medicaidAdultLost: medicaid.adultCrossed,
    },
  };
}

export interface SnapCutoff {
  currentlyEligible: boolean;
  cutoffAnnualCents: number | null;
  cutoffHourlyCents: number | null;
  cutoffWeeklyHours: number | null;
  annualHeadroomCents: number | null;
  hourlyHeadroomCents: number | null;
  hoursHeadroom: number | null;
  failedTestAtCutoff: string | null;
}

/** Binary-searches annual wages up to $100,000 using snapScreen to locate where SNAP stops. */
export function findSnapCutoff(
  base: CliffBaseParams,
  currentHourlyCents: number,
  currentHours: number,
): SnapCutoff {
  const ot = Boolean(base.applyOvertimeOver40);
  const currentWagesCents = annualWagesFromHourly(currentHourlyCents, currentHours, ot);
  const currentSnap = snapScreen(normalizeHouseholdInput(base, currentWagesCents));
  if (!currentSnap.eligible) {
    return {
      currentlyEligible: false,
      cutoffAnnualCents: null,
      cutoffHourlyCents: null,
      cutoffWeeklyHours: null,
      annualHeadroomCents: null,
      hourlyHeadroomCents: null,
      hoursHeadroom: null,
      failedTestAtCutoff: currentSnap.failedTest ?? null,
    };
  }

  const maxSnap = snapScreen(normalizeHouseholdInput(base, MAXIMUM_ANNUAL_WAGES_CENTS));
  if (maxSnap.eligible) {
    return {
      currentlyEligible: true,
      cutoffAnnualCents: null,
      cutoffHourlyCents: null,
      cutoffWeeklyHours: null,
      annualHeadroomCents: null,
      hourlyHeadroomCents: null,
      hoursHeadroom: null,
      failedTestAtCutoff: null,
    };
  }

  let low = currentWagesCents;
  let high = MAXIMUM_ANNUAL_WAGES_CENTS;
  while (high - low > 100) {
    const mid = Math.floor((low + high) / 200) * 100;
    const probe = snapScreen(normalizeHouseholdInput(base, mid));
    if (probe.eligible) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const justAbove = snapScreen(normalizeHouseholdInput(base, high));
  const effHours = effectiveWeeklyHours(currentHours, ot);
  const cutoffHourlyCents = effHours > 0 ? Math.floor(low / (effHours * WEEKS_PER_YEAR)) : null;
  let cutoffWeeklyHours: number | null = null;
  if (currentHourlyCents > 0) {
    const straightMax = currentHourlyCents * 40 * WEEKS_PER_YEAR;
    if (ot && low > straightMax) {
      cutoffWeeklyHours = Math.floor((40 + (low - straightMax) / (currentHourlyCents * 1.5 * WEEKS_PER_YEAR)) * 10) / 10;
    } else {
      cutoffWeeklyHours = Math.floor((low / (currentHourlyCents * WEEKS_PER_YEAR)) * 10) / 10;
    }
  }

  return {
    currentlyEligible: true,
    cutoffAnnualCents: low,
    cutoffHourlyCents,
    cutoffWeeklyHours,
    annualHeadroomCents: Math.max(0, low - currentWagesCents),
    hourlyHeadroomCents: cutoffHourlyCents !== null ? Math.max(0, cutoffHourlyCents - currentHourlyCents) : null,
    hoursHeadroom: cutoffWeeklyHours !== null ? Math.max(0, Math.round((cutoffWeeklyHours - currentHours) * 10) / 10) : null,
    failedTestAtCutoff: justAbove.failedTest ?? null,
  };
}

export interface LadderRow {
  raiseCents: number;
  hourlyWageCents: number;
  weeklyHours: number;
  snapshot: SnapshotResult;
  grossDeltaAnnualCents: number;
  netDeltaAnnualCents: number;
  keepPer100Dollars: number;
}

const LADDER_RAISES_CENTS = [0, 100, 200, 300, 400, 600, 800];

export function buildWageLadder(
  base: CliffBaseParams,
  currentHourlyCents: number,
  weeklyHours: number,
): LadderRow[] {
  const ot = Boolean(base.applyOvertimeOver40);
  const baseline = evaluateSnapshot(base, currentHourlyCents, weeklyHours);
  const rows: LadderRow[] = [];
  for (const raiseCents of LADDER_RAISES_CENTS) {
    const nextHourlyCents = currentHourlyCents + raiseCents;
    if (annualWagesFromHourly(nextHourlyCents, weeklyHours, ot) > MAXIMUM_ANNUAL_WAGES_CENTS) continue;
    const snapshot = evaluateSnapshot(base, nextHourlyCents, weeklyHours);
    const grossDeltaAnnualCents = snapshot.wagesCents - baseline.wagesCents;
    const netDeltaAnnualCents = snapshot.netAnnualCents - baseline.netAnnualCents;
    rows.push({
      raiseCents,
      hourlyWageCents: nextHourlyCents,
      weeklyHours,
      snapshot,
      grossDeltaAnnualCents,
      netDeltaAnnualCents,
      keepPer100Dollars: grossDeltaAnnualCents > 0 ? Math.round((netDeltaAnnualCents / grossDeltaAnnualCents) * 100) : 100,
    });
  }
  return rows;
}

export interface CurvePoint {
  hourlyWageCents: number;
  wagesCents: number;
  netAnnualCents: number;
  snapAnnualCents: number;
  totalCreditsAnnualCents: number;
}

export function buildCliffCurve(
  base: CliffBaseParams,
  currentHourlyCents: number,
  weeklyHours: number,
  maxPoints = 16,
  proposedHourlyCents?: number,
): CurvePoint[] {
  if (weeklyHours <= 0) return [];
  const ot = Boolean(base.applyOvertimeOver40);
  const effHours = effectiveWeeklyHours(weeklyHours, ot);
  const maxHourlyFromWages = Math.floor(MAXIMUM_ANNUAL_WAGES_CENTS / (effHours * WEEKS_PER_YEAR));
  const targetEnd = Math.max(currentHourlyCents + 1500, proposedHourlyCents ?? 0);
  const endHourly = Math.min(maxHourlyFromWages, targetEnd);
  if (endHourly <= currentHourlyCents) {
    const single = evaluateSnapshot(base, currentHourlyCents, weeklyHours);
    return [{
      hourlyWageCents: currentHourlyCents,
      wagesCents: single.wagesCents,
      netAnnualCents: single.netAnnualCents,
      snapAnnualCents: single.snapAnnualCents,
      totalCreditsAnnualCents: single.totalCreditsAnnualCents,
    }];
  }
  const step = Math.max(50, Math.round((endHourly - currentHourlyCents) / (maxPoints - 1) / 25) * 25);
  const points: CurvePoint[] = [];
  for (let hourly = currentHourlyCents; hourly <= endHourly; hourly += step) {
    if (annualWagesFromHourly(hourly, weeklyHours, ot) > MAXIMUM_ANNUAL_WAGES_CENTS) break;
    const snap = evaluateSnapshot(base, hourly, weeklyHours);
    points.push({
      hourlyWageCents: hourly,
      wagesCents: snap.wagesCents,
      netAnnualCents: snap.netAnnualCents,
      snapAnnualCents: snap.snapAnnualCents,
      totalCreditsAnnualCents: snap.totalCreditsAnnualCents,
    });
  }
  if (points.length > 0 && points.at(-1)!.hourlyWageCents < endHourly && annualWagesFromHourly(endHourly, weeklyHours, ot) <= MAXIMUM_ANNUAL_WAGES_CENTS) {
    const snap = evaluateSnapshot(base, endHourly, weeklyHours);
    points.push({
      hourlyWageCents: endHourly,
      wagesCents: snap.wagesCents,
      netAnnualCents: snap.netAnnualCents,
      snapAnnualCents: snap.snapAnnualCents,
      totalCreditsAnnualCents: snap.totalCreditsAnnualCents,
    });
  }
  return points;
}
