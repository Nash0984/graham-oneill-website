// VITA tax preparation, calculation, IRS Link & Learn certification gate,
// quality-review separation of duties, consent/signature, and e-file queue.
// Ported from jawn_vita_efile_diy into this app's single Neon PostgreSQL database
// with IRS Publication 1075 FTI redaction and filing-season data deletion.
import crypto from 'node:crypto';
import {audit} from '../partner-reporting/audit-log.js';
import {isStorableText} from '../partner-reporting/rules.js';
import {
  JURISDICTION_PACKAGES,
  normalizeJurisdictionCode,
  redactAuditDetail,
} from './program-catalog.js';
import {evaluatePolicyDecision} from './policy-engine.js';
import {generateMefPreviewPayloads} from './mef-xml.js';
import {runZ3} from './z3-engine.js';
import {VITA_RETENTION_TAG} from './vita-retention.js';

export const VITA_CERT_TIERS = [
  'basic',
  'advanced',
  'military',
  'international',
  'hsa',
  'puerto_rico',
  'foreign_student',
];
const TIER_LEVEL = {
  basic: 1,
  advanced: 2,
  military: 3,
  international: 3,
  hsa: 4,
  puerto_rico: 4,
  foreign_student: 4,
};

export const VITA_FILING_STATUSES = [
  'single',
  'married_joint',
  'married_separate',
  'head_of_household',
];
const RETURN_DATA_FIELDS = new Set([
  'wages',
  'selfEmploymentIncome',
  'businessExpenses',
  'investmentIncome',
  'federalWithholding',
  'qualifyingChildren',
  'qualifiedEducationExpenses',
  'marylandCounty',
  'ssnVerified',
]);
const TAX_AMOUNT_FACTS = [
  ['wages', 'wages_cents'],
  ['selfEmploymentIncome', 'self_employment_income_cents'],
  ['businessExpenses', 'business_expenses_cents'],
  ['investmentIncome', 'investment_income_cents'],
  ['federalWithholding', 'federal_withholding_cents'],
  ['qualifiedEducationExpenses', 'qualified_education_expenses_cents'],
];

function buildTaxFacts(row) {
  const data = row.return_data || {};
  const errors = [];
  const facts = {
    tax_year: Number(row.tax_year),
    filing_status: row.filing_status,
  };
  for (const key of Object.keys(data)) {
    if (!RETURN_DATA_FIELDS.has(key))
      errors.push(`returnData.${key} is not a supported tax input.`);
  }
  for (const [sourceName, factName] of TAX_AMOUNT_FACTS) {
    if (!Object.hasOwn(data, sourceName)) continue;
    const value = data[sourceName];
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100_000_000 ||
      !Number.isSafeInteger(Math.round(value * 100)) ||
      Math.abs(value * 100 - Math.round(value * 100)) > 1e-6
    ) {
      errors.push(
        `returnData.${sourceName} must be a non-negative amount with at most two decimal places.`,
      );
      continue;
    }
    facts[factName] = Math.round(value * 100);
  }
  if (Object.hasOwn(data, 'qualifyingChildren')) {
    const value = data.qualifyingChildren;
    if (!Number.isInteger(value) || value < 0 || value > 20)
      errors.push(
        'returnData.qualifyingChildren must be a whole number from 0 to 20.',
      );
    else facts.qualifying_children = value;
  }
  if (
    Object.hasOwn(data, 'marylandCounty') &&
    data.marylandCounty !== null &&
    data.marylandCounty !== undefined
  ) {
    if (
      typeof data.marylandCounty !== 'string' ||
      !isStorableText(data.marylandCounty) ||
      data.marylandCounty.length > 80
    ) {
      errors.push(
        'returnData.marylandCounty must be a county name of 80 characters or fewer.',
      );
    } else if (data.marylandCounty.trim()) {
      facts.maryland_county = data.marylandCounty.trim().toLowerCase();
    }
  }
  if (Object.hasOwn(data, 'ssnVerified')) {
    if (typeof data.ssnVerified !== 'boolean')
      errors.push('returnData.ssnVerified must be true or false.');
    else facts.ssn_verified = data.ssnVerified;
  }
  return {facts, errors};
}
export const VITA_EFILE_AUTHORITIES = ['irs', 'state_md'];
export const VITA_ACK_STATUSES = ['accepted', 'rejected'];

// Migration 0003 stores the VITA_SCHEMA statements, so keep those statements stable.
// Later migrations update retention metadata and remove the jurisdiction default.
export const VITA_JURISDICTION_DEFAULT_REMOVAL = [
  'alter table vita_returns alter column jurisdiction_code drop default',
];

export const VITA_SCHEMA = [
  `create table if not exists vita_certifications (
     id serial primary key,
     username text not null,
     certification_tier text not null check (certification_tier in ('basic','advanced','military','international','hsa','puerto_rico','foreign_student')),
     jurisdiction_code text not null default 'US',
     expires_on date not null,
     verified_by text not null,
     created_at timestamptz not null default now())`,
  'create index if not exists vita_certifications_user on vita_certifications (username, expires_on desc)',
  `create table if not exists vita_returns (
     id serial primary key,
     case_id text not null,
     jurisdiction_code text not null default 'US-MD',
     tax_year int not null check (tax_year between 2024 and 2030),
     filing_status text not null check (filing_status in ('single','married_joint','married_separate','head_of_household')),
     return_data jsonb not null default '{}'::jsonb,
     calculation jsonb,
     z3_credit_verification jsonb,
     status text not null default 'draft'
       check (status in ('draft','calculated','quality_reviewed','queued_efile','transmitted','rejected')),
     prepared_by text not null,
     reviewed_by text,
     reviewed_at timestamptz,
     review_notes text,
     consent_recorded_at timestamptz,
     taxpayer_signature_hash text,
     retention_tag text not null default 'tax_7yr',
     legal_hold boolean not null default false,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now())`,
  'create index if not exists vita_returns_case on vita_returns (case_id, tax_year desc)',
];

export const VITA_EFILE_SCHEMA = [
  'alter table vita_returns drop constraint vita_returns_status_check',
  "alter table vita_returns add constraint vita_returns_status_check check (status in ('draft','calculated','quality_reviewed','queued_efile','transmitted','accepted','rejected'))",
  `create table vita_mef_payloads (
     id serial primary key,
     return_id int not null references vita_returns(id) on delete cascade,
     form_type text not null check (form_type in ('federal_1040','state_md_502')),
     jurisdiction_code text not null,
     tax_year int not null,
     submission_id text not null unique,
     schema_version text not null,
     xml_payload text not null,
     xml_sha256 text not null,
     validation_status text not null check (validation_status in ('valid','invalid')),
     validation_summary jsonb not null default '{}'::jsonb,
     generated_by text not null,
     generated_at timestamptz not null default now(),
     retention_tag text not null default 'tax_7yr')`,
  'create index vita_mef_payloads_return on vita_mef_payloads (return_id, generated_at desc, id desc)',
  `create table vita_efile_transmissions (
     id serial primary key,
     return_id int not null references vita_returns(id) on delete cascade,
     payload_id int references vita_mef_payloads(id),
     authority text not null check (authority in ('irs','state_md')),
     batch_id text not null,
     submission_id text not null,
     transmission_status text not null default 'transmitted'
       check (transmission_status in ('transmitted','accepted','rejected')),
     transmitted_by text not null,
     transmitted_at timestamptz not null default now(),
     ack_status text check (ack_status in ('accepted','rejected')),
     ack_code text,
     ack_message text,
     ack_received_at timestamptz,
     ack_recorded_by text,
     retention_tag text not null default 'tax_7yr',
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now())`,
  'create index vita_efile_transmissions_return on vita_efile_transmissions (return_id, created_at desc, id desc)',
  'create index vita_efile_transmissions_batch on vita_efile_transmissions (batch_id)',
  `create unique index vita_efile_transmissions_one_pending_authority
     on vita_efile_transmissions (return_id, authority) where ack_status is null`,
];

export function calculateFederalAndStateTax(input) {
  void input;
  throw new Error(
    'Tax calculations require a verified, published rule package and one unique Z3 result.',
  );
}

export async function checkActiveVitaCert(q, username, minTier) {
  const rows = await q(
    `select certification_tier, expires_on from vita_certifications
     where username = $1 and expires_on >= current_date
     order by expires_on desc`,
    [username],
  );
  if (!rows.length) {
    return {
      allowed: false,
      reason: `IRS Link & Learn certification required (minimum: ${minTier}, IRS Pub 1084 section 4.1).`,
    };
  }
  const requiredLevel = TIER_LEVEL[minTier] || 1;
  let best = rows[0];
  for (const r of rows) {
    if (
      (TIER_LEVEL[r.certification_tier] || 0) >
      (TIER_LEVEL[best.certification_tier] || 0)
    )
      best = r;
  }
  if ((TIER_LEVEL[best.certification_tier] || 0) < requiredLevel) {
    return {
      allowed: false,
      certTier: best.certification_tier,
      reason: `Operation requires ${minTier} IRS Link & Learn certification; current tier is ${best.certification_tier} (IRS Pub 5101).`,
    };
  }
  return {
    allowed: true,
    certTier: best.certification_tier,
    expiresOn:
      best.expires_on instanceof Date
        ? best.expires_on.toISOString().slice(0, 10)
        : best.expires_on,
  };
}

export async function recordVitaCertification(q, body, actor) {
  if (!body || typeof body.username !== 'string' || !body.username.trim()) {
    return {errorStatus: 422, error: 'username is required.'};
  }
  if (!VITA_CERT_TIERS.includes(body.certificationTier)) {
    return {
      errorStatus: 422,
      error: `certificationTier must be one of: ${VITA_CERT_TIERS.join(', ')}.`,
    };
  }
  if (
    typeof body.expiresOn !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.expiresOn)
  ) {
    return {
      errorStatus: 422,
      error: 'expiresOn must be a date like 2027-04-15.',
    };
  }
  const username = body.username.trim().toLowerCase();
  const jurisdictionCode = normalizeJurisdictionCode(
    body.jurisdictionCode || 'US',
  );
  const rows = await q(
    `insert into vita_certifications (username, certification_tier, jurisdiction_code, expires_on, verified_by)
     values ($1,$2,$3,$4,$5) returning *`,
    [username, body.certificationTier, jurisdictionCode, body.expiresOn, actor],
  );
  await audit(q, actor, 'VITA_CERTIFICATION_RECORDED', {
    username,
    certificationTier: body.certificationTier,
    jurisdictionCode,
    expiresOn: body.expiresOn,
  });
  return {certification: formatCert(rows[0])};
}

function formatCert(r) {
  return {
    id: 'VC-' + r.id,
    username: r.username,
    certificationTier: r.certification_tier,
    jurisdictionCode: r.jurisdiction_code,
    expiresOn:
      r.expires_on instanceof Date
        ? r.expires_on.toISOString().slice(0, 10)
        : r.expires_on,
    verifiedBy: r.verified_by,
    createdAt: r.created_at,
  };
}

export async function listVitaCertifications(q) {
  const rows = await q(
    'select * from vita_certifications order by created_at desc, id desc limit 100',
  );
  return rows.map(formatCert);
}

function formatReturn(r) {
  return {
    id: 'TR-' + r.id,
    caseId: r.case_id,
    jurisdictionCode: r.jurisdiction_code,
    taxYear: Number(r.tax_year),
    filingStatus: r.filing_status,
    returnData: r.return_data,
    calculation: r.calculation,
    z3CreditVerification: r.z3_credit_verification,
    rulePackageId: r.rule_package_id ? 'RP-' + r.rule_package_id : null,
    decisionEvidence: r.decision_evidence || null,
    status: r.status,
    preparedBy: r.prepared_by,
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    reviewNotes: r.review_notes,
    consentRecordedAt: r.consent_recorded_at,
    taxpayerSignatureHash: r.taxpayer_signature_hash,
    retentionTag: r.retention_tag,
    legalHold: Boolean(r.legal_hold),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function createVitaReturn(q, body, staff) {
  const cert = await checkActiveVitaCert(q, staff.username, 'basic');
  if (!cert.allowed) {
    await audit(q, 'staff:' + staff.username, 'VITA_CERT_REFUSED', {
      action: 'create_return',
      reason: cert.reason,
    });
    return {errorStatus: 403, code: 'IRS_CERT_REQUIRED', error: cert.reason};
  }
  if (
    !body ||
    typeof body.caseId !== 'string' ||
    !isStorableText(body.caseId) ||
    !body.caseId.trim()
  ) {
    return {errorStatus: 422, error: 'caseId is required.'};
  }
  if (
    body.taxYear === undefined ||
    body.taxYear === null ||
    body.taxYear === ''
  ) {
    return {errorStatus: 422, error: 'taxYear is required.'};
  }
  const taxYear = Number(body.taxYear);
  if (!Number.isInteger(taxYear) || taxYear < 2024 || taxYear > 2030) {
    return {errorStatus: 422, error: 'taxYear must be between 2024 and 2030.'};
  }
  if (!VITA_FILING_STATUSES.includes(body.filingStatus)) {
    return {
      errorStatus: 422,
      error: `filingStatus must be one of: ${VITA_FILING_STATUSES.join(', ')}.`,
    };
  }
  if (
    typeof body.jurisdictionCode !== 'string' ||
    !body.jurisdictionCode.trim()
  ) {
    return {
      errorStatus: 422,
      error:
        'Choose a jurisdiction for this return. No jurisdiction is assumed.',
    };
  }
  const jurisdictionCode = normalizeJurisdictionCode(body.jurisdictionCode);
  if (!JURISDICTION_PACKAGES[jurisdictionCode]) {
    return {
      errorStatus: 422,
      error:
        'jurisdictionCode must identify a supported jurisdiction. No federal fallback is applied.',
    };
  }
  const returnData =
    body.returnData &&
    typeof body.returnData === 'object' &&
    !Array.isArray(body.returnData)
      ? body.returnData
      : {};
  const inputCheck = buildTaxFacts({
    tax_year: taxYear,
    filing_status: body.filingStatus,
    return_data: returnData,
  });
  if (inputCheck.errors.length) {
    return {
      errorStatus: 422,
      error: 'Fix the tax inputs before saving.',
      details: inputCheck.errors,
    };
  }
  if (typeof q.tx !== 'function') {
    throw new TypeError('Creating a VITA return requires transaction support.');
  }
  const results = await q.tx([
    [
      `select pg_advisory_xact_lock(
         hashtextextended(
           coalesce(current_setting('app.agency_key', true), '') || ':vita:' || $1::text,
           0
         )
       )`,
      [taxYear],
    ],
    [
      `with inserted as (
         insert into vita_returns
           (case_id, jurisdiction_code, tax_year, filing_status, return_data, prepared_by, retention_tag)
         select $1, $2, $3, $4, $5::jsonb, $6, $7
          where not exists (
            select 1 from vita_filing_season_closures where tax_year = $3
          )
         returning *
       ),
       audit_event as (
         insert into audit_log (actor, action, detail)
         select 'staff:' || $6, 'VITA_RETURN_CREATED',
                jsonb_build_object(
                  'taxYear', tax_year,
                  'jurisdictionCode', jurisdiction_code,
                  'fieldsProvided', $8::jsonb,
                  'retentionTag', $7
                )
           from inserted
         returning id
       )
       select inserted.*
         from inserted
         cross join (select count(*) from audit_event) audit_written`,
      [
        body.caseId.trim(),
        jurisdictionCode,
        taxYear,
        body.filingStatus,
        JSON.stringify(returnData),
        staff.username,
        VITA_RETENTION_TAG,
        JSON.stringify(Object.keys(returnData)),
      ],
    ],
  ]);
  const row = results[1][0];
  if (!row) {
    const closed = await q(
      'select 1 from vita_filing_season_closures where tax_year = $1',
      [taxYear],
    );
    if (closed.length) {
      return {
        errorStatus: 409,
        code: 'VITA_SEASON_CLOSED',
        error:
          'This VITA filing season is closed and no new return data can be recorded.',
      };
    }
    throw new Error(
      'VITA return insert returned no row without a closed filing season.',
    );
  }
  return {taxReturn: formatReturn(row)};
}

export async function listVitaReturns(q, caseId) {
  const rows = caseId
    ? await q(
        'select * from vita_returns where case_id = $1 order by id desc limit 50',
        [caseId],
      )
    : await q('select * from vita_returns order by id desc limit 50');
  return rows.map(formatReturn);
}

function parseReturnId(raw) {
  const m = /^(?:TR-)?(\d{1,9})$/.exec(String(raw || ''));
  return m ? Number(m[1]) : null;
}

export async function calculateVitaReturn(q, idRaw, staff, solver = runZ3) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};
  const cert = await checkActiveVitaCert(q, staff.username, 'basic');
  if (!cert.allowed)
    return {errorStatus: 403, code: 'IRS_CERT_REQUIRED', error: cert.reason};

  const found = await q('select * from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const row = found[0];
  if (['queued_efile', 'transmitted', 'accepted'].includes(row.status)) {
    return {
      errorStatus: 409,
      code: 'RETURN_LOCKED_FOR_EFILE',
      error: 'Return is locked for e-file.',
    };
  }

  const inputCheck = buildTaxFacts(row);
  if (inputCheck.errors.length) {
    return {
      errorStatus: 422,
      error: 'Fix the tax inputs before calculating.',
      details: inputCheck.errors,
    };
  }

  const effectiveOn = `${row.tax_year}-12-31`;
  const decision = await evaluatePolicyDecision(
    q,
    {
      family: 'tax_calculation',
      programCode: 'VITA',
      jurisdictionCode: row.jurisdiction_code,
      effectiveOn,
      facts: inputCheck.facts,
      projectDeclaredFacts: true,
    },
    solver,
  );

  if (decision.status !== 'resolved') {
    await audit(
      q,
      'staff:' + staff.username,
      'VITA_RETURN_CALCULATION_UNRESOLVED',
      {
        taxYear: row.tax_year,
        jurisdictionCode: row.jurisdiction_code,
        reasonCode: decision.reasonCode,
      },
    );
    return {
      errorStatus: 409,
      code: decision.reasonCode,
      error: decision.reason,
      decisionEvidence: decision,
    };
  }

  const rulePackageNumericId = Number(
    String(decision.package.id).replace(/^RP-/, ''),
  );
  const calc = {
    taxYear: Number(row.tax_year),
    filingStatus: row.filing_status,
    jurisdictionCode: row.jurisdiction_code,
    effectiveOn,
    rulePackage: {
      id: decision.package.id,
      packageKey: decision.package.packageKey,
      version: decision.package.version,
      jurisdictionCode: decision.package.jurisdictionCode,
      contentDigest: decision.package.contentDigest,
      effectiveFrom: decision.package.effectiveFrom,
      effectiveTo: decision.package.effectiveTo,
      outputSchema: decision.package.outputSchema,
    },
    outputs: decision.outputs,
    citations: decision.package.sources.map(source => source.citation),
  };
  const z3Verification = {
    packageId: decision.package.id,
    packageVersion: `${decision.package.packageKey}@${decision.package.version}`,
    contentDigest: decision.package.contentDigest,
    solverVersion: decision.solver.version,
    status: decision.solver.status,
    uniqueness: decision.solver.uniqueness,
    proofVerified: decision.solver.proofVerified,
    proofDigest: decision.solver.proofDigest,
    eligibleByZ3: Boolean(
      decision.outputs.eitc_eligible ??
      Number(decision.outputs.eitc_cents ?? 0) > 0,
    ),
  };

  // Recalculation voids prior quality review & signature (IRS Pub 5101).
  const updated = (
    await q(
      `update vita_returns
     set calculation = $2::jsonb, z3_credit_verification = $3::jsonb,
         rule_package_id = $4, decision_evidence = $5::jsonb, status = 'calculated',
         reviewed_by = null, reviewed_at = null, review_notes = null,
         consent_recorded_at = null, taxpayer_signature_hash = null, updated_at = now()
     where id = $1 returning *`,
      [
        id,
        JSON.stringify(calc),
        JSON.stringify(z3Verification),
        rulePackageNumericId,
        JSON.stringify(decision),
      ],
    )
  )[0];

  await audit(q, 'staff:' + staff.username, 'VITA_RETURN_CALCULATED', {
    taxYear: row.tax_year,
    rulePackageId: decision.package.id,
    contentDigest: decision.package.contentDigest,
    z3Verified: z3Verification.proofVerified,
  });
  return {taxReturn: formatReturn(updated)};
}

export async function qualityReviewVitaReturn(q, idRaw, body, staff) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};

  // IRS Pub 5101 section 3: Quality Reviewer must hold Advanced cert or higher.
  const cert = await checkActiveVitaCert(q, staff.username, 'advanced');
  if (!cert.allowed) {
    await audit(q, 'staff:' + staff.username, 'VITA_QR_CERT_REFUSED', {
      reason: cert.reason,
    });
    return {errorStatus: 403, code: 'IRS_CERT_REQUIRED', error: cert.reason};
  }

  const found = await q('select * from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const row = found[0];
  if (row.status !== 'calculated') {
    return {
      errorStatus: 409,
      error: 'Calculate the return before quality review.',
    };
  }
  if (
    !row.rule_package_id ||
    row.decision_evidence?.solver?.proofVerified !== true
  ) {
    return {
      errorStatus: 409,
      code: 'VERIFIED_RULE_PROOF_REQUIRED',
      error:
        'Return must have a verified published rule package and Z3 proof before quality review.',
    };
  }

  // Separation of duties (IRS Pub 5101): preparer cannot quality-review their own return.
  if (row.prepared_by === staff.username) {
    await audit(q, 'staff:' + staff.username, 'VITA_SOD_VIOLATION_DENIED', {
      reason: 'quality_reviewer_equals_preparer',
    });
    return {
      errorStatus: 422,
      code: 'SEPARATION_OF_DUTIES_VIOLATION',
      error:
        'The preparer of record cannot perform the independent quality review (IRS Pub 5101).',
    };
  }

  const notes =
    typeof body?.notes === 'string' && isStorableText(body.notes)
      ? body.notes.slice(0, 500)
      : null;
  const updated = (
    await q(
      `update vita_returns
     set status = 'quality_reviewed', reviewed_by = $2, reviewed_at = now(), review_notes = $3, updated_at = now()
     where id = $1 returning *`,
      [id, staff.username, notes],
    )
  )[0];
  await audit(q, 'staff:' + staff.username, 'VITA_QUALITY_REVIEW_APPROVED', {
    preparedBy: row.prepared_by,
    reviewedBy: staff.username,
  });
  return {taxReturn: formatReturn(updated)};
}

export async function queueVitaReturnForEfile(q, idRaw, body, staff) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};
  const found = await q('select * from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const row = found[0];
  if (row.status !== 'quality_reviewed' || !row.reviewed_by) {
    return {
      errorStatus: 409,
      code: 'QUALITY_REVIEW_REQUIRED',
      error:
        'Independent quality review is required before queueing for e-file (IRS Pub 5101).',
    };
  }
  if (
    !row.rule_package_id ||
    row.decision_evidence?.solver?.proofVerified !== true
  ) {
    return {
      errorStatus: 409,
      code: 'VERIFIED_RULE_PROOF_REQUIRED',
      error:
        'Return must have a verified published rule package and Z3 proof before queueing for e-file.',
    };
  }
  if (
    body?.consentAccepted !== true ||
    typeof body?.signerName !== 'string' ||
    !body.signerName.trim()
  ) {
    return {
      errorStatus: 422,
      code: 'CONSENT_AND_SIGNATURE_REQUIRED',
      error:
        'Taxpayer IRS consent and e-signature name are required (Form 8879 / ESIGN Act).',
    };
  }
  const sigHash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        id: row.id,
        taxYear: row.tax_year,
        calculation: row.calculation,
        signerName: body.signerName.trim(),
      }),
    )
    .digest('hex');
  const updated = (
    await q(
      `update vita_returns
     set status = 'queued_efile', consent_recorded_at = now(), taxpayer_signature_hash = $2, updated_at = now()
     where id = $1 returning *`,
      [id, sigHash],
    )
  )[0];
  await audit(q, 'staff:' + staff.username, 'VITA_RETURN_QUEUED_EFILE', {
    taxYear: row.tax_year,
  });
  return {taxReturn: formatReturn(updated)};
}

function formatMefPayload(r) {
  return {
    id: 'MEF-' + r.id,
    returnId: 'TR-' + r.return_id,
    formType: r.form_type,
    jurisdictionCode: r.jurisdiction_code,
    taxYear: Number(r.tax_year),
    submissionId: r.submission_id,
    schemaVersion: r.schema_version,
    xmlPayload: r.xml_payload,
    xmlSha256: r.xml_sha256,
    validationStatus: r.validation_status,
    validationSummary: r.validation_summary,
    businessRulesVersion: r.business_rules_version,
    schemaSha256: r.schema_sha256,
    businessRulesSha256: r.business_rules_sha256,
    validationSourceUrl: r.validation_source_url,
    validationReleaseStatus: r.validation_release_status,
    productionEffectiveFrom: r.production_effective_from,
    generatedBy: r.generated_by,
    generatedAt: r.generated_at,
    retentionTag: r.retention_tag,
  };
}

function formatTransmission(r) {
  return {
    id: 'TX-' + r.id,
    returnId: 'TR-' + r.return_id,
    payloadId: r.payload_id ? 'MEF-' + r.payload_id : null,
    authority: r.authority,
    batchId: r.batch_id,
    submissionId: r.submission_id,
    transmissionStatus: r.transmission_status,
    transmittedBy: r.transmitted_by,
    transmittedAt: r.transmitted_at,
    ackStatus: r.ack_status,
    ackCode: r.ack_code,
    ackMessage: r.ack_message,
    ackReceivedAt: r.ack_received_at,
    ackRecordedBy: r.ack_recorded_by,
    retentionTag: r.retention_tag,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function parseTransmissionId(raw) {
  const m = /^(?:TX-)?(\d{1,9})$/.exec(String(raw || ''));
  return m ? Number(m[1]) : null;
}

export async function generateVitaMefXml(q, idRaw, body, staff, env = {}) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};

  const cert = await checkActiveVitaCert(q, staff.username, 'basic');
  if (!cert.allowed) {
    await audit(q, 'staff:' + staff.username, 'VITA_CERT_REFUSED', {
      action: 'generate_mef_xml',
      reason: cert.reason,
    });
    return {errorStatus: 403, code: 'IRS_CERT_REQUIRED', error: cert.reason};
  }

  const found = await q('select * from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const row = found[0];
  if (
    row.status !== 'queued_efile' ||
    !row.calculation ||
    !row.taxpayer_signature_hash
  ) {
    return {
      errorStatus: 409,
      code: 'RETURN_NOT_QUEUED_FOR_EFILE',
      error:
        'Only returns queued for e-file with taxpayer consent and signature can generate MeF XML payloads.',
    };
  }

  const b = body && typeof body === 'object' ? body : {};
  const d = row.return_data || {};
  const efin = String(b.efin ?? d.efin ?? env?.IRS_VITA_EFIN ?? '').trim();
  const softwareId = String(
    b.softwareId ?? d.softwareId ?? env?.IRS_MEF_SOFTWARE_ID ?? '',
  ).trim();

  const generated = generateMefPreviewPayloads(formatReturn(row), {
    efin,
    softwareId,
    filerName:
      typeof b.filerName === 'string' && isStorableText(b.filerName)
        ? b.filerName
        : undefined,
    primarySsn: typeof b.primarySsn === 'string' ? b.primarySsn : undefined,
  });
  if (generated.errorStatus) {
    return generated;
  }

  const saved = [];
  for (const p of generated.payloads) {
    const inserted = (
      await q(
        `insert into vita_mef_payloads
        (return_id, form_type, jurisdiction_code, tax_year, submission_id, schema_version,
         xml_payload, xml_sha256, validation_status, validation_summary, generated_by, retention_tag,
         business_rules_version, schema_sha256, business_rules_sha256, validation_source_url,
         validation_release_status, production_effective_from)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17,$18) returning *`,
        [
          id,
          p.formType,
          p.jurisdictionCode,
          p.taxYear,
          p.submissionId,
          p.schemaVersion,
          p.xmlPayload,
          p.xmlSha256,
          p.validation.validationLevel === 'preview' ? 'preview' : 'invalid',
          JSON.stringify(p.validation),
          staff.username,
          row.retention_tag,
          null,
          null,
          null,
          null,
          'not_available',
          null,
        ],
      )
    )[0];
    saved.push(formatMefPayload(inserted));
  }

  await audit(
    q,
    'staff:' + staff.username,
    'VITA_MEF_XML_GENERATED',
    redactAuditDetail({
      taxYear: row.tax_year,
      formTypes: saved.map(p => p.formType),
      schemaVersion: saved[0]?.schemaVersion || null,
      previewGenerated: true,
      validationPassed: false,
      retentionTag: row.retention_tag,
    }),
  );

  return {taxReturn: formatReturn(row), payloads: saved};
}

export async function listVitaMefPayloads(q, idRaw) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};
  const found = await q('select id from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const rows = await q(
    'select * from vita_mef_payloads where return_id = $1 order by generated_at desc, id desc limit 50',
    [id],
  );
  return {payloads: rows.map(formatMefPayload)};
}

export async function recordVitaTransmission(q, idRaw, body, staff) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};
  const found = await q('select * from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const row = found[0];
  if (!['queued_efile', 'transmitted'].includes(row.status)) {
    return {
      errorStatus: 409,
      code: 'RETURN_NOT_READY_FOR_TRANSMISSION',
      error:
        'Return must be queued for e-file or transmitted before recording an e-file transmission batch.',
    };
  }

  const b = body && typeof body === 'object' ? body : {};
  const authority =
    b.authority === undefined
      ? 'irs'
      : String(b.authority).trim().toLowerCase();
  if (!VITA_EFILE_AUTHORITIES.includes(authority)) {
    return {
      errorStatus: 422,
      error: `authority must be one of: ${VITA_EFILE_AUTHORITIES.join(', ')}.`,
    };
  }
  const batchId =
    typeof b.batchId === 'string' && isStorableText(b.batchId)
      ? b.batchId.trim()
      : '';
  if (!batchId || batchId.length > 80) {
    return {
      errorStatus: 422,
      code: 'BATCH_ID_REQUIRED',
      error: 'batchId is required (1-80 characters).',
    };
  }

  const expectedFormType =
    authority === 'irs' ? 'federal_1040' : 'state_md_502';
  const existingRows = await q(
    `select id, batch_id, ack_status
     from vita_efile_transmissions
     where return_id = $1 and authority = $2
       and (ack_status is null or ack_status = 'accepted')
     order by id desc limit 1`,
    [id, authority],
  );
  if (existingRows.length) {
    await audit(
      q,
      'staff:' + staff.username,
      'VITA_EFILE_REPEAT_TRANSMISSION_REFUSED',
      {
        authority,
        reason:
          existingRows[0].ack_status === 'accepted'
            ? 'authority_already_accepted'
            : 'pending_transmission_requires_manual_review',
        retentionTag: row.retention_tag,
      },
    );
    return {
      errorStatus: 409,
      code:
        existingRows[0].ack_status === 'accepted'
          ? 'AUTHORITY_ALREADY_ACCEPTED'
          : 'TRANSMISSION_OUTCOME_UNRESOLVED',
      error:
        existingRows[0].ack_status === 'accepted'
          ? 'This authority already accepted a transmission. Review the recorded acknowledgement before taking another action.'
          : 'A transmission for this authority has no recorded acknowledgement. Review its status before starting another transmission.',
    };
  }

  const requestedSubId =
    typeof b.submissionId === 'string' && isStorableText(b.submissionId)
      ? b.submissionId.trim()
      : null;
  const payloadRows = requestedSubId
    ? await q(
        `select * from vita_mef_payloads
       where return_id = $1 and form_type = $2 and submission_id = $3
         and validation_status = 'filing_ready'
         and validation_release_status = 'production'
         and production_effective_from <= current_date
       order by id desc limit 1`,
        [id, expectedFormType, requestedSubId],
      )
    : await q(
        `select * from vita_mef_payloads
       where return_id = $1 and form_type = $2
         and validation_status = 'filing_ready'
         and validation_release_status = 'production'
         and production_effective_from <= current_date
       order by generated_at desc, id desc limit 1`,
        [id, expectedFormType],
      );
  if (!payloadRows.length) {
    return {
      errorStatus: 409,
      code: 'MEF_FILING_READY_VALIDATION_REQUIRED',
      error: `A ${expectedFormType} payload validated against a production-eligible authority schema and business-rule package is required before recording a ${authority} transmission. Preview XML is not filing-ready.`,
    };
  }
  const payload = payloadRows[0];

  let txRow;
  try {
    [txRow] = await q(
      `insert into vita_efile_transmissions
        (return_id, payload_id, authority, batch_id, submission_id, transmission_status, transmitted_by, retention_tag)
       values ($1,$2,$3,$4,$5,'transmitted',$6,$7) returning *`,
      [
        id,
        payload.id,
        authority,
        batchId,
        payload.submission_id,
        staff.username,
        row.retention_tag,
      ],
    );
  } catch (error) {
    if (error?.code !== '23505') throw error;
    await audit(
      q,
      'staff:' + staff.username,
      'VITA_EFILE_REPEAT_TRANSMISSION_REFUSED',
      {
        authority,
        reason: 'concurrent_transmission_requires_manual_review',
        retentionTag: row.retention_tag,
      },
    );
    return {
      errorStatus: 409,
      code: 'TRANSMISSION_OUTCOME_UNRESOLVED',
      error:
        'A transmission was recorded concurrently. Review its status before starting another transmission.',
    };
  }

  let updatedReturn = row;
  if (row.status === 'queued_efile') {
    updatedReturn = (
      await q(
        "update vita_returns set status = 'transmitted', updated_at = now() where id = $1 returning *",
        [id],
      )
    )[0];
  }

  await audit(
    q,
    'staff:' + staff.username,
    'VITA_EFILE_TRANSMITTED',
    redactAuditDetail({
      taxYear: row.tax_year,
      authority,
    }),
  );

  return {
    taxReturn: formatReturn(updatedReturn),
    transmission: formatTransmission(txRow),
  };
}

export async function listVitaTransmissions(q, idRaw) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};
  const found = await q('select id from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const rows = await q(
    'select * from vita_efile_transmissions where return_id = $1 order by created_at desc, id desc limit 50',
    [id],
  );
  return {transmissions: rows.map(formatTransmission)};
}

export async function recordVitaAcknowledgement(q, idRaw, body, staff) {
  const id = parseReturnId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid return id.'};
  const found = await q('select * from vita_returns where id = $1', [id]);
  if (!found.length) return {errorStatus: 404, error: 'Tax return not found.'};
  const row = found[0];

  const b = body && typeof body === 'object' ? body : {};
  const ackStatus =
    typeof b.ackStatus === 'string' ? b.ackStatus.trim().toLowerCase() : '';
  if (!VITA_ACK_STATUSES.includes(ackStatus)) {
    return {
      errorStatus: 422,
      error: `ackStatus must be one of: ${VITA_ACK_STATUSES.join(', ')}.`,
    };
  }
  const ackCode =
    typeof b.ackCode === 'string' && isStorableText(b.ackCode)
      ? b.ackCode.trim().slice(0, 60)
      : null;
  const ackMessage =
    typeof b.ackMessage === 'string' && isStorableText(b.ackMessage)
      ? b.ackMessage.trim().slice(0, 500)
      : null;
  if (ackStatus === 'rejected' && !ackCode && !ackMessage) {
    return {
      errorStatus: 422,
      code: 'ACK_REJECT_DETAIL_REQUIRED',
      error:
        'A rejection acknowledgement requires an IRS/state reject code (ackCode) or explanation (ackMessage).',
    };
  }

  let ackReceivedAt = new Date().toISOString();
  if (
    b.ackReceivedAt !== undefined &&
    b.ackReceivedAt !== null &&
    b.ackReceivedAt !== ''
  ) {
    const parsed = Date.parse(String(b.ackReceivedAt));
    if (!Number.isFinite(parsed)) {
      return {
        errorStatus: 422,
        error: 'ackReceivedAt must be a valid ISO-8601 date or timestamp.',
      };
    }
    ackReceivedAt = new Date(parsed).toISOString();
  }

  let targetRows = [];
  if (
    b.transmissionId !== undefined &&
    b.transmissionId !== null &&
    b.transmissionId !== ''
  ) {
    const txId = parseTransmissionId(b.transmissionId);
    if (!txId) return {errorStatus: 422, error: 'Invalid transmissionId.'};
    targetRows = await q(
      'select * from vita_efile_transmissions where id = $1 and return_id = $2',
      [txId, id],
    );
  } else if (typeof b.submissionId === 'string' && b.submissionId.trim()) {
    targetRows = await q(
      'select * from vita_efile_transmissions where return_id = $1 and submission_id = $2 order by id desc limit 1',
      [id, b.submissionId.trim()],
    );
  } else if (
    typeof b.authority === 'string' &&
    VITA_EFILE_AUTHORITIES.includes(b.authority.trim().toLowerCase())
  ) {
    targetRows = await q(
      'select * from vita_efile_transmissions where return_id = $1 and authority = $2 order by id desc limit 1',
      [id, b.authority.trim().toLowerCase()],
    );
  } else {
    targetRows = await q(
      'select * from vita_efile_transmissions where return_id = $1 order by id desc limit 1',
      [id],
    );
  }

  if (!targetRows.length) {
    return {
      errorStatus: 404,
      code: 'TRANSMISSION_NOT_FOUND',
      error:
        'No matching e-file transmission found for this return. Record a transmission batch first.',
    };
  }
  const target = targetRows[0];
  if (target.ack_status) {
    await audit(
      q,
      'staff:' + staff.username,
      'VITA_EFILE_REPEAT_ACKNOWLEDGEMENT_REFUSED',
      {
        authority: target.authority,
        existingAckStatus: target.ack_status,
        reason: 'acknowledgement_already_recorded',
        retentionTag: row.retention_tag,
      },
    );
    return {
      errorStatus: 409,
      code: 'ACKNOWLEDGEMENT_ALREADY_RECORDED',
      error:
        'An acknowledgement is already recorded for this transmission. Review it before making any correction.',
    };
  }

  const updatedTx = (
    await q(
      `update vita_efile_transmissions
     set transmission_status = $2, ack_status = $2, ack_code = $3, ack_message = $4,
         ack_received_at = $5::timestamptz, ack_recorded_by = $6, updated_at = now()
     where id = $1 and ack_status is null returning *`,
      [
        target.id,
        ackStatus,
        ackCode,
        ackMessage,
        ackReceivedAt,
        staff.username,
      ],
    )
  )[0];
  if (!updatedTx) {
    await audit(
      q,
      'staff:' + staff.username,
      'VITA_EFILE_REPEAT_ACKNOWLEDGEMENT_REFUSED',
      {
        authority: target.authority,
        reason: 'acknowledgement_recorded_concurrently',
        retentionTag: row.retention_tag,
      },
    );
    return {
      errorStatus: 409,
      code: 'ACKNOWLEDGEMENT_ALREADY_RECORDED',
      error:
        'An acknowledgement was recorded concurrently. Review the transmission before making any correction.',
    };
  }

  // Determine overall return status from the latest transmission per authority.
  const allTx = await q(
    'select authority, transmission_status from vita_efile_transmissions where return_id = $1 order by id desc',
    [id],
  );
  const latestByAuthority = new Map();
  for (const t of allTx) {
    if (!latestByAuthority.has(t.authority))
      latestByAuthority.set(t.authority, t.transmission_status);
  }
  const statuses = Array.from(latestByAuthority.values());
  let nextReturnStatus = 'transmitted';
  if (statuses.includes('rejected')) {
    nextReturnStatus = 'rejected';
  } else if (
    latestByAuthority.get('irs') === 'accepted' &&
    statuses.every(s => s === 'accepted')
  ) {
    nextReturnStatus = 'accepted';
  }

  const updatedReturn = (
    await q(
      'update vita_returns set status = $2, updated_at = now() where id = $1 returning *',
      [id, nextReturnStatus],
    )
  )[0];

  await audit(
    q,
    'staff:' + staff.username,
    'VITA_EFILE_ACKNOWLEDGED',
    redactAuditDetail({
      taxYear: row.tax_year,
      authority: updatedTx.authority,
      ackStatus,
      returnStatus: nextReturnStatus,
    }),
  );

  return {
    taxReturn: formatReturn(updatedReturn),
    transmission: formatTransmission(updatedTx),
  };
}
