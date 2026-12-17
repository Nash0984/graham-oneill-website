// Plain-language client verification notices, per-case contact preferences, and outbound dispatch.
//
// Privacy and confidentiality rules:
// - Contact details are stored per case for agency staff only; partner routes never read them.
// - SMS text is strictly generic and never contains program names, benefit details, medical info, or case IDs.
// - Audit entries record only metadata (noticeId, caseId, channel, provider, status, providerMessageId) — never PII.
import {audit} from './audit-log.js';
import {monthResult, visibleRecords} from './monthly-results.js';
import {isStorableText, PROGRAMS} from './rules.js';
import {
  providerReadiness,
  sendEmailTelnyx,
  sendMailLob,
  sendSmsTelnyx,
} from './notice-delivery.js';
import {suppressSmsAfterProviderOptOut} from './notice-webhooks.js';

export const NOTICES_SCHEMA = [
  `create table if not exists case_contact_preferences (
     case_id text primary key,
     sms_enabled boolean not null default false,
     sms_phone text,
     email_enabled boolean not null default false,
     email_address text,
     mail_enabled boolean not null default false,
     mail_name text,
     mail_address_line1 text,
     mail_address_line2 text,
     mail_city text,
     mail_state text,
     mail_zip text,
     updated_at timestamptz not null default now(),
     updated_by text not null
   )`,
  `create table if not exists client_notices (
     id serial primary key,
     case_id text not null,
     month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
     program text not null check (program in ('snap','medicaid')),
     outcome_status text not null check (outcome_status in ('met','short','exempt','excluded','unknown')),
     action_needed boolean not null,
     trigger_kind text not null check (trigger_kind in ('manual','report_approved','agency_record_added')),
     subject text not null,
     body_text text not null,
     sms_text text not null,
     sources_checked jsonb not null default '[]',
     created_at timestamptz not null default now(),
     created_by text not null
   )`,
  'create index if not exists client_notices_case_time on client_notices (case_id, created_at desc)',
  `create table if not exists notice_deliveries (
     id serial primary key,
     notice_id int not null references client_notices(id) on delete cascade,
     channel text not null check (channel in ('sms','email','mail')),
     provider text not null,
     status text not null check (status in ('sent','queued','unconfigured','failed','skipped')),
     provider_message_id text,
     error_code text,
     error_message text,
     attempted_at timestamptz not null default now()
   )`,
  'create index if not exists notice_deliveries_notice on notice_deliveries (notice_id, id)',
];

const json = (status, body) => ({status, body});
const CASE_ID = /^[A-Za-z0-9-]{3,64}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const E164_US = /^\+1[2-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const US_STATES = new Set([
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'DC',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'PR',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'VI',
  'WA',
  'WV',
  'WI',
  'WY',
]);
const US_ZIP = /^\d{5}(-\d{4})?$/;
const CHANNELS = ['sms', 'email', 'mail'];
const PROGRAM_LABELS = {snap: 'SNAP', medicaid: 'Medicaid'};

// Generic, privacy-safe SMS content: no program name, medical details, benefit amounts, or case ID.
export const PRIVACY_SAFE_SMS_TEXT =
  'You have a new verification update in your agency portal. Sign in with your agency access code to review it. Reply STOP to opt out.';

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !isStorableText(value)) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (Array.from(trimmed).length > maxLen) return undefined;
  return trimmed;
}

function normalizePhone(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw !== 'string') return undefined;
  const compact = raw.replace(/[\s().-]/g, '');
  if (E164_US.test(compact)) return compact;
  if (/^[2-9]\d{9}$/.test(compact)) return `+1${compact}`;
  return undefined;
}

function formatMonthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function summarizeSourcesChecked(sourcesChecked) {
  if (!Array.isArray(sourcesChecked) || !sourcesChecked.length) {
    return 'No verification sources were required for this month.';
  }
  return sourcesChecked
    .map(
      s =>
        `${s.order}. ${s.source}: ${s.found ? `${s.found} record${s.found === 1 ? '' : 's'} on file` : 'no records found'}`,
    )
    .join('\n');
}

export function buildPlainLanguageNotice(caseId, result) {
  const programLabel = PROGRAM_LABELS[result.program] || result.program;
  const monthLabel = formatMonthLabel(result.month);
  const sourcesSummary = summarizeSourcesChecked(result.sourcesChecked);
  const workerNote =
    'Note: This update covers only your monthly work-requirement verification. An eligibility worker makes official benefit decisions.';

  if (
    result.status === 'met' ||
    result.status === 'exempt' ||
    result.status === 'excluded'
  ) {
    const how =
      result.status === 'met'
        ? result.decidedBy === 'agency income'
          ? 'Agency wage or income records on file met the monthly requirement.'
          : result.decidedBy === 'agency hours'
            ? 'Agency records on file showed enough qualifying hours for the month.'
            : result.decidedBy === 'agency and partner hours'
              ? 'Agency records and approved community partner records together met the monthly hour requirement.'
              : 'Records on file met the monthly requirement.'
        : `Records on file showed that an approved ${result.status === 'exempt' ? 'exception' : 'exclusion'} applies (${result.exemption?.label || 'on file'}).`;

    return {
      caseId,
      month: result.month,
      program: result.program,
      outcomeStatus: result.status,
      actionNeeded: false,
      subject: `${programLabel} verification complete for ${monthLabel} — no extra paperwork needed`,
      bodyText: [
        `For ${monthLabel} (${programLabel}, case ${caseId}), your monthly work-requirement check is complete. You do not need to send extra paperwork for this month.`,
        `Why: ${how}`,
        `Sources checked in order:\n${sourcesSummary}`,
        workerNote,
      ].join('\n\n'),
      smsText: PRIVACY_SAFE_SMS_TEXT,
      sourcesChecked: result.sourcesChecked || [],
    };
  }

  if (result.status === 'short') {
    const totalHours =
      result.hours?.total ??
      (result.hours?.agency ?? 0) + (result.hours?.partners ?? 0);
    const needed = result.hoursRequired ?? 80;
    return {
      caseId,
      month: result.month,
      program: result.program,
      outcomeStatus: 'short',
      actionNeeded: true,
      subject: `Action needed: ${programLabel} verification for ${monthLabel}`,
      bodyText: [
        `For ${monthLabel} (${programLabel}, case ${caseId}), we checked agency records first and then approved community partner records, and found ${totalHours} of the ${needed} hours needed.`,
        'What you can do: Submit additional proof of qualifying work, training, community service, education, or an applicable exemption directly to the agency, or authorize a community partner to share your records.',
        `Sources checked in order:\n${sourcesSummary}`,
        workerNote,
      ].join('\n\n'),
      smsText: PRIVACY_SAFE_SMS_TEXT,
      sourcesChecked: result.sourcesChecked || [],
    };
  }

  return {
    caseId,
    month: result.month,
    program: result.program,
    outcomeStatus: 'unknown',
    actionNeeded: false,
    subject: `${programLabel} verification update for ${monthLabel} — no action needed`,
    bodyText: [
      `For ${monthLabel} (${programLabel}, case ${caseId}), no monthly work requirement applies to this month. You do not need to send paperwork.`,
      result.reason || 'No rule applies to this month.',
      workerNote,
    ].join('\n\n'),
    smsText: PRIVACY_SAFE_SMS_TEXT,
    sourcesChecked: result.sourcesChecked || [],
  };
}

function serializePreferences(caseId, row) {
  if (!row) {
    return {
      caseId,
      smsEnabled: false,
      smsPhone: null,
      emailEnabled: false,
      emailAddress: null,
      mailEnabled: false,
      mailAddress: null,
      updatedAt: null,
      updatedBy: null,
    };
  }
  return {
    caseId: row.case_id,
    smsEnabled: Boolean(row.sms_enabled),
    smsPhone: row.sms_phone ?? null,
    emailEnabled: Boolean(row.email_enabled),
    emailAddress: row.email_address ?? null,
    mailEnabled: Boolean(row.mail_enabled),
    mailAddress: row.mail_address_line1
      ? {
          name: row.mail_name,
          addressLine1: row.mail_address_line1,
          addressLine2: row.mail_address_line2 ?? null,
          city: row.mail_city,
          state: row.mail_state,
          zip: row.mail_zip,
        }
      : null,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

export async function getContactPreferences(q, staff, caseId, env = {}) {
  if (!CASE_ID.test(caseId)) {
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  }
  const rows = await q(
    'select * from case_contact_preferences where case_id = $1',
    [caseId],
  );
  return json(200, {
    success: true,
    preferences: serializePreferences(caseId, rows[0] || null),
    providers: providerReadiness(env),
  });
}

export async function saveContactPreferences(q, req, staff, caseId, env = {}) {
  if (!CASE_ID.test(caseId)) {
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  }
  const b = req.body;
  if (!b || typeof b !== 'object' || Array.isArray(b)) {
    return json(422, {
      success: false,
      error: 'Send a JSON object with delivery preferences.',
    });
  }

  const problems = [];
  const smsEnabled = Boolean(b.smsEnabled);
  const emailEnabled = Boolean(b.emailEnabled);
  const mailEnabled = Boolean(b.mailEnabled);

  const smsPhone = normalizePhone(b.smsPhone);
  if (smsPhone === undefined)
    problems.push(
      'smsPhone must be a valid 10-digit U.S. phone number or +1 E.164 number.',
    );
  if (smsEnabled && !smsPhone)
    problems.push(
      'Enter a valid U.S. mobile phone number to enable SMS notices.',
    );

  const emailAddress = cleanText(b.emailAddress, 254);
  if (
    emailAddress === undefined ||
    (emailAddress && !EMAIL_RE.test(emailAddress))
  ) {
    problems.push('emailAddress must be a valid email address.');
  }
  if (emailEnabled && !emailAddress)
    problems.push('Enter an email address to enable email notices.');

  const mail =
    b.mailAddress &&
    typeof b.mailAddress === 'object' &&
    !Array.isArray(b.mailAddress)
      ? b.mailAddress
      : {};
  const mailName = cleanText(mail.name, 100);
  const mailLine1 = cleanText(mail.addressLine1, 200);
  const mailLine2 = cleanText(mail.addressLine2, 200);
  const mailCity = cleanText(mail.city, 100);
  const rawState = cleanText(mail.state, 2);
  const mailState = rawState ? rawState.toUpperCase() : rawState;
  const mailZip = cleanText(mail.zip, 10);

  if (
    [mailName, mailLine1, mailLine2, mailCity, mailState, mailZip].includes(
      undefined,
    )
  ) {
    problems.push(
      'Mailing address fields must be valid plain text within length limits.',
    );
  }
  if (mailState && !US_STATES.has(mailState))
    problems.push(
      'mailAddress.state must be a 2-letter U.S. state or territory code.',
    );
  if (mailZip && !US_ZIP.test(mailZip))
    problems.push('mailAddress.zip must be a 5-digit or ZIP+4 postal code.');
  if (
    mailEnabled &&
    (!mailName || !mailLine1 || !mailCity || !mailState || !mailZip)
  ) {
    problems.push(
      'Enter recipient name, street address, city, state, and ZIP code to enable physical mail.',
    );
  }

  if (problems.length) {
    return json(422, {success: false, error: problems[0], details: problems});
  }

  const rows = await q(
    `insert into case_contact_preferences (
       case_id, sms_enabled, sms_phone, email_enabled, email_address,
       mail_enabled, mail_name, mail_address_line1, mail_address_line2, mail_city, mail_state, mail_zip,
       updated_at, updated_by
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now(), $13)
      on conflict (agency_key, case_id) do update set
       sms_enabled = excluded.sms_enabled,
       sms_phone = excluded.sms_phone,
       email_enabled = excluded.email_enabled,
       email_address = excluded.email_address,
       mail_enabled = excluded.mail_enabled,
       mail_name = excluded.mail_name,
       mail_address_line1 = excluded.mail_address_line1,
       mail_address_line2 = excluded.mail_address_line2,
       mail_city = excluded.mail_city,
       mail_state = excluded.mail_state,
       mail_zip = excluded.mail_zip,
       updated_at = now(),
       updated_by = excluded.updated_by
     returning *`,
    [
      caseId,
      smsEnabled,
      smsPhone,
      emailEnabled,
      emailAddress,
      mailEnabled,
      mailName,
      mailLine1,
      mailLine2,
      mailCity,
      mailState,
      mailZip,
      `staff:${staff.username}`,
    ],
  );

  const channelsEnabled = [
    ...(smsEnabled ? ['sms'] : []),
    ...(emailEnabled ? ['email'] : []),
    ...(mailEnabled ? ['mail'] : []),
  ];
  // Never write phone numbers, email addresses, or street addresses to the audit log.
  await audit(q, `staff:${staff.username}`, 'CONTACT_PREFERENCES_UPDATED', {
    caseId,
    channelsEnabled,
  });

  return json(200, {
    success: true,
    preferences: serializePreferences(caseId, rows[0]),
    providers: providerReadiness(env),
  });
}

async function loadCaseRecords(q, caseId) {
  const agency = await q(
    'select * from agency_records where case_id = $1 order by month, id',
    [caseId],
  );
  const partner = await q(
    `select s.id, s.kind, s.body, s.status, s.hours, s.created_at, s.reviewed_at,
            p.name as partner_name
     from submissions s join partners p on p.id = s.partner_id
     where s.case_id = $1 order by s.id`,
    [caseId],
  );
  return {agency, partner};
}

export async function previewNotice(
  q,
  staff,
  caseId,
  month,
  program,
  env = {},
) {
  if (!CASE_ID.test(caseId))
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  if (!MONTH.test(month))
    return json(422, {
      success: false,
      error: 'The month is written like 2027-03.',
    });
  const chosenProgram = program || staff.programs[0];
  if (!PROGRAMS.includes(chosenProgram)) {
    return json(422, {
      success: false,
      error: 'Program must be "snap" or "medicaid".',
    });
  }
  if (!staff.programs.includes(chosenProgram)) {
    return json(403, {
      success: false,
      error: 'You do not have access to this program. Ask an admin.',
    });
  }
  const records = visibleRecords(await loadCaseRecords(q, caseId), [
    chosenProgram,
  ]);
  const result = monthResult(chosenProgram, month, records);
  const notice = buildPlainLanguageNotice(caseId, result);
  const prefRows = await q(
    'select * from case_contact_preferences where case_id = $1',
    [caseId],
  );
  const preferences = serializePreferences(caseId, prefRows[0] || null);

  return json(200, {
    success: true,
    notice,
    enabledChannels: [
      ...(preferences.smsEnabled ? ['sms'] : []),
      ...(preferences.emailEnabled ? ['email'] : []),
      ...(preferences.mailEnabled ? ['mail'] : []),
    ],
    providers: providerReadiness(env),
  });
}

export async function dispatchNoticeForCaseMonth(
  q,
  {caseId, month, program, actor, triggerKind, requestedChannels = null},
  env = {},
) {
  const records = visibleRecords(await loadCaseRecords(q, caseId), [program]);
  const result = monthResult(program, month, records);
  const draft = buildPlainLanguageNotice(caseId, result);
  const prefRows = await q(
    'select * from case_contact_preferences where case_id = $1',
    [caseId],
  );
  const prefs = serializePreferences(caseId, prefRows[0] || null);

  const channelsToAttempt = requestedChannels
    ? requestedChannels.filter(c => CHANNELS.includes(c))
    : [
        ...(prefs.smsEnabled ? ['sms'] : []),
        ...(prefs.emailEnabled ? ['email'] : []),
        ...(prefs.mailEnabled ? ['mail'] : []),
      ];

  const inserted = (
    await q(
      `insert into client_notices (
       case_id, month, program, outcome_status, action_needed, trigger_kind,
       subject, body_text, sms_text, sources_checked, created_by
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)
     returning *`,
      [
        caseId,
        month,
        program,
        draft.outcomeStatus,
        draft.actionNeeded,
        triggerKind,
        draft.subject,
        draft.bodyText,
        draft.smsText,
        JSON.stringify(draft.sourcesChecked),
        actor,
      ],
    )
  )[0];

  const fetchFn = env.__fetch || globalThis.fetch;
  const deliveries = [];

  for (const channel of channelsToAttempt) {
    let outcome;
    if (channel === 'sms') {
      if (!prefs.smsPhone) {
        outcome = {
          channel: 'sms',
          provider: 'telnyx',
          status: 'skipped',
          providerMessageId: null,
          errorCode: 'MISSING_CONTACT',
          errorMessage: 'No mobile phone number saved for this case.',
        };
      } else {
        outcome = await sendSmsTelnyx(
          {to: prefs.smsPhone, text: draft.smsText},
          env,
          fetchFn,
        );
        if (outcome.status === 'opted_out') {
          await suppressSmsAfterProviderOptOut(
            q,
            caseId,
            outcome.providerMessageId,
          );
        }
      }
    } else if (channel === 'email') {
      if (!prefs.emailAddress) {
        outcome = {
          channel: 'email',
          provider: 'telnyx',
          status: 'skipped',
          providerMessageId: null,
          errorCode: 'MISSING_CONTACT',
          errorMessage: 'No email address saved for this case.',
        };
      } else {
        outcome = await sendEmailTelnyx(
          {
            to: prefs.emailAddress,
            subject: draft.subject,
            text: draft.bodyText,
            idempotencyKey: `notice-${inserted.id}-email`,
          },
          env,
          fetchFn,
        );
      }
    } else if (channel === 'mail') {
      if (!prefs.mailAddress) {
        outcome = {
          channel: 'mail',
          provider: 'lob',
          status: 'skipped',
          providerMessageId: null,
          errorCode: 'MISSING_CONTACT',
          errorMessage: 'No mailing address saved for this case.',
        };
      } else {
        outcome = await sendMailLob(
          {
            to: prefs.mailAddress,
            subject: draft.subject,
            text: draft.bodyText,
            description: `Verification notice N-${inserted.id} (${month})`,
          },
          env,
          fetchFn,
        );
      }
    }

    const delRow = (
      await q(
        `insert into notice_deliveries (
         notice_id, channel, provider, status, provider_message_id, error_code, error_message
       ) values ($1,$2,$3,$4,$5,$6,$7) returning *`,
        [
          inserted.id,
          outcome.channel,
          outcome.provider,
          outcome.status,
          outcome.providerMessageId,
          outcome.errorCode,
          outcome.errorMessage,
        ],
      )
    )[0];

    deliveries.push({
      id: delRow.id,
      channel: delRow.channel,
      provider: delRow.provider,
      status: delRow.status,
      providerMessageId: delRow.provider_message_id,
      errorCode: delRow.error_code,
      errorMessage: delRow.error_message,
      attemptedAt: delRow.attempted_at,
      statusUpdatedAt: delRow.status_updated_at,
      events: [],
    });
  }

  await audit(q, actor, 'CLIENT_NOTICE_SENT', {
    noticeId: `N-${inserted.id}`,
    caseId,
    month,
    program,
    outcomeStatus: inserted.outcome_status,
    triggerKind,
    deliveries: deliveries.map(d => ({
      channel: d.channel,
      provider: d.provider,
      status: d.status,
      providerMessageId: d.providerMessageId,
    })),
  });

  return {
    id: `N-${inserted.id}`,
    caseId: inserted.case_id,
    month: inserted.month,
    program: inserted.program,
    outcomeStatus: inserted.outcome_status,
    actionNeeded: inserted.action_needed,
    triggerKind: inserted.trigger_kind,
    subject: inserted.subject,
    bodyText: inserted.body_text,
    smsText: inserted.sms_text,
    sourcesChecked: inserted.sources_checked,
    createdAt: inserted.created_at,
    createdBy: inserted.created_by,
    deliveries,
  };
}

export async function sendNoticeOnDemand(
  q,
  req,
  staff,
  caseId,
  month,
  env = {},
) {
  if (!CASE_ID.test(caseId))
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  if (!MONTH.test(month))
    return json(422, {
      success: false,
      error: 'The month is written like 2027-03.',
    });
  const b = req.body || {};
  const program = b.program || staff.programs[0];
  if (!PROGRAMS.includes(program))
    return json(422, {
      success: false,
      error: 'Program must be "snap" or "medicaid".',
    });
  if (!staff.programs.includes(program)) {
    return json(403, {
      success: false,
      error: 'You do not have access to this program. Ask an admin.',
    });
  }
  let requestedChannels = null;
  if (b.channels !== undefined) {
    if (
      !Array.isArray(b.channels) ||
      !b.channels.every(c => CHANNELS.includes(c))
    ) {
      return json(422, {
        success: false,
        error:
          'channels must be an array containing only "sms", "email", or "mail".',
      });
    }
    requestedChannels = [...new Set(b.channels)];
  }
  const notice = await dispatchNoticeForCaseMonth(
    q,
    {
      caseId,
      month,
      program,
      actor: `staff:${staff.username}`,
      triggerKind: 'manual',
      requestedChannels,
    },
    env,
  );
  return json(201, {success: true, notice});
}

export async function listCaseNotices(q, programs, caseId) {
  if (!CASE_ID.test(caseId)) return [];
  const notices = await q(
    `select * from client_notices
     where case_id = $1 and program = any($2)
     order by created_at desc, id desc limit 50`,
    [caseId, programs],
  );
  const noticeIds = notices.map(n => n.id);
  const deliveries = noticeIds.length
    ? await q(
        'select * from notice_deliveries where notice_id = any($1) order by id',
        [noticeIds],
      )
    : [];
  const deliveryIds = deliveries.map(delivery => delivery.id);
  const deliveryEvents = deliveryIds.length
    ? await q(
        `select id, delivery_id, provider, provider_event_id, event_type, outcome, occurred_at, received_at, metadata
         from notice_delivery_events
         where delivery_id = any($1)
         order by coalesce(occurred_at, received_at), id`,
        [deliveryIds],
      )
    : [];
  const eventsByDelivery = new Map();
  for (const event of deliveryEvents) {
    const list = eventsByDelivery.get(event.delivery_id) || [];
    list.push({
      id: event.id,
      provider: event.provider,
      providerEventId: event.provider_event_id,
      eventType: event.event_type,
      outcome: event.outcome,
      occurredAt: event.occurred_at,
      receivedAt: event.received_at,
      metadata: event.metadata,
    });
    eventsByDelivery.set(event.delivery_id, list);
  }
  const byNotice = new Map();
  for (const d of deliveries) {
    const list = byNotice.get(d.notice_id) || [];
    list.push({
      id: d.id,
      channel: d.channel,
      provider: d.provider,
      status: d.status,
      providerMessageId: d.provider_message_id,
      errorCode: d.error_code,
      errorMessage: d.error_message,
      attemptedAt: d.attempted_at,
      statusUpdatedAt: d.status_updated_at,
      events: eventsByDelivery.get(d.id) || [],
    });
    byNotice.set(d.notice_id, list);
  }
  return notices.map(n => ({
    id: `N-${n.id}`,
    caseId: n.case_id,
    month: n.month,
    program: n.program,
    outcomeStatus: n.outcome_status,
    actionNeeded: n.action_needed,
    triggerKind: n.trigger_kind,
    subject: n.subject,
    bodyText: n.body_text,
    smsText: n.sms_text,
    sourcesChecked: n.sources_checked,
    createdAt: n.created_at,
    createdBy: n.created_by,
    deliveries: byNotice.get(n.id) || [],
  }));
}

export async function staffListCaseNotices(q, staff, caseId) {
  if (!CASE_ID.test(caseId))
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  const notices = await listCaseNotices(q, staff.programs, caseId);
  return json(200, {success: true, caseId, notices});
}
