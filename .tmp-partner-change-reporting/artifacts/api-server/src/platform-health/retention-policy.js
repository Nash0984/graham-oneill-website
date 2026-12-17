import {PROGRAM_CATALOG} from '../eligibility/program-catalog.js';

export const RETENTION_AUTHORITY_TYPES = Object.freeze([
  'binding_law',
  'agency_guidance',
  'agency_safeguard_guidance',
  'procurement_or_contract',
  'voluntary_standard',
  'unverified',
]);

const policies = {
  SNAP: {
    status: 'verified',
    authorityType: 'binding_law',
    authority: '7 CFR 272.1(f)',
    sourceUrl: 'https://www.ecfr.gov/current/title-7/section-272.1',
    recordScope: 'State-agency SNAP Program records',
    conditions:
      'Fiscal records, accountable documents, and specified case records have separate rules.',
  },
  MEDICAID: {
    status: 'verified',
    authorityType: 'binding_law',
    authority: '42 CFR 431.17(c)(1)',
    sourceUrl: 'https://www.ecfr.gov/current/title-42/section-431.17',
    recordScope: 'Medicaid agency records necessary for proper administration',
    conditions: 'Some estate-recovery records have a longer rule.',
  },
  CHIP: {
    status: 'verified',
    authorityType: 'binding_law',
    authority: '42 CFR 457.965(c)',
    sourceUrl: 'https://www.ecfr.gov/current/title-42/section-457.965',
    recordScope: 'Applicant/enrollee, statistical, and fiscal CHIP records',
    conditions:
      'Active-case and post-closure rules apply to different record classes.',
  },
  TANF: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '2 CFR 200.334',
    sourceUrl: 'https://www.ecfr.gov/current/title-2/section-200.334',
    recordScope: 'Records supporting a Federal award',
    conditions:
      'Applies to covered Federal-award records, not every TANF record.',
  },
  LIHEAP: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '2 CFR 200.334',
    sourceUrl: 'https://www.ecfr.gov/current/title-2/section-200.334',
    recordScope: 'Records supporting a Federal award',
    conditions:
      'Applies to covered Federal-award records, not every LIHEAP record.',
  },
  WIC: {
    status: 'verified',
    authorityType: 'binding_law',
    authority: '7 CFR 246.25(a)(2)',
    sourceUrl: 'https://www.ecfr.gov/current/title-7/section-246.25',
    recordScope: 'WIC Program operation records',
    conditions:
      'A covered audit, claim, litigation, or other action can extend retention.',
  },
  CCDF: {
    status: 'verified',
    authorityType: 'binding_law',
    authority: '45 CFR 98.90(d)',
    sourceUrl: 'https://www.ecfr.gov/current/title-45/section-98.90',
    recordScope: 'CCDF records needed to substantiate compliance',
    conditions:
      'A covered audit, claim, litigation, or other action can extend retention.',
  },
  SEBT: {
    status: 'verified',
    authorityType: 'binding_law',
    authority: '7 CFR 292.23(b)',
    sourceUrl: 'https://www.ecfr.gov/current/title-7/section-292.23',
    recordScope: 'Summer EBT agency records',
    conditions: 'Audit or investigation findings can extend retention.',
  },
  SECTION8: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '24 CFR 982.158',
    sourceUrl: 'https://www.ecfr.gov/current/title-24/section-982.158',
    recordScope: 'Specified Housing Choice Voucher PHA records',
    conditions:
      'Some records run through the lease term; the PHA schedule must identify each covered class.',
  },
  EITC: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '26 CFR 1.6695-2(b)(4)',
    sourceUrl: 'https://www.ecfr.gov/current/title-26/section-1.6695-2',
    recordScope: 'Covered tax-preparer due-diligence records',
    conditions:
      'Applies only to specified preparer records and a rule-defined filing event.',
  },
  CTC: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '26 CFR 1.6695-2(b)(4)',
    sourceUrl: 'https://www.ecfr.gov/current/title-26/section-1.6695-2',
    recordScope: 'Covered tax-preparer due-diligence records',
    conditions:
      'Applies only to specified preparer records and a rule-defined filing event.',
  },
  AOTC: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '26 CFR 1.6695-2(b)(4)',
    sourceUrl: 'https://www.ecfr.gov/current/title-26/section-1.6695-2',
    recordScope: 'Covered tax-preparer due-diligence records',
    conditions:
      'Applies only to specified preparer records and a rule-defined filing event.',
  },
  TAX_AOC: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '26 CFR 1.6695-2(b)(4)',
    sourceUrl: 'https://www.ecfr.gov/current/title-26/section-1.6695-2',
    recordScope: 'Covered tax-preparer due-diligence records',
    conditions:
      'Applies only to specified preparer records and a rule-defined filing event.',
  },
  LIFELINE: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '47 CFR 54.417(a)',
    sourceUrl: 'https://www.ecfr.gov/current/title-47/section-54.417',
    recordScope:
      'Eligible telecommunications carrier Lifeline compliance records',
    conditions:
      'Applies to covered carrier records; subscriber-specific records may remain required while service is active.',
  },
  CA_CALEITC: {
    status: 'conditional',
    authorityType: 'agency_guidance',
    authority: 'California Franchise Tax Board, Keeping your tax records',
    sourceUrl:
      'https://www.ftb.ca.gov/file/after-you-file/keeping-your-tax-records.html',
    recordScope: 'Taxpayer records supporting a California return',
    conditions:
      'The FTB describes an examination period; exceptions can extend it.',
  },
  VA_EITC: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: '23VAC10-20-90(A)',
    sourceUrl:
      'https://law.lis.virginia.gov/admincode/title23/agency10/chapter20/section90/',
    recordScope: 'Taxpayer records substantiating a Virginia return',
    conditions: 'The rule describes taxpayer records, not service-health logs.',
  },
  MI_EITC: {
    status: 'conditional',
    authorityType: 'binding_law',
    authority: 'MCL 206.455',
    sourceUrl:
      'https://www.legislature.mi.gov/documents/mcl/pdf/mcl-206-455.pdf',
    recordScope: 'Records needed to determine Michigan income-tax liability',
    conditions:
      'The statute covers tax-liability records; confirm the covered record class before collection.',
  },
};

export const RETENTION_CLOCK_TYPES = Object.freeze([
  'event_date',
  'month_of_origin',
  'calendar_year_end',
  'period_end',
  'manual_anchor',
]);

function asUtcDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(
          Date.UTC(
            value.getUTCFullYear(),
            value.getUTCMonth(),
            value.getUTCDate(),
          ),
        );
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const timestamp = new Date(value);
    return Number.isNaN(timestamp.getTime())
      ? null
      : new Date(
          Date.UTC(
            timestamp.getUTCFullYear(),
            timestamp.getUTCMonth(),
            timestamp.getUTCDate(),
          ),
        );
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : date;
}

function addMonths(date, months) {
  const day = date.getUTCDate();
  const result = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + months,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function startOfNextDay(date) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + 1);
  return result;
}

export function getRetentionPolicy(programCode) {
  const program = PROGRAM_CATALOG.find(item => item.code === programCode);
  if (!program) return null;
  const policy = policies[program.code];
  if (!policy) {
    return {
      programCode: program.code,
      programName: program.fullName,
      status: 'schedule_unverified',
      authorityType: 'unverified',
      authority: null,
      sourceUrl: null,
      recordScope: null,
      conditions:
        'The agency must provide its governing record schedule before collection is enabled.',
    };
  }
  const {clock: _clock, years: _years, ...sourcePolicy} = policy;
  return {
    programCode: program.code,
    programName: program.fullName,
    ...sourcePolicy,
  };
}

export function listRetentionPolicies() {
  return PROGRAM_CATALOG.map(program => getRetentionPolicy(program.code));
}

export function computeRetentionExpiry(programCode, eventAt, anchor, schedule) {
  const policy = getRetentionPolicy(programCode);
  if (
    !policy ||
    !isValidRetentionSchedule(schedule) ||
    anchor?.scopeConfirmed !== true
  )
    return null;
  const eventDate = asUtcDate(eventAt);
  if (!eventDate) return null;

  if (schedule.clockType === 'event_date') {
    return startOfNextDay(
      addMonths(eventDate, schedule.retentionMonths),
    ).toISOString();
  }
  if (schedule.clockType === 'month_of_origin') {
    const monthEnd = new Date(
      Date.UTC(eventDate.getUTCFullYear(), eventDate.getUTCMonth() + 1, 0),
    );
    return startOfNextDay(
      addMonths(monthEnd, schedule.retentionMonths),
    ).toISOString();
  }
  if (schedule.clockType === 'calendar_year_end') {
    const yearEnd = new Date(Date.UTC(eventDate.getUTCFullYear(), 11, 31));
    return startOfNextDay(
      addMonths(yearEnd, schedule.retentionMonths),
    ).toISOString();
  }
  if (anchor?.status === 'active') return null;
  const anchorDate =
    schedule.clockType === 'period_end'
      ? asUtcDate(anchor?.periodEndDate)
      : asUtcDate(anchor?.retentionAnchorDate);
  if (!anchorDate) return null;
  return startOfNextDay(
    addMonths(anchorDate, schedule.retentionMonths),
  ).toISOString();
}

export function isValidRetentionSchedule(schedule) {
  return (
    schedule !== null &&
    typeof schedule === 'object' &&
    RETENTION_AUTHORITY_TYPES.includes(schedule.authorityType) &&
    schedule.authorityType !== 'unverified' &&
    RETENTION_CLOCK_TYPES.includes(schedule.clockType) &&
    Number.isInteger(schedule.retentionMonths) &&
    schedule.retentionMonths >= 1 &&
    schedule.retentionMonths <= 1200 &&
    typeof schedule.recordScope === 'string' &&
    schedule.recordScope.trim().length >= 3
  );
}

export function isProgramScheduleReady(programCode, scope = {}, schedule) {
  const policy = getRetentionPolicy(programCode);
  if (
    !policy ||
    !isValidRetentionSchedule(schedule) ||
    scope.scopeConfirmed !== true
  )
    return false;
  if (
    schedule.clockType === 'event_date' ||
    schedule.clockType === 'month_of_origin' ||
    schedule.clockType === 'calendar_year_end' ||
    scope.status === 'active'
  ) {
    return true;
  }
  if (schedule.clockType === 'period_end') {
    return (
      (scope.status === 'final_reported' || scope.status === 'closed') &&
      Boolean(asUtcDate(scope.periodEndDate))
    );
  }
  return (
    (scope.status === 'final_reported' || scope.status === 'closed') &&
    Boolean(asUtcDate(scope.retentionAnchorDate))
  );
}

export function retentionPolicyCoverage() {
  const entries = listRetentionPolicies();
  return {
    total: entries.length,
    verified: entries.filter(entry => entry.status === 'verified').length,
    conditional: entries.filter(entry => entry.status === 'conditional').length,
    scheduleUnverified: entries.filter(
      entry => entry.status === 'schedule_unverified',
    ).length,
  };
}

if (
  Object.keys(policies).some(
    code => !PROGRAM_CATALOG.some(program => program.code === code),
  )
) {
  throw new Error(
    'Retention policy references a program outside the current catalog.',
  );
}
