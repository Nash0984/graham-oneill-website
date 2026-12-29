// Pure UTC date and federal deadline logic for SNAP and Medicaid procedural denial cures and fair hearings.
// Every federal deadline and alternative-proof rule links to a verified eCFR URL in sources.json.
import SOURCES_FILE from './sources.json' with { type: 'json' };

export const CHECKED_ON = SOURCES_FILE.checkedOn;

export interface HearingSource {
  label: string;
  url: string;
  detail: string;
  checkedOn: string;
}

export type SourceKey = keyof typeof SOURCES_FILE.sources;

export const getSource = (key: SourceKey): HearingSource => ({
  ...SOURCES_FILE.sources[key],
  checkedOn: CHECKED_ON,
});

export const ALL_SOURCES: HearingSource[] = (Object.keys(SOURCES_FILE.sources) as SourceKey[]).map(getSource);

export type ProgramChoice = 'snap' | 'medicaid' | 'both';
export type ActionType = 'reduction-or-termination' | 'application-denial' | 'renewal-termination';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const twoDigits = (value: number) => String(value).padStart(2, '0');

export const formatIso = (date: Date): string =>
  `${String(date.getUTCFullYear()).padStart(4, '0')}-${twoDigits(date.getUTCMonth() + 1)}-${twoDigits(date.getUTCDate())}`;

export function parseIsoUtc(iso: string): Date | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function addDaysIso(iso: string, days: number): string {
  const parsed = parseIsoUtc(iso);
  if (!parsed) throw new RangeError('Enter a valid calendar date in YYYY-MM-DD format.');
  return formatIso(new Date(parsed.getTime() + days * MS_PER_DAY));
}

/** Under 7 CFR 273.13(a)(1), a SNAP advance notice period ending on a weekend rolls forward to the next business day. */
export function rollWeekendToMonday(iso: string): { dateIso: string; rolledFromIso: string | null } {
  const parsed = parseIsoUtc(iso);
  if (!parsed) throw new RangeError('Enter a valid calendar date in YYYY-MM-DD format.');
  const day = parsed.getUTCDay(); // 0 = Sun, 6 = Sat
  if (day === 6) return { dateIso: addDaysIso(iso, 2), rolledFromIso: iso };
  if (day === 0) return { dateIso: addDaysIso(iso, 1), rolledFromIso: iso };
  return { dateIso: iso, rolledFromIso: null };
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const from = parseIsoUtc(fromIso);
  const to = parseIsoUtc(toIso);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function writtenDate(iso: string): string {
  const parsed = parseIsoUtc(iso);
  if (!parsed) return iso;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export interface DenialReason {
  id: string;
  label: string;
  summary: string;
  programs: ('snap' | 'medicaid')[];
  acceptableProofs: string[];
  agencyDuty: string;
  threeSteps: string[];
  sourceKeys: SourceKey[];
  formCheckerLink?: boolean;
}

export const DENIAL_REASONS: DenialReason[] = [
  {
    id: 'missing-income',
    label: 'Missing pay stubs or proof of income',
    summary: 'The office says it could not verify earned or unearned income in time.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'Recent pay stubs covering the requested 30 days (screenshots of payroll apps work too).',
      'A signed employer statement or letter showing hours, rate of pay and pay schedule.',
      'Bank deposit records or tax/self-employment logs if pay stubs do not exist.',
    ],
    agencyDuty: 'The office must use available electronic records first and accept reasonable alternative proof or a collateral contact when standard pay stubs cannot be obtained (7 CFR 273.2(f); 42 CFR 435.952).',
    threeSteps: [
      'Gather two of the items above (or write down your employer phone number for a collateral contact).',
      'Submit them with a short cover note listing your case number and keep a dated receipt or confirmation screenshot.',
      'If the notice deadline is near, request a fair hearing on time so you protect continuation of benefits.',
    ],
    sourceKeys: ['snapVerification', 'medicaidVerification'],
  },
  {
    id: 'missing-residence',
    label: 'Missing proof of address or residency',
    summary: 'The office says it could not confirm where you live.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A lease, rent receipt, mortgage statement or recent utility bill.',
      'Mail addressed to you at that address, such as a government letter or school record.',
      'A written statement from a landlord, shelter, host or neighbor (no fixed address still qualifies).',
    ],
    agencyDuty: 'Under 7 CFR 273.2(f)(1)(vi), SNAP offices cannot demand one specific document type and cannot impose a minimum time living in the State. People experiencing homelessness do not need a permanent address. In Medicaid, agencies must accept self-attestation of residency unless information is not reasonably compatible with other records (42 CFR 435.956(c)).',
    threeSteps: [
      'Send any single record above, or a brief signed note from someone who knows where you stay.',
      'If you have no fixed address, write "unhoused / staying at [location]" and ask the office to use a mailing address or general delivery.',
      'Save the submission receipt and ask the worker to mark residency resolved before closing the case.',
    ],
    sourceKeys: ['snapVerification', 'medicaidResidency'],
  },
  {
    id: 'missing-identity',
    label: 'Missing proof of identity',
    summary: 'The office says it could not confirm who submitted the application.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A driver license, State ID, passport, school ID, work badge or military ID.',
      'Birth certificate, voter registration card or payroll stub paired with a collateral contact.',
      'A written confirmation from someone who knows you (such as a shelter director, employer or clinic staff).',
    ],
    agencyDuty: 'The SNAP office must accept any document that reasonably establishes identity and cannot reject you solely for lacking a government photo ID (7 CFR 273.2(f)(1)(vii)). In Medicaid, the agency must check electronic sources first and accept alternative proof or self-attestation when standard ID is unavailable (42 CFR 435.952; 42 CFR 435.956).',
    threeSteps: [
      'Copy or photograph any document from the list above.',
      'If you lack an ID, give the office the name and phone number of a person who can confirm who you are.',
      'Submit the proof with a note asking the office to assist if a replacement document is needed.',
    ],
    sourceKeys: ['snapVerification', 'medicaidVerification', 'medicaidResidency'],
  },
  {
    id: 'missed-interview',
    label: 'Missed SNAP interview',
    summary: 'The case was denied because the office says a required interview did not happen.',
    programs: ['snap'],
    acceptableProofs: [
      'Phone call logs or portal screenshots showing you tried to call or logged in.',
      'Your written request to reschedule the missed interview right away.',
      'Any missing pay or shelter documents ready to turn in at the same time.',
    ],
    agencyDuty: 'For an initial SNAP denial, if you complete the missed interview and turn in needed items within 60 days of your application date, the office must reopen the case without requiring a new application (7 CFR 273.2(h)(2)).',
    threeSteps: [
      'Call or submit a portal message asking to reschedule the missed interview and cite the notice date.',
      'If you had trouble reaching the phone line, upload a screenshot or note of your call attempt times.',
      'Confirm the office keeps your original application date if you finish within 60 days of applying.',
    ],
    sourceKeys: ['snapReopen', 'snapRecertification'],
  },
  {
    id: 'missing-renewal',
    label: 'Missing renewal form or packet',
    summary: 'Benefits stopped at annual renewal or redetermination for a missing form or attachment.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'The completed renewal form (signed) or online renewal confirmation.',
      'Any requested change proof (updated income, rent or household members).',
      'Date-stamped proof if you already turned the form in before the deadline.',
    ],
    agencyDuty: 'For MAGI Medicaid (most adults, parents, pregnant people and children), if you return a renewal form within 90 days after termination, the agency must reconsider eligibility without requiring a new application (42 CFR 435.916(a)(3)(iii)). For non-MAGI Medicaid, States may offer this option (42 CFR 435.916(b)). In SNAP, timely recertification delayed by agency fault must keep processing with a full month allotment (7 CFR 273.14(e)).',
    threeSteps: [
      'Turn in the signed renewal form right away, even if you are past the printed due date.',
      'Attach proof for any changes you listed and keep a dated copy or upload receipt.',
      'Ask the agency to note the receipt date for 90-day MAGI Medicaid reconsideration or SNAP agency-delay review.',
    ],
    sourceKeys: ['medicaidRenewal', 'snapRecertification'],
  },
  {
    id: 'missing-shelter-or-care',
    label: 'Missing rent, utility or child care proof',
    summary: 'The office asked for expense papers and either lowered benefits or denied the case.',
    programs: ['snap'],
    acceptableProofs: [
      'A lease, mortgage bill, landlord note or recent utility bill in any household member name.',
      'A child care receipt, invoice or signed statement from the caregiver.',
      'Medical bills, pharmacy printouts or insurance premiums (if 60+ or disabled).',
    ],
    agencyDuty: 'In SNAP, failing to verify an optional deduction (such as rent, utilities, child care or medical costs) means the office calculates benefits without that deduction; it is not a reason to deny the whole SNAP case for missing expense proof.',
    threeSteps: [
      'Check whether the whole case was denied or only the deduction was left off.',
      'Submit proof of each expense you pay and ask the office to recalculate your allotment.',
      'If the case was denied solely for missing shelter or utility proof, ask for a fair hearing right away.',
    ],
    sourceKeys: ['snapVerification', 'snapFairHearing'],
  },
  {
    id: 'work-rule-exemption',
    label: 'Work-rule or medical exemption rejected',
    summary: 'A SNAP or Medicaid work-rule exemption form was turned down or marked incomplete.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A signed provider letter or medical exemption form (ask which signers the rule accepts).',
      'Proof of existing disability benefits, pregnancy, caregiving or school/work hours.',
      'A written request telling the agency to check records it already has first.',
    ],
    agencyDuty: 'Federal SNAP and Medicaid rules list minimum acceptable signers and exempt groups. An agency form may not add stricter requirements beyond its rule without proper authority.',
    threeSteps: [
      'Use the Medical Exemption Form Checker to compare your form against the federal minimum.',
      'Collect a short signed statement from an accepted signer or point to agency records already on file.',
      'Request a fair hearing before the deadline on your notice if benefits are scheduled to stop.',
    ],
    sourceKeys: ['snapVerification', 'medicaidVerification', 'snapFairHearing'],
    formCheckerLink: true,
  },
  {
    id: 'other-or-math-error',
    label: 'Other reason or benefit math error',
    summary: 'You disagree with the agency decision, income math, household size or another finding.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A copy of the notice showing the income, expenses and household members the office used.',
      'Pay stubs, bills or household notes that correct any wrong figure on the notice.',
      'A short written explanation listing which line looks wrong and why.',
    ],
    agencyDuty: 'You can ask for a fair hearing on any agency action or loss of benefits within 90 days in SNAP (or at any time during a certification period to dispute your current benefit amount) and within the State window up to 90 days in Medicaid.',
    threeSteps: [
      'Compare every number on the notice against your pay stubs, rent bill and household members.',
      'Write down each difference clearly in a one-page note and attach matching proof.',
      'File a fair hearing request before the deadline and keep a dated receipt.',
    ],
    sourceKeys: ['snapFairHearing', 'medicaidHearingRequest'],
  },
];

export function reasonsForProgram(program: ProgramChoice): DenialReason[] {
  if (program === 'both') return DENIAL_REASONS;
  return DENIAL_REASONS.filter((reason) => reason.programs.includes(program));
}

export function canRequestContinuation(program: ProgramChoice, actionType: ActionType): boolean {
  if (actionType === 'application-denial') return false;
  if (actionType === 'renewal-termination' && program === 'snap') return false;
  return true;
}

export interface DeadlineItem {
  id: string;
  program: 'SNAP' | 'Medicaid';
  title: string;
  dateIso: string | null;
  daysLeft: number | null;
  urgent: boolean;
  detail: string;
  sourceKeys: SourceKey[];
}

export interface DeadlineInput {
  program: ProgramChoice;
  actionType: ActionType;
  noticeDateIso: string;
  effectiveDateIso?: string;
  applicationDateIso?: string;
  todayIso?: string;
}

export interface DeadlineResult {
  noticeDateIso: string;
  effectiveDateIso: string;
  usedDefaultEffectiveDate: boolean;
  items: DeadlineItem[];
  referenceNotes: string[];
}

export function calculateDeadlines(input: DeadlineInput): DeadlineResult {
  if (!parseIsoUtc(input.noticeDateIso)) {
    throw new RangeError('Enter a valid notice date in YYYY-MM-DD format.');
  }
  const hasCustomEffective = Boolean(input.effectiveDateIso && parseIsoUtc(input.effectiveDateIso));
  const effectiveDateIso = hasCustomEffective ? input.effectiveDateIso! : addDaysIso(input.noticeDateIso, 10);
  const usedDefaultEffectiveDate = !hasCustomEffective;
  const todayIso = input.todayIso && parseIsoUtc(input.todayIso) ? input.todayIso : null;

  const daysFromToday = (targetIso: string): number | null =>
    todayIso ? diffDaysIso(todayIso, targetIso) : null;

  const includeSnap = input.program === 'snap' || input.program === 'both';
  const includeMedicaid = input.program === 'medicaid' || input.program === 'both';
  const items: DeadlineItem[] = [];

  if (includeSnap) {
    if (input.actionType === 'reduction-or-termination') {
      // Under 7 CFR 273.15(k)(1), SNAP continuation tracks the advance notice period (10 days from mailing, rolled off weekends).
      const snapAdvanceFloor = rollWeekendToMonday(addDaysIso(input.noticeDateIso, 10));
      const days = daysFromToday(snapAdvanceFloor.dateIso);
      const laterEffectiveNote = hasCustomEffective && effectiveDateIso > snapAdvanceFloor.dateIso
        ? ` Even though your notice lists an effective date of ${writtenDate(effectiveDateIso)}, 7 CFR 273.15(k)(1) ties SNAP continuation to the advance notice period (often 10 days from mailing). Check the exact appeal date printed on your notice.`
        : '';
      const rolledNote = snapAdvanceFloor.rolledFromIso
        ? ` Rolled forward from weekend date ${writtenDate(snapAdvanceFloor.rolledFromIso)} under 7 CFR 273.13(a)(1).`
        : '';
      items.push({
        id: 'snap-aid-paid-pending',
        program: 'SNAP',
        title: 'Keep SNAP while waiting (aid paid pending)',
        dateIso: snapAdvanceFloor.dateIso,
        daysLeft: days,
        urgent: days !== null ? days <= 10 : true,
        detail: `Ask for a fair hearing on or before this date to keep your current SNAP amount until the hearing decision, as long as your certification period has not expired. If the agency wins, you may have to repay benefits received while waiting (7 CFR 273.15(k)(1)).${rolledNote}${laterEffectiveNote}`,
        sourceKeys: ['snapAdvanceNotice', 'snapFairHearing'],
      });
    }

    if (input.actionType === 'application-denial') {
      const validAppDate = Boolean(input.applicationDateIso && parseIsoUtc(input.applicationDateIso));
      if (validAppDate) {
        const baseApp = input.applicationDateIso!;
        const reopenIso = addDaysIso(baseApp, 60);
        const days = daysFromToday(reopenIso);
        items.push({
          id: 'snap-reopen',
          program: 'SNAP',
          title: 'Reopen without a new application',
          dateIso: reopenIso,
          daysLeft: days,
          urgent: days !== null ? days <= 14 : false,
          detail: `If you turn in missing items (or finish a missed interview) by this date (60 days after your application date, ${writtenDate(baseApp)}), the office must reopen your case without requiring a new application. Check whether your State holds pending applications for only 30 days after requesting proof.`,
          sourceKeys: ['snapReopen'],
        });
      } else {
        items.push({
          id: 'snap-reopen',
          program: 'SNAP',
          title: 'Reopen without a new application',
          dateIso: null,
          daysLeft: null,
          urgent: false,
          detail: 'Enter your SNAP application date above to calculate this deadline. Under 7 CFR 273.2(h), the 60-day reopen window runs from the date you applied, not the date on the denial notice.',
          sourceKeys: ['snapReopen'],
        });
      }
    }

    const snapHearingIso = addDaysIso(input.noticeDateIso, 90);
    const snapHearingDays = daysFromToday(snapHearingIso);
    items.push({
      id: 'snap-fair-hearing',
      program: 'SNAP',
      title: 'Request a SNAP fair hearing',
      dateIso: snapHearingIso,
      daysLeft: snapHearingDays,
      urgent: snapHearingDays !== null ? snapHearingDays <= 14 : false,
      detail: 'Federal rules give you 90 days from the action or loss of benefits to ask for a fair hearing. You may also request a hearing at any time during a certification period to dispute your current benefit amount.',
      sourceKeys: ['snapFairHearing'],
    });
  }

  if (includeMedicaid) {
    if (input.actionType === 'reduction-or-termination' || input.actionType === 'renewal-termination') {
      const maintainIso = addDaysIso(effectiveDateIso, -1);
      const maintainDays = daysFromToday(maintainIso);
      items.push({
        id: 'medicaid-maintain',
        program: 'Medicaid',
        title: 'Keep Medicaid active during your appeal',
        dateIso: maintainIso,
        daysLeft: maintainDays,
        urgent: maintainDays !== null ? maintainDays <= 10 : true,
        detail: 'Request a fair hearing before the effective date of action so the agency maintains coverage until a hearing decision is issued (exceptions apply under 42 CFR 431.230). If the agency wins, it may recover the cost of services received during the hearing period (42 CFR 431.230(b)).',
        sourceKeys: ['medicaidAdvanceNotice', 'medicaidMaintain'],
      });

      const reinstateIso = addDaysIso(effectiveDateIso, 10);
      const reinstateDays = daysFromToday(reinstateIso);
      items.push({
        id: 'medicaid-reinstate',
        program: 'Medicaid',
        title: 'Optional 10-day post-action reinstatement request',
        dateIso: reinstateIso,
        daysLeft: reinstateDays,
        urgent: reinstateDays !== null ? reinstateDays <= 10 : false,
        detail: 'Under 42 CFR 431.231, the agency may reinstate coverage pending the hearing if you ask within 10 days after the effective date of action.',
        sourceKeys: ['medicaidReinstate'],
      });
    }

    if (input.actionType === 'renewal-termination') {
      const reconIso = addDaysIso(effectiveDateIso, 90);
      const reconDays = daysFromToday(reconIso);
      items.push({
        id: 'medicaid-reconsideration',
        program: 'Medicaid',
        title: 'Return renewal form (no new application needed)',
        dateIso: reconIso,
        daysLeft: reconDays,
        urgent: reconDays !== null ? reconDays <= 14 : false,
        detail: 'For MAGI Medicaid, if you submit the missing renewal form or proof within 90 days after termination (longer in some States), the agency must reconsider your eligibility without requiring a new application (optional for non-MAGI Medicaid under 42 CFR 435.916(b)).',
        sourceKeys: ['medicaidRenewal'],
      });
    }

    const medicaidHearingIso = addDaysIso(input.noticeDateIso, 90);
    const medicaidHearingDays = daysFromToday(medicaidHearingIso);
    items.push({
      id: 'medicaid-fair-hearing',
      program: 'Medicaid',
      title: 'Federal maximum Medicaid hearing window',
      dateIso: medicaidHearingIso,
      daysLeft: medicaidHearingDays,
      urgent: medicaidHearingDays !== null ? medicaidHearingDays <= 14 : false,
      detail: 'Federal rules allow up to 90 days from the date the notice is mailed. Important: some States set a shorter window (such as 30 or 60 days), so always follow the exact deadline printed on your notice.',
      sourceKeys: ['medicaidHearingRequest'],
    });
  }

  const referenceNotes: string[] = [];
  if (includeSnap) {
    referenceNotes.push('You can request a SNAP fair hearing orally (by phone or in person) or in writing; you do not have to wait to mail a letter to protect a deadline (7 CFR 273.15(h)).');
    referenceNotes.push('SNAP agencies must hold the hearing, issue a decision and notify you within 60 days of receiving your request; any benefit increase must reach your EBT account within 10 days of the decision (7 CFR 273.15(c)(1)).');
  }
  if (includeMedicaid) {
    referenceNotes.push('Medicaid agencies must ordinarily take final administrative action within 90 days of receiving a fair hearing request, or within 3 working days for expedited health needs (42 CFR 431.244(f)).');
  }

  return {
    noticeDateIso: input.noticeDateIso,
    effectiveDateIso,
    usedDefaultEffectiveDate,
    items,
    referenceNotes,
  };
}

export interface HearingLetterInput {
  program: ProgramChoice;
  actionType: ActionType;
  noticeDateIso: string;
  effectiveDateIso: string;
  reasonId: string;
  requestContinuation: boolean;
}

export function buildHearingRequestLines(input: HearingLetterInput): {
  subject: string;
  paragraphs: string[];
  plainText: string;
} {
  const programName = input.program === 'both' ? 'SNAP and Medicaid' : input.program === 'snap' ? 'SNAP' : 'Medicaid';
  const reason = DENIAL_REASONS.find((item) => item.id === input.reasonId) ?? DENIAL_REASONS[0];
  const actionLabel =
    input.actionType === 'application-denial'
      ? 'denial of my application'
      : input.actionType === 'renewal-termination'
        ? 'termination at renewal'
        : 'proposed reduction or termination of benefits';

  const paragraphs = [
    `I am requesting a fair hearing regarding the ${actionLabel} for ${programName} described in the notice dated ${writtenDate(input.noticeDateIso)}${input.actionType !== 'application-denial' ? ` (effective date listed: ${writtenDate(input.effectiveDateIso)})` : ''}.`,
    `Reason for this request: ${reason.label}. I am submitting or requesting review of the relevant documents and asking the agency to explain the exact rule and figures used in its decision.`,
  ];

  if (input.requestContinuation && canRequestContinuation(input.program, input.actionType)) {
    if (input.program === 'both' && input.actionType === 'renewal-termination') {
      paragraphs.push(
        'Continuation of Medicaid coverage: Because I am making this request before the effective date, please keep my Medicaid coverage active until a fair hearing decision is issued (42 CFR 431.230).',
      );
      paragraphs.push(
        'SNAP recertification: If my timely SNAP recertification was delayed by agency fault, please continue processing it and issue a full month allotment once eligible (7 CFR 273.14(e)).',
      );
    } else {
      const cites = input.program === 'snap'
        ? '7 CFR 273.15(k)(1)'
        : input.program === 'medicaid'
          ? '42 CFR 431.230'
          : '7 CFR 273.15(k)(1) and 42 CFR 431.230';
      paragraphs.push(
        `Continuation of benefits: Because I am making this request on time, please continue my ${programName} benefits at the current level until a fair hearing decision is issued (${cites}).`,
      );
    }
  } else if (input.program === 'snap' && input.actionType === 'renewal-termination') {
    paragraphs.push(
      'SNAP recertification: If my timely SNAP recertification was delayed by agency fault, please continue processing it and issue a full month allotment once eligible (7 CFR 273.14(e)).',
    );
  }

  paragraphs.push(
    'Please send me written confirmation that you received this hearing request, the scheduled date and time, and a free copy of the case file and documents the agency plans to use at the hearing.',
    'Please note any language interpretation, disability accommodation or phone hearing option below before submitting this request.',
  );

  const subject = `Request for Fair Hearing - ${programName}`;
  const plainText = [
    subject,
    `Date written: ______________________`,
    `Name: ______________________________`,
    `Case / ID number: __________________`,
    `Mailing address: ___________________`,
    `Phone / email: _____________________`,
    '',
    ...paragraphs,
    '',
    'Interpretation or accommodation needed: ________________________',
    '',
    'Signature: _________________________   Date: ___________________',
  ].join('\n');

  return { subject, paragraphs, plainText };
}
