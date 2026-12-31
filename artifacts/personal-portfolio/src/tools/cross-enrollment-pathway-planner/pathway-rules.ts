/** What each kind of pathway can rely on. The evaluator picks one; nothing here decides which. */
import type { SourceKey } from './sources.ts';

export type StatusId = 'blocked' | 'cleared' | 'agreement' | 'consent' | 'state-fields' | 'account-only' | 'review';

export interface Assessment {
  status: StatusId;
  statusLabel: string;
  statutes: { text: string; source: SourceKey }[];
  traps: string[];
  benchmark: string;
  controls: string[];
}

export const BLOCKED: Assessment = {
  status: 'blocked',
  statusLabel: 'Blocked: high legal risk',
  statutes: [
    { text: 'A preparer who knowingly or recklessly discloses or misuses return information faces up to $1,000 and 1 year, or up to $100,000 for identity theft (P.L. 116-25).', source: 'irc7216' },
    { text: 'Civil penalty of $250 per act, up to $10,000 a year; $1,000 and $50,000 for identity theft.', source: 'irc6713' },
    { text: 'Relying on return information to take or permit an action counts as use (301.7216-1(b)(4)).', source: 'cfr7216def' },
    { text: 'Consent asked inside a benefits office risks being coerced.', source: 'cfr7216consent' },
    { text: 'Federal tax information reaches agencies only for the listed purposes (6103(d) and (l)(7)).', source: 'irc6103' },
    { text: 'Staff with access need FBI fingerprint checks, repeated every 5 years (sec. 2.C.3).', source: 'pub1075' },
  ],
  traps: [
    'A worker who sees return information cannot set it aside back at the agency desk.',
    'One shared table can bring tax safeguard duties into the whole benefits record.',
  ],
  benchmark: 'No conversion rate applies. The design should not be built.',
  controls: ['Keep tax and benefits data in separate systems.', 'Give the finished papers to the person and let the person choose what to hand over.'],
};

export const EX_PARTE: Assessment = {
  status: 'cleared',
  statusLabel: 'Cleared inside the wall',
  statutes: [
    { text: 'SNAP information may go to people running Medicaid (272.1(c)(1)(i)).', source: 'snapDisclosure' },
    { text: 'Medicaid income checks use data from other programs (435.948).', source: 'medicaidVerify' },
    { text: 'The agency acts on information it already holds when it is reasonably compatible (435.952).', source: 'medicaidReasonable' },
    { text: 'Income and eligibility verification system.', source: 'ssa1137' },
    { text: 'SNAP gross income can keep verifying Medicaid income under State Plan authority.', source: 'cib2024' },
    { text: 'SNAP and TANF work-rule compliance can exclude a person from the Medicaid requirement (435.554(c)(6) and (7)).', source: 'exclusions' },
    { text: 'Vacated four limits on the medically frail exclusion, including the 12-month claims lookback.', source: 'taylor' },
  ],
  traps: [
    'IRS information received under section 6103(l) keeps its own safeguards (272.1(c)(2)). Leave it out.',
    'National Accuracy Clearinghouse records may only prevent duplicate SNAP issuance (272.1(c)(4)). Leave them out.',
  ],
  benchmark: 'SNAP-to-Medicaid income reuse adopters averaged 64.64% ex parte renewals against 57.65% for others (observational).',
  controls: ['Filter out IRS and clearinghouse fields before matching.', 'Log each field reused and the program it came from.'],
};

export const OUTREACH: Assessment = {
  status: 'agreement',
  statusLabel: 'Viable with a data-sharing agreement',
  statutes: [
    { text: 'SNAP information may go to people running listed programs (272.1(c)(1)(i)); school meal agencies are covered at (viii).', source: 'snapDisclosure' },
    { text: 'TANF safeguarding plan (602(a)(1)(A)(iv)).', source: 'tanf' },
    { text: 'Older safeguarding rule for financial assistance.', source: 'cash' },
    { text: 'A federal tax refund does not count as income or, for 12 months, as a resource.', source: 'irc6409' },
  ],
  traps: ['A text is not an application. Most people never cross to the second step.', 'Agree on one shared metric before launch.'],
  benchmark: 'An IRS mailed letter raised health coverage by about 1 point among uninsured recipients, a different program and channel.',
  controls: ['Send data one way. No tax return information comes back.', 'Remove current participants and duplicates before sending.'],
};

export const WARM_HANDOFF: Assessment = {
  status: 'consent',
  statusLabel: 'Viable with a firewall and consent',
  statutes: [
    { text: 'Free tax site volunteers are covered as preparers (301.7216-1(b)(2)).', source: 'cfr7216def' },
    { text: 'Written consent comes first (301.7216-3).', source: 'cfr7216consent' },
    { text: 'Separate Consent to Use and Consent to Disclose forms.', source: 'revProc' },
    { text: 'Privacy rules for free tax sites.', source: 'pub4299' },
    { text: 'Federal Tax Information is what comes from the IRS or an authorized secondary source, not papers the taxpayer hands over (FTI definition).', source: 'pub1075' },
    { text: 'SNAP budgets current monthly income (273.10(c)(2)(i)).', source: 'snapIncome' },
  ],
  traps: ['Last year\'s adjusted gross income does not show this month\'s SNAP income.', 'Tax preparation can never depend on signing a consent.'],
  benchmark: 'In a trial with people 60 and older, live help raised SNAP enrollment to 18%, against 11% with information only and 6% with neither.',
  controls: ['Get each consent on its own form before any use or disclosure.', 'Keep tax and benefits staff roles and desks separate.'],
};

export const STATE_FIELDS: Assessment = {
  status: 'state-fields',
  statusLabel: 'Viable only on state-native fields',
  statutes: [
    { text: 'State tax agencies receive federal return information for tax administration only (6103(d)).', source: 'irc6103' },
    { text: 'Data derived from federal tax information is treated as federal tax information.', source: 'pub1075' },
  ],
  traps: ['One IRS-sourced value can turn a whole record into Federal Tax Information.', 'State law still has to allow the sharing.'],
  benchmark: 'State Easy Enrollment checkboxes enrolled about 7.4% to 8.5%.',
  controls: ['Build the screen from fields the person filed with the state.', 'Keep IRS extracts out of the eligibility table.'],
};

export const ACCOUNT_ONLY: Assessment = {
  status: 'account-only',
  statusLabel: 'Cleared inside IRS.gov/Account only',
  statutes: [
    { text: 'Return information stays with the taxpayer and the IRS.', source: 'irc6103' },
    { text: 'A CP09 reply (Form 15111) can be sent with the IRS Document Upload Tool.', source: 'cp09' },
    { text: 'The CP27 page asks for Form 15112 by mail.', source: 'cp27' },
  ],
  traps: ['Claiming the credit inside the online account is not available yet.', 'Copying account data to another agency needs its own legal basis.'],
  benchmark: 'A simplified IRS EITC notice and worksheet drew a 23% response.',
  controls: ['Keep the claim inside the taxpayer\'s IRS account.', 'Show the person what will be sent before they send it.'],
};

export const NEEDS_REVIEW: Assessment = {
  status: 'review',
  statusLabel: 'Not covered: needs legal review',
  statutes: [],
  traps: ['This combination is outside the rules this planner has checked. Do not treat it as allowed.'],
  benchmark: 'No benchmark for this combination.',
  controls: ['Ask counsel which statute permits each field to move.'],
};
