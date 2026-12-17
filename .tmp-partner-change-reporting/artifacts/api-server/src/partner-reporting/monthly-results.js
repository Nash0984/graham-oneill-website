// Monthly results for each program, and the case record export for one month.
//
// The agency's own data comes first; partner records fill the gaps (42 CFR 435.557(b), (c)(1);
// 435.948; 7 CFR 273.24(l)). Each result lists the sources checked, in that order, and what each showed,
// so the agency can show it checked its own data before asking the person.
//
// Result words follow jawn_the_younger: met, short, exempt (SNAP time-limit exception), excluded
// (Medicaid specified excluded individual) and unknown (no rule applies to that month).
import {audit} from './audit-log.js';
import {
  EXEMPTION_BASES,
  MEDICAID_EXEMPTION_BASES,
  MONTHLY_HOURS_NEEDED,
  MEDICAID_MONTHLY_HOURS_NEEDED,
  MEDICAID_MINIMUM_MONTHLY_INCOME,
  MEDICAID_REQUIREMENT_STARTS,
  programOf,
  isStorableText,
} from './rules.js';
import {
  getEligibilityProfile,
  listAgencyEligibilityFacts,
  listCaseDeterminations,
} from '../eligibility/ex-parte-engine.js';

export const AGENCY_RECORD_KINDS = ['hours', 'income', 'exemption'];

export const AGENCY_RECORDS_SCHEMA = [
  `create table if not exists agency_records (
     id serial primary key, case_id text not null, month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
     program text check (program in ('snap','medicaid')), kind text not null check (kind in ('hours','income','exemption')),
     hours numeric check (hours >= 0 and hours <= 744), monthly_income numeric check (monthly_income >= 0),
     exemption_code text, source text not null, added_at timestamptz not null default now(), added_by text not null)`,
  'create index if not exists agency_records_case_month on agency_records (case_id, month)',
];

const json = (status, body) => ({status, body});
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const monthOf = date => (typeof date === 'string' ? date.slice(0, 7) : null);
const thisMonth = () => new Date().toISOString().slice(0, 7);

function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const RULES = {
  snap: {
    hoursRequired: MONTHLY_HOURS_NEEDED,
    hoursCitation: '7 U.S.C. 2015(o)(2); 7 CFR 273.24(a)(1)(i)',
    exemptionStatus: 'exempt',
    bases: EXEMPTION_BASES,
    askCitation: '7 CFR 273.24(l); 273.2(f)(1)(xiv)',
  },
  medicaid: {
    hoursRequired: MEDICAID_MONTHLY_HOURS_NEEDED,
    hoursCitation: '42 CFR 435.552(a)(1)-(5)',
    exemptionStatus: 'excluded',
    bases: MEDICAID_EXEMPTION_BASES,
    askCitation: '42 CFR 435.557(c)(1)(i)(A)',
  },
};

// The status an exemption code gives in a program. Half-time enrollment meets the Medicaid requirement
// (42 CFR 435.552(a)(4)) rather than excluding the person.
function exemptionResult(program, code) {
  const basis = RULES[program].bases.find(b => b.id === code && b.claimable);
  if (!basis) return null;
  return {
    status:
      code === 'half_time_education' ? 'met' : RULES[program].exemptionStatus,
    code,
    label: basis.label,
    citation: basis.citation,
  };
}

async function loadCase(q, caseId) {
  const agency = await q(
    'select * from agency_records where case_id = $1 order by month, id',
    [caseId],
  );
  const partner = await q(
    `select s.id, s.kind, s.body, s.status, s.hours, s.created_at, s.reviewed_at, s.review_notes, s.signature,
            s.staff_superseded_at, s.staff_superseded_by, s.staff_superseded_reason,
            p.name as partner_name, k.fingerprint
     from submissions s join partners p on p.id = s.partner_id left join partner_keys k on k.id = s.partner_key_id
     where s.case_id = $1 order by s.id`,
    [caseId],
  );
  return {agency, partner};
}

// An exemption claim covers a month from appliesFrom through appliesThrough, or on from appliesFrom when
// it has no end.
function exemptionCovers(body, month) {
  return (
    monthOf(body.appliesFrom) <= month &&
    (!body.appliesThrough || monthOf(body.appliesThrough) >= month)
  );
}

// Records a staff member may see: those for their programs. An agency record with no program counts for
// both programs, so it bears on whichever one they review.
export function visibleRecords(records, programs) {
  return {
    agency: records.agency.filter(r =>
      r.program === null ? programs.length > 0 : programs.includes(r.program),
    ),
    partner: records.partner.filter(r => programs.includes(programOf(r.body))),
  };
}

const RESOLVED_MONTH_STATUSES = new Set(['met', 'exempt', 'excluded']);

// Queue triage compares a pending partner report with current monthly work-requirement records. It is
// deliberately separate from Medicaid/SNAP eligibility and never makes a benefit determination.
export async function getQueueMonthlyVerification(q, staff, submissions) {
  const pending = submissions.filter(
    s => s.status === 'pending' && staff.programs.includes(programOf(s.body)),
  );
  const caseIds = [...new Set(pending.map(s => s.case_id))];
  if (!caseIds.length) return new Map();

  const agency = await q(
    'select * from agency_records where case_id = any($1) order by case_id, month, id',
    [caseIds],
  );
  const partner = await q(
    `select s.id, s.kind, s.case_id, s.body, s.status, s.hours, s.created_at, s.reviewed_at,
            p.name as partner_name
     from submissions s join partners p on p.id = s.partner_id
     where s.case_id = any($1) and coalesce(s.body->>'program', 'snap') = any($2)
     order by s.case_id, s.id`,
    [caseIds, staff.programs],
  );

  const byCase = new Map();
  for (const caseId of caseIds)
    byCase.set(caseId, {
      agency: agency.filter(r => r.case_id === caseId),
      partner: partner.filter(r => r.case_id === caseId),
    });

  const results = new Map();
  for (const submission of pending) {
    const program = programOf(submission.body);
    const month = monthOf(
      submission.kind === 'activity'
        ? submission.body.activityStartDate
        : submission.body.appliesFrom,
    );
    if (!month) continue;

    const records = visibleRecords(byCase.get(submission.case_id), [program]);
    const agencyOnly = monthResult(program, month, {
      agency: records.agency,
      partner: [],
    });
    const current = monthResult(program, month, records);
    const afterApproval = monthResult(program, month, {
      agency: records.agency,
      partner: records.partner.map(record =>
        record.id === submission.id ? {...record, status: 'approved'} : record,
      ),
    });

    let approvalEffect = 'shortfall_remains';
    if (agencyOnly.status && RESOLVED_MONTH_STATUSES.has(agencyOnly.status))
      approvalEffect = 'redundant_with_agency_records';
    else if (current.status && RESOLVED_MONTH_STATUSES.has(current.status))
      approvalEffect = 'already_resolved_by_approved_partner_records';
    else if (current.status === 'unknown' || afterApproval.status === 'unknown')
      approvalEffect = 'not_applicable';
    else if (RESOLVED_MONTH_STATUSES.has(afterApproval.status))
      approvalEffect = 'would_resolve_shortfall';

    results.set(submission.id, {
      month,
      status: current.status,
      statusIfApproved: afterApproval.status,
      approvalEffect,
      scope: 'monthly_work_requirement',
    });
  }
  return results;
}

// One month's result for one program, from the records already loaded.
export function monthResult(program, month, {agency, partner}) {
  const rule = RULES[program];
  if (program === 'medicaid' && month < MEDICAID_REQUIREMENT_STARTS)
    return {
      month,
      program,
      status: 'unknown',
      reason: `The Medicaid requirement applies from ${MEDICAID_REQUIREMENT_STARTS} (42 CFR 435.559(a)).`,
      sourcesChecked: [],
    };
  const forProgram = r => r.program === null || r.program === program;
  const agencyMonth = agency.filter(
    r => !r.superseded_at && r.month === month && forProgram(r),
  );
  const partnerFor = partner.filter(r => programOf(r.body) === program);
  const approved = partnerFor.filter(r => r.status === 'approved');
  const partnerHours = approved.filter(
    r => r.kind === 'activity' && monthOf(r.body.activityStartDate) === month,
  );
  const partnerExemptions = approved.filter(
    r => r.kind === 'exemption' && exemptionCovers(r.body, month),
  );
  const pending = partnerFor.filter(
    r =>
      r.status === 'pending' &&
      (r.kind === 'activity'
        ? monthOf(r.body.activityStartDate) === month
        : exemptionCovers(r.body, month)),
  ).length;

  const agencyHours = agencyMonth
    .filter(r => r.kind === 'hours')
    .reduce((t, r) => t + Number(r.hours), 0);
  const agencyIncome = agencyMonth
    .filter(r => r.kind === 'income')
    .reduce((t, r) => t + Number(r.monthly_income), 0);
  // SNAP job search counts only as a subsidiary activity that makes up less than half the requirement
  // (7 CFR 273.24(a)(3)(iii)). At half or more, none of it counts.
  const jobSearch =
    program === 'snap'
      ? partnerHours
          .filter(r => r.body.activityTypeCode === 'JSS')
          .reduce((t, r) => t + Number(r.hours), 0)
      : 0;
  const jobSearchCounted = jobSearch < rule.hoursRequired / 2 ? jobSearch : 0;
  const hoursFromPartners =
    partnerHours.reduce((t, r) => t + Number(r.hours), 0) -
    jobSearch +
    jobSearchCounted;
  const sourcesChecked = [
    {
      order: 1,
      source: 'Agency records',
      found: agencyMonth.length,
      ids: agencyMonth.map(r => 'A-' + r.id),
      citation: '42 CFR 435.557(b); 435.948; 7 CFR 273.24(l)',
    },
    {
      order: 2,
      source: 'Approved partner records',
      found: partnerHours.length + partnerExemptions.length,
      ids: [...partnerHours, ...partnerExemptions].map(r => 'S-' + r.id),
      citation: '42 CFR 435.557(a)(1); 7 CFR 273.2(f)(1)(xiv)',
    },
  ];
  const base = {
    month,
    program,
    hoursRequired: rule.hoursRequired,
    sourcesChecked,
    pendingPartnerRecords: pending,
    ...(jobSearch && jobSearchCounted === 0
      ? {
          jobSearchNotCounted: {
            hours: jobSearch,
            citation: '7 CFR 273.24(a)(3)(iii)',
          },
        }
      : {}),
  };

  // 1. The agency's own exemption or exclusion data.
  for (const r of agencyMonth.filter(x => x.kind === 'exemption')) {
    const e = exemptionResult(program, r.exemption_code);
    if (e)
      return {
        ...base,
        status: e.status,
        decidedBy: 'A-' + r.id,
        exemption: {...e, source: r.source},
        hours: {agency: agencyHours, partners: hoursFromPartners},
      };
  }
  // 2. Medicaid income at or above the federal minimum wage times 80 hours (42 CFR 435.552(a)(6)).
  if (program === 'medicaid' && agencyIncome >= MEDICAID_MINIMUM_MONTHLY_INCOME)
    return {
      ...base,
      status: 'met',
      decidedBy: 'agency income',
      income: {
        monthly: agencyIncome,
        needed: MEDICAID_MINIMUM_MONTHLY_INCOME,
        citation: '42 CFR 435.552(a)(6); 29 U.S.C. 206(a)(1)(C)',
      },
      hours: {agency: agencyHours, partners: hoursFromPartners},
    };
  // 3. The agency's own hours.
  if (agencyHours >= rule.hoursRequired)
    return {
      ...base,
      status: 'met',
      decidedBy: 'agency hours',
      hours: {
        agency: agencyHours,
        partners: hoursFromPartners,
        total: agencyHours,
      },
      citation: rule.hoursCitation,
    };
  // 4. Approved partner exemptions or exclusions.
  for (const r of partnerExemptions) {
    const e = exemptionResult(program, r.body.exemptionBasis);
    if (e)
      return {
        ...base,
        status: e.status,
        decidedBy: 'S-' + r.id,
        exemption: {...e, source: r.partner_name},
        hours: {agency: agencyHours, partners: hoursFromPartners},
      };
  }
  // 5. Agency and partner hours together.
  const total = agencyHours + hoursFromPartners;
  if (total >= rule.hoursRequired)
    return {
      ...base,
      status: 'met',
      decidedBy: 'agency and partner hours',
      hours: {agency: agencyHours, partners: hoursFromPartners, total},
      citation: rule.hoursCitation,
    };
  return {
    ...base,
    status: 'short',
    hours: {agency: agencyHours, partners: hoursFromPartners, total},
    citation: rule.hoursCitation,
    reason: `${total} of ${rule.hoursRequired} hours found in the agency's records and approved partner records. Only after checking these may the agency ask the person (${rule.askCitation}).`,
  };
}

// The current month and every month of the last 24 that has a record the staff member may see. An
// exemption adds every month it covers.
function monthsToShow(records) {
  const now = thisMonth();
  const earliest = addMonths(now, -23);
  const set = new Set([now]);
  for (const r of records.agency)
    if (r.month >= earliest && r.month <= now) set.add(r.month);
  for (const r of records.partner) {
    if (r.kind === 'activity') {
      const m = monthOf(r.body.activityStartDate);
      if (m && m >= earliest && m <= now) set.add(m);
    } else {
      for (let m = earliest; m <= now; m = addMonths(m, 1))
        if (exemptionCovers(r.body, m)) set.add(m);
    }
  }
  return [...set].sort();
}

export async function getMonths(q, staff, caseId) {
  const monthlyPrograms = staff.programs.filter(
    p => p === 'snap' || p === 'medicaid',
  );
  const records = visibleRecords(await loadCase(q, caseId), monthlyPrograms);
  const programs = monthlyPrograms;
  const months = monthsToShow(records);
  return json(200, {
    success: true,
    caseId,
    programs,
    months: months.map(month => ({
      month,
      results: programs.map(program => monthResult(program, month, records)),
    })),
  });
}

// Resident-facing monthly summary for their own case across SNAP and Medicaid.
export async function getPersonMonths(q, caseId) {
  const records = await loadCase(q, caseId);
  const programs = ['snap', 'medicaid'];
  const months = monthsToShow(records).reverse();
  return months.map(month => ({
    month,
    results: programs.map(program => monthResult(program, month, records)),
  }));
}

// One month's case record: the results, every record that bears on them, the consents in effect and the
// audit entries for those records. 42 CFR 431.17(b)(1)(iii) and the interim final rule (91 FR 33348) ask
// for records that can be produced for audit.
export async function getCaseRecord(q, req, staff, caseId, month) {
  if (!MONTH.test(month))
    return json(422, {
      success: false,
      error: 'The month is written like 2027-03.',
    });
  const monthlyPrograms = staff.programs.filter(
    p => p === 'snap' || p === 'medicaid',
  );
  const records = visibleRecords(await loadCase(q, caseId), monthlyPrograms);
  const results = monthlyPrograms.map(program =>
    monthResult(program, month, records),
  );
  const inMonth = r =>
    r.kind === 'activity'
      ? monthOf(r.body.activityStartDate) === month
      : exemptionCovers(r.body, month);
  const partnerRecords = records.partner.filter(inMonth);
  const agencyRecords = records.agency.filter(r => r.month === month);
  const ids = [
    ...agencyRecords.map(r => 'A-' + r.id),
    ...partnerRecords.map(r => 'S-' + r.id),
  ];
  const auditEntries = ids.length
    ? await q(
        "select id, at, actor, action, detail, entry_hash from audit_log where detail->>'id' = any($1) order by id",
        [ids],
      )
    : [];
  // Consents in effect at any time in the month.
  const consents = await q(
    `select c.id, p.name as partner, c.status, c.starts_on, c.ends_on, c.purpose, c.granted_at, c.granted_by, c.stopped_at
     from partner_consents c join partners p on p.id = c.partner_id
     where c.case_id = $1 and c.starts_on <= ($2 || '-01')::date + interval '1 month' - interval '1 day' and c.ends_on >= ($2 || '-01')::date
     order by c.id`,
    [caseId, month],
  );
  const eligibilityProfile = await getEligibilityProfile(q, caseId);
  const agencyEligibilityFacts = await listAgencyEligibilityFacts(
    q,
    caseId,
    staff.role === 'admin' ? null : staff.programs,
  );
  const exParteDeterminations = await listCaseDeterminations(
    q,
    caseId,
    staff.role === 'admin' ? null : staff.programs,
  );
  await audit(q, 'staff:' + staff.username, 'CASE_RECORD_EXPORTED', {
    caseId,
    month,
    programs: staff.programs,
    ip: req.ip,
  });
  return json(200, {
    success: true,
    recordType: 'case record for one month',
    caseId,
    month,
    generatedAt: new Date().toISOString(),
    generatedBy: staff.username,
    results,
    eligibilityProfile,
    agencyEligibilityFacts,
    exParteDeterminations,
    agencyRecords: agencyRecords.map(r => ({
      id: 'A-' + r.id,
      program: r.program,
      kind: r.kind,
      hours: r.hours === null ? null : Number(r.hours),
      monthlyIncome:
        r.monthly_income === null ? null : Number(r.monthly_income),
      exemptionCode: r.exemption_code,
      source: r.source,
      addedAt: r.added_at,
      addedBy: r.added_by,
      supersededAt: r.superseded_at ?? null,
      supersededBy: r.superseded_by ?? null,
      supersededReason: r.superseded_reason ?? null,
    })),
    partnerRecords: partnerRecords.map(r => ({
      id: 'S-' + r.id,
      partner: r.partner_name,
      kind: r.kind,
      program: programOf(r.body),
      status: r.status,
      record: r.body,
      signature: r.signature,
      keyFingerprint: r.fingerprint,
      staffSupersededAt: r.staff_superseded_at ?? null,
      staffSupersededBy: r.staff_superseded_by ?? null,
      staffSupersededReason: r.staff_superseded_reason ?? null,
      receivedAt: r.created_at,
      reviewedAt: r.reviewed_at,
      reviewNotes: r.review_notes,
    })),
    consents: consents.map(c => ({
      ...c,
      starts_on: undefined,
      ends_on: undefined,
      startsOn:
        c.starts_on instanceof Date
          ? c.starts_on.toISOString().slice(0, 10)
          : c.starts_on,
      endsOn:
        c.ends_on instanceof Date
          ? c.ends_on.toISOString().slice(0, 10)
          : c.ends_on,
    })),
    auditEntries,
    keep: 'Keep as long as the case is active plus 3 years (42 CFR 431.17(c)(1)), and at least 3 years from this month (7 CFR 272.1(f)).',
  });
}

function agencyRecordProblems(b) {
  const p = [];
  if (!b || typeof b !== 'object' || Array.isArray(b))
    return ['Send a JSON object.'];
  if (typeof b.month !== 'string' || !MONTH.test(b.month))
    p.push('month is written like 2027-03.');
  if (
    b.program !== undefined &&
    b.program !== null &&
    !['snap', 'medicaid'].includes(b.program)
  )
    p.push('program is "snap", "medicaid", or left out for both.');
  if (!AGENCY_RECORD_KINDS.includes(b.kind))
    p.push(`kind is one of: ${AGENCY_RECORD_KINDS.join(', ')}.`);
  if (
    b.kind === 'hours' &&
    !(typeof b.hours === 'number' && b.hours >= 0 && b.hours <= 744)
  )
    p.push('hours is a number from 0 to 744.');
  if (
    b.kind === 'income' &&
    !(
      typeof b.monthlyIncome === 'number' &&
      b.monthlyIncome >= 0 &&
      b.monthlyIncome < 1e9
    )
  )
    p.push('monthlyIncome is a dollar amount of 0 or more.');
  if (b.kind === 'income' && b.program === 'snap')
    p.push('Income records count only for Medicaid (42 CFR 435.552(a)(6)).');
  if (b.kind === 'exemption') {
    const programs = b.program ? [b.program] : ['snap', 'medicaid'];
    if (!programs.every(pr => exemptionResult(pr, b.exemptionCode)))
      p.push(
        'exemptionCode must be a basis that can be claimed in each program the record is for.',
      );
  }
  if (
    typeof b.source !== 'string' ||
    !isStorableText(b.source) ||
    b.source.trim() === '' ||
    b.source.length > 200
  )
    p.push(
      'source names the agency data, such as "State wage records (SWICA)", in 200 characters or fewer.',
    );
  return p;
}

export async function addAgencyRecord(q, req, staff, caseId) {
  const b = req.body;
  const problems = agencyRecordProblems(b);
  if (problems.length)
    return json(422, {success: false, error: problems[0], details: problems});
  // A record with no program counts for both, so only staff who review both programs may add one.
  const needed = b.program ? [b.program] : ['snap', 'medicaid'];
  if (!needed.every(p => staff.programs.includes(p)))
    return json(403, {
      success: false,
      error: b.program
        ? 'You do not have access to this program. Ask an admin.'
        : 'A record for both programs needs access to both. Name the program, or ask an admin.',
    });
  const row = (
    await q(
      `insert into agency_records (case_id, month, program, kind, hours, monthly_income, exemption_code, source, added_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [
        caseId,
        b.month,
        b.program ?? null,
        b.kind,
        b.kind === 'hours' ? b.hours : null,
        b.kind === 'income' ? b.monthlyIncome : null,
        b.kind === 'exemption' ? b.exemptionCode : null,
        b.source.trim(),
        'staff:' + staff.username,
      ],
    )
  )[0];
  await audit(q, 'staff:' + staff.username, 'AGENCY_RECORD_ADDED', {
    id: 'A-' + row.id,
    caseId,
    month: b.month,
    kind: b.kind,
  });
  return json(201, {success: true, id: 'A-' + row.id});
}

export async function listAgencyRecords(q, staff, caseId) {
  const rows = await q(
    'select * from agency_records where case_id = $1 order by month, id',
    [caseId],
  );
  return json(200, {
    success: true,
    caseId,
    records: visibleRecords(
      {agency: rows, partner: []},
      staff.programs,
    ).agency.map(r => ({
      id: 'A-' + r.id,
      month: r.month,
      program: r.program,
      kind: r.kind,
      hours: r.hours === null ? null : Number(r.hours),
      monthlyIncome:
        r.monthly_income === null ? null : Number(r.monthly_income),
      exemptionCode: r.exemption_code,
      source: r.source,
      addedAt: r.added_at,
      addedBy: r.added_by,
      supersededAt: r.superseded_at ?? null,
      supersededBy: r.superseded_by ?? null,
      supersededReason: r.superseded_reason ?? null,
    })),
  });
}
