// Pure client-side logic for the Tax-Refund 12-Month Asset Shield tool.
// Under 26 U.S.C. 6409, a federal tax refund (including EITC and CTC) does not count as income in the
// month received and is excluded from countable resources for 12 months after receipt (12 full calendar
// months after the month of receipt for SSI under SSA POMS SI 01130.676; agencies checking mid-month may
// use the 12-month receipt-date anniversary). SNAP limits come from pinned shared rules via snap-income-and-asset-limits.js.
import { snapLimits } from '../tax-credits-and-benefits-screening/snap-income-and-asset-limits.js';
import { SNAP_RULE_BOOK, SNAP_RULES_DAY, snapPlace } from '../tax-credits-and-benefits-screening/snap-rules.js';
import SOURCES_FILE from './sources.json' with { type: 'json' };

export const CHECKED_ON = SOURCES_FILE.checkedOn;

export interface ShieldSource {
  label: string;
  url: string;
  detail: string;
  checkedOn: string;
}

export type SourceKey = keyof typeof SOURCES_FILE.sources;

export const getSource = (key: SourceKey): ShieldSource => ({
  ...SOURCES_FILE.sources[key],
  checkedOn: CHECKED_ON,
});

export const ALL_SOURCES: ShieldSource[] = (Object.keys(SOURCES_FILE.sources) as SourceKey[]).map(getSource);

/** SSI statutory resource limits in cents (42 U.S.C. 1382(a)(3)). */
export const SSI_INDIVIDUAL_LIMIT_CENTS = 200_000;
export const SSI_COUPLE_LIMIT_CENTS = 300_000;
export const MAXIMUM_AMOUNT_CENTS = 10_000_000;

export interface ParsedDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const twoDigits = (value: number) => String(value).padStart(2, '0');

export const formatIso = (year: number, month: number, day: number): string =>
  `${String(year).padStart(4, '0')}-${twoDigits(month)}-${twoDigits(day)}`;

export const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Parses a strict YYYY-MM-DD calendar date without timezone drift, or returns null. */
export function parseIsoDate(iso: string): ParsedDate | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export const writtenDate = (iso: string): string => {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
};

export const writtenMonth = (year: number, month: number): string =>
  new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

export interface ExclusionWindow {
  receiptDateIso: string;
  receiptMonthLabel: string;
  shieldStartIso: string;
  shieldEndIso: string;
  firstCountableDateIso: string;
  /** Exact 12-month anniversary from receipt date (conservative cutoff for agencies testing mid-month). */
  anniversaryEndIso: string;
}

/**
 * Computes the 12-month federal tax refund exclusion window under 26 U.S.C. 6409 and SSA POMS SI 01130.676.
 * SSI excludes the refund during the 12 full calendar months following the month of receipt (shieldEndIso).
 * anniversaryEndIso records the exact 12-month receipt-date anniversary for programs that test resources mid-month.
 */
export function exclusionWindow(receiptDateIso: string): ExclusionWindow {
  const parsed = parseIsoDate(receiptDateIso);
  if (!parsed) throw new RangeError('Enter a valid refund receipt date in YYYY-MM-DD format.');
  const startMonthIndex = parsed.year * 12 + (parsed.month - 1) + 1;
  const startYear = Math.floor(startMonthIndex / 12);
  const startMonth = (startMonthIndex % 12) + 1;

  // 12th full calendar month after receipt = startMonthIndex + 11
  const endMonthIndex = startMonthIndex + 11;
  const endYear = Math.floor(endMonthIndex / 12);
  const endMonth = (endMonthIndex % 12) + 1;
  const endDay = daysInMonth(endYear, endMonth);

  // 13th month after receipt = startMonthIndex + 12
  const countableMonthIndex = startMonthIndex + 12;
  const countableYear = Math.floor(countableMonthIndex / 12);
  const countableMonth = (countableMonthIndex % 12) + 1;

  // Exact 12-month anniversary from receipt date (clamping Feb 29 to Feb 28 in non-leap years)
  const anniversaryYear = parsed.year + 1;
  const anniversaryDay = Math.min(parsed.day, daysInMonth(anniversaryYear, parsed.month));

  return {
    receiptDateIso: formatIso(parsed.year, parsed.month, parsed.day),
    receiptMonthLabel: writtenMonth(parsed.year, parsed.month),
    shieldStartIso: formatIso(startYear, startMonth, 1),
    shieldEndIso: formatIso(endYear, endMonth, endDay),
    firstCountableDateIso: formatIso(countableYear, countableMonth, 1),
    anniversaryEndIso: formatIso(anniversaryYear, parsed.month, anniversaryDay),
  };
}

export interface ShieldInput {
  jurisdiction: string;
  jurisdictionName: string;
  receiptDateIso: string;
  refundCents: number;
  otherResourcesCents: number;
  spentFromRefundCents: number;
  elderlyOrDisabled: boolean;
  ssiCouple: boolean;
}

export type ProgramStatus = 'no-asset-test' | 'protected' | 'under-limit' | 'over-other' | 'varies';

export interface ProgramCheck {
  id: 'snap' | 'ssi' | 'medicaid-magi' | 'non-magi-and-tanf';
  program: string;
  limitCents: number | null;
  limitLabel: string;
  status: ProgramStatus;
  statusLabel: string;
  summary: string;
  afterShieldNote: string;
  sources: ShieldSource[];
}

export interface ShieldEvaluation {
  window: ExclusionWindow;
  refundCents: number;
  spentFromRefundCents: number;
  unspentRefundCents: number;
  otherResourcesCents: number;
  totalBalanceCents: number;
  countableDuringShieldCents: number;
  countableAfterShieldCents: number;
  snapFederalLimitCents: number;
  snapJurisdictionLimitCents: number | null;
  snapAssetNote: string | null;
  programs: ProgramCheck[];
  checklist: string[];
}

const formatDollars = (cents: number): string =>
  `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: cents % 100 === 0 ? 0 : 2 })}`;

/** Evaluates how 26 U.S.C. 6409 shields the unspent portion of a federal refund across core programs. */
export function evaluateAssetShield(input: ShieldInput): ShieldEvaluation {
  if (input.refundCents < 0 || input.refundCents > MAXIMUM_AMOUNT_CENTS) {
    throw new RangeError('Enter a federal refund from $0 to $100,000.');
  }
  if (input.otherResourcesCents < 0 || input.otherResourcesCents > MAXIMUM_AMOUNT_CENTS) {
    throw new RangeError('Enter other cash and bank savings from $0 to $100,000.');
  }
  if (input.spentFromRefundCents < 0 || input.spentFromRefundCents > input.refundCents) {
    throw new RangeError('Amount already spent cannot exceed the refund amount.');
  }

  const window = exclusionWindow(input.receiptDateIso);
  const unspentRefundCents = Math.max(0, input.refundCents - input.spentFromRefundCents);
  const totalBalanceCents = input.otherResourcesCents + unspentRefundCents;
  const countableDuringShieldCents = input.otherResourcesCents;
  const countableAfterShieldCents = totalBalanceCents;

  const snapFederalLimitCents = Number(
    SNAP_RULE_BOOK.value(
      input.elderlyOrDisabled ? 'snap.param.resource-limit-ed' : 'snap.param.resource-limit',
      {},
      SNAP_RULES_DAY,
    ),
  );
  const place = snapPlace({
    jurisdiction: input.jurisdiction,
    alaskaArea: input.jurisdiction === 'AK' ? 'alaska-urban' : null,
  });
  // Pass grossCents=0 so snapLimits reports the jurisdiction's BBCE asset option when active, or federal otherwise.
  const limits = snapLimits({
    jurisdiction: input.jurisdiction,
    size: 1,
    elderlyOrDisabled: input.elderlyOrDisabled,
    everyMember: input.elderlyOrDisabled,
    everyAdult: input.elderlyOrDisabled,
    earnedCents: 0,
    grossCents: 0,
    netLimitCents: Number(SNAP_RULE_BOOK.value('snap.l31', { hh: 1, ...place }, SNAP_RULES_DAY)),
    liquidResourcesCents: countableDuringShieldCents,
  });
  const snapLimitCents = limits.assetLimitCents;
  const netLimitCents = Number(SNAP_RULE_BOOK.value('snap.l31', { hh: 1, ...place }, SNAP_RULES_DAY));
  // Probe above the federal limit so temporary elevated-limit notes (such as Arkansas) surface even when current savings are lower.
  const snapAssetNote = snapLimitCents !== null && snapLimitCents > snapFederalLimitCents
    ? (snapLimits({
        jurisdiction: input.jurisdiction,
        size: 1,
        elderlyOrDisabled: input.elderlyOrDisabled,
        everyMember: input.elderlyOrDisabled,
        everyAdult: input.elderlyOrDisabled,
        earnedCents: 0,
        grossCents: 0,
        netLimitCents,
        liquidResourcesCents: snapFederalLimitCents + 1,
      }).assetNote ?? null)
    : null;
  const noteSuffix = snapAssetNote ? ` ${snapAssetNote}` : '';
  const anniversaryText = writtenDate(window.anniversaryEndIso);
  const calendarEndText = writtenDate(window.shieldEndIso);
  const countableText = writtenDate(window.firstCountableDateIso);

  let snapCheck: ProgramCheck;
  if (snapLimitCents === null) {
    snapCheck = {
      id: 'snap',
      program: `SNAP (${input.jurisdictionName})`,
      limitCents: null,
      limitLabel: 'No asset limit under current BBCE option',
      status: 'no-asset-test',
      statusLabel: 'No asset limit under BBCE',
      summary: `${input.jurisdictionName} does not apply an asset test under its current broad-based categorical eligibility option for households under its gross income limit. Under regular federal rules (limit ${formatDollars(snapFederalLimitCents)}), the unspent refund is excluded for 12 months from receipt.`,
      afterShieldNote: `If tested under regular federal rules, plan using ${anniversaryText} (exact 12-month receipt anniversary) for mid-month checks, or ${calendarEndText} if the agency counts full calendar months.${noteSuffix}`,
      sources: [getSource('snapBbce'), getSource('snapResources'), getSource('irc6409')],
    };
  } else if (countableDuringShieldCents > snapLimitCents) {
    snapCheck = {
      id: 'snap',
      program: `SNAP (${input.jurisdictionName})`,
      limitCents: snapLimitCents,
      limitLabel: `${formatDollars(snapLimitCents)} limit`,
      status: 'over-other',
      statusLabel: 'Other savings over limit',
      summary: `Your other savings (${formatDollars(countableDuringShieldCents)}) are already over the ${formatDollars(snapLimitCents)} limit even before counting the refund.`,
      afterShieldNote: `Any remaining refund begins counting after ${anniversaryText} (or ${calendarEndText} under full-calendar-month counting).${noteSuffix}`,
      sources: [getSource('snapResources'), getSource('irc6409')],
    };
  } else if (totalBalanceCents > snapLimitCents && unspentRefundCents > 0) {
    snapCheck = {
      id: 'snap',
      program: `SNAP (${input.jurisdictionName})`,
      limitCents: snapLimitCents,
      limitLabel: `${formatDollars(snapLimitCents)} limit`,
      status: 'protected',
      statusLabel: 'Protected by 12-month shield',
      summary: `Your raw balance (${formatDollars(totalBalanceCents)}) looks over the ${formatDollars(snapLimitCents)} limit, but subtracting the ${formatDollars(unspentRefundCents)} excluded refund leaves ${formatDollars(countableDuringShieldCents)} countable under 26 U.S.C. 6409.`,
      afterShieldNote: `Because 26 U.S.C. 6409 says "12 months from receipt," agencies checking mid-month may count unspent funds after ${anniversaryText}; agencies using full calendar months exclude through ${calendarEndText}.${noteSuffix}`,
      sources: [getSource('snapResources'), getSource('irc6409')],
    };
  } else {
    snapCheck = {
      id: 'snap',
      program: `SNAP (${input.jurisdictionName})`,
      limitCents: snapLimitCents,
      limitLabel: `${formatDollars(snapLimitCents)} limit`,
      status: 'under-limit',
      statusLabel: 'Under limit',
      summary: `Both your countable balance during the shield (${formatDollars(countableDuringShieldCents)}) and your combined balance (${formatDollars(totalBalanceCents)}) are at or under the ${formatDollars(snapLimitCents)} limit.`,
      afterShieldNote: `Plan for unspent funds to count after ${anniversaryText} (exact 12-month receipt anniversary) or starting ${countableText} under full-calendar-month counting.${noteSuffix}`,
      sources: [getSource('snapResources'), getSource('irc6409')],
    };
  }

  const ssiLimitCents = input.ssiCouple ? SSI_COUPLE_LIMIT_CENTS : SSI_INDIVIDUAL_LIMIT_CENTS;
  const ssiLabel = input.ssiCouple ? 'SSI (eligible couple)' : 'SSI (individual)';
  const ssiSources = [getSource('ssiStatute'), getSource('ssiPoms'), getSource('ssiCommingling'), getSource('ssiCfr'), getSource('irc6409')];
  let ssiCheck: ProgramCheck;
  if (countableDuringShieldCents > ssiLimitCents) {
    ssiCheck = {
      id: 'ssi',
      program: ssiLabel,
      limitCents: ssiLimitCents,
      limitLabel: `${formatDollars(ssiLimitCents)} limit`,
      status: 'over-other',
      statusLabel: 'Other savings over limit',
      summary: `Other savings (${formatDollars(countableDuringShieldCents)}) are above the ${formatDollars(ssiLimitCents)} SSI resource limit even with the refund excluded. When funds are mixed in one account, SSA presumes non-excluded funds are spent first (POMS SI 01130.700).`,
      afterShieldNote: `Any unspent refund also counts starting ${countableText} (SSI checks resources on the 1st of each month).`,
      sources: ssiSources,
    };
  } else if (totalBalanceCents > ssiLimitCents && unspentRefundCents > 0) {
    ssiCheck = {
      id: 'ssi',
      program: ssiLabel,
      limitCents: ssiLimitCents,
      limitLabel: `${formatDollars(ssiLimitCents)} limit`,
      status: 'protected',
      statusLabel: 'Protected by 12-month shield',
      summary: `Your raw balance (${formatDollars(totalBalanceCents)}) looks over the ${formatDollars(ssiLimitCents)} SSI limit, but excluding the ${formatDollars(unspentRefundCents)} unspent refund leaves ${formatDollars(countableDuringShieldCents)} countable through ${calendarEndText}. In a mixed account, SSA presumes non-excluded funds are spent first (POMS SI 01130.700). 26 U.S.C. 6409 supersedes older 9-month text in 20 CFR 416.1235.`,
      afterShieldNote: `Plan before ${countableText} (first-of-month SSI check) if unspent refund funds would push the combined balance over ${formatDollars(ssiLimitCents)}.`,
      sources: ssiSources,
    };
  } else {
    ssiCheck = {
      id: 'ssi',
      program: ssiLabel,
      limitCents: ssiLimitCents,
      limitLabel: `${formatDollars(ssiLimitCents)} limit`,
      status: 'under-limit',
      statusLabel: 'Under limit',
      summary: `Countable resources (${formatDollars(countableDuringShieldCents)}) and combined balance (${formatDollars(totalBalanceCents)}) are at or under the ${formatDollars(ssiLimitCents)} SSI limit. In a mixed account, SSA presumes non-excluded funds are spent first (POMS SI 01130.700).`,
      afterShieldNote: `Unspent refund funds begin counting on ${countableText} (SSI checks resources on the 1st of each month).`,
      sources: ssiSources,
    };
  }

  const medicaidMagiCheck: ProgramCheck = {
    id: 'medicaid-magi',
    program: 'Medicaid and CHIP (MAGI groups)',
    limitCents: null,
    limitLabel: 'No federal asset test',
    status: 'no-asset-test',
    statusLabel: 'No asset test',
    summary: 'Most children, pregnant people, parents and expansion adults qualify under MAGI rules, which have no asset test. Under 26 U.S.C. 6409, the federal tax refund is also excluded from income in the month received.',
    afterShieldNote: 'No asset deadline applies while enrolled in a MAGI coverage group.',
    sources: [getSource('medicaidMagi'), getSource('irc6409')],
  };

  const nonMagiCheck: ProgramCheck = {
    id: 'non-magi-and-tanf',
    program: 'Non-MAGI Medicaid and TANF',
    limitCents: null,
    limitLabel: 'Limits vary by State',
    status: 'varies',
    statusLabel: 'Protected for 12 months',
    summary: `Non-MAGI Medicaid (aged, blind or disabled) and TANF cash assistance have State-specific asset limits. Under 26 U.S.C. 6409, your federal refund is excluded from countable resources for 12 months from receipt (through ${anniversaryText} at minimum; through ${calendarEndText} if the agency uses full calendar months).`,
    afterShieldNote: `Check your State's limit and exact counting date before ${anniversaryText}.`,
    sources: [getSource('irc6409')],
  };

  const checklist = [
    'Keep a copy of your federal return summary or IRS transcript showing the refund amount (block out SSNs before sharing if not required).',
    'Save the bank deposit slip or account statement line showing the federal Treasury deposit date.',
    'If the refund sits in the same account as regular savings, keep a simple log of withdrawals. For SSI, SSA presumes non-excluded funds are spent first (POMS SI 01130.700).',
    'Remind the caseworker that 26 U.S.C. 6409 excludes federal tax refunds from income in the month received and from resources for 12 months.',
    'Check your total balance before the 12-month receipt anniversary for SNAP, TANF or non-MAGI Medicaid, and before the 1st of the 13th month for SSI.',
  ];

  return {
    window,
    refundCents: input.refundCents,
    spentFromRefundCents: input.spentFromRefundCents,
    unspentRefundCents,
    otherResourcesCents: input.otherResourcesCents,
    totalBalanceCents,
    countableDuringShieldCents,
    countableAfterShieldCents,
    snapFederalLimitCents,
    snapJurisdictionLimitCents: snapLimitCents,
    snapAssetNote,
    programs: [snapCheck, ssiCheck, medicaidMagiCheck, nonMagiCheck],
    checklist,
  };
}
