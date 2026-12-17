import crypto from 'node:crypto';
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {listCaseNotices} from '../src/partner-reporting/notices.js';
import {DEFAULT_TEST_AGENCY, provisionTestAgency} from './agency-fixture.js';

const now = () => Math.floor(Date.now() / 1000).toString();
const telnyxPair = crypto.generateKeyPairSync('ed25519');
const telnyxRawPublicKey = telnyxPair.publicKey
  .export({format: 'der', type: 'spki'})
  .subarray(-32);
const lobSecret = 'lob-webhook-test-secret';
const correspondenceKey = Buffer.alloc(32, 7).toString('base64');
const env = {
  TELNYX_PUBLIC_KEY: telnyxRawPublicKey.toString('base64'),
  LOB_WEBHOOK_SECRET: lobSecret,
  CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1: correspondenceKey,
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};

let q;

before(async () => {
  const db = new PGlite();
  const rawQ = (text, params = []) =>
    db.query(text, params).then(result => result.rows);
  rawQ.tx = statements =>
    db.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
});

async function newDelivery(channel, provider, status, messageId) {
  const notice = (
    await q(
      `insert into client_notices (
       case_id, month, program, outcome_status, action_needed, trigger_kind,
       subject, body_text, sms_text, created_by
     ) values ('C-1001','2027-03','snap','met',false,'manual','Notice','Body','Update','test')
     returning id`,
    )
  )[0];
  return (
    await q(
      `insert into notice_deliveries (notice_id, channel, provider, status, provider_message_id)
     values ($1,$2,$3,$4,$5) returning id`,
      [notice.id, channel, provider, status, messageId],
    )
  )[0].id;
}

function signedRequest(provider, payload) {
  const rawBody = Buffer.from(JSON.stringify(payload));
  const timestamp = now();
  const headers = {};
  if (provider === 'telnyx') {
    const signature = crypto.sign(
      null,
      Buffer.concat([Buffer.from(`${timestamp}|`), rawBody]),
      telnyxPair.privateKey,
    );
    headers['telnyx-signature-ed25519'] = signature.toString('base64');
    headers['telnyx-timestamp'] = timestamp;
  } else {
    const signature = crypto
      .createHmac('sha256', lobSecret)
      .update(Buffer.concat([Buffer.from(`${timestamp}.`), rawBody]))
      .digest('hex');
    headers['lob-signature'] = signature;
    headers['lob-signature-timestamp'] = timestamp;
  }
  return {
    method: 'POST',
    path: `/v1/webhooks/${provider}`,
    headers,
    rawBody,
    body: payload,
    ip: '127.0.0.1',
    agencyKey: env.AGENCY_KEY,
  };
}

function post(request, runtimeEnv = env) {
  return handle(request, q, runtimeEnv);
}

test('Telnyx receipts update deliveries once and verified STOP disables SMS without logging the number', async () => {
  await q(
    `insert into case_contact_preferences (case_id, sms_enabled, sms_phone, updated_by)
     values ('C-1001', true, '+12155550142', 'staff:test')`,
  );
  const deliveryId = await newDelivery(
    'sms',
    'telnyx',
    'queued',
    'telnyx-msg-101',
  );
  const receipt = {
    data: {
      event_type: 'message.finalized',
      id: 'telnyx-event-delivered-1',
      occurred_at: new Date().toISOString(),
      payload: {
        id: 'telnyx-msg-101',
        direction: 'outbound',
        to: [{status: 'delivered'}],
        errors: [],
      },
    },
  };
  const request = signedRequest('telnyx', receipt);
  assert.deepEqual((await post(request)).body, {
    success: true,
    processed: true,
    updated: true,
  });
  assert.deepEqual((await post(request)).body, {
    success: true,
    processed: false,
    updated: false,
  });
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [
        deliveryId,
      ])
    )[0].status,
    'delivered',
  );
  assert.equal(
    (
      await q(
        "select count(*)::int as n from notice_delivery_events where provider_event_id = 'telnyx-event-delivered-1'",
      )
    )[0].n,
    1,
  );

  const stop = signedRequest('telnyx', {
    data: {
      event_type: 'message.received',
      id: 'telnyx-event-stop-1',
      occurred_at: new Date().toISOString(),
      payload: {
        direction: 'inbound',
        from: {phone_number: '+12155550142'},
        text: ' STOP ',
      },
    },
  });
  assert.deepEqual((await post(stop)).body, {
    success: true,
    processed: true,
    preferencesUpdated: 1,
  });
  assert.equal(
    (
      await q(
        "select sms_enabled from case_contact_preferences where case_id = 'C-1001'",
      )
    )[0].sms_enabled,
    false,
  );
  assert.equal((await post(stop)).body.preferencesUpdated, 0);

  const stored = await q(
    `select d.status, e.metadata, a.detail
     from notice_deliveries d
     join notice_delivery_events e on e.delivery_id = d.id
     cross join audit_log a
     where d.id = $1 and a.action = 'SMS_OPT_OUT_RECEIVED'`,
    [deliveryId],
  );
  const auditText = JSON.stringify(stored.map(row => row.detail));
  assert.doesNotMatch(auditText, /12155550142|STOP/);
  assert.ok(
    stored.every(row => !JSON.stringify(row.metadata).includes('12155550142')),
  );
});

test('Telnyx verifies signed email bounces and excludes recipient data', async () => {
  const deliveryId = await newDelivery(
    'email',
    'telnyx',
    'queued',
    'telnyx-email-202',
  );
  const payload = {
    data: {
      event_type: 'email.bounced',
      occurred_at: new Date().toISOString(),
      id: 'telnyx-email-bounce-event',
      payload: {
        id: 'telnyx-email-202',
        direction: 'outbound',
        errors: [
          {
            code: 'MAILBOX_REJECTED',
            detail: 'resident.private@example.org was rejected',
          },
        ],
      },
    },
  };
  const request = signedRequest('telnyx', payload);
  const badSignature = {
    ...request,
    headers: {...request.headers, 'telnyx-signature-ed25519': 'AAAA'},
  };
  assert.equal((await post(badSignature)).status, 401);
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [
        deliveryId,
      ])
    )[0].status,
    'queued',
  );

  assert.deepEqual((await post(request)).body, {
    success: true,
    processed: true,
    updated: true,
  });
  const delivery = (
    await q(
      'select status, error_message from notice_deliveries where id = $1',
      [deliveryId],
    )
  )[0];
  assert.equal(delivery.status, 'bounced');
  assert.doesNotMatch(
    JSON.stringify(delivery),
    /resident\.private@example\.org/,
  );
  const event = (
    await q(
      'select metadata from notice_delivery_events where provider_event_id = $1',
      ['telnyx-email-bounce-event'],
    )
  )[0];
  assert.deepEqual(event.metadata, {reasonCode: 'MAILBOX_REJECTED'});

  const deliveredId = await newDelivery(
    'email',
    'telnyx',
    'queued',
    'telnyx-email-delivered',
  );
  const delivered = signedRequest('telnyx', {
    data: {
      event_type: 'email.delivered',
      occurred_at: new Date().toISOString(),
      id: 'telnyx-email-delivered-event',
      payload: {id: 'telnyx-email-delivered', direction: 'outbound'},
    },
  });
  assert.equal((await post(delivered)).body.updated, true);
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [
        deliveredId,
      ])
    )[0].status,
    'delivered',
  );

  const failedId = await newDelivery(
    'email',
    'telnyx',
    'queued',
    'telnyx-email-failed',
  );
  const failed = signedRequest('telnyx', {
    data: {
      event_type: 'email.failed',
      occurred_at: new Date().toISOString(),
      id: 'telnyx-email-failed-event',
      payload: {
        id: 'telnyx-email-failed',
        direction: 'outbound',
        errors: [{code: 'TEMPORARY_REJECTION'}],
      },
    },
  });
  assert.equal((await post(failed)).body.updated, true);
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [failedId])
    )[0].status,
    'failed',
  );
});

test('verified Telnyx inbound email is filed only for one saved address and remains unreviewed', async () => {
  await q(
    `insert into case_contact_preferences (case_id, email_address, updated_by)
     values ('C-1001','resident@example.org','staff:test')
     on conflict (agency_key, case_id) do update set email_address = excluded.email_address`,
  );
  const emailEnv = {
    ...env,
    TELNYX_API_KEY: 'test-telnyx-key',
    TELNYX_EMAIL_INBOX_ID: 'inbox_test_123',
  };
  const event = {
    data: {
      event_type: 'email.received',
      id: 'telnyx-inbound-event-1',
      occurred_at: new Date().toISOString(),
      payload: {
        id: 'telnyx-inbound-message-1',
        from: {email: 'resident@example.org'},
        subject: 'A private subject',
        text_body: 'A private message body.',
        received_at: new Date().toISOString(),
      },
    },
  };
  const request = signedRequest('telnyx', event);
  assert.deepEqual((await post(request, emailEnv)).body, {
    success: true,
    filed: true,
    duplicate: false,
  });
  assert.deepEqual((await post(request, emailEnv)).body, {
    success: true,
    filed: false,
    duplicate: true,
  });
  const saved = (
    await q(
      `select content_ciphertext, content_nonce, content_auth_tag, programs, review_status
     from case_correspondence where provider_message_id = 'telnyx-inbound-message-1'`,
    )
  )[0];
  assert.ok(saved.content_ciphertext);
  assert.doesNotMatch(
    JSON.stringify(saved),
    /resident@example\.org|A private subject|A private message body/,
  );
  assert.deepEqual(saved.programs, []);
  assert.equal(saved.review_status, 'unreviewed');
  const auditRows = await q(
    "select detail from audit_log where action = 'CASE_CORRESPONDENCE_RECEIVED'",
  );
  assert.doesNotMatch(
    JSON.stringify(auditRows),
    /resident@example\.org|A private subject|A private message body/,
  );
});

test('Telnyx inbound email stays out of the portal when its saved address is ambiguous', async () => {
  await q(
    `insert into case_contact_preferences (case_id, email_address, updated_by)
     values ('C-1001','duplicate@example.org','staff:test'),
            ('C-1002','duplicate@example.org','staff:test')
     on conflict (agency_key, case_id) do update set email_address = excluded.email_address`,
  );
  const event = {
    data: {
      event_type: 'email.received',
      id: 'telnyx-inbound-event-ambiguous',
      occurred_at: new Date().toISOString(),
      payload: {
        id: 'telnyx-inbound-message-ambiguous',
        from: {email: 'duplicate@example.org'},
        subject: 'Ambiguous',
        text_body: 'Must remain at Telnyx.',
      },
    },
  };
  const emailEnv = {
    ...env,
    TELNYX_API_KEY: 'test-key',
    TELNYX_EMAIL_INBOX_ID: 'inbox_test_123',
  };
  assert.deepEqual(
    (await post(signedRequest('telnyx', event), emailEnv)).body,
    {
      success: true,
      filed: false,
      reason: 'ambiguous_address',
    },
  );
  assert.equal(
    (
      await q(
        "select count(*)::int as n from case_correspondence where provider_message_id = 'telnyx-inbound-message-ambiguous'",
      )
    )[0].n,
    0,
  );
});

test('Telnyx content references are fetched only from HTTPS Telnyx hosts and saved encrypted', async () => {
  await q(
    `insert into case_contact_preferences (case_id, email_address, updated_by)
     values ('C-1003','url.sender@example.org','staff:test')
     on conflict (agency_key, case_id) do update set email_address = excluded.email_address`,
  );
  const requested = [];
  const emailEnv = {
    ...env,
    TELNYX_API_KEY: 'test-key',
    TELNYX_EMAIL_INBOX_ID: 'inbox_test_123',
    __fetch: async (url, init) => {
      requested.push({
        url: String(url),
        authorization: init.headers.Authorization,
      });
      return new Response('Plain text from the provider.', {
        headers: {'Content-Type': 'text/plain; charset=utf-8'},
      });
    },
  };
  const event = {
    data: {
      event_type: 'email.received',
      id: 'telnyx-inbound-event-url',
      occurred_at: new Date().toISOString(),
      payload: {
        id: 'telnyx-inbound-message-url',
        from: {email: 'url.sender@example.org'},
        subject: 'Body reference',
        text_body_url: 'https://api.telnyx.com/v2/email-content/test-id',
        received_at: new Date().toISOString(),
      },
    },
  };
  assert.equal(
    (await post(signedRequest('telnyx', event), emailEnv)).status,
    200,
  );
  assert.equal(requested.length, 1);
  assert.equal(
    requested[0].url,
    'https://api.telnyx.com/v2/email-content/test-id',
  );
  assert.equal(requested[0].authorization, 'Bearer test-key');
  const stored = (
    await q(
      `select case_id, provider, provider_message_id, provider_event_id, encryption_key_version,
            content_ciphertext, content_nonce, content_auth_tag
     from case_correspondence where provider_message_id = 'telnyx-inbound-message-url'`,
    )
  )[0];
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    Buffer.from(correspondenceKey, 'base64'),
    Buffer.from(stored.content_nonce),
  );
  decipher.setAAD(
    Buffer.from(
      JSON.stringify({
        caseId: stored.case_id,
        provider: stored.provider,
        providerMessageId: stored.provider_message_id,
        providerEventId: stored.provider_event_id,
        version: stored.encryption_key_version,
      }),
    ),
  );
  decipher.setAuthTag(Buffer.from(stored.content_auth_tag));
  const decoded = JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(stored.content_ciphertext)),
      decipher.final(),
    ]).toString('utf8'),
  );
  assert.equal(decoded.textBody, 'Plain text from the provider.');
});

test('Lob scans are retained as milestones while delivery and return scans set final states', async () => {
  const inTransitId = await newDelivery('mail', 'lob', 'queued', 'ltr_lob_303');
  const transit = signedRequest('lob', {
    id: 'evt-lob-transit-1',
    event_type: {id: 'letter.in_transit'},
    date_created: new Date().toISOString(),
    body: {
      id: 'ltr_lob_303',
      to: {address_line1: '123 Private Street'},
      tracking_events: [
        {time: '2026-12-09T12:00:00Z', location: 'Private Location'},
      ],
    },
  });
  assert.equal((await post(transit)).status, 200);
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [
        inTransitId,
      ])
    )[0].status,
    'queued',
  );
  const storedTransit = (
    await q(
      'select event_type, occurred_at, metadata from notice_delivery_events where provider_event_id = $1',
      ['evt-lob-transit-1'],
    )
  )[0];
  assert.equal(storedTransit.event_type, 'letter.in_transit');
  assert.equal(
    new Date(storedTransit.occurred_at).toISOString(),
    '2026-12-09T12:00:00.000Z',
  );
  assert.doesNotMatch(
    JSON.stringify(storedTransit),
    /Private Street|Private Location/,
  );

  const delivered = signedRequest('lob', {
    id: 'evt-lob-delivered-1',
    event_type: {id: 'letter.delivered'},
    date_created: new Date().toISOString(),
    body: {id: 'ltr_lob_303', tracking_events: []},
  });
  assert.equal((await post(delivered)).body.updated, true);
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [
        inTransitId,
      ])
    )[0].status,
    'delivered',
  );

  const returnedId = await newDelivery(
    'mail',
    'lob',
    'queued',
    'ltr_lob_returned',
  );
  const returned = signedRequest('lob', {
    id: 'evt-lob-returned-1',
    event_type: {id: 'letter.returned_to_sender'},
    date_created: new Date().toISOString(),
    body: {id: 'ltr_lob_returned', tracking_events: []},
  });
  assert.equal((await post(returned)).body.updated, true);
  assert.equal(
    (
      await q('select status from notice_deliveries where id = $1', [
        returnedId,
      ])
    )[0].status,
    'bounced',
  );

  const notices = await listCaseNotices(q, ['snap'], 'C-1001');
  const mailEvents = notices
    .flatMap(notice => notice.deliveries)
    .find(delivery => delivery.id === inTransitId).events;
  assert.deepEqual(
    mailEvents.map(event => event.eventType),
    ['letter.in_transit', 'letter.delivered'],
  );
});

test('webhook endpoints fail closed when credentials are absent and reject stale signatures', async () => {
  const missing = await post(
    signedRequest('telnyx', {
      data: {
        event_type: 'message.finalized',
        id: 'missing-key-event',
        payload: {
          id: 'unused',
          direction: 'outbound',
          to: [{status: 'delivered'}],
        },
      },
    }),
    {},
  );
  assert.equal(missing.status, 503);
  assert.equal((await post(signedRequest('resend', {}))).status, 404);

  const stale = signedRequest('telnyx', {
    data: {
      event_type: 'message.finalized',
      id: 'telnyx-stale-event',
      occurred_at: new Date().toISOString(),
      payload: {
        id: 'missing-message',
        direction: 'outbound',
        to: [{status: 'delivered'}],
      },
    },
  });
  stale.headers['telnyx-timestamp'] = String(
    Math.floor(Date.now() / 1000) - 600,
  );
  const staleSignature = crypto.sign(
    null,
    Buffer.concat([
      Buffer.from(`${stale.headers['telnyx-timestamp']}|`),
      stale.rawBody,
    ]),
    telnyxPair.privateKey,
  );
  stale.headers['telnyx-signature-ed25519'] = staleSignature.toString('base64');
  assert.equal((await post(stale)).status, 401);
});
