// Program rules for partner-reported changes. Pure functions, no database.
// Exemption bases follow section 6(o)(3) of the Food
// and Nutrition Act (7 U.S.C. 2015(o)(3)) as amended by P.L. 119-21 sec. 10102(a).

// What kind of organization a partner is. The type limits which reports the partner may send: a food pantry
// can certify volunteer hours but cannot claim a medical exemption. The agency sets the type when it adds the
// partner. Each activity and exemption below lists the types that may send it.
export const PARTNER_TYPES = [
  {id: 'employer', label: 'Employer'},
  {id: 'volunteer_site', label: 'Volunteer site (community service)'},
  {id: 'training_provider', label: 'Training or education provider'},
  {id: 'medical_provider', label: 'Medical provider'},
  {id: 'treatment_program', label: 'Treatment program'},
  {id: 'case_manager', label: 'Case manager'},
  {id: 'tribal_office', label: 'Tribal office'},
];
export const PARTNER_TYPE_IDS = PARTNER_TYPES.map(t => t.id);
export const isPartnerType = value => PARTNER_TYPE_IDS.includes(value);

// True when a partner of this type may send a report that names this activity or exemption basis.
export const partnerTypeMayReport = (partnerType, item) =>
  Array.isArray(item.partnerTypes) && item.partnerTypes.includes(partnerType);

// Six E&T components from 7 CFR 273.7(e)(2), plus community service, which counts toward the
// time limit as unpaid work the agency verifies (7 CFR 273.24(a)(2)(iii)), not as an E&T component.
export const ACTIVITY_COMPONENTS = [
  {
    code: 'JSS',
    label: 'Supervised job search or job search training',
    citation: '7 CFR 273.7(e)(2)(i)-(ii)',
    partnerTypes: ['training_provider'],
  },
  {
    code: 'EDU',
    label: 'Education',
    citation: '7 CFR 273.7(e)(2)(vi)',
    partnerTypes: ['training_provider'],
  },
  {
    code: 'WEX',
    label: 'Work experience',
    citation: '7 CFR 273.7(e)(2)(iv)',
    partnerTypes: ['employer'],
  },
  {
    code: 'OJT',
    label: 'On-the-job training',
    citation: '7 CFR 273.7(e)(2)(iv)(A)(2)',
    partnerTypes: ['employer'],
  },
  {
    code: 'VTR',
    label: 'Vocational or job skills training',
    citation: '7 CFR 273.7(e)(2)(vi)(A)',
    partnerTypes: ['training_provider'],
  },
  {
    code: 'WKF',
    label: 'Workfare',
    citation: '7 CFR 273.7(e)(2)(iii)',
    partnerTypes: ['employer'],
  },
  {
    code: 'CSR',
    label: 'Community service (unpaid work)',
    citation: '7 CFR 273.24(a)(2)(iii)',
    partnerTypes: ['volunteer_site'],
  },
];

// Job search counts toward the 80-hour time-limit requirement only as a subsidiary activity
// making up less than half of it (7 CFR 273.24(a)(3)(iii)).
export function jobSearchNote(code, hours) {
  if (code !== 'JSS' || hours < 40) return null;
  return `Job search counts toward the 80-hour time-limit requirement only when it is under half the hours. ${hours} hours of job search alone will not meet it (7 CFR 273.24(a)(3)(iii)).`;
}

export const EXEMPTION_BASES = [
  {
    id: 'unfit',
    label: 'Physically or mentally unfit for work',
    claimable: true,
    needsStatement: true,
    citation: '7 U.S.C. 2015(o)(3); 7 CFR 273.24(c)(2)',
    partnerTypes: ['medical_provider'],
  },
  {
    id: 'pregnant',
    label: 'Pregnant',
    claimable: true,
    needsStatement: false,
    citation: '7 U.S.C. 2015(o)(3); 7 CFR 273.24(c)(6)',
    partnerTypes: ['medical_provider', 'case_manager'],
  },
  {
    id: 'child_under_14',
    label: 'Parent or household member responsible for a child under 14',
    claimable: true,
    needsStatement: false,
    citation: '7 U.S.C. 2015(o)(3) as amended by P.L. 119-21 sec. 10102(a)',
    partnerTypes: ['case_manager'],
  },
  {
    id: 'work_rule_exempt',
    label: 'Exempt from the general work rules under section 6(d)(2)',
    claimable: true,
    needsStatement: false,
    citation: '7 U.S.C. 2015(o)(3); 7 CFR 273.7(b)',
    partnerTypes: [
      'employer',
      'training_provider',
      'treatment_program',
      'case_manager',
    ],
  },
  {
    id: 'indian',
    label: 'Indian, Urban Indian or California Indian',
    claimable: true,
    needsStatement: false,
    citation: '7 U.S.C. 2015(o)(3) as amended by P.L. 119-21 sec. 10102(a)',
    partnerTypes: ['tribal_office'],
  },
  {
    id: 'homeless',
    label: 'Homeless',
    claimable: false,
    citation:
      'Removed by P.L. 119-21 sec. 10102(a). 7 CFR 273.24(c)(7) still lists it; the statute controls.',
  },
  {
    id: 'veteran',
    label: 'Veteran',
    claimable: false,
    citation:
      'Removed by P.L. 119-21 sec. 10102(a). 7 CFR 273.24(c)(8) still lists it; the statute controls.',
  },
  {
    id: 'former_foster_youth',
    label: 'Former foster youth age 24 or under',
    claimable: false,
    citation:
      'Removed by P.L. 119-21 sec. 10102(a). 7 CFR 273.24(c) still lists it; the statute controls.',
  },
];

// Medicaid community engagement (SSA 1902(xx), added by P.L. 119-21 sec. 71119; 42 CFR 435.550 to 435.563).
// Codes and terms follow 42 CFR 435.552(b) and 435.554(c), read on ecfr.gov on 2026-12-05. A report is for SNAP
// unless it says program "medicaid". Facts the agency holds itself are not taken from partners: age, Medicare,
// mandatory groups (435.553(a)), incarceration (435.553(b)), SNAP work status (435.554(c)(7)) and income (435.552(a)(6)-(7)).
export const PROGRAMS = ['snap', 'medicaid'];
export const MEDICAID_MONTHLY_HOURS_NEEDED = 80;
// 42 CFR 435.552(a)(6): monthly income of at least the federal minimum wage, $7.25 an hour under
// 29 U.S.C. 206(a)(1)(C), times 80 hours.
export const MEDICAID_MINIMUM_MONTHLY_INCOME = 7.25 * 80;
// 42 CFR 435.559(a): compliance is a condition of eligibility for medical assistance furnished on or
// after January 1, 2027.
export const MEDICAID_REQUIREMENT_STARTS = '2027-01';

export const MEDICAID_ACTIVITIES = [
  {
    code: 'work',
    label:
      'Work: for money, for goods or services, or unpaid work other than community service',
    citation: '42 CFR 435.552(a)(1); 435.552(b)',
    partnerTypes: ['employer'],
  },
  {
    code: 'community_service',
    label:
      'Community service with a public or nonprofit organization that tracks dates and hours',
    citation: '42 CFR 435.552(a)(2); 435.552(b)',
    partnerTypes: ['volunteer_site'],
  },
  {
    code: 'work_program',
    label:
      'Work program: WIOA title I, Trade Act section 236, a State or SNAP employment and training program, or a veterans program',
    citation: '42 CFR 435.552(a)(3); 435.552(b)',
    partnerTypes: ['training_provider'],
  },
  {
    code: 'educational_program',
    label:
      'Hours in an educational program, for a person enrolled less than half time',
    citation: '42 CFR 435.552(a)(5); 435.552(b)',
    partnerTypes: ['training_provider'],
  },
];

// Every basis here is claimable. half_time_education demonstrates community engagement; the rest make the person
// a specified excluded individual. medically_frail carries no category or diagnosis, only the basis and dates.
export const MEDICAID_EXEMPTION_BASES = [
  {
    id: 'half_time_education',
    label: 'Enrolled in an educational program at least half time',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.552(a)(4); 435.552(c)',
    partnerTypes: ['training_provider'],
  },
  {
    id: 'former_foster_youth',
    label: 'Meets the former foster care children eligibility group',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(1)',
    partnerTypes: ['case_manager'],
  },
  {
    id: 'indian',
    label: 'Indian, as defined in 42 CFR 447.51',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(2)',
    partnerTypes: ['tribal_office'],
  },
  {
    id: 'parent_or_caretaker',
    label:
      'Parent, guardian, caretaker relative or family caregiver of a dependent child 13 or under or of a disabled individual',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(3)',
    partnerTypes: ['case_manager'],
  },
  {
    id: 'veteran_total_disability',
    label:
      'Veteran with a disability rated 100 percent (total) under 38 U.S.C. 1155',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(4)',
    partnerTypes: ['case_manager'],
  },
  {
    id: 'medically_frail',
    label: 'Medically frail or otherwise has special medical needs',
    claimable: true,
    needsStatement: true,
    citation:
      '42 CFR 435.554(c)(5), as limited by Commonwealth of Massachusetts v. Oz, No. 26-12962-RGS (D. Mass. Oct. 29, 2026)',
    partnerTypes: ['medical_provider'],
  },
  {
    id: 'complying_with_tanf_work_requirements',
    label:
      'Complying with requirements imposed under section 407 of the Social Security Act',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(6)',
    partnerTypes: ['case_manager'],
  },
  {
    id: 'treatment_program',
    label:
      'Participating in a drug addiction or alcoholic treatment and rehabilitation program',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(8)',
    partnerTypes: ['treatment_program'],
  },
  {
    id: 'pregnant_or_postpartum',
    label: 'Pregnant or entitled to postpartum medical assistance',
    claimable: true,
    needsStatement: false,
    citation: '42 CFR 435.554(c)(10)',
    partnerTypes: ['medical_provider', 'case_manager'],
  },
];

// The program a report is for: SNAP when the field is left out.
export const programOf = body =>
  body && body.program !== undefined && body.program !== null
    ? body.program
    : 'snap';
export function programProblems(b) {
  if (
    !b ||
    typeof b !== 'object' ||
    b.program === undefined ||
    b.program === null
  )
    return [];
  return PROGRAMS.includes(b.program)
    ? []
    : ['program must be "snap" or "medicaid", or left out for SNAP.'];
}

export const RATE_LIMIT_PER_MINUTE = 100;
export const MONTHLY_HOURS_NEEDED = 80;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Real calendar dates only: 2026-02-30 fails because it does not round-trip.
export function isDate(s) {
  if (typeof s !== 'string' || !DATE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
// Text Postgres can store: no NUL characters, no lone surrogates.
export function isStorableText(s) {
  return typeof s === 'string' && !s.includes('\u0000') && s.isWellFormed();
}
function text(s) {
  return isStorableText(s) && s.trim().length > 0 && s.length <= 200;
}
// Hours: a JSON number, or a plain decimal string such as "40" or "12.5".
export function parseHours(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v)) return Number(v);
  return NaN;
}

// Only these fields may appear in a record, so a report cannot carry anything the agency did not ask
// for, such as a diagnosis or free-text case notes (minimum necessary information).
const ACTIVITY_FIELDS = [
  'program',
  'reportId',
  'replacesReportId',
  'clientCaseId',
  'activityTypeCode',
  'hoursCertified',
  'activityStartDate',
  'activityEndDate',
  'certifyingOfficialName',
  'certifyingOfficialTitle',
  'supportingEvidence',
  'confirmingContact',
];
const EXEMPTION_FIELDS = [
  'program',
  'reportId',
  'replacesReportId',
  'clientCaseId',
  'exemptionBasis',
  'providerStatementAttached',
  'appliesFrom',
  'appliesThrough',
  'certifyingOfficialName',
  'certifyingOfficialTitle',
];
// A Social Security number written into text: nine digits, as 9 digits, 3-2-4 with hyphens, or 3-2-4 with
// spaces, and not part of a longer run of digits. A mix of separators, or a 5-4 grouping such as the ZIP+4
// 19103-1234, is not one. Digits and dashes of other scripts are folded to plain ones first, so full-width
// and Arabic-Indic digits do not slip past. The agency never asks a partner for the number, so any match is
// refused.
const SOCIAL_SECURITY_NUMBER =
  /(?<!\d)(?:\d{3}-\d{2}-\d{4}|\d{3} \d{2} \d{4}|\d{9})(?!\d)/;
const DASHES = /[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g;
// Every decimal digit script comes in runs of ten that start at zero, so a digit is its distance from the start
// of its run.
function plainDigit(char) {
  let start = char.codePointAt(0);
  while (/^\p{Nd}$/u.test(String.fromCodePoint(start - 1))) start -= 1;
  return String((char.codePointAt(0) - start) % 10);
}
export function foldToPlainDigits(text) {
  return text
    .normalize('NFKC')
    .replace(DASHES, '-')
    .replace(/\p{Nd}/gu, char =>
      /^[0-9]$/.test(char) ? char : plainDigit(char),
    );
}
export const hasSocialSecurityNumber = s =>
  typeof s === 'string' && SOCIAL_SECURITY_NUMBER.test(foldToPlainDigits(s));

// The free-text fields of a report, and of a staff note, plus the identifiers a partner chooses. Names the
// fields that hold a number; never repeats the number itself.
const FREE_TEXT_FIELDS = [
  'certifyingOfficialName',
  'certifyingOfficialTitle',
  'supportingEvidence',
  'confirmingContact',
  'clientCaseId',
  'reportId',
  'replacesReportId',
];
export function socialSecurityNumberProblems(b, fields = FREE_TEXT_FIELDS) {
  const found = fields.filter(f => hasSocialSecurityNumber(b[f]));
  return found.length
    ? [
        `${found.join(', ')} appears to contain a Social Security number. Remove it. The agency does not take Social Security numbers from partners.`,
      ]
    : [];
}

// A partner's own label for a report, used to refuse a repeat and to name the report a new one replaces.
const REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;
export const isReportId = s => typeof s === 'string' && REPORT_ID.test(s);
export function reportIdProblems(b) {
  const problems = [];
  for (const field of ['reportId', 'replacesReportId']) {
    if (b[field] !== undefined && !isReportId(b[field]))
      problems.push(
        `${field} must be 3 to 64 letters, digits, dashes or underscores.`,
      );
  }
  if (b.replacesReportId !== undefined && b.reportId === undefined)
    problems.push('Send a reportId with a report that replaces another.');
  else if (
    b.replacesReportId !== undefined &&
    b.replacesReportId === b.reportId
  )
    problems.push(
      'replacesReportId must name an earlier report, not this one.',
    );
  return problems;
}

function unexpectedFields(b, allowed) {
  const extra = Object.keys(b).filter(k => !allowed.includes(k));
  return extra.length
    ? [
        `Leave out fields the agency does not take: ${extra.slice(0, 5).join(', ')}.`,
      ]
    : [];
}

export function validateActivity(b) {
  const problems = [];
  if (!b || typeof b !== 'object' || Array.isArray(b))
    return ['Send a JSON object.'];
  problems.push(...unexpectedFields(b, ACTIVITY_FIELDS));
  problems.push(...programProblems(b));
  problems.push(...reportIdProblems(b));
  if (!text(b.clientCaseId)) problems.push('clientCaseId is required.');
  if (!text(b.activityTypeCode)) problems.push('activityTypeCode is required.');
  const hours = parseHours(b.hoursCertified);
  if (!(hours > 0 && hours <= 744))
    problems.push(
      'hoursCertified must be a number above 0 and at most 744, such as 40.',
    );
  if (!isDate(b.activityStartDate))
    problems.push('activityStartDate must be a date like 2026-11-01.');
  if (!isDate(b.activityEndDate))
    problems.push('activityEndDate must be a date like 2026-11-30.');
  if (
    isDate(b.activityStartDate) &&
    isDate(b.activityEndDate) &&
    b.activityEndDate < b.activityStartDate
  )
    problems.push('activityEndDate must be on or after activityStartDate.');
  // Both programs count hours by calendar month (7 CFR 273.24(a)(1)(i); 42 CFR 435.552(e)(2)), so one
  // report covers one month. Send a report for each month.
  if (
    isDate(b.activityStartDate) &&
    isDate(b.activityEndDate) &&
    b.activityStartDate.slice(0, 7) !== b.activityEndDate.slice(0, 7)
  )
    problems.push(
      'activityStartDate and activityEndDate must be in the same month. Send one report for each month.',
    );
  // 42 CFR 435.552(b): the organization keeps a point of contact who can confirm community service hours.
  if (
    b.program === 'medicaid' &&
    b.activityTypeCode === 'community_service' &&
    !text(b.confirmingContact)
  )
    problems.push(
      'confirmingContact is required for community service: the person who can confirm the hours (42 CFR 435.552(b)).',
    );
  if (
    b.confirmingContact !== undefined &&
    b.confirmingContact !== null &&
    !text(b.confirmingContact)
  )
    problems.push(
      'confirmingContact is a name and phone or email, 200 characters or fewer.',
    );
  if (!text(b.certifyingOfficialName))
    problems.push('certifyingOfficialName is required.');
  if (!text(b.certifyingOfficialTitle))
    problems.push('certifyingOfficialTitle is required.');
  if (
    b.supportingEvidence !== undefined &&
    b.supportingEvidence !== null &&
    !(
      isStorableText(b.supportingEvidence) &&
      b.supportingEvidence.length <= 2000
    )
  )
    problems.push(
      'supportingEvidence must be text of 2,000 characters or fewer.',
    );
  problems.push(...socialSecurityNumberProblems(b));
  return problems;
}

export function validateExemption(b) {
  const problems = [];
  if (!b || typeof b !== 'object' || Array.isArray(b))
    return ['Send a JSON object.'];
  problems.push(...unexpectedFields(b, EXEMPTION_FIELDS));
  problems.push(...programProblems(b));
  problems.push(...reportIdProblems(b));
  if (!text(b.clientCaseId)) problems.push('clientCaseId is required.');
  if (!text(b.exemptionBasis)) problems.push('exemptionBasis is required.');
  if (
    b.providerStatementAttached !== undefined &&
    typeof b.providerStatementAttached !== 'boolean'
  )
    problems.push('providerStatementAttached must be true or false.');
  if (!isDate(b.appliesFrom))
    problems.push('appliesFrom must be a date like 2026-11-01.');
  if (
    b.appliesThrough !== undefined &&
    b.appliesThrough !== null &&
    b.appliesThrough !== ''
  ) {
    if (!isDate(b.appliesThrough))
      problems.push('appliesThrough must be a date like 2026-11-30.');
    else if (isDate(b.appliesFrom) && b.appliesThrough < b.appliesFrom)
      problems.push('appliesThrough must be on or after appliesFrom.');
  }
  if (!text(b.certifyingOfficialName))
    problems.push('certifyingOfficialName is required.');
  if (!text(b.certifyingOfficialTitle))
    problems.push('certifyingOfficialTitle is required.');
  problems.push(...socialSecurityNumberProblems(b));
  return problems;
}

// Case ledger. Dollar effect uses one illustrative marginal rule:
// $1 of earned income lowers the benefit by $0.24 (30% of net income after the 20% earned income deduction).
export function expectedChange(row) {
  return row.change_kind === 'income'
    ? Math.round(-0.24 * row.income_delta)
    : 0;
}
export function ledgerResult(row) {
  const expected = expectedChange(row);
  if (row.change_kind === 'none')
    return row.recorded_change !== 0 ? 'unexplained' : 'balanced';
  if (!row.documented) return 'undocumented';
  if (row.recorded_change === expected) return 'balanced';
  return row.recorded_change === 0 ? 'not applied' : 'mismatch';
}
export function dollarsToReview(rows) {
  let total = 0;
  for (const r of rows) {
    const s = ledgerResult(r);
    if (s === 'unexplained' || s === 'mismatch' || s === 'not applied')
      total += Math.abs(r.recorded_change - expectedChange(r));
  }
  return total;
}
