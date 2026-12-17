// Request handling for the partner change reporting API. The database is passed in as q(text, params) => rows.
import {
  ACTIVITY_COMPONENTS,
  EXEMPTION_BASES,
  RATE_LIMIT_PER_MINUTE,
  MONTHLY_HOURS_NEEDED,
  validateActivity,
  validateExemption,
  expectedChange,
  ledgerResult,
  dollarsToReview,
  isStorableText,
  parseHours,
  jobSearchNote,
  partnerTypeMayReport,
  socialSecurityNumberProblems,
  hasSocialSecurityNumber,
  PARTNER_TYPES,
  MEDICAID_ACTIVITIES,
  MEDICAID_EXEMPTION_BASES,
  MEDICAID_MONTHLY_HOURS_NEEDED,
  programOf,
} from './rules.js';
import {
  verifyPartnerRequest,
  verifyRecord,
  recordDigest,
  partnerAdminRoutes,
} from './partner-signatures.js';
import {
  hasActiveConsent,
  issueAccessCode,
  listCaseConsents,
  personRoutes,
  staffStopConsent,
} from './person-consent.js';
import {
  getMonths,
  getCaseRecord,
  addAgencyRecord,
  listAgencyRecords,
  getQueueMonthlyVerification,
  monthResult,
  visibleRecords,
} from './monthly-results.js';
import {
  createBenefitsToVitaReferral,
  listCaseReferrals,
  updateReferralStatus,
} from './case-referrals.js';
import {getOperationsReport} from './operations-reporting.js';
import {
  createPlatformHealthRateCheck,
  handlePlatformHealth,
} from '../platform-health/routes.js';
import {
  dispatchNoticeForCaseMonth,
  getContactPreferences,
  previewNotice,
  saveContactPreferences,
  sendNoticeOnDemand,
  staffListCaseNotices,
} from './notices.js';
import {openApiSpec} from './openapi.js';
import {handleProviderWebhook} from './notice-webhooks.js';
import {
  assignCorrespondencePrograms,
  deleteCorrespondenceAfterReview,
  getCaseProgramStatus,
  listCaseCorrespondence,
  markCorrespondenceReviewed,
  saveCaseProgramStatus,
} from './case-correspondence.js';
import {
  audit,
  checkpointIfDue,
  checkAuditLog,
  latestCheckpointNote,
} from './audit-log.js';
import {staffAccountRoutes} from './staff-accounts.js';
import {partnerMobileRoutes} from './partner-mobile-accounts.js';
import {
  DEFAULT_THEME_ID,
  THEME_OPTIONS,
  isValidThemeId,
} from '@workspace/design-tokens';
import {PARTNER_ERROR_CODES} from './error-codes.js';
import {getAgencyBranding} from '../eligibility/agency-isolation.js';

import {
  publicEligibilityRoutes,
  staffEligibilityRoutes,
} from '../eligibility/routes.js';
import {staffPolicyRuleRoutes} from '../eligibility/policy-engine.js';

// Request handling for the partner change reporting API. The database is passed in as q(text, params) => rows.

const json = (status, body, headers) =>
  headers ? {status, body, headers} : {status, body};

// Rolling 60-second window, one row per bucket per second. The upsert takes a row lock, so
// requests in the same second count exactly; earlier seconds are already committed.
async function rateCheck(q, bucket) {
  const rows = await q(
    `with hit as (
       insert into rate_hits (bucket, window_start, hits) values ($1, date_trunc('second', now()), 1)
       on conflict (agency_key, bucket, window_start) do update set hits = rate_hits.hits + 1
       returning hits, window_start)
     select (hit.hits + coalesce((select sum(r.hits) from rate_hits r
              where r.agency_key = nullif(current_setting('app.agency_key', true), '')
                and r.bucket = $1 and r.window_start > now() - interval '60 seconds'
                and r.window_start < hit.window_start), 0))::int as hits
     from hit`,
    [bucket],
  );
  await q(
    "delete from rate_hits where window_start < now() - interval '5 minutes'",
  );
  return Number(rows[0].hits);
}

// Steps every partner request goes through, in order. The request signature is checked first
// (RFC 9421, lib/partner-signatures.js). A verified partner is limited per partner; anything else is
// limited per client address, so an unsigned request cannot use up a real partner's allowance.
async function partnerGate(q, req, env, checks) {
  const verified = await verifyPartnerRequest(q, req, env);
  const hits = await rateCheck(
    q,
    verified.partner ? 'partner:' + verified.partner.id : 'ip:' + req.ip,
  );
  if (hits > RATE_LIMIT_PER_MINUTE) {
    checks.push({
      check: 'Rate limit',
      result: 'fail',
      detail: `Request ${hits} in the last 60 seconds. The limit is ${RATE_LIMIT_PER_MINUTE}.`,
    });
    return {
      stop: json(
        429,
        {
          success: false,
          error: `Too many requests. Wait one minute. The limit is ${RATE_LIMIT_PER_MINUTE} in any 60 seconds.`,
          checks,
        },
        {'Retry-After': '60'},
      ),
    };
  }
  checks.push({
    check: 'Rate limit',
    result: 'pass',
    detail: `Request ${hits} of ${RATE_LIMIT_PER_MINUTE} in the last 60 seconds.`,
  });
  if (!verified.partner) {
    await audit(q, 'partner:unknown', 'PARTNER_SIGNATURE_REFUSED', {
      code: verified.code,
      ip: req.ip,
      path: req.path.slice(0, 100),
    });
    checks.push(verified.check);
    return {
      stop: json(verified.status, {
        success: false,
        code: verified.code,
        error: verified.error,
        checks,
      }),
    };
  }
  const {partner, key} = verified;
  checks.push({
    check: 'Request signature',
    result: 'pass',
    detail: `${partner.name} signed with key ${key.fingerprint.slice(0, 16)}. RFC 9421, ed25519.`,
  });
  if (!partner.dsa_active) {
    await audit(q, 'partner:' + partner.name, 'DSA_REFUSED', {
      ip: req.ip,
      path: req.path.slice(0, 100),
    });
    checks.push({
      check: 'Data sharing agreement',
      result: 'fail',
      detail: 'No active agreement on file.',
    });
    return {
      stop: json(403, {
        success: false,
        code: PARTNER_ERROR_CODES.DSA_REQUIRED,
        error:
          'Your organization needs a signed data sharing agreement before it can send reports.',
        checks,
      }),
    };
  }
  checks.push({
    check: 'Data sharing agreement',
    result: 'pass',
    detail: 'Active partner data sharing agreement on file.',
  });
  const standing = await partnerStanding(q, req, partner, checks);
  if (standing) return {stop: standing};
  return {partner, key};
}

// A partner sends reports only after an admin approves it, only while it is not suspended, and only with a
// partner type, because the type decides which reports it may send.
async function partnerStanding(q, req, partner, checks) {
  const refuse = async (code, error, detail) => {
    await audit(q, 'partner:' + partner.name, 'PARTNER_STANDING_REFUSED', {
      code,
      ip: req.ip,
      path: req.path.slice(0, 100),
    });
    checks.push({check: 'Partner approval', result: 'fail', detail});
    return json(403, {success: false, code, error, checks});
  };
  if (partner.status === 'suspended')
    return refuse(
      PARTNER_ERROR_CODES.PARTNER_SUSPENDED,
      'Your organization is suspended and cannot send reports. Contact the agency.',
      'The agency suspended this partner.',
    );
  if (partner.status !== 'approved')
    return refuse(
      PARTNER_ERROR_CODES.PARTNER_NOT_APPROVED,
      'Your organization is not approved yet. The agency must approve it before it can send reports.',
      'The agency has not approved this partner.',
    );
  checks.push({
    check: 'Partner approval',
    result: 'pass',
    detail: partner.partner_type
      ? `Approved ${partner.partner_type} partner.`
      : 'Approved partner.',
  });
  return null;
}

// The partner type must be one the activity or exemption basis names. A code the agency approved for this
// one partner (allowed_activity_codes) is the agency's own decision and is not limited by type.
function partnerTypeCheck(partner, item, what, checks) {
  // A partner added before partner types existed has no type yet. It keeps sending, as it could before, and the
  // check says so until an admin sets a type. Every partner added since then has a type.
  if (!partner.partner_type) {
    checks.push({
      check: 'Partner type',
      result: 'flag',
      detail:
        'No partner type is set for your organization, so this report is not limited by type. The agency will set one.',
    });
    return null;
  }
  if (partnerTypeMayReport(partner.partner_type, item)) {
    checks.push({
      check: 'Partner type',
      result: 'pass',
      detail: `A ${partner.partner_type} partner may send this ${what}.`,
    });
    return null;
  }
  const label = PARTNER_TYPES.find(t => t.id === partner.partner_type)?.label;
  const allowedTypes = (item.partnerTypes || []).map(t => t);
  checks.push({
    check: 'Partner type',
    result: 'fail',
    detail: `A ${partner.partner_type} partner may not send this ${what}.`,
  });
  return json(403, {
    success: false,
    code: PARTNER_ERROR_CODES.PARTNER_TYPE_NOT_ALLOWED,
    error: `A partner of type "${label || partner.partner_type}" cannot send this ${what}. Allowed partner types: ${allowedTypes.join(', ')}.`,
    allowedPartnerTypes: allowedTypes,
    checks,
  });
}

// A partner may send or read reports on a case only while the person on it has said yes to that partner.
async function consentCheck(q, partner, caseId, checks) {
  if (await hasActiveConsent(q, caseId, partner.id)) {
    checks.push({
      check: 'Person consent',
      result: 'pass',
      detail:
        'The person on this case has said yes to your organization, and the yes is in effect today.',
    });
    return null;
  }
  await audit(q, 'partner:' + partner.name, 'CONSENT_REFUSED', {caseId});
  checks.push({
    check: 'Person consent',
    result: 'fail',
    detail:
      'No yes from the person on this case is in effect for your organization.',
  });
  return json(403, {
    success: false,
    code: PARTNER_ERROR_CODES.CONSENT_REQUIRED,
    error:
      'The person on this case has not said yes to your organization, or the yes has ended. Ask them to give consent through the agency.',
    checks,
  });
}

// The report inside the body, after its own signature is checked against the same key.
function signedRecord(req, key, checks) {
  const b = req.body;
  if (
    !b ||
    typeof b !== 'object' ||
    !b.record ||
    typeof b.record !== 'object' ||
    Array.isArray(b.record)
  ) {
    checks.push({
      check: 'Record signature',
      result: 'fail',
      detail: 'The body must be { "record": {...}, "signature": "..." }.',
    });
    return {
      stop: json(422, {
        success: false,
        code: PARTNER_ERROR_CODES.RECORD_REQUIRED,
        error: 'Send the report as "record" with its "signature".',
        checks,
      }),
    };
  }
  if (!verifyRecord(b.record, b.signature, key.publicKeyPem)) {
    checks.push({
      check: 'Record signature',
      result: 'fail',
      detail:
        'signature is not Ed25519 over the RFC 8785 form of record with the key that signed the request.',
    });
    return {
      stop: json(422, {
        success: false,
        code: PARTNER_ERROR_CODES.RECORD_SIGNATURE_MISMATCH,
        error:
          'The record signature does not match. Sign the RFC 8785 form of record with the same key.',
        checks,
      }),
    };
  }
  checks.push({
    check: 'Record signature',
    result: 'pass',
    detail:
      'Ed25519 over the RFC 8785 form of record, same key as the request.',
  });
  return {record: b.record, signature: b.signature};
}

// A repeat of a report the partner already sent: the same reportId, or an identical record.
async function duplicateOf(q, partner, body, digest) {
  const rows = await q(
    `select id from submissions
     where partner_id = $1 and (record_sha256 = $2 or ($3::text is not null and report_id = $3))
     order by id limit 1`,
    [partner.id, digest, body.reportId ?? null],
  );
  return rows.length ? rows[0].id : null;
}

// The earlier report a new one replaces. It must be the same partner's, for the same case, kind and program.
async function replacementTarget(q, partner, kind, caseId, body) {
  const rows = await q(
    `select id, case_id, kind, status, superseded_by, staff_superseded_at, coalesce(body->>'program', 'snap') as program
     from submissions where partner_id = $1 and report_id = $2`,
    [partner.id, body.replacesReportId],
  );
  const old = rows[0];
  if (
    !old ||
    old.case_id !== caseId ||
    old.kind !== kind ||
    old.program !== programOf(body)
  )
    return {
      stop: json(422, {
        success: false,
        code: PARTNER_ERROR_CODES.CANNOT_REPLACE_REPORT,
        error:
          'replacesReportId must name an earlier report from your organization for the same case, program and kind of report.',
      }),
    };
  if (old.superseded_by)
    return {
      stop: json(409, {
        success: false,
        code: PARTNER_ERROR_CODES.ALREADY_REPLACED,
        error: 'That report was already replaced by a newer one.',
      }),
    };
  // Staff approved it and its hours count. A replacement would take them away until staff review again, so the
  // partner asks the agency to correct an approved report instead.
  if (old.status === 'approved' || old.staff_superseded_at)
    return {
      stop: json(409, {
        success: false,
        code: PARTNER_ERROR_CODES.REPORT_ALREADY_APPROVED,
        error:
          'Staff already approved that report, so it cannot be replaced. Contact the agency to correct it.',
      }),
    };
  return {old};
}

// Store a report for staff review. Nothing here judges the person: staff decide every report.
// A report is refused when the partner already sent it. A report with replacesReportId takes the place of an
// earlier one: the earlier one is marked superseded in the same statement, so staff never review both.
async function storeReport(
  q,
  partner,
  key,
  signature,
  kind,
  caseId,
  body,
  hours,
  citation,
  checks,
) {
  const digest = recordDigest(body);
  const repeat = await duplicateOf(q, partner, body, digest);
  if (repeat) {
    checks.push({
      check: 'Repeat report',
      result: 'fail',
      detail: `Already received as S-${repeat}.`,
    });
    return json(409, {
      success: false,
      code: PARTNER_ERROR_CODES.DUPLICATE_REPORT,
      error: `Your organization already sent this report (S-${repeat}). To change it, send a new report with a new reportId and replacesReportId set to the old reportId.`,
      checks,
    });
  }
  let replaced = null;
  if (body.replacesReportId !== undefined) {
    const target = await replacementTarget(q, partner, kind, caseId, body);
    if (target.stop)
      return {...target.stop, body: {...target.stop.body, checks}};
    replaced = target.old;
    checks.push({
      check: 'Replaces earlier report',
      result: 'pass',
      detail: `Replaces S-${replaced.id}. Staff will review only the new report.`,
    });
  }
  const tracked =
    (await q('select 1 from tracked_cases where case_id = $1', [caseId]))
      .length > 0;
  checks.push(
    tracked
      ? {
          check: 'Case lookup',
          result: 'pass',
          detail: 'Case is in work requirement tracking.',
        }
      : {
          check: 'Case lookup',
          result: 'flag',
          detail:
            'No tracking record for this case. Accepted; staff will see that the case is not tracked.',
        },
  );
  let ins;
  try {
    ins = await q(
      `with old as (
         select id, status from submissions
         where partner_id = $1 and report_id = $12 and superseded_by is null
           and status in ('pending', 'returned') for update),
       sub as (
         insert into submissions (partner_id, kind, case_id, body, hours, citation, partner_key_id, signature,
                                  report_id, record_sha256, replaces_submission_id)
         select $1,$2,$3,$4::jsonb,$5,$6,$9,$10,$11,$13,(select id from old)
         -- The consent is checked again in the insert itself, so a yes stopped a moment ago cannot let a report in.
         where exists (select 1 from partner_consents c where c.case_id = $3 and c.partner_id = $1 and c.status = 'active'
                         and current_date between c.starts_on and c.ends_on)
           and ($12::text is null or exists (select 1 from old))
         returning id, created_at),
       sup as (
         update submissions set status = 'superseded', superseded_by = sub.id, superseded_at = now()
         from sub where submissions.id in (select id from old) returning submissions.id),
       aud as (
         insert into audit_log (actor, action, detail)
         select $7, $8, jsonb_build_object('id', 'S-' || sub.id, 'caseId', $3::text,
                'reportId', $11::text, 'replaces', (select 'S-' || id from old),
                'replacedStatus', (select status from old)) from sub returning 1)
       select id, created_at from sub`,
      [
        partner.id,
        kind,
        caseId,
        JSON.stringify(body),
        hours,
        citation,
        'partner:' + partner.name,
        kind === 'activity' ? 'ACTIVITY_REPORTED' : 'EXEMPTION_CLAIMED',
        key.id,
        signature,
        body.reportId ?? null,
        body.replacesReportId ?? null,
        digest,
      ],
    );
  } catch (err) {
    // Two copies of one report sent at once: the unique index lets the first in and refuses the second.
    if (err && err.code === '23505') {
      const again = await duplicateOf(q, partner, body, digest);
      checks.push({
        check: 'Repeat report',
        result: 'fail',
        detail: again ? `Already received as S-${again}.` : 'Already received.',
      });
      return json(409, {
        success: false,
        code: PARTNER_ERROR_CODES.DUPLICATE_REPORT,
        error: 'Your organization already sent this report.',
        checks,
      });
    }
    throw err;
  }
  if (!ins.length && replaced) {
    const now = await replacementTarget(q, partner, kind, caseId, body);
    if (now.stop) return {...now.stop, body: {...now.stop.body, checks}};
  }
  if (!ins.length) {
    checks.push({
      check: 'Person consent',
      result: 'fail',
      detail:
        'The yes for your organization ended while the report was being saved.',
    });
    return json(403, {
      success: false,
      code: PARTNER_ERROR_CODES.CONSENT_REQUIRED,
      error:
        'The person on this case has not said yes to your organization, or the yes has ended. Ask them to give consent through the agency.',
      checks,
    });
  }
  return json(201, {
    success: true,
    id: 'S-' + ins[0].id,
    status: 'pending_review',
    citation,
    receivedAt: ins[0].created_at,
    ...(replaced ? {replaces: 'S-' + replaced.id} : {}),
    checks,
  });
}

// The fields did not pass. A Social Security number in free text gets its own code and an audit entry that
// names the fields and never the number.
async function refuseShape(q, partner, b, problems, checks) {
  checks.push({
    check: 'Request shape',
    result: 'fail',
    detail: problems.join(' '),
  });
  const ssnFields = socialSecurityNumberProblems(b).length > 0;
  if (ssnFields)
    await audit(
      q,
      'partner:' + partner.name,
      'SOCIAL_SECURITY_NUMBER_REFUSED',
      {
        path: 'report',
      },
    );
  return json(422, {
    success: false,
    ...(ssnFields ? {code: PARTNER_ERROR_CODES.SOCIAL_SECURITY_NUMBER} : {}),
    error: 'Fix the fields listed in details and send again.',
    details: problems,
    checks,
  });
}

async function postActivity(q, req, env) {
  const checks = [];
  const g = await partnerGate(q, req, env, checks);
  if (g.stop) return g.stop;
  const signed = signedRecord(req, g.key, checks);
  if (signed.stop) return signed.stop;
  const b = signed.record;
  const problems = validateActivity(b);
  if (problems.length) return refuseShape(q, g.partner, b, problems, checks);
  checks.push({
    check: 'Request shape',
    result: 'pass',
    detail: 'All required fields present and dates in order.',
  });
  const refused = await consentCheck(q, g.partner, b.clientCaseId, checks);
  if (refused) return refused;
  const program = programOf(b);
  // Medicaid takes only the activities in 42 CFR 435.552(a); a partner's own SNAP codes do not carry over.
  const codes =
    program === 'medicaid' ? MEDICAID_ACTIVITIES : ACTIVITY_COMPONENTS;
  const component = codes.find(c => c.code === b.activityTypeCode);
  const allowed =
    component ||
    (program === 'snap' &&
      (g.partner.allowed_activity_codes || []).includes(b.activityTypeCode));
  if (!allowed) {
    checks.push({
      check: 'Activity component',
      result: 'fail',
      detail: `${b.activityTypeCode} is not an approved ${program === 'medicaid' ? 'Medicaid activity' : 'component'}.`,
    });
    return json(422, {
      success: false,
      error: 'Use one of the activity codes in allowedCodes.',
      allowedCodes: codes.map(c => c.code),
      checks,
    });
  }
  const citation = component ? component.citation : 'Partner-approved code';
  checks.push({
    check: 'Activity component',
    result: 'pass',
    detail: `${b.activityTypeCode} is an approved activity. ${citation}`,
  });
  if (component) {
    const wrongType = partnerTypeCheck(
      g.partner,
      component,
      'activity',
      checks,
    );
    if (wrongType) return wrongType;
  }
  const note =
    program === 'snap'
      ? jobSearchNote(b.activityTypeCode, parseHours(b.hoursCertified))
      : null;
  if (note)
    checks.push({check: 'Time-limit hours', result: 'flag', detail: note});
  // The signed record is stored exactly as signed, so its signature can be checked again later.
  return storeReport(
    q,
    g.partner,
    g.key,
    signed.signature,
    'activity',
    b.clientCaseId,
    b,
    parseHours(b.hoursCertified),
    citation,
    checks,
  );
}

async function postExemption(q, req, env) {
  const checks = [];
  const g = await partnerGate(q, req, env, checks);
  if (g.stop) return g.stop;
  const signed = signedRecord(req, g.key, checks);
  if (signed.stop) return signed.stop;
  const b = signed.record;
  const problems = validateExemption(b);
  if (problems.length) return refuseShape(q, g.partner, b, problems, checks);
  checks.push({
    check: 'Request shape',
    result: 'pass',
    detail: 'All required fields present and dates in order.',
  });
  const refused = await consentCheck(q, g.partner, b.clientCaseId, checks);
  if (refused) return refused;
  const program = programOf(b);
  const bases =
    program === 'medicaid' ? MEDICAID_EXEMPTION_BASES : EXEMPTION_BASES;
  const basis = bases.find(e => e.id === b.exemptionBasis);
  if (!basis) {
    checks.push({
      check: 'Exemption basis',
      result: 'fail',
      detail: `${b.exemptionBasis} is not a known ${program === 'medicaid' ? 'Medicaid' : 'SNAP'} basis.`,
    });
    return json(422, {
      success: false,
      error: 'Use one of the bases in allowedBases.',
      allowedBases: bases.filter(e => e.claimable).map(e => e.id),
      checks,
    });
  }
  if (!basis.claimable) {
    checks.push({
      check: 'Exemption basis',
      result: 'fail',
      detail: `${basis.label} is no longer an exemption. ${basis.citation}`,
    });
    return json(422, {
      success: false,
      code: PARTNER_ERROR_CODES.EXEMPTION_NOT_AVAILABLE,
      error: `${basis.label} is no longer an exemption from the time limit. The client may qualify under another basis.`,
      citation: basis.citation,
      checks,
    });
  }
  checks.push({
    check: 'Exemption basis',
    result: 'pass',
    detail: `${basis.label} can be claimed. ${basis.citation}`,
  });
  if (basis.needsStatement && b.providerStatementAttached !== true) {
    checks.push({
      check: 'Provider statement',
      result: 'fail',
      detail:
        'This basis needs a statement from a medical or social work provider.',
    });
    return json(422, {
      success: false,
      code: PARTNER_ERROR_CODES.STATEMENT_REQUIRED,
      error: 'Attach a provider statement and send again.',
      checks,
    });
  }
  checks.push({
    check: 'Provider statement',
    result: 'pass',
    detail: basis.needsStatement
      ? 'Provider statement attached.'
      : 'No statement needed for this basis.',
  });
  const wrongType = partnerTypeCheck(
    g.partner,
    basis,
    'exemption claim',
    checks,
  );
  if (wrongType) return wrongType;
  return storeReport(
    q,
    g.partner,
    g.key,
    signed.signature,
    'exemption',
    b.clientCaseId,
    b,
    0,
    basis.citation,
    checks,
  );
}

async function getCompliance(q, req, env, caseId) {
  const checks = [];
  const g = await partnerGate(q, req, env, checks);
  if (g.stop) return g.stop;
  const refused = await consentCheck(q, g.partner, caseId, checks);
  if (refused) return refused;
  const rows = await q(
    `select id, kind, body, status, created_at, reviewed_at from submissions
     where partner_id = $1 and case_id = $2 order by created_at desc limit 50`,
    [g.partner.id, caseId],
  );
  const totals = await q(
    `select coalesce(body->>'program', 'snap') as program, coalesce(sum(hours), 0)::float as hours from submissions
     where partner_id = $1 and case_id = $2 and kind = 'activity' and status = 'approved'
     group by 1`,
    [g.partner.id, caseId],
  );
  const hoursFor = program =>
    Number((totals.find(t => t.program === program) || {hours: 0}).hours);
  return json(200, {
    success: true,
    clientCaseId: caseId,
    organization: g.partner.name,
    note: 'Shows only reports your organization sent. approvedHours counts SNAP reports; medicaid counts Medicaid reports.',
    approvedHours: hoursFor('snap'),
    monthlyHoursNeeded: MONTHLY_HOURS_NEEDED,
    medicaid: {
      approvedHours: hoursFor('medicaid'),
      monthlyHoursNeeded: MEDICAID_MONTHLY_HOURS_NEEDED,
    },
    reports: rows.map(r => ({
      id: 'S-' + r.id,
      kind: r.kind,
      program: programOf(r.body),
      status: r.status,
      receivedAt: r.created_at,
      reviewedAt: r.reviewed_at,
      report: r.body,
    })),
  });
}

// Pending Medicaid reports with a case notice come first, nearest deadline first. Receipt is
// 5 days after the notice date and the 30-day period starts on receipt day, so its last day is
// 34 days after the notice date (42 CFR 435.558(a)(2), (c)(4)). Other pending reports go oldest
// first. Then the 20 most recent decisions.
// No score orders the queue.
async function getQueue(q, staff) {
  const rows = await q(
    `select * from (
     (select s.*, p.name as partner_name, 0 as part,
        case when coalesce(s.body->>'program', 'snap') = 'medicaid'
          then t.noncompliance_notice_date + 34 else null::date end as response_due
       from submissions s join partners p on p.id = s.partner_id left join tracked_cases t on t.case_id = s.case_id
       where s.status = 'pending' and coalesce(s.body->>'program', 'snap') = any($1))
     union all
     (select s.*, p.name as partner_name, 1 as part, null::date as response_due
       from submissions s join partners p on p.id = s.partner_id
       where s.status <> 'pending' and not (s.status = 'superseded' and s.reviewed_at is null) and coalesce(s.body->>'program', 'snap') = any($1) order by s.reviewed_at desc limit 20)) queue
     order by part, response_due nulls last,
       case when part = 0 then extract(epoch from created_at) else -extract(epoch from reviewed_at) end, id`,
    [staff.programs],
  );
  const monthlyVerification = await getQueueMonthlyVerification(q, staff, rows);
  return json(200, {
    success: true,
    items: rows.map(r => ({
      id: 'S-' + r.id,
      organization: r.partner_name,
      kind: r.kind,
      program: programOf(r.body),
      clientCaseId: r.case_id,
      status: r.status,
      citation: r.citation,
      receivedAt: r.created_at,
      reviewedAt: r.reviewed_at,
      reviewNotes: r.review_notes,
      responseDue: r.response_due
        ? r.response_due instanceof Date
          ? r.response_due.toISOString().slice(0, 10)
          : String(r.response_due).slice(0, 10)
        : null,
      ...(monthlyVerification.has(r.id)
        ? {monthlyVerification: monthlyVerification.get(r.id)}
        : {}),
      report: r.body,
    })),
  });
}

async function decide(q, req, env, staff, idText) {
  const m = /^(?:S-)?(\d{1,9})$/.exec(idText);
  const decision = req.body && req.body.decision;
  if (!m || !['approve', 'return'].includes(decision))
    return json(422, {
      success: false,
      error:
        'Send decision as "approve" or "return" for a report id such as S-31.',
    });
  const id = Number(m[1]);
  const rawNotes = req.body.notes;
  if (
    rawNotes !== undefined &&
    rawNotes !== null &&
    !(isStorableText(rawNotes) && Array.from(rawNotes).length <= 500)
  )
    return json(422, {
      success: false,
      error: 'Notes must be plain text of 500 characters or fewer.',
    });
  if (hasSocialSecurityNumber(rawNotes)) {
    await audit(
      q,
      'staff:' + staff.username,
      'SOCIAL_SECURITY_NUMBER_REFUSED',
      {
        path: 'decision notes',
      },
    );
    return json(422, {
      success: false,
      code: PARTNER_ERROR_CODES.SOCIAL_SECURITY_NUMBER,
      error:
        'The notes appear to contain a Social Security number. Remove it and save again.',
    });
  }
  const notes = rawNotes || null;
  const found = await q(
    `select s.id, s.kind, s.case_id, s.body, p.name as partner_name from submissions s join partners p on p.id = s.partner_id
     where s.id = $1 and s.status = 'pending'`,
    [id],
  );
  if (!found.length)
    return json(409, {
      success: false,
      error:
        'This report was already decided or does not exist. Reload the queue.',
    });
  const s = found[0];
  if (!staff.programs.includes(programOf(s.body))) {
    await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
      ip: req.ip,
      id: 'S-' + s.id,
      reason: 'no access to this program',
    });
    return json(403, {
      success: false,
      error: 'You do not have access to this program. Ask an admin.',
    });
  }
  const approve = decision === 'approve';
  const program = programOf(s.body);
  const medicaid = program === 'medicaid';
  const coveredMonth = (
    s.kind === 'activity' ? s.body.activityStartDate : s.body.appliesFrom || ''
  ).slice(0, 7);
  const basis = (medicaid ? MEDICAID_EXEMPTION_BASES : EXEMPTION_BASES).find(
    e => e.id === s.body.exemptionBasis,
  );
  const change =
    s.kind === 'activity'
      ? `Partner certified ${s.body.hoursCertified} hours, ${s.body.activityTypeCode}`
      : `Exemption approved: ${basis ? basis.label : s.body.exemptionBasis}`;
  const month = new Date(
    (s.kind === 'activity' ? s.body.activityStartDate : s.body.appliesFrom) +
      'T00:00:00Z',
  ).toLocaleString('en-US', {month: 'short', timeZone: 'UTC'});

  let statusBefore = null;
  if (approve && /^\d{4}-(0[1-9]|1[0-2])$/.test(coveredMonth)) {
    const agency = await q(
      'select * from agency_records where case_id = $1 order by month, id',
      [s.case_id],
    );
    const partner = await q(
      `select sub.id, sub.kind, sub.body, sub.status, sub.hours, sub.created_at, sub.reviewed_at, p.name as partner_name
       from submissions sub join partners p on p.id = sub.partner_id
       where sub.case_id = $1 order by sub.id`,
      [s.case_id],
    );
    statusBefore = monthResult(
      program,
      coveredMonth,
      visibleRecords({agency, partner}, [program]),
    ).status;
  }

  // One statement: the status change, ledger row and audit entry commit together or not at all.
  // The status guard makes a second decision on the same report a no-op. The ledger tracks SNAP benefit
  // changes, so an approved Medicaid report writes the audit entry and no ledger row.
  const done = await q(
    `with upd as (
       update submissions set status = $2, reviewed_at = now(), review_notes = $3
       where id = $1 and status = 'pending' returning id, case_id),
     led as (
       insert into ledger_rows (case_id, month, input_change, source, documented, change_kind, hours)
       select case_id, $4, $5, $6, true, 'status', $7 from upd where $8 returning 1),
     aud as (
       insert into audit_log (actor, action, detail) select $11, $9, $10::jsonb from upd returning 1)
     select id from upd`,
    [
      id,
      approve ? 'approved' : 'returned',
      notes,
      month,
      change,
      `${s.partner_name}, staff approved S-${s.id}`,
      s.kind === 'activity' ? Number(s.body.hoursCertified) : 0,
      approve && !medicaid,
      approve ? 'REPORT_APPROVED' : 'REPORT_RETURNED',
      JSON.stringify({id: 'S-' + s.id, caseId: s.case_id, notes}),
      'staff:' + staff.username,
    ],
  );
  if (!done.length)
    return json(409, {
      success: false,
      error: 'This report was already decided. Reload the queue.',
    });

  // When approving a report resolves a shortfall and the case has enabled notice channels,
  // automatically create and dispatch a plain-language notice (unconfigured/failed providers never fail approval).
  let autoNotice = null;
  if (
    approve &&
    statusBefore === 'short' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(coveredMonth)
  ) {
    const agencyAfter = await q(
      'select * from agency_records where case_id = $1 order by month, id',
      [s.case_id],
    );
    const partnerAfter = await q(
      `select sub.id, sub.kind, sub.body, sub.status, sub.hours, sub.created_at, sub.reviewed_at, p.name as partner_name
       from submissions sub join partners p on p.id = sub.partner_id
       where sub.case_id = $1 order by sub.id`,
      [s.case_id],
    );
    const statusAfter = monthResult(
      program,
      coveredMonth,
      visibleRecords({agency: agencyAfter, partner: partnerAfter}, [program]),
    ).status;
    if (['met', 'exempt', 'excluded'].includes(statusAfter)) {
      const prefRows = await q(
        `select 1 from case_contact_preferences
         where case_id = $1 and (sms_enabled or email_enabled or mail_enabled)`,
        [s.case_id],
      );
      if (prefRows.length) {
        autoNotice = await dispatchNoticeForCaseMonth(
          q,
          {
            caseId: s.case_id,
            month: coveredMonth,
            program,
            actor: 'staff:' + staff.username,
            triggerKind: 'report_approved',
          },
          env,
        );
      }
    }
  }

  await checkpointIfDue(q, env);
  return json(200, {
    success: true,
    id: 'S-' + s.id,
    status: approve ? 'approved' : 'returned',
    ...(autoNotice
      ? {noticeId: autoNotice.id, noticeDeliveries: autoNotice.deliveries}
      : {}),
  });
}

async function getLedger(q, staff, caseId) {
  // The ledger tracks SNAP benefit changes.
  if (!staff.programs.includes('snap'))
    return json(403, {
      success: false,
      error: 'You do not have access to SNAP. Ask an admin.',
    });
  const rows = await q(
    'select * from ledger_rows where case_id = $1 order by id',
    [caseId],
  );
  const out = rows.map(r => ({
    month: r.month,
    inputChange: r.input_change,
    source: r.source,
    documented: r.documented,
    expectedChange: r.change_kind === 'none' ? null : expectedChange(r),
    recordedChange: r.recorded_change,
    hours: Number(r.hours),
    result: ledgerResult(r),
  }));
  return json(200, {
    success: true,
    clientCaseId: caseId,
    rows: out,
    balanced: out.filter(r => r.result === 'balanced').length,
    dollarsToReview: dollarsToReview(rows),
    partnerHours: out.reduce((t, r) => t + r.hours, 0),
    monthlyHoursNeeded: MONTHLY_HOURS_NEEDED,
  });
}

// The last 40 entries, with a fresh check of every entry hash and of the latest signed checkpoint.
async function getAudit(q, env) {
  const auditQuery = env.AUDIT_CHECKPOINT_QUERY || q;
  await checkpointIfDue(auditQuery, env);
  const rows = await q(
    'select id, at, actor, action, detail, entry_hash from audit_log order by id desc limit 40',
  );
  const check = await checkAuditLog(q, env, auditQuery);
  return json(200, {
    success: true,
    entries: rows.map(r => ({
      id: r.id,
      at: r.at,
      actor: r.actor,
      action: r.action,
      detail: r.detail,
      entryHash: r.entry_hash,
    })),
    check,
  });
}

// Decode one path segment. Bad escapes, NUL and lone surrogates return null.
function segment(raw) {
  try {
    const v = decodeURIComponent(raw);
    return isStorableText(v) && v.length <= 100 ? v : null;
  } catch {
    return null;
  }
}

// One limiter for the whole process. Building it per request left its counters empty every time, so the ingest limit never applied.
const platformHealthRateCheck = createPlatformHealthRateCheck();

const badPath = () =>
  json(400, {
    success: false,
    error: 'The case or report id in the path is not valid.',
  });

export async function handle(req, q, env) {
  const {method, path} = req;
  if (method === 'OPTIONS') return {status: 204, body: null};
  try {
    if (/^\/v1\/webhooks\/(telnyx|lob)$/.test(path)) {
      return await handleProviderWebhook(q, req, env);
    }
    if (method === 'GET' && path === '/openapi.json')
      return json(200, openApiSpec(env.PUBLIC_ORIGIN));
    // The latest signed checkpoint, public, so people outside the agency can keep copies (C2SP tlog-checkpoint).
    if (method === 'GET' && path === '/v1/audit-log/checkpoint') {
      const auditQuery = env.AUDIT_CHECKPOINT_QUERY || q;
      await checkpointIfDue(auditQuery, env);
      const note = await latestCheckpointNote(auditQuery);
      return note
        ? {status: 200, text: note}
        : json(404, {success: false, error: 'No signed checkpoint yet.'});
    }
    if (method === 'GET' && path === '/v1/health') {
      const [partnerRow, ownerRow] = await Promise.all([
        env.AGENCY_KEY
          ? q('select count(*)::int as n from partners')
          : Promise.resolve(null),
        q(
          'select exists(select 1 from staff_users where is_owner) as has_owner',
        ),
      ]);
      return json(200, {
        success: true,
        database: 'connected',
        ...(partnerRow ? {partners: partnerRow[0].n} : {}),
        ownerConfigured: Boolean(ownerRow[0]?.has_owner),
        recordingEnvironment:
          env.RECORDING_ENVIRONMENT === 'staging' ? 'staging' : null,
      });
    }
    if (method === 'GET' && path === '/v1/reference-data')
      return json(200, {
        success: true,
        exemptionBases: EXEMPTION_BASES,
        medicaidExemptionBases: MEDICAID_EXEMPTION_BASES,
      });
    if (
      method === 'GET' &&
      (path === '/v1/design-theme' || path === '/v1/agency/branding')
    ) {
      if (!env.AGENCY_KEY && path === '/v1/design-theme') {
        return json(200, {
          success: true,
          themeId: DEFAULT_THEME_ID,
          updatedAt: null,
          themes: THEME_OPTIONS,
        });
      }
      if (!env.AGENCY_KEY)
        return json(404, {
          success: false,
          error: 'Agency branding is not configured.',
        });
      const branding = await getAgencyBranding(q, env.AGENCY_KEY);
      if (!branding)
        return json(404, {success: false, error: 'The agency is not active.'});
      return json(200, {
        success: true,
        agencyKey: branding.agencyKey,
        displayName: branding.displayName,
        themeId: isValidThemeId(branding.themeId)
          ? branding.themeId
          : DEFAULT_THEME_ID,
        updatedAt: null,
        themes: THEME_OPTIONS,
      });
    }
    if (method === 'POST' && path === '/v1/design-theme') {
      return json(403, {
        success: false,
        error: 'Agency branding is managed by platform administrators.',
      });
    }
    const publicEligibility = await publicEligibilityRoutes(
      req,
      q,
      rateCheck,
      env,
    );
    if (publicEligibility) return publicEligibility;
    const person = await personRoutes(q, req, rateCheck);
    if (person) return person;
    const partnerMobile = await partnerMobileRoutes(q, req, rateCheck);
    if (partnerMobile) return partnerMobile;
    if (method === 'POST' && path === '/v1/activity-certifications')
      return await postActivity(q, req, env);
    if (method === 'POST' && path === '/v1/exemption-claims')
      return await postExemption(q, req, env);
    let m = path.match(/^\/v1\/cases\/([^/]+)\/compliance$/);
    if (method === 'GET' && m) {
      const id = segment(m[1]);
      return id === null ? badPath() : await getCompliance(q, req, env, id);
    }
    if (path.startsWith('/v1/platform-health/')) {
      return await handlePlatformHealth(req, q, env, platformHealthRateCheck);
    }
    if (path.startsWith('/v1/staff/')) {
      const account = await staffAccountRoutes(q, req, env, rateCheck);
      if (account.response) return account.response;
      const {staff} = account;
      if (
        staff.role === 'platform_operator' ||
        staff.role === 'platform_admin'
      ) {
        return json(403, {
          success: false,
          error: 'Agency staff access is required for this route.',
        });
      }
      const partnerAdmin = await partnerAdminRoutes(q, req, staff);
      if (partnerAdmin) return partnerAdmin;
      const policyRuleRoute = await staffPolicyRuleRoutes(q, req, staff, env);
      if (policyRuleRoute) return policyRuleRoute;
      const eligibilityRoute = await staffEligibilityRoutes(q, req, staff, env);
      if (eligibilityRoute) return eligibilityRoute;
      if (method === 'GET' && path === '/v1/staff/reporting') {
        const qMonth =
          req.query && typeof req.query.month === 'string'
            ? req.query.month
            : undefined;
        return await getOperationsReport(q, staff, qMonth);
      }
      m = path.match(
        /^\/v1\/staff\/cases\/([^/]+)\/(months|agency-records|contact-preferences|notices|program-status|correspondence)$/,
      );
      if (m) {
        const id = segment(m[1]);
        if (id === null) return badPath();
        if (m[2] === 'months' && method === 'GET')
          return await getMonths(q, staff, id);
        if (m[2] === 'agency-records' && method === 'GET')
          return await listAgencyRecords(q, staff, id);
        if (m[2] === 'agency-records' && method === 'POST')
          return await addAgencyRecord(q, req, staff, id);
        if (m[2] === 'contact-preferences' && method === 'GET')
          return await getContactPreferences(q, staff, id, env);
        if (m[2] === 'contact-preferences' && method === 'POST')
          return await saveContactPreferences(q, req, staff, id, env);
        if (m[2] === 'notices' && method === 'GET')
          return await staffListCaseNotices(q, staff, id);
        if (m[2] === 'program-status' && method === 'GET')
          return await getCaseProgramStatus(q, staff, id);
        if (m[2] === 'program-status' && method === 'POST')
          return await saveCaseProgramStatus(q, req, staff, id);
        if (m[2] === 'correspondence' && method === 'GET')
          return await listCaseCorrespondence(q, staff, id, env);
      }
      m = path.match(
        /^\/v1\/staff\/cases\/([^/]+)\/correspondence\/([^/]+)\/(programs|review)$/,
      );
      if (m) {
        const id = segment(m[1]);
        if (id === null) return badPath();
        if (m[3] === 'programs' && method === 'POST')
          return await assignCorrespondencePrograms(q, req, staff, id, m[2]);
        if (m[3] === 'review' && method === 'POST')
          return await markCorrespondenceReviewed(q, staff, id, m[2]);
      }
      m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/correspondence\/([^/]+)$/);
      if (m && method === 'DELETE') {
        const id = segment(m[1]);
        if (id === null) return badPath();
        return await deleteCorrespondenceAfterReview(q, req, staff, id, m[2]);
      }
      m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/consents(\/revoke)?$/);
      if (m) {
        const id = segment(m[1]);
        if (id === null) return badPath();
        if (!m[2] && method === 'GET')
          return await listCaseConsents(q, staff, id);
        if (m[2] && method === 'POST')
          return await staffStopConsent(q, req, staff, id);
      }
      m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/referrals$/);
      if (m) {
        const id = segment(m[1]);
        if (id === null) return badPath();
        if (method === 'GET') {
          const out = await listCaseReferrals(q, id);
          if (out.errorStatus)
            return json(out.errorStatus, {success: false, error: out.error});
          return json(200, {
            success: true,
            caseId: id,
            referrals: out.referrals,
          });
        }
        if (method === 'POST') {
          return await createBenefitsToVitaReferral(
            q,
            id,
            req.body,
            'staff:' + staff.username,
          );
        }
      }
      m = path.match(/^\/v1\/staff\/referrals\/([^/]+)\/status$/);
      if (m && method === 'POST') {
        const refId = segment(m[1]);
        if (refId === null) return badPath();
        return await updateReferralStatus(
          q,
          refId,
          req.body,
          'staff:' + staff.username,
        );
      }
      m = path.match(
        /^\/v1\/staff\/cases\/([^/]+)\/months\/([^/]+)\/(record|notice-preview|notices)$/,
      );
      if (m) {
        const id = segment(m[1]);
        if (id === null) return badPath();
        if (m[3] === 'record' && method === 'GET')
          return await getCaseRecord(q, req, staff, id, m[2]);
        if (m[3] === 'notice-preview' && method === 'GET') {
          const qProgram =
            req.query && typeof req.query.program === 'string'
              ? req.query.program
              : undefined;
          return await previewNotice(q, staff, id, m[2], qProgram, env);
        }
        if (m[3] === 'notices' && method === 'POST')
          return await sendNoticeOnDemand(q, req, staff, id, m[2], env);
      }
      m = path.match(/^\/v1\/staff\/people\/([^/]+)\/access-code$/);
      if (method === 'POST' && m) {
        const id = segment(m[1]);
        return id === null
          ? badPath()
          : await issueAccessCode(q, req, staff, id);
      }
      if (method === 'GET' && path === '/v1/staff/queue')
        return await getQueue(q, staff);
      if (method === 'GET' && path === '/v1/staff/audit')
        return await getAudit(q, env);
      m = path.match(/^\/v1\/staff\/submissions\/([^/]+)\/decision$/);
      if (method === 'POST' && m) {
        const id = segment(m[1]);
        return id === null ? badPath() : await decide(q, req, env, staff, id);
      }
      m = path.match(/^\/v1\/staff\/ledger\/([^/]+)$/);
      if (method === 'GET' && m) {
        const id = segment(m[1]);
        return id === null ? badPath() : await getLedger(q, staff, id);
      }
    }
    return json(404, {
      success: false,
      error: `No route for ${method} ${path}. See /openapi.json.`,
    });
  } catch (err) {
    if (req.signal?.aborted) throw err;
    console.error('request failed', {
      method,
      errorType: err instanceof Error ? err.name : 'UnknownError',
    });
    return json(500, {
      success: false,
      error:
        'The server hit an error. Try again. If it repeats, tell the agency.',
    });
  }
}
