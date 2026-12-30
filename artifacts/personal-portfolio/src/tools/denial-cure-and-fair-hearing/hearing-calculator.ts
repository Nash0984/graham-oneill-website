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
    summary: 'The office says it could not check your pay or other income in time.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'Recent pay stubs covering the past 30 days (screenshots of payroll apps work too).',
      'A signed note from your boss showing hours, pay rate, and pay schedule.',
      'Bank deposit records or tax and self-employment logs if pay stubs do not exist.',
    ],
    agencyDuty: 'The office must check electronic records first. If you cannot get pay stubs, it must take other reasonable proof or contact someone who knows your pay (7 CFR 273.2(f); 42 CFR 435.952).',
    threeSteps: [
      'Gather two of the items above, or write down your boss\'s phone number so the office can check.',
      'Send them with a short note listing your case number. Keep a dated receipt or screenshot.',
      'If your notice deadline is close, ask for a fair hearing on time to keep your benefits.',
    ],
    sourceKeys: ['snapVerification', 'medicaidVerification'],
  },
  {
    id: 'missing-residence',
    label: 'Missing proof of address or residency',
    summary: 'The office says it could not confirm where you live.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A lease, rent receipt, mortgage bill, or recent utility bill.',
      'Mail with your name and address, like a government letter or school record.',
      'A signed note from a landlord, shelter, host, or neighbor (you do not need a fixed address).',
    ],
    agencyDuty: 'Under 7 CFR 273.2(f)(1)(vi), SNAP offices cannot demand one exact paper or require a set time living in the State. People without a fixed address still qualify. In Medicaid, the office must take your word on where you live unless records disagree (42 CFR 435.956(c)).',
    threeSteps: [
      'Send one paper above, or a short signed note from someone who knows where you stay.',
      'If you have no fixed address, write "unhoused / staying at [location]" and give a mailing address or general delivery.',
      'Save your receipt and ask the worker to mark your address checked before closing the case.',
    ],
    sourceKeys: ['snapVerification', 'medicaidResidency'],
  },
  {
    id: 'missing-identity',
    label: 'Missing proof of identity',
    summary: 'The office says it could not confirm who applied.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A driver license, State ID, passport, school ID, work badge, or military ID.',
      'A birth certificate, voter card, or pay stub plus a contact who knows you.',
      'A signed note from someone who knows you, such as a shelter director, boss, or clinic worker.',
    ],
    agencyDuty: 'The SNAP office must take any paper that reasonably shows who you are. It cannot deny you just because you lack a government photo ID (7 CFR 273.2(f)(1)(vii)). Medicaid must check electronic records first and accept other proof or your statement when standard ID is missing (42 CFR 435.952; 42 CFR 435.956).',
    threeSteps: [
      'Copy or take a photo of any paper from the list above.',
      'If you have no ID, give the name and phone number of someone who can confirm who you are.',
      'Send the proof with a note asking the office to help if you need a replacement paper.',
    ],
    sourceKeys: ['snapVerification', 'medicaidVerification', 'medicaidResidency'],
  },
  {
    id: 'missed-interview',
    label: 'Missed SNAP interview',
    summary: 'The office denied your case because it says you missed an interview.',
    programs: ['snap'],
    acceptableProofs: [
      'Phone call logs or portal screenshots showing you tried to call or log in.',
      'A short written request to set up a new interview right away.',
      'Any missing pay or rent papers ready to send at the same time.',
    ],
    agencyDuty: 'For a new SNAP denial, if you finish the missed interview and turn in needed items within 60 days of your application date, the office must reopen your case with no new application (7 CFR 273.2(h)(2)).',
    threeSteps: [
      'Call or send a portal message to set up a new interview and name the notice date.',
      'If you could not get through by phone, send a screenshot or log of your call tries.',
      'Ask the office to keep your first application date if you finish within 60 days of applying.',
    ],
    sourceKeys: ['snapReopen', 'snapRecertification'],
  },
  {
    id: 'missing-renewal',
    label: 'Missing renewal form or packet',
    summary: 'Benefits stopped at renewal because a form or attachment was missing.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'The signed renewal form or your online renewal receipt.',
      'Any proof asked for changes (new pay, rent, or household members).',
      'Date-stamped proof if you already sent the form before the due date.',
    ],
    agencyDuty: 'For Modified Adjusted Gross Income (MAGI) Medicaid (most adults, parents, pregnant people, and children), if you send a renewal form within 90 days after benefits end, the office must review your case with no new application (42 CFR 435.916(a)(3)(iii)). For non-MAGI Medicaid, States may offer this too (42 CFR 435.916(b)). In SNAP, if the office delays your on-time renewal, it must finish it and pay a full month benefit (7 CFR 273.14(e)).',
    threeSteps: [
      'Send the signed renewal form right away, even past the printed due date.',
      'Attach proof for any changes you list and keep a dated copy or upload receipt.',
      'Ask the office to record the date for 90-day MAGI Medicaid reopening or SNAP agency-delay review.',
    ],
    sourceKeys: ['medicaidRenewal', 'snapRecertification'],
  },
  {
    id: 'missing-shelter-or-care',
    label: 'Missing rent, utility or child care proof',
    summary: 'The office asked for expense papers and lowered or denied your benefits.',
    programs: ['snap'],
    acceptableProofs: [
      'A lease, mortgage bill, landlord note, or recent utility bill in a household member\'s name.',
      'A child care receipt, bill, or signed note from the caregiver.',
      'Medical bills, pharmacy printouts, or insurance bills (if age 60+ or disabled).',
    ],
    agencyDuty: 'In SNAP, missing proof of an optional expense (rent, utilities, child care, or medical costs) only leaves out that deduction. It is not a reason to deny your whole SNAP case.',
    threeSteps: [
      'Check if the office denied your whole case or only left off the expense deduction.',
      'Send proof for each cost you pay and ask the office to refigure your monthly SNAP benefit.',
      'If the office denied your whole case just for missing rent or utility proof, ask for a fair hearing right away.',
    ],
    sourceKeys: ['snapVerification', 'snapFairHearing'],
  },
  {
    id: 'work-rule-exemption',
    label: 'Work-rule or medical exemption rejected',
    summary: 'The office rejected a SNAP or Medicaid medical exemption form or called it incomplete.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A signed provider note or medical exemption form (check which signers the rule accepts).',
      'Proof of disability benefits, pregnancy, caregiving, or school and work hours.',
      'A short note asking the office to check records it already has first.',
    ],
    agencyDuty: 'Federal SNAP and Medicaid rules set the minimum signers and exempt groups. An agency form cannot add stricter limits beyond its rule without proper authority.',
    threeSteps: [
      'Use the Medical Exemption Form Checker to compare your form with the federal minimum.',
      'Get a short signed note from an accepted signer or point to records already on file.',
      'Ask for a fair hearing before the notice deadline if your benefits will stop.',
    ],
    sourceKeys: ['snapVerification', 'medicaidVerification', 'snapFairHearing'],
    formCheckerLink: true,
  },
  {
    id: 'other-or-math-error',
    label: 'Other reason or benefit math error',
    summary: 'You disagree with the decision, income math, household size, or another item.',
    programs: ['snap', 'medicaid'],
    acceptableProofs: [
      'A copy of the notice showing the income, costs, and household members the office used.',
      'Pay stubs, bills, or household notes that correct any wrong number.',
      'A short note listing which line looks wrong and why.',
    ],
    agencyDuty: 'You can ask for a fair hearing on any action or loss of benefits within 90 days in SNAP, or any time in your benefit period if you think your monthly amount is wrong. In Medicaid, check your State\'s deadline (up to 90 days).',
    threeSteps: [
      'Check every number on the notice against your pay stubs, rent bill, and household list.',
      'Write down each mistake on one page and attach matching proof.',
      'Ask for a fair hearing before the deadline and keep a dated receipt.',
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
        ? ` Even though your notice lists a start date of ${writtenDate(effectiveDateIso)}, 7 CFR 273.15(k)(1) ties SNAP continuation to the advance notice period (often 10 days from mailing). Check the exact appeal date printed on your notice.`
        : '';
      const rolledNote = snapAdvanceFloor.rolledFromIso
        ? ` Moved forward from weekend date ${writtenDate(snapAdvanceFloor.rolledFromIso)} under 7 CFR 273.13(a)(1).`
        : '';
      items.push({
        id: 'snap-aid-paid-pending',
        program: 'SNAP',
        title: 'Keep SNAP during your appeal',
        dateIso: snapAdvanceFloor.dateIso,
        daysLeft: days,
        urgent: days !== null ? days <= 10 : true,
        detail: `Ask for a fair hearing on or before this date to keep your current SNAP amount until the hearing decision, as long as your benefit period has not run out. If the agency wins, you may have to repay extra benefits you got while waiting (7 CFR 273.15(k)(1)).${rolledNote}${laterEffectiveNote}`,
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
          detail: `If you turn in missing items (or finish a missed interview) by this date (60 days after your application date, ${writtenDate(baseApp)}), the office must reopen your case with no new application. Check whether your State holds pending applications for only 30 days after asking for proof.`,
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
          detail: 'Enter your SNAP application date above to find this deadline. Under 7 CFR 273.2(h), the 60-day reopen window starts on your application date, not the date on the denial letter.',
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
      detail: 'Federal rules give you 90 days from the action or loss of benefits to ask for a fair hearing. You can also ask for a hearing at any time during a benefit period to question your current amount.',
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
        detail: 'Ask for a fair hearing before the start date on your notice so the agency keeps your coverage until it decides the hearing (exceptions apply under 42 CFR 431.230). If the agency wins, it may recover the cost of care you got during the wait (42 CFR 431.230(b)).',
        sourceKeys: ['medicaidAdvanceNotice', 'medicaidMaintain'],
      });

      const reinstateIso = addDaysIso(effectiveDateIso, 10);
      const reinstateDays = daysFromToday(reinstateIso);
      items.push({
        id: 'medicaid-reinstate',
        program: 'Medicaid',
        title: 'Optional 10-day request to restart coverage',
        dateIso: reinstateIso,
        daysLeft: reinstateDays,
        urgent: reinstateDays !== null ? reinstateDays <= 10 : false,
        detail: 'Under 42 CFR 431.231, the agency may restart coverage while you wait for the hearing if you ask within 10 days after the start date on your notice.',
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
        detail: 'For Modified Adjusted Gross Income (MAGI) Medicaid, if you send the missing renewal form or proof within 90 days after benefits end (longer in some States), the agency must recheck if you qualify with no new application (optional for non-MAGI Medicaid under 42 CFR 435.916(b)).',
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
      detail: 'Federal rules allow up to 90 days from the date the agency mailed the notice. Some States set a shorter window (such as 30 or 60 days), so follow the exact deadline printed on your notice.',
      sourceKeys: ['medicaidHearingRequest'],
    });
  }

  const referenceNotes: string[] = [];
  if (includeSnap) {
    referenceNotes.push('You can ask for a SNAP fair hearing out loud (by phone or in person) or in writing. You do not need to wait to mail a letter to meet a deadline (7 CFR 273.15(h)).');
    referenceNotes.push('SNAP agencies must hold the hearing, decide, and tell you within 60 days after you ask. Any benefit increase must hit your EBT account within 10 days of the decision (7 CFR 273.15(c)(1)).');
  }
  if (includeMedicaid) {
    referenceNotes.push('Medicaid agencies must usually give a final decision within 90 days after you ask for a fair hearing, or within 3 working days for urgent health needs (42 CFR 431.244(f)).');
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
      ? 'decision to deny my application'
      : input.actionType === 'renewal-termination'
        ? 'cutoff at renewal'
        : 'plan to cut or end my benefits';

  const paragraphs = [
    `I am asking for a fair hearing about the ${actionLabel} for ${programName} from the notice dated ${writtenDate(input.noticeDateIso)}${input.actionType !== 'application-denial' ? ` (start date listed: ${writtenDate(input.effectiveDateIso)})` : ''}.`,
    `Reason for this request: ${reason.label}. I am sending or asking you to review the needed papers. Please explain the exact rule and numbers you used in your decision.`,
  ];

  if (input.requestContinuation && canRequestContinuation(input.program, input.actionType)) {
    if (input.program === 'both' && input.actionType === 'renewal-termination') {
      paragraphs.push(
        'Keep Medicaid active: Because I am asking before the start date, please keep my Medicaid coverage active until you decide the fair hearing (42 CFR 431.230).',
      );
      paragraphs.push(
        'SNAP renewal: If the agency delayed my on-time SNAP renewal, please finish it and pay a full month of benefits once eligible (7 CFR 273.14(e)).',
      );
    } else {
      const cites = input.program === 'snap'
        ? '7 CFR 273.15(k)(1)'
        : input.program === 'medicaid'
          ? '42 CFR 431.230'
          : '7 CFR 273.15(k)(1) and 42 CFR 431.230';
      paragraphs.push(
        `Keep benefits active: Because I am asking on time, please keep my ${programName} benefits at the current level until you decide the fair hearing (${cites}).`,
      );
    }
  } else if (input.program === 'snap' && input.actionType === 'renewal-termination') {
    paragraphs.push(
      'SNAP renewal: If the agency delayed my on-time SNAP renewal, please finish it and pay a full month of benefits once eligible (7 CFR 273.14(e)).',
    );
  }

  paragraphs.push(
    'Please send me written proof that you got this request, the hearing date and time, and a free copy of the case file and papers you plan to use at the hearing.',
    'Please note any language interpretation, disability help, or phone hearing option below before you send this request.',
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
    'Interpretation or disability help needed: ______________________',
    '',
    'Signature: _________________________   Date: ___________________',
  ].join('\n');

  return { subject, paragraphs, plainText };
}
