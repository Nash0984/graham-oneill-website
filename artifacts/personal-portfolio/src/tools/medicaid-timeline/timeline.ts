// Pure date logic for the 2027 Medicaid Rule Timeline Checker. Sources checked January 1, 2027.
// Law: Public Law 119-21 secs. 71107, 71112 and 71119. CMS: 91 FR 33348, SMD 26-001 and SMD 26-006.
import { JURISDICTIONS } from '../tax-credits-and-benefits-screening/jurisdictions.js';
import STATE_TIMELINES from './state-timelines.json' with { type: 'json' };

export type Person = 'applicant' | 'enrollee';
export type Category = 'expansion' | 'other';
export type Mode = 'january' | 'hold-harmless' | 'early' | 'good-faith';
export type StateRule = 'good-faith' | 'early' | 'non-expansion' | 'choose-agency-mode';

export interface StateTimelineInfo {
  code: string;
  name: string;
  rule: StateRule;
  note: string;
  exemptionThrough?: string;
  startsOn?: string;
  startsIso?: string;
  holdHarmlessThroughJune?: boolean;
  sourceLabel?: string;
  sourceUrl?: string;
}

export interface Choices {
  person: Person;
  category: Category;
  mode: Mode;
  /** The month the next renewal is due in 2027, 1 to 12. Read only for an expansion adult who is enrolled. */
  renewalMonth: number;
  /** Optional 2-letter state code or DC (omit or pass 'ALL' for general federal rules). */
  stateCode?: string;
}

export interface Timeline {
  checksStart: string;
  coverageCanEnd: string;
  renewals: string;
  retroactive: string;
}

export const STATE_TIMELINES_CHECKED_ON = STATE_TIMELINES.checkedOn;
export const STATE_OPTIONS: readonly { code: string; name: string }[] = JURISDICTIONS;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const STATES_BY_CODE = STATE_TIMELINES.states as Record<string, Omit<StateTimelineInfo, 'code' | 'name'>>;

export function stateTimeline(code: string): StateTimelineInfo | null {
  const normalized = code.toUpperCase();
  if (!normalized || normalized === 'ALL') return null;
  const entry = STATES_BY_CODE[normalized];
  const place = JURISDICTIONS.find((item) => item.code === normalized);
  if (!entry || !place) return null;
  return { code: place.code, name: place.name, ...entry };
}

/** Six months after a 2027 renewal month. */
export function followingRenewal(month: number): string {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError(`No month ${month}`);
  return month <= 6 ? `${MONTHS[month + 5]} 2027` : `${MONTHS[month - 7]} 2028`;
}

const NOTICE = 'Coverage does not end without a noncompliance notice and 30 calendar days to respond.';
const AFTER_NOTICE = 'If there is no satisfactory showing, the agency acts no later than the end of the month after the month the 30 days end.';

function checksStart({ person, mode, renewalMonth }: Choices, state: StateTimelineInfo | null): string {
  if (mode === 'early') {
    if (state?.rule === 'early' && state.startsOn) {
      return `Checks started on ${state.startsOn} in ${state.name}, under a CMS-approved early start.`;
    }
    return 'Checks started before January 1, 2027, on the date the agency set. Ask the agency for that date.';
  }
  if (mode === 'good-faith') {
    if (state?.rule === 'good-faith' && state.startsOn && state.exemptionThrough) {
      return `Delayed through ${state.exemptionThrough} in ${state.name}. Checks begin ${state.startsOn}.`;
    }
    return 'After the approved good-faith exemption ends (no later than December 31, 2028). Ask the agency for the start date.';
  }
  if (person === 'applicant') {
    return 'January 1, 2027. An application filed on or after that day must show 1 to 3 months of community engagement right before the application month. The agency picks the number.';
  }
  const base = 'The first renewal the agency starts on or after January 1, 2027.';
  return renewalMonth <= 3
    ? `${base} A ${MONTHS[renewalMonth - 1]} renewal may have started in 2026, because agencies often start 60 to 90 days early. In that case the first check comes at the renewal after it.`
    : base;
}

function coverageCanEnd({ person, mode, renewalMonth }: Choices, state: StateTimelineInfo | null): string {
  if (mode === 'early') {
    return `Coverage can end on the agency's own early timeline. ${NOTICE} ${AFTER_NOTICE}`;
  }
  if (mode === 'good-faith') {
    if (state?.rule === 'good-faith' && state.startsOn && state.exemptionThrough) {
      if (state.holdHarmlessThroughJune) {
        return `Checks begin ${state.startsOn} in ${state.name}, and hold-harmless protection covers applications and renewals started through June 30, 2027. ${NOTICE} ${AFTER_NOTICE}`;
      }
      return `Applications and renewals are not denied or closed for this alone through ${state.exemptionThrough} in ${state.name}. After ${state.startsOn}, coverage can end for noncompliance. ${NOTICE} ${AFTER_NOTICE}`;
    }
    return `Denials and closures for this requirement wait until the approved good-faith delay ends. ${NOTICE} ${AFTER_NOTICE}`;
  }
  if (mode === 'january') {
    const what = person === 'applicant'
      ? 'An application filed on or after January 1, 2027 can be denied for this.'
      : 'A renewal started on or after January 1, 2027 can end coverage for this.';
    return `${what} ${NOTICE} ${AFTER_NOTICE}`;
  }
  if (person === 'applicant') {
    return `An application received through June 30, 2027 is not denied for this alone. One received on or after July 1, 2027 can be. ${NOTICE}`;
  }
  const hint = renewalMonth <= 7
    ? `A ${MONTHS[renewalMonth - 1]} renewal normally starts by June 30, so this rule alone does not end coverage at that renewal.`
    : renewalMonth === 8
      ? 'An August renewal can start on either side of June 30. Ask the agency for the start date.'
      : `A ${MONTHS[renewalMonth - 1]} renewal normally starts after June 30, so coverage can end at that renewal.`;
  return `Renewals started through June 30, 2027 do not end coverage for this alone. Renewals started on or after July 1, 2027 can. ${hint} ${NOTICE}`;
}

export function timeline(choices: Choices): Timeline {
  const { person, category, renewalMonth, stateCode } = choices;
  const state = stateCode ? stateTimeline(stateCode) : null;
  if (state?.rule === 'non-expansion' && category === 'expansion') {
    const extra = state.code === 'GA'
      ? ' Georgia runs a separate Section 1115 waiver (Georgia Pathways to Coverage) with its own qualifying-hours rule.'
      : '';
    return {
      checksStart: `${state.name} has not adopted ACA adult Medicaid expansion, so this federal expansion-adult check does not apply.${extra}`,
      coverageCanEnd: `This federal expansion-adult rule does not end coverage in ${state.name}. Other eligibility rules still apply. ${NOTICE}`,
      renewals: `The federal 6-month expansion-adult renewal rule does not apply in ${state.name}. Existing renewal schedules continue.`,
      retroactive: '2 months before the application month for traditional non-expansion categories, for applications made on or after January 1, 2027.',
    };
  }
  const retroactive = category === 'expansion'
    ? '1 month before the application month, for applications made on or after January 1, 2027.'
    : '2 months before the application month, for applications made on or after January 1, 2027.';
  if (category === 'other') {
    return {
      checksStart: 'The community engagement requirement does not apply to this category.',
      coverageCanEnd: 'Community engagement does not end coverage for this category. Other eligibility rules still apply.',
      renewals: 'The new 6-month renewal rule does not apply. The current renewal schedule continues.',
      retroactive,
    };
  }
  const renewals = person === 'applicant'
    ? 'Coverage that starts on or after January 1, 2027 gets a 6-month period, then renews every 6 months.'
    : `The ${MONTHS[renewalMonth - 1]} 2027 renewal moves this case to 6-month renewals. The following renewal is due in ${followingRenewal(renewalMonth)}. An agency may instead move the ${MONTHS[renewalMonth - 1]} date earlier.${renewalMonth <= 2 ? ' A renewal finished in 2026 may carry a 12-month period, so confirm the next date.' : ''}`;
  return { checksStart: checksStart(choices, state), coverageCanEnd: coverageCanEnd(choices, state), renewals, retroactive };
}
