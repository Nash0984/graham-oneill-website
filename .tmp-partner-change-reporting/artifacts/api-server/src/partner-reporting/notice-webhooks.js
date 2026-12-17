import crypto from 'node:crypto';
import {recordTelnyxInboundEmail} from './case-correspondence.js';

const CLOCK_TOLERANCE_SECONDS = 5 * 60;
const TELNYX_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const PROVIDERS = new Set(['telnyx', 'lob']);

export const NOTICE_WEBHOOK_SCHEMA = [
  'alter table notice_deliveries drop constraint if exists notice_deliveries_status_check',
  `alter table notice_deliveries add constraint notice_deliveries_status_check
     check (status in ('sent','queued','unconfigured','failed','skipped','delivered','bounced','opted_out'))`,
  'alter table notice_deliveries add column if not exists status_updated_at timestamptz not null default now()',
  `create index if not exists notice_deliveries_provider_message
     on notice_deliveries (provider, provider_message_id) where provider_message_id is not null`,
  `create table if not exists notice_delivery_events (
     id serial primary key,
     provider text not null check (provider in ('telnyx','resend','lob')),
     provider_event_id text not null,
     delivery_id int references notice_deliveries(id) on delete cascade,
     event_type text not null,
     outcome text check (outcome is null or outcome in ('delivered','bounced','failed','opted_out')),
     occurred_at timestamptz,
     metadata jsonb not null default '{}',
     received_at timestamptz not null default now(),
     unique (provider, provider_event_id)
   )`,
  `create index if not exists notice_delivery_events_delivery_time
     on notice_delivery_events (delivery_id, occurred_at, id)`,
];

function rawBytes(value) {
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === 'string') return Buffer.from(value, 'utf8');
  if (value instanceof Uint8Array) return Buffer.from(value);
  return Buffer.alloc(0);
}

function header(req, name) {
  const value = req.headers?.[name];
  return Array.isArray(value)
    ? String(value[0] || '')
    : typeof value === 'string'
      ? value
      : '';
}

function freshTimestamp(value, nowMs = Date.now()) {
  if (!/^\d{1,12}$/.test(value)) return false;
  const seconds = Number(value);
  return (
    Number.isSafeInteger(seconds) &&
    Math.abs(Math.floor(nowMs / 1000) - seconds) <= CLOCK_TOLERANCE_SECONDS
  );
}

function strictBase64(value) {
  if (
    typeof value !== 'string' ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      value,
    )
  ) {
    return null;
  }
  const decoded = Buffer.from(value, 'base64');
  return decoded.toString('base64') === value ? decoded : null;
}

function safeEqual(left, right) {
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function verifyTelnyxWebhook(
  req,
  rawBody,
  env = {},
  nowMs = Date.now(),
) {
  const signatureText = header(req, 'telnyx-signature-ed25519');
  const timestamp = header(req, 'telnyx-timestamp');
  const configuredKey = env.TELNYX_PUBLIC_KEY;
  if (!configuredKey || !signatureText || !freshTimestamp(timestamp, nowMs))
    return false;

  try {
    const signature = strictBase64(signatureText);
    if (!signature || signature.length !== 64) return false;

    let publicKey;
    if (configuredKey.includes('BEGIN PUBLIC KEY')) {
      publicKey = crypto.createPublicKey(configuredKey);
    } else {
      const rawKey = strictBase64(configuredKey);
      if (!rawKey || rawKey.length !== 32) return false;
      publicKey = crypto.createPublicKey({
        key: Buffer.concat([TELNYX_SPKI_PREFIX, rawKey]),
        format: 'der',
        type: 'spki',
      });
    }
    const signed = Buffer.concat([
      Buffer.from(`${timestamp}|`, 'utf8'),
      rawBody,
    ]);
    return crypto.verify(null, signed, publicKey, signature);
  } catch {
    return false;
  }
}

export function verifyLobWebhook(req, rawBody, env = {}, nowMs = Date.now()) {
  const signature = header(req, 'lob-signature');
  const timestamp = header(req, 'lob-signature-timestamp');
  const secret = env.LOB_WEBHOOK_SECRET;
  if (
    !secret ||
    !/^[a-f0-9]{64}$/i.test(signature) ||
    !freshTimestamp(timestamp, nowMs)
  )
    return false;

  const signed = Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), rawBody]);
  const expected = crypto.createHmac('sha256', secret).update(signed).digest();
  return safeEqual(expected, Buffer.from(signature, 'hex'));
}

function eventTime(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
}

function safeProviderCode(value) {
  if (typeof value !== 'string') return null;
  return /^[A-Za-z0-9_.-]{1,64}$/.test(value) ? value : null;
}

function telnyxEvent(event) {
  const data = event?.data;
  const payload = data?.payload;
  if (
    !data ||
    typeof data.id !== 'string' ||
    data.id.length > 200 ||
    !payload ||
    typeof payload !== 'object'
  )
    return null;

  if (data.event_type === 'message.received') {
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    const phone = payload.from?.phone_number;
    if (
      payload.direction === 'inbound' &&
      /^stop$/i.test(text) &&
      typeof phone === 'string' &&
      /^\+1[2-9]\d{9}$/.test(phone)
    ) {
      return {
        provider: 'telnyx',
        providerEventId: data.id,
        eventType: data.event_type,
        kind: 'opt_out',
        phone,
        occurredAt: eventTime(data.occurred_at),
      };
    }
    return {provider: 'telnyx', kind: 'ignore'};
  }

  if (data.event_type === 'email.received') {
    const senderEmail = payload.from?.email;
    const messageId = payload.id;
    if (
      typeof messageId !== 'string' ||
      !messageId ||
      messageId.length > 200 ||
      typeof senderEmail !== 'string' ||
      senderEmail.length > 320 ||
      typeof payload.subject !== 'string' ||
      payload.subject.length > 2000
    ) {
      return null;
    }
    return {
      provider: 'telnyx',
      providerEventId: data.id,
      eventType: data.event_type,
      kind: 'inbound_email',
      providerMessageId: messageId,
      senderEmail,
      subject: payload.subject,
      receivedAt: eventTime(payload.received_at) || eventTime(data.occurred_at),
      payload,
    };
  }

  if (
    ['email.delivered', 'email.bounced', 'email.failed'].includes(
      data.event_type,
    )
  ) {
    const messageId = payload.id;
    if (payload.direction && payload.direction !== 'outbound')
      return {provider: 'telnyx', kind: 'ignore'};
    if (typeof messageId !== 'string' || !messageId || messageId.length > 200)
      return null;
    const outcome =
      data.event_type === 'email.delivered'
        ? 'delivered'
        : data.event_type === 'email.bounced'
          ? 'bounced'
          : 'failed';
    return {
      provider: 'telnyx',
      providerEventId: data.id,
      eventType: data.event_type,
      providerMessageId: messageId,
      outcome,
      occurredAt: eventTime(data.occurred_at),
      reasonCode: safeProviderCode(
        payload.errors?.[0]?.code || payload.error?.code,
      ),
    };
  }

  if (
    data.event_type !== 'message.finalized' ||
    payload.direction !== 'outbound' ||
    typeof payload.id !== 'string' ||
    payload.id.length > 200
  ) {
    return {provider: 'telnyx', kind: 'ignore'};
  }

  const recipientStatus = Array.isArray(payload.to)
    ? payload.to[0]?.status
    : null;
  const outcome =
    recipientStatus === 'delivered'
      ? 'delivered'
      : ['sending_failed', 'delivery_failed', 'delivery_unconfirmed'].includes(
            recipientStatus,
          )
        ? 'failed'
        : null;
  if (!outcome) return {provider: 'telnyx', kind: 'ignore'};
  return {
    provider: 'telnyx',
    providerEventId: data.id,
    eventType: data.event_type,
    providerMessageId: payload.id,
    outcome,
    occurredAt: eventTime(data.occurred_at),
    reasonCode: safeProviderCode(payload.errors?.[0]?.code),
  };
}

function lobEvent(event) {
  const eventId = event?.id;
  const eventType =
    typeof event?.event_type === 'string'
      ? event.event_type
      : event?.event_type?.id;
  const messageId = event?.body?.id;
  if (
    typeof eventId !== 'string' ||
    eventId.length > 200 ||
    typeof eventType !== 'string' ||
    !/^letter\.[a-z0-9_-]{1,80}$/.test(eventType) ||
    typeof messageId !== 'string' ||
    messageId.length > 200
  ) {
    return {provider: 'lob', kind: 'ignore'};
  }

  let outcome = null;
  if (eventType === 'letter.delivered') outcome = 'delivered';
  else if (
    eventType === 'letter.returned_to_sender' ||
    eventType === 'letter.returned-to-sender'
  )
    outcome = 'bounced';
  else if (eventType === 'letter.rejected') outcome = 'failed';

  const scanEvents = Array.isArray(event.body.tracking_events)
    ? event.body.tracking_events
    : [];
  const scanTime = [...scanEvents]
    .reverse()
    .find(scan => eventTime(scan?.time))?.time;
  return {
    provider: 'lob',
    providerEventId: eventId,
    eventType,
    providerMessageId: messageId,
    outcome,
    occurredAt: eventTime(scanTime) || eventTime(event.date_created),
    reasonCode: null,
  };
}

async function recordDeliveryEvent(q, event) {
  const rows = await q(
    `with delivery as (
       select id from notice_deliveries
       where provider = $1 and provider_message_id = $2
       order by id desc limit 1
     ),
     inserted as (
       insert into notice_delivery_events (
         provider, provider_event_id, delivery_id, event_type, outcome, occurred_at, metadata
       )
       select $1, $3, id, $4, $5, $6::timestamptz, $7::jsonb from delivery
       on conflict (provider, provider_event_id) do nothing
       returning delivery_id
     ),
     updated as (
       update notice_deliveries d
       set status = $5,
           error_code = case when $5 = 'failed' then $8 else null end,
           error_message = case
             when $5 = 'failed' then 'The provider reported that delivery failed.'
             when $5 = 'bounced' then 'The provider reported that the delivery was returned.'
             else null
           end,
           status_updated_at = coalesce($6::timestamptz, now())
       from inserted e
       where d.id = e.delivery_id
         and $5::text is not null
         and (d.status not in ('delivered','bounced','failed','opted_out') or d.status = $5)
       returning d.id, d.notice_id, d.channel, d.provider, d.status
     ),
     audit_entry as (
       insert into audit_log (actor, action, detail)
       select 'webhook:' || d.provider,
         case when u.id is null then 'NOTICE_DELIVERY_EVENT' else 'NOTICE_DELIVERY_UPDATED' end,
         jsonb_build_object(
           'deliveryId', d.id,
           'noticeId', 'N-' || d.notice_id,
           'channel', d.channel,
           'provider', d.provider,
           'status', coalesce(u.status, d.status),
           'providerEventId', $3,
           'eventType', $4
         )
       from inserted e
       join notice_deliveries d on d.id = e.delivery_id
       left join updated u on u.id = d.id
       returning 1
     )
     select (select count(*)::int from delivery) as matched,
            (select count(*)::int from inserted) as inserted,
            (select count(*)::int from updated) as updated`,
    [
      event.provider,
      event.providerMessageId,
      event.providerEventId,
      event.eventType,
      event.outcome,
      event.occurredAt,
      JSON.stringify(event.reasonCode ? {reasonCode: event.reasonCode} : {}),
      event.reasonCode,
    ],
  );
  return rows[0];
}

async function recordOptOut(q, event) {
  const rows = await q(
    `with inserted as (
       insert into notice_delivery_events (
         provider, provider_event_id, event_type, outcome, occurred_at, metadata
       ) values ('telnyx', $1, $2, 'opted_out', $3::timestamptz, '{"channel":"sms"}'::jsonb)
       on conflict (provider, provider_event_id) do nothing
       returning provider_event_id
     ),
     updated as (
       update case_contact_preferences p
       set sms_enabled = false, updated_at = now(), updated_by = 'provider:telnyx'
       from inserted
       where p.sms_phone = $4 and p.sms_enabled = true
       returning p.case_id
     ),
     audited as (
       insert into audit_log (actor, action, detail)
       select 'webhook:telnyx', 'SMS_OPT_OUT_RECEIVED',
         jsonb_build_object('caseId', case_id, 'provider', 'telnyx', 'providerEventId', $1)
       from updated
       returning 1
     )
     select (select count(*)::int from updated) as updated`,
    [event.providerEventId, event.eventType, event.occurredAt, event.phone],
  );
  return rows[0]?.updated ?? 0;
}

export async function handleProviderWebhook(q, req, env = {}) {
  if (req.method !== 'POST')
    return {status: 405, body: {success: false, error: 'Use POST.'}};
  const provider = req.path?.split('/').at(-1);
  if (!PROVIDERS.has(provider))
    return {
      status: 404,
      body: {success: false, error: 'Webhook provider not found.'},
    };

  const secrets = {
    telnyx: env.TELNYX_PUBLIC_KEY,
    lob: env.LOB_WEBHOOK_SECRET,
  };
  if (!secrets[provider])
    return {
      status: 503,
      body: {success: false, error: 'Webhook verification is not configured.'},
    };

  const body = rawBytes(req.rawBody);
  const verify = {
    telnyx: verifyTelnyxWebhook,
    lob: verifyLobWebhook,
  }[provider];
  if (!verify(req, body, env))
    return {
      status: 401,
      body: {success: false, error: 'Webhook signature is invalid or expired.'},
    };

  let payload;
  try {
    payload = JSON.parse(body.toString('utf8'));
  } catch {
    return {
      status: 400,
      body: {success: false, error: 'Webhook body must be valid JSON.'},
    };
  }

  let event;
  if (provider === 'telnyx') event = telnyxEvent(payload);
  else event = lobEvent(payload);
  if (!event)
    return {
      status: 400,
      body: {
        success: false,
        error: 'Webhook event is missing required identifiers.',
      },
    };
  if (event.kind === 'ignore')
    return {status: 200, body: {success: true, ignored: true}};

  if (event.kind === 'opt_out') {
    const updated = await recordOptOut(q, event);
    return {
      status: 200,
      body: {success: true, processed: true, preferencesUpdated: updated},
    };
  }
  if (event.kind === 'inbound_email') {
    return recordTelnyxInboundEmail(
      q,
      event,
      env,
      env.__fetch || globalThis.fetch,
    );
  }

  const result = await recordDeliveryEvent(q, event);
  if (!result.matched) {
    return {
      status: 503,
      body: {
        success: false,
        error: 'Delivery record is not available yet; retry this event.',
      },
    };
  }
  return {
    status: 200,
    body: {
      success: true,
      processed: Boolean(result.inserted),
      updated: Boolean(result.updated),
    },
  };
}

export async function suppressSmsAfterProviderOptOut(
  q,
  caseId,
  providerEventId,
) {
  const rows = await q(
    `update case_contact_preferences set sms_enabled = false, updated_at = now(), updated_by = 'provider:telnyx'
     where case_id = $1 and sms_enabled = true returning case_id`,
    [caseId],
  );
  if (rows.length) {
    await q(
      "insert into audit_log (actor, action, detail) values ('webhook:telnyx', 'SMS_OPT_OUT_RECEIVED', $1::jsonb)",
      [JSON.stringify({caseId, provider: 'telnyx', providerEventId})],
    );
  }
  return rows.length;
}
