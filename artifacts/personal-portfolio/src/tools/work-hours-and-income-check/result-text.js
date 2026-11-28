// Plain words for the rules engine's status codes, shared by both sites so the same result reads the same way.
// Each status has a word and a tone; the page always shows the word, never color alone.

export const SNAP_MONTH_STATUS = {
  met: { word: 'Met', tone: 'good' },
  short: { word: 'Short', tone: 'bad' },
  exempt: { word: 'Exempt', tone: 'neutral' },
  not_subject: { word: 'Not subject', tone: 'neutral' },
  unknown: { word: 'Unknown', tone: 'warn' },
};

export const MEDICAID_STATUS = {
  met: { word: 'Met', tone: 'good' },
  deemed_met: { word: 'Deemed met', tone: 'good' },
  not_met: { word: 'Not met', tone: 'bad' },
  excluded: { word: 'Excluded', tone: 'neutral' },
  not_applicable: { word: 'Not subject', tone: 'neutral' },
  not_in_effect: { word: 'Not yet in effect', tone: 'neutral' },
  unknown: { word: 'Unknown', tone: 'warn' },
};

export const EVIDENCE_STATUS = {
  verified: { word: 'Verified', tone: 'good' },
  conflict: { word: 'Conflict', tone: 'bad' },
  unknown: { word: 'Unknown', tone: 'warn' },
};

const MEDICAID_MET_BY = {
  work: '80 hours of work',
  community_service: '80 hours of community service',
  work_program: '80 hours in a work program',
  half_time_education: 'half-time school',
  combination: 'a mix of activities totaling 80 hours',
  income: 'income of at least $580 (80 hours times $7.25)',
  seasonal_income_average: 'a seasonal worker’s six-month income average',
  recently_released_inmate: 'release from a public institution',
};

const CODE_WORDS = {
  child_under_14: 'a child under 14 in the household',
  homeless: 'homeless',
  veteran: 'veteran',
  former_foster_youth: 'former foster youth',
  parent_or_caretaker: 'parent or caretaker of a dependent child',
  medically_frail: 'medically frail',
  under_19: 'under age 19',
  age: 'age 65 or older',
  territory: 'a territory, where the rule does not apply',
  start_date: 'the rule has not started in this jurisdiction',
};

export const codeWords = (code) => CODE_WORDS[code] ?? code.replaceAll('_', ' ');
export const medicaidMetBy = (code) => MEDICAID_MET_BY[code] ?? codeWords(code);

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-11" becomes "November 2026". */
export function monthName(month) {
  const [year, number] = month.split('-');
  return `${MONTH_NAMES[Number(number) - 1]} ${year}`;
}

/** "2027-01-01" becomes "January 1, 2027". */
export function dateName(date) {
  const [year, month, day] = date.split('-');
  return `${MONTH_NAMES[Number(month) - 1]} ${Number(day)}, ${year}`;
}

export const dollars = (amount) => `$${amount.toLocaleString('en-US')}`;
export const centsAsDollars = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const PAY_FREQUENCY_WORDS = {
  weekly: 'every week',
  biweekly: 'every two weeks',
  semimonthly: 'twice a month',
  monthly: 'once a month',
};

/** What the tool does not do. Both sites show these at the top. */
export const LIMITS = [
  'It reads sample employer records and sample pay stubs. It has no connection to a real payroll or bank account.',
  'It is not in use at any agency. It does not send notices or decide anyone’s benefits.',
  'It does not check education or volunteer records, partner-reported hours or medical frailty evidence.',
];

/** Where each answer comes from, for the "Trace the code" panel. */
export const TRACE = {
  sourceRepository: 'jawn_the_younger',
  sourceCommit: '3f436656db76ac87b1912d9710f29a8b9d536f92',
  engineFiles: [
    { file: 'src/income/incomeEvidence.js', does: 'Compares the reported amount with the record: Verified, Conflict or Unknown.' },
    { file: 'src/income/convertIncomeToMonthly.js', does: 'Turns pay received weekly, every two weeks or twice a month into a monthly amount (7 CFR 273.10(c)(2)(i)).' },
    { file: 'src/mcp/tools.js', does: 'Runs the SNAP time limit, the Medicaid rule and the SNAP benefit with the citation behind each answer.' },
    { file: 'src/partners/abawdRules.js', does: 'Picks the SNAP time-limit rule file in force on the first day of each month.' },
    { file: 'src/calculation/checkMedicaidCommunityEngagement.js', does: 'Checks the Medicaid rule month by month (Social Security Act 1902(xx), Pub. L. 119-21 sec. 71119).' },
    { file: 'src/calculation/calculateSnapBenefit.js', does: 'Works out the SNAP benefit step by step, each step with its 7 CFR citation.' },
  ],
  testsRun: 106,
};

const SHORT_COMMIT_LENGTH = 7;
const SHORT_HASH_LENGTH = 12;
export const shortCommit = (commit) => commit.slice(0, SHORT_COMMIT_LENGTH);
export const shortHash = (hash) => hash.slice(0, SHORT_HASH_LENGTH);

/** Why a SNAP time-limit month got its status, with the citation. */
export function snapMonthWhy(month, snap) {
  const hoursCitation = snap.citations.find((item) => item.item === 'monthlyHoursRequired')?.citation ?? '';
  const removed = month.ignoredRemoved?.length > 0
    ? ` Not exempt for being ${month.ignoredRemoved.map((item) => codeWords(item.code)).join(', ')}: removed by ${month.ignoredRemoved[0].removedBy}.`
    : '';
  const why = {
    exempt: () => (month.exemptions ?? []).map((item) => `${codeWords(item.code)} [${item.citation}]`).join('; '),
    met: () => `${month.hours} of ${month.hoursRequired} hours [${hoursCitation}]`,
    short: () => `${month.hours} of ${month.hoursRequired} hours [${hoursCitation}]`,
  }[month.status];
  return `${why ? why() : month.reason}${removed}`;
}

/** How a Medicaid month was met, missed or left unknown, with the citation. */
export function medicaidMonthHow(month) {
  const how = {
    met: () => `${medicaidMetBy(month.metBy)} [${month.citation}]`,
    deemed_met: () => `${medicaidMetBy(month.metBy)} [${month.citation}]`,
    not_met: () => `${month.hours} of 80 hours and ${centsAsDollars(month.incomeShortCents)} under the $580 income test [${month.citation}]`,
  }[month.status];
  return how ? how() : `Unknown: ${(month.missing ?? []).join(', ')}`;
}

/** The hold-harmless line, or null when it does not bear on the result. */
export function holdHarmlessText(holdHarmless) {
  if (!holdHarmless || holdHarmless.applies === 'not_needed') return null;
  const election = holdHarmless.elected === null
    ? `not found in a primary source as of ${dateName(holdHarmless.asOf)}`
    : (holdHarmless.elected ? 'made' : 'not made');
  return `Hold-harmless: a jurisdiction that elects it denies no one for this through ${dateName(holdHarmless.through)}. Election ${election} [${holdHarmless.citation}].`;
}

/** The step indicator's state for one step. */
export function stepState(index, current, canOpen) {
  if (index === current) return 'current';
  return canOpen && index < current ? 'complete' : 'incomplete';
}

export const JURISDICTION_NAMES = { MD: 'Maryland', NE: 'Nebraska' };
export const DECISION_RECORD_INDENT = 2;
