// Two-way referrals connecting public-benefits households with VITA free tax preparation
// and VITA clients with public-benefits enrollment.
//
// Enforces IRS IRC § 7216 / Treas. Reg. § 301.7216-3 protection in both application logic
// and database constraints: tax return details are never disclosed on a VITA-to-benefits
// referral unless explicit written taxpayer consent is recorded.
import {audit} from './audit-log.js';
import {isStorableText} from './rules.js';

const CASE_ID = /^[A-Za-z0-9-]{3,64}$/;
const DIRECTIONS = new Set(['benefits_to_vita', 'vita_to_benefits']);
const STATUSES = new Set([
  'requested',
  'contacted',
  'completed',
  'declined',
  'cancelled',
]);
const PROGRAM_CODE = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;
const IRC_7216_AUTHORITY = 'IRC 7216 / Treas. Reg. 301.7216-3';

export const CASE_REFERRALS_SCHEMA = [
  `create table if not exists case_referrals (
     id serial primary key,
     agency_key text not null default nullif(current_setting('app.agency_key', true), '')
       references agency_tenants(agency_key) on delete restrict,
     case_id text not null,
     direction text not null check (direction in ('benefits_to_vita', 'vita_to_benefits')),
     status text not null default 'requested'
       check (status in ('requested', 'contacted', 'completed', 'declined', 'cancelled')),
     target_programs text[] not null default '{}',
     source_vita_return_id int references vita_returns(id) on delete set null,
     tax_data_shared boolean not null default false,
     tax_consent_recorded_at timestamptz,
     tax_consent_signed_by text,
     tax_consent_authority text,
     contact_note text,
     status_note text,
     created_by text not null,
     created_at timestamptz not null default now(),
     updated_by text,
     updated_at timestamptz not null default now(),
     check (
       not tax_data_shared
       or (
         direction = 'vita_to_benefits'
         and tax_consent_recorded_at is not null
         and tax_consent_signed_by is not null
         and char_length(trim(tax_consent_signed_by)) > 0
       )
     )
   )`,
  'create index if not exists case_referrals_case_created on case_referrals (case_id, created_at desc, id desc)',
  'create index if not exists case_referrals_direction_status on case_referrals (direction, status, created_at desc)',
  'alter table case_referrals enable row level security',
  'alter table case_referrals force row level security',
  'drop policy if exists case_referrals_agency_isolation on case_referrals',
  `create policy case_referrals_agency_isolation on case_referrals
     using (agency_key = nullif(current_setting('app.agency_key', true), ''))
     with check (agency_key = nullif(current_setting('app.agency_key', true), ''))`,
  'grant select, insert, update, delete on case_referrals to agency_tenant_runtime',
  'grant usage, select on sequence case_referrals_id_seq to agency_tenant_runtime',
];

const json = (status, body) => ({status, body});

function cleanOptionalNote(raw, maxLen = 300) {
  if (raw === undefined || raw === null || raw === '')
    return {ok: true, value: null};
  if (typeof raw !== 'string')
    return {ok: false, error: 'Notes must be plain text.'};
  const trimmed = raw.trim();
  if (!trimmed) return {ok: true, value: null};
  if (!isStorableText(trimmed) || trimmed.length > maxLen) {
    return {
      ok: false,
      error: `Notes must be plain text up to ${maxLen} characters.`,
    };
  }
  return {ok: true, value: trimmed};
}

function normalizeTargetPrograms(raw) {
  if (!Array.isArray(raw))
    return {ok: false, error: 'Select at least one benefit program.'};
  const normalized = [];
  for (const item of raw) {
    const code = String(item || '')
      .trim()
      .toUpperCase();
    if (!PROGRAM_CODE.test(code)) {
      return {ok: false, error: `Invalid program code: ${String(item || '')}`};
    }
    if (!normalized.includes(code)) normalized.push(code);
  }
  if (!normalized.length) {
    return {ok: false, error: 'Select at least one benefit program.'};
  }
  if (normalized.length > 20) {
    return {ok: false, error: 'Select at most 20 programs per referral.'};
  }
  return {ok: true, value: normalized};
}

function serializeReferral(row) {
  return {
    id: Number(row.id),
    caseId: row.case_id,
    direction: row.direction,
    status: row.status,
    targetPrograms: Array.isArray(row.target_programs)
      ? row.target_programs
      : [],
    sourceVitaReturnId:
      row.source_vita_return_id === null ||
      row.source_vita_return_id === undefined
        ? null
        : Number(row.source_vita_return_id),
    taxDataShared: Boolean(row.tax_data_shared),
    taxConsentRecordedAt: row.tax_consent_recorded_at || null,
    taxConsentSignedBy: row.tax_consent_signed_by || null,
    taxConsentAuthority: row.tax_consent_authority || null,
    contactNote: row.contact_note || null,
    statusNote: row.status_note || null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedBy: row.updated_by || null,
    updatedAt: row.updated_at,
  };
}

export async function listCaseReferrals(q, caseId) {
  if (!CASE_ID.test(caseId)) {
    return {
      errorStatus: 422,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    };
  }
  const rows = await q(
    `select id, case_id, direction, status, target_programs, source_vita_return_id,
            tax_data_shared, tax_consent_recorded_at, tax_consent_signed_by, tax_consent_authority,
            contact_note, status_note, created_by, created_at, updated_by, updated_at
     from case_referrals
     where case_id = $1
     order by created_at desc, id desc
     limit 100`,
    [caseId],
  );
  return {referrals: rows.map(serializeReferral)};
}

export async function listAgencyReferrals(q, filters = {}) {
  const clauses = [];
  const params = [];
  if (filters.direction && DIRECTIONS.has(filters.direction)) {
    params.push(filters.direction);
    clauses.push(`direction = $${params.length}`);
  }
  if (filters.status && STATUSES.has(filters.status)) {
    params.push(filters.status);
    clauses.push(`status = $${params.length}`);
  }
  if (filters.caseId && CASE_ID.test(filters.caseId)) {
    params.push(filters.caseId);
    clauses.push(`case_id = $${params.length}`);
  }
  const where = clauses.length ? `where ${clauses.join(' and ')}` : '';
  const rows = await q(
    `select id, case_id, direction, status, target_programs, source_vita_return_id,
            tax_data_shared, tax_consent_recorded_at, tax_consent_signed_by, tax_consent_authority,
            contact_note, status_note, created_by, created_at, updated_by, updated_at
     from case_referrals
     ${where}
     order by created_at desc, id desc
     limit 200`,
    params,
  );
  return {referrals: rows.map(serializeReferral)};
}

export async function createBenefitsToVitaReferral(q, caseId, body, actor) {
  if (!CASE_ID.test(caseId)) {
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  }
  const noteCheck = cleanOptionalNote(body?.contactNote);
  if (!noteCheck.ok) {
    return json(422, {success: false, error: noteCheck.error});
  }
  const rows = await q(
    `insert into case_referrals
       (case_id, direction, status, target_programs, tax_data_shared, contact_note, created_by, updated_by)
     values ($1, 'benefits_to_vita', 'requested', $2, false, $3, $4, $4)
     returning id, case_id, direction, status, target_programs, source_vita_return_id,
               tax_data_shared, tax_consent_recorded_at, tax_consent_signed_by, tax_consent_authority,
               contact_note, status_note, created_by, created_at, updated_by, updated_at`,
    [caseId, ['VITA'], noteCheck.value, actor],
  );
  const referral = serializeReferral(rows[0]);
  await audit(q, actor, 'CASE_REFERRAL_CREATED', {
    referralId: referral.id,
    caseId,
    direction: 'benefits_to_vita',
    taxDataShared: false,
  });
  return json(201, {success: true, referral});
}

export async function createVitaToBenefitsReferral(q, body, staff) {
  const caseId = typeof body?.caseId === 'string' ? body.caseId.trim() : '';
  if (!CASE_ID.test(caseId)) {
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  }
  const programsCheck = normalizeTargetPrograms(body?.targetPrograms);
  if (!programsCheck.ok) {
    return json(422, {success: false, error: programsCheck.error});
  }
  const noteCheck = cleanOptionalNote(body?.contactNote);
  if (!noteCheck.ok) {
    return json(422, {success: false, error: noteCheck.error});
  }

  let sourceVitaReturnId = null;
  if (
    body?.sourceVitaReturnId !== undefined &&
    body?.sourceVitaReturnId !== null &&
    body?.sourceVitaReturnId !== ''
  ) {
    const parsedId = Number(body.sourceVitaReturnId);
    if (!Number.isInteger(parsedId) || parsedId < 1) {
      return json(422, {success: false, error: 'Invalid VITA return id.'});
    }
    const existing = await q(
      'select id from vita_returns where id = $1 and case_id = $2',
      [parsedId, caseId],
    );
    if (!existing.length) {
      return json(404, {
        success: false,
        error: 'The selected VITA return was not found for this case.',
      });
    }
    sourceVitaReturnId = parsedId;
  }

  const wantsTaxSharing = Boolean(
    body?.includeTaxSummary === true || body?.taxDataShared === true,
  );
  let taxConsentRecordedAt = null;
  let taxConsentSignedBy = null;
  let taxConsentAuthority = null;

  if (wantsTaxSharing) {
    const signer =
      typeof body?.taxConsentSignedBy === 'string'
        ? body.taxConsentSignedBy.trim()
        : '';
    if (
      body?.taxConsentRecorded !== true ||
      !signer ||
      !isStorableText(signer) ||
      signer.length > 120
    ) {
      return json(422, {
        success: false,
        code: 'IRC_7216_CONSENT_REQUIRED',
        error:
          'Tax return details cannot be shared with benefit programs without valid written taxpayer consent under IRC section 7216. Either record signed taxpayer consent first, or send a warm handoff without tax details.',
      });
    }
    taxConsentRecordedAt = new Date().toISOString();
    taxConsentSignedBy = signer;
    taxConsentAuthority = IRC_7216_AUTHORITY;
  }

  const actor = 'staff:' + staff.username;
  const rows = await q(
    `insert into case_referrals
       (case_id, direction, status, target_programs, source_vita_return_id,
        tax_data_shared, tax_consent_recorded_at, tax_consent_signed_by, tax_consent_authority,
        contact_note, created_by, updated_by)
     values ($1, 'vita_to_benefits', 'requested', $2, $3, $4, $5, $6, $7, $8, $9, $9)
     returning id, case_id, direction, status, target_programs, source_vita_return_id,
               tax_data_shared, tax_consent_recorded_at, tax_consent_signed_by, tax_consent_authority,
               contact_note, status_note, created_by, created_at, updated_by, updated_at`,
    [
      caseId,
      programsCheck.value,
      sourceVitaReturnId,
      wantsTaxSharing,
      taxConsentRecordedAt,
      taxConsentSignedBy,
      taxConsentAuthority,
      noteCheck.value,
      actor,
    ],
  );
  const referral = serializeReferral(rows[0]);
  await audit(q, actor, 'CASE_REFERRAL_CREATED', {
    referralId: referral.id,
    caseId,
    direction: 'vita_to_benefits',
    targetPrograms: programsCheck.value,
    taxDataShared: wantsTaxSharing,
  });
  return json(201, {success: true, referral});
}

export async function updateReferralStatus(
  q,
  referralIdRaw,
  body,
  actor,
  options = {},
) {
  const referralId = Number(referralIdRaw);
  if (!Number.isInteger(referralId) || referralId < 1) {
    return json(422, {success: false, error: 'Invalid referral id.'});
  }
  const nextStatus =
    typeof body?.status === 'string' ? body.status.trim().toLowerCase() : '';
  if (!STATUSES.has(nextStatus)) {
    return json(422, {
      success: false,
      error:
        'Status must be requested, contacted, completed, declined, or cancelled.',
    });
  }
  if (options.personCaseId && nextStatus !== 'cancelled') {
    return json(403, {
      success: false,
      error:
        'You can cancel a pending referral here. Agency staff record other updates.',
    });
  }
  const noteCheck = cleanOptionalNote(body?.statusNote);
  if (!noteCheck.ok) {
    return json(422, {success: false, error: noteCheck.error});
  }

  const existing = await q(
    `select id, case_id, direction, status
     from case_referrals
     where id = $1${options.personCaseId ? ' and case_id = $2' : ''}`,
    options.personCaseId ? [referralId, options.personCaseId] : [referralId],
  );
  if (!existing.length) {
    return json(404, {success: false, error: 'Referral not found.'});
  }
  if (
    options.personCaseId &&
    !['requested', 'contacted'].includes(existing[0].status)
  ) {
    return json(409, {
      success: false,
      error: 'Only open referrals can be cancelled.',
    });
  }

  const rows = await q(
    `update case_referrals
     set status = $2,
         status_note = coalesce($3, status_note),
         updated_by = $4,
         updated_at = now()
     where id = $1
     returning id, case_id, direction, status, target_programs, source_vita_return_id,
               tax_data_shared, tax_consent_recorded_at, tax_consent_signed_by, tax_consent_authority,
               contact_note, status_note, created_by, created_at, updated_by, updated_at`,
    [referralId, nextStatus, noteCheck.value, actor],
  );
  const referral = serializeReferral(rows[0]);
  await audit(q, actor, 'CASE_REFERRAL_UPDATED', {
    referralId: referral.id,
    caseId: referral.caseId,
    status: nextStatus,
  });
  return json(200, {success: true, referral});
}
