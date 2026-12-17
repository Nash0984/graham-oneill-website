import crypto from 'node:crypto';
import {isStorableText, PROGRAMS} from './rules.js';

const CASE_ID = /^[A-Za-z0-9-]{3,64}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SUBJECT_LENGTH = 998;
const MAX_BODY_BYTES = 100_000;

export const CASE_CORRESPONDENCE_SCHEMA = [
  `create table if not exists case_program_status (
     case_id text not null references tracked_cases(case_id) on delete cascade,
     program text not null check (program in ('snap','medicaid')),
     status text not null check (status in ('active','closed','not_enrolled')),
     closed_at date,
     updated_at timestamptz not null default now(),
     updated_by text not null,
     primary key (case_id, program),
     check ((status = 'closed' and closed_at is not null) or (status <> 'closed' and closed_at is null))
   )`,
  `create table if not exists case_correspondence (
     id serial primary key,
     case_id text not null references tracked_cases(case_id) on delete cascade,
     provider text not null check (provider = 'telnyx'),
     provider_message_id text not null,
     provider_event_id text not null,
     received_at timestamptz not null,
     content_ciphertext bytea not null,
     content_nonce bytea not null,
     content_auth_tag bytea not null,
     encryption_key_version smallint not null default 1 check (encryption_key_version = 1),
     programs text[] not null default '{}',
     review_status text not null default 'unreviewed' check (review_status in ('unreviewed','reviewed')),
     reviewed_at timestamptz,
     reviewed_by text,
     created_at timestamptz not null default now(),
     unique (provider, provider_message_id),
     unique (provider, provider_event_id),
     check (programs <@ array['snap','medicaid']::text[]),
     check ((review_status = 'reviewed' and reviewed_at is not null and reviewed_by is not null)
         or (review_status = 'unreviewed' and reviewed_at is null and reviewed_by is null))
   )`,
  `create index if not exists case_correspondence_case_time
     on case_correspondence (case_id, received_at desc, id desc)`,
  `create index if not exists case_correspondence_programs
     on case_correspondence using gin (programs)`,
];

const json = (status, body) => ({status, body});
const plain = (value, maxLength) =>
  typeof value === 'string' &&
  isStorableText(value) &&
  Array.from(value).length <= maxLength;
const actor = staff => `staff:${staff.username}`;
const contentAAD = ({
  caseId,
  provider,
  providerMessageId,
  providerEventId,
  version = 1,
}) =>
  Buffer.from(
    JSON.stringify({
      caseId,
      provider,
      providerMessageId,
      providerEventId,
      version,
    }),
  );

function encryptionKey(env) {
  const encoded = env.CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1;
  if (typeof encoded !== 'string') return null;
  if (/^[A-Fa-f0-9]{64}$/.test(encoded)) return Buffer.from(encoded, 'hex');
  if (
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      encoded,
    )
  )
    return null;
  const key = Buffer.from(encoded, 'base64');
  return key.length === 32 && key.toString('base64') === encoded ? key : null;
}

function encryptContent(value, env, context) {
  const key = encryptionKey(env);
  if (!key) return null;
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(contentAAD(context));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ]);
  return {ciphertext, nonce, authTag: cipher.getAuthTag()};
}

function decryptContent(row, env) {
  const key = encryptionKey(env);
  if (!key || row.encryption_key_version !== 1)
    throw new Error('Correspondence encryption is not available.');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(row.content_nonce),
  );
  decipher.setAAD(
    contentAAD({
      caseId: row.case_id,
      provider: row.provider,
      providerMessageId: row.provider_message_id,
      providerEventId: row.provider_event_id,
      version: row.encryption_key_version,
    }),
  );
  decipher.setAuthTag(Buffer.from(row.content_auth_tag));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(row.content_ciphertext)),
    decipher.final(),
  ]).toString('utf8');
  const value = JSON.parse(plaintext);
  if (
    typeof value.senderEmail !== 'string' ||
    typeof value.subject !== 'string' ||
    typeof value.textBody !== 'string'
  ) {
    throw new Error('Correspondence content is not readable.');
  }
  return value;
}

function validDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function dateText(value) {
  if (value instanceof Date)
    return Number.isNaN(value.getTime())
      ? ''
      : value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.slice(0, 10) : '';
}

function validCase(caseId) {
  return typeof caseId === 'string' && CASE_ID.test(caseId);
}

function normalizePrograms(value) {
  if (
    !Array.isArray(value) ||
    value.length < 1 ||
    value.length > PROGRAMS.length
  )
    return null;
  if (!value.every(program => PROGRAMS.includes(program))) return null;
  return [...new Set(value)].sort();
}

function dateFromParts(year, month, day) {
  const date = new Date(Date.UTC(year, month, day));
  return date.toISOString().slice(0, 10);
}

function retentionReviewAfter(message, statuses) {
  if (!message.programs?.length) return null;
  const receivedAt = new Date(message.received_at);
  if (Number.isNaN(receivedAt.getTime())) return null;
  const dates = [];
  for (const program of message.programs) {
    const status = statuses.get(program);
    if (program === 'snap') {
      // 7 CFR 272.1(f): retain through the month three years after the month of origin.
      dates.push(
        dateFromParts(
          receivedAt.getUTCFullYear() + 3,
          receivedAt.getUTCMonth() + 1,
          1,
        ),
      );
      continue;
    }
    if (program === 'medicaid') {
      if (!status || status.status === 'active') return null;
      if (status.status === 'not_enrolled') return null;
      const closedAt = dateText(status.closed_at);
      if (!validDate(closedAt)) return null;
      const [year, month, day] = closedAt.split('-').map(Number);
      // 42 CFR 431.17(c)(1): retain while the case is active and for at least three years after closure.
      const anniversary = new Date(Date.UTC(year + 3, month - 1, day));
      if (anniversary.getUTCMonth() !== month - 1) anniversary.setUTCDate(0);
      dates.push(
        dateFromParts(
          anniversary.getUTCFullYear(),
          anniversary.getUTCMonth(),
          anniversary.getUTCDate() + 1,
        ),
      );
    }
  }
  if (!dates.length) return null;
  return dates.sort().at(-1);
}

async function caseExists(q, caseId) {
  return (
    (await q('select 1 from tracked_cases where case_id = $1', [caseId]))
      .length > 0
  );
}

export async function getCaseProgramStatus(q, staff, caseId) {
  if (!validCase(caseId))
    return json(422, {success: false, error: 'The case number is not valid.'});
  if (!(await caseExists(q, caseId)))
    return json(404, {success: false, error: 'The case was not found.'});
  const rows = await q(
    `select program, status, closed_at, updated_at, updated_by
     from case_program_status where case_id = $1 order by program`,
    [caseId],
  );
  const byProgram = new Map(rows.map(row => [row.program, row]));
  return json(200, {
    success: true,
    statuses: PROGRAMS.filter(
      program => staff.role === 'admin' || staff.programs.includes(program),
    ).map(program => {
      const row = byProgram.get(program);
      if (!row)
        return {
          program,
          status: 'unknown',
          closedAt: null,
          updatedAt: null,
          updatedBy: null,
        };
      return {
        program,
        status: row.status,
        closedAt: row.closed_at,
        updatedAt: row.updated_at,
        updatedBy: row.updated_by,
      };
    }),
  });
}

export async function saveCaseProgramStatus(q, req, staff, caseId) {
  if (!validCase(caseId))
    return json(422, {success: false, error: 'The case number is not valid.'});
  const body = req.body;
  const program = body?.program;
  const status = body?.status;
  const closedAt = body?.closedAt ?? null;
  if (!PROGRAMS.includes(program))
    return json(422, {success: false, error: 'Choose SNAP or Medicaid.'});
  if (staff.role !== 'admin' && !staff.programs.includes(program)) {
    return json(403, {
      success: false,
      error: 'You do not have access to this program.',
    });
  }
  if (!['active', 'closed', 'not_enrolled'].includes(status)) {
    return json(422, {
      success: false,
      error: 'Choose active, closed, or not enrolled.',
    });
  }
  if (
    status === 'closed' &&
    (!validDate(closedAt) || closedAt > new Date().toISOString().slice(0, 10))
  ) {
    return json(422, {
      success: false,
      error:
        'A closed program needs a valid closure date that is not in the future.',
    });
  }
  if (status !== 'closed' && closedAt !== null) {
    return json(422, {
      success: false,
      error: 'Only a closed program can have a closure date.',
    });
  }
  if (!(await caseExists(q, caseId)))
    return json(404, {success: false, error: 'The case was not found.'});
  const rows = await q(
    `with saved as (
       insert into case_program_status (case_id, program, status, closed_at, updated_at, updated_by)
       values ($1,$2,$3,$4::date,now(),$5)
       on conflict (agency_key, case_id, program) do update set
         status = excluded.status,
         closed_at = excluded.closed_at,
         updated_at = now(),
         updated_by = excluded.updated_by
       returning program, status, closed_at, updated_at, updated_by
     ),
     audited as (
       insert into audit_log (actor, action, detail)
       select $5, 'CASE_PROGRAM_STATUS_UPDATED',
         jsonb_build_object('caseId', $1, 'program', program, 'status', status, 'closedAt', closed_at)
       from saved returning 1
     )
     select program, status, closed_at, updated_at, updated_by from saved`,
    [caseId, program, status, closedAt, actor(staff)],
  );
  const row = rows[0];
  return json(200, {
    success: true,
    status: {
      program: row.program,
      status: row.status,
      closedAt: row.closed_at,
      updatedAt: row.updated_at,
      updatedBy: row.updated_by,
    },
  });
}

export async function listCaseCorrespondence(q, staff, caseId, env = {}) {
  if (!validCase(caseId))
    return json(422, {success: false, error: 'The case number is not valid.'});
  if (!(await caseExists(q, caseId)))
    return json(404, {success: false, error: 'The case was not found.'});
  if (!encryptionKey(env))
    return json(503, {
      success: false,
      error: 'Secure correspondence access is not configured.',
    });
  const rows = await q(
    `select id, case_id, provider, provider_message_id, provider_event_id, received_at,
            content_ciphertext, content_nonce, content_auth_tag,
            encryption_key_version, programs, review_status, reviewed_at, reviewed_by
     from case_correspondence
     where case_id = $1
       and ($2::boolean or programs && $3::text[])
     order by received_at desc, id desc`,
    [caseId, staff.role === 'admin', staff.programs],
  );
  const statuses = await q(
    'select program, status, closed_at from case_program_status where case_id = $1',
    [caseId],
  );
  const statusByProgram = new Map(
    statuses.map(status => [status.program, status]),
  );
  let content;
  try {
    content = new Map(rows.map(row => [row.id, decryptContent(row, env)]));
  } catch {
    return json(503, {
      success: false,
      error: 'Secure correspondence content could not be opened.',
    });
  }
  return json(200, {
    success: true,
    messages: rows.map(row => {
      const privateContent = content.get(row.id);
      return {
        id: row.id,
        caseId: row.case_id,
        senderEmail: privateContent.senderEmail,
        receivedAt: row.received_at,
        subject: privateContent.subject,
        textBody: privateContent.textBody,
        programs: row.programs,
        reviewStatus: row.review_status,
        reviewedAt: row.reviewed_at,
        reviewedBy: row.reviewed_by,
        provider: row.provider,
        retentionReviewAfter: retentionReviewAfter(row, statusByProgram),
      };
    }),
  });
}

export async function assignCorrespondencePrograms(
  q,
  req,
  staff,
  caseId,
  correspondenceId,
) {
  if (!validCase(caseId))
    return json(422, {success: false, error: 'The case number is not valid.'});
  if (staff.role !== 'admin')
    return json(403, {
      success: false,
      error: 'Only an administrator can assign program access.',
    });
  const id = Number(correspondenceId);
  if (!Number.isSafeInteger(id) || id < 1)
    return json(400, {
      success: false,
      error: 'The message number is not valid.',
    });
  const programs = normalizePrograms(req.body?.programs);
  if (!programs)
    return json(422, {
      success: false,
      error: 'Assign the message to SNAP, Medicaid, or both.',
    });
  const rows = await q(
    `with saved as (
       update case_correspondence set programs = $3::text[]
       where case_id = $1 and id = $2
       returning id, case_id, programs, review_status
     ),
     audited as (
       insert into audit_log (actor, action, detail)
       select $4, 'CASE_CORRESPONDENCE_PROGRAMS_ASSIGNED',
         jsonb_build_object('caseId', case_id, 'correspondenceId', id, 'programs', programs)
       from saved returning 1
     )
     select id, case_id, programs, review_status from saved`,
    [caseId, id, programs, actor(staff)],
  );
  if (!rows.length)
    return json(404, {success: false, error: 'The message was not found.'});
  return json(200, {
    success: true,
    message: {
      id: rows[0].id,
      caseId: rows[0].case_id,
      programs: rows[0].programs,
      reviewStatus: rows[0].review_status,
    },
  });
}

export async function markCorrespondenceReviewed(
  q,
  staff,
  caseId,
  correspondenceId,
) {
  if (!validCase(caseId))
    return json(422, {success: false, error: 'The case number is not valid.'});
  const id = Number(correspondenceId);
  if (!Number.isSafeInteger(id) || id < 1)
    return json(400, {
      success: false,
      error: 'The message number is not valid.',
    });
  const rows = await q(
    `with marked as (
       update case_correspondence
       set review_status = 'reviewed', reviewed_at = now(), reviewed_by = $4
       where case_id = $1 and id = $2
         and review_status = 'unreviewed'
         and cardinality(programs) > 0
         and ($3::boolean or programs && $5::text[])
       returning id, case_id, programs, review_status, reviewed_at, reviewed_by
     ),
     audited as (
       insert into audit_log (actor, action, detail)
       select $4, 'CASE_CORRESPONDENCE_REVIEWED',
         jsonb_build_object('caseId', case_id, 'correspondenceId', id, 'programs', programs)
       from marked returning 1
     )
     select id, case_id, programs, review_status, reviewed_at, reviewed_by from marked`,
    [caseId, id, staff.role === 'admin', actor(staff), staff.programs],
  );
  let row = rows[0];
  if (!row) {
    const existing = await q(
      `select id, case_id, programs, review_status, reviewed_at, reviewed_by
       from case_correspondence
       where case_id = $1 and id = $2 and review_status = 'reviewed'
         and cardinality(programs) > 0
         and ($3::boolean or programs && $4::text[])`,
      [caseId, id, staff.role === 'admin', staff.programs],
    );
    if (!existing.length)
      return json(404, {
        success: false,
        error: 'The assigned message was not found.',
      });
    row = existing[0];
  }
  return json(200, {
    success: true,
    message: {
      id: row.id,
      caseId: row.case_id,
      programs: row.programs,
      reviewStatus: row.review_status,
      reviewedAt: row.reviewed_at,
      reviewedBy: row.reviewed_by,
    },
  });
}

export async function deleteCorrespondenceAfterReview(
  q,
  req,
  staff,
  caseId,
  correspondenceId,
) {
  if (!validCase(caseId))
    return json(422, {success: false, error: 'The case number is not valid.'});
  if (staff.role !== 'admin')
    return json(403, {
      success: false,
      error: 'Only an administrator can delete correspondence.',
    });
  if (req.body?.retentionScheduleReviewed !== true) {
    return json(422, {
      success: false,
      error:
        'Confirm that you checked the applicable agency retention schedule.',
    });
  }
  const id = Number(correspondenceId);
  if (!Number.isSafeInteger(id) || id < 1)
    return json(400, {
      success: false,
      error: 'The message number is not valid.',
    });
  const rows = await q(
    `with deleted as (
       delete from case_correspondence c
       where c.case_id = $1 and c.id = $2
         and c.review_status = 'reviewed'
         and cardinality(c.programs) > 0
         and not exists (
           select 1
           from unnest(c.programs) p(program)
           left join case_program_status s on s.case_id = c.case_id and s.program = p.program
           where (p.program = 'snap'
               and date_trunc('month', c.received_at)::date + interval '3 years 1 month' > current_date)
              or (p.program = 'medicaid'
               and (s.status is distinct from 'closed'
                 or s.closed_at + interval '3 years 1 day' > current_date))
         )
       returning id, case_id, programs, provider
     ),
     audited as (
       insert into audit_log (actor, action, detail)
       select $3, 'CASE_CORRESPONDENCE_DELETED',
         jsonb_build_object('caseId', case_id, 'correspondenceId', id, 'programs', programs, 'provider', provider)
       from deleted returning 1
     )
     select id from deleted`,
    [caseId, id, actor(staff)],
  );
  if (rows.length) return json(200, {success: true, deleted: true, id});
  const exists =
    (
      await q(
        'select id from case_correspondence where case_id = $1 and id = $2',
        [caseId, id],
      )
    ).length > 0;
  return exists
    ? json(409, {
        success: false,
        error:
          'This message is not yet eligible for retention review or has not been marked reviewed.',
      })
    : json(404, {success: false, error: 'The message was not found.'});
}

function bodyFromMessage(message) {
  const value = message?.text_body ?? message?.reply_text ?? message?.text;
  if (
    typeof value !== 'string' ||
    !isStorableText(value) ||
    Buffer.byteLength(value, 'utf8') > MAX_BODY_BYTES
  )
    return null;
  return value;
}

function contentUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  try {
    const url = new URL(value);
    const hostAllowed =
      url.hostname === 'api.telnyx.com' ||
      url.hostname === 'telnyx.com' ||
      url.hostname.endsWith('.telnyx.com');
    const portAllowed = !url.port || url.port === '443';
    return url.protocol === 'https:' &&
      portAllowed &&
      !url.username &&
      !url.password &&
      hostAllowed
      ? url
      : null;
  } catch {
    return null;
  }
}

async function fetchJson(fetchFn, url, apiKey) {
  try {
    const response = await fetchFn(url, {
      headers: {Authorization: `Bearer ${apiKey}`, Accept: 'application/json'},
      signal: AbortSignal.timeout(5_000),
      redirect: 'error',
    });
    if (!response.ok) return null;
    return response.json().catch(() => null);
  } catch {
    return null;
  }
}

async function fetchPlainTextUrl(url, env, fetchFn) {
  const headers =
    url.hostname === 'api.telnyx.com'
      ? {Authorization: `Bearer ${env.TELNYX_API_KEY}`}
      : {};
  let response;
  try {
    response = await fetchFn(url.toString(), {
      headers: {Accept: 'text/plain, application/json', ...headers},
      signal: AbortSignal.timeout(5_000),
      redirect: 'error',
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const contentType = (
    response.headers.get('content-type') || ''
  ).toLowerCase();
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES)
    return null;
  const text = await response.text().catch(() => '');
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) return null;
  if (contentType.includes('application/json')) {
    try {
      const jsonBody = JSON.parse(text);
      const candidate =
        jsonBody?.text_body ?? jsonBody?.data?.text_body ?? jsonBody?.data;
      return typeof candidate === 'string' && isStorableText(candidate)
        ? candidate
        : null;
    } catch {
      return null;
    }
  }
  if (contentType && !contentType.startsWith('text/plain')) return null;
  return isStorableText(text) ? text : null;
}

async function getTelnyxInboxMessage(event, env, fetchFn) {
  if (!env.TELNYX_API_KEY || !env.TELNYX_EMAIL_INBOX_ID) return null;
  const inboxId = env.TELNYX_EMAIL_INBOX_ID;
  if (typeof inboxId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(inboxId))
    return null;
  const base = `https://api.telnyx.com/v2/email_inboxes/${encodeURIComponent(inboxId)}/messages`;
  let cursor = '';
  const seenCursors = new Set();
  for (let page = 0; page < 10; page += 1) {
    const url = new URL(base);
    url.searchParams.set('page[size]', '100');
    if (cursor) url.searchParams.set('page[after]', cursor);
    const result = await fetchJson(fetchFn, url.toString(), env.TELNYX_API_KEY);
    if (!result || !Array.isArray(result.data)) return null;
    const match = result.data.find(
      message => message?.id === event.providerMessageId,
    );
    if (match) return match;
    const next =
      result.meta?.next_cursor || result.meta?.pagination?.next_cursor || '';
    if (typeof next !== 'string' || !next || seenCursors.has(next)) return null;
    seenCursors.add(next);
    cursor = next;
  }
  return null;
}

async function getPlainTextBody(event, env, fetchFn) {
  let body = bodyFromMessage(event.payload);
  if (body !== null) return body;
  const eventUrl = contentUrl(event.payload?.text_body_url);
  if (eventUrl) {
    const bodyFromUrl = await fetchPlainTextUrl(eventUrl, env, fetchFn);
    if (bodyFromUrl !== null) return bodyFromUrl;
  }
  const source = await getTelnyxInboxMessage(event, env, fetchFn);
  body = bodyFromMessage(source);
  if (body !== null) return body;
  const url = contentUrl(source?.text_body_url);
  return url ? fetchPlainTextUrl(url, env, fetchFn) : null;
}

export async function recordTelnyxInboundEmail(
  q,
  event,
  env = {},
  fetchFn = globalThis.fetch,
) {
  if (!env.TELNYX_API_KEY || !env.TELNYX_EMAIL_INBOX_ID) {
    return json(503, {
      success: false,
      error: 'Telnyx inbound email is not configured.',
    });
  }
  const sender =
    typeof event.senderEmail === 'string' ? event.senderEmail.trim() : '';
  const subject = typeof event.subject === 'string' ? event.subject.trim() : '';
  if (
    !EMAIL.test(sender) ||
    !plain(subject, MAX_SUBJECT_LENGTH) ||
    !event.providerMessageId ||
    !event.providerEventId
  ) {
    return json(400, {
      success: false,
      error: 'The inbound email event is missing required fields.',
    });
  }
  const receivedAt = event.receivedAt;
  if (
    typeof receivedAt !== 'string' ||
    Number.isNaN(new Date(receivedAt).getTime())
  ) {
    return json(400, {
      success: false,
      error: 'The inbound email event has no valid received time.',
    });
  }
  const matched = await q(
    `select p.case_id
     from case_contact_preferences p
     join tracked_cases c on c.case_id = p.case_id
     where lower(trim(p.email_address)) = lower(trim($1))
       and p.email_address is not null`,
    [sender],
  );
  if (matched.length !== 1)
    return json(200, {
      success: true,
      filed: false,
      reason: matched.length ? 'ambiguous_address' : 'no_case_match',
    });
  const caseId = matched[0].case_id;
  if (!encryptionKey(env))
    return json(503, {
      success: false,
      error: 'Secure correspondence storage is not configured.',
    });
  const textBody = await getPlainTextBody(event, env, fetchFn);
  if (textBody === null) {
    return json(503, {
      success: false,
      error: 'The inbound message body could not be retrieved as plain text.',
    });
  }
  const encrypted = encryptContent(
    {senderEmail: sender, subject, textBody},
    env,
    {
      caseId,
      provider: 'telnyx',
      providerMessageId: event.providerMessageId,
      providerEventId: event.providerEventId,
    },
  );
  if (!encrypted)
    return json(503, {
      success: false,
      error: 'Secure correspondence storage is not configured.',
    });
  const rows = await q(
    `with matched_case as (
       select min(p.case_id) as case_id
       from case_contact_preferences p
       join tracked_cases c on c.case_id = p.case_id
       where lower(trim(p.email_address)) = lower(trim($1))
         and p.email_address is not null
       having count(*) = 1
     ),
     inserted as (
       insert into case_correspondence (
         case_id, provider, provider_message_id, provider_event_id,
         received_at, content_ciphertext, content_nonce, content_auth_tag, encryption_key_version
       )
       select case_id, 'telnyx', $2, $3, $4::timestamptz, $5, $6, $7, 1
       from matched_case
       on conflict do nothing
       returning id, case_id
     ),
     audited as (
       insert into audit_log (actor, action, detail)
       select 'webhook:telnyx', 'CASE_CORRESPONDENCE_RECEIVED',
         jsonb_build_object(
           'caseId', case_id,
           'correspondenceId', id,
           'provider', 'telnyx',
           'providerEventId', $3,
           'programs', '[]'::jsonb,
           'reviewStatus', 'unreviewed'
         )
       from inserted returning 1
     )
     select id from inserted`,
    [
      sender,
      event.providerMessageId,
      event.providerEventId,
      receivedAt,
      encrypted.ciphertext,
      encrypted.nonce,
      encrypted.authTag,
    ],
  );
  return json(200, {
    success: true,
    filed: Boolean(rows.length),
    duplicate: !rows.length,
  });
}
