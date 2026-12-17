// Operations reporting, plain-language client notices, contact preferences, zero-dependency
// Telnyx/Lob delivery adapters, and resident portal verification status & notice history.
import crypto from 'node:crypto';
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {DEMO_PARTNERS} from '../src/partner-reporting/store.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {PRIVACY_SAFE_SMS_TEXT} from '../src/partner-reporting/notices.js';
import {signerFor, partnerCall} from './partner-request.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

setBreachRangeLookup(async () => '');

const baseEnv = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'https://reports.example.gov',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
const correspondenceKey = Buffer.alloc(32, 9).toString('base64');
const correspondenceEnv = {
  CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1: correspondenceKey,
};

let q;
let ownerCookie;
let snapOnlyCookie;
let medicaidOnlyCookie;

function call(
  method,
  path,
  body = null,
  headers = ownerCookie,
  query = {},
  envOverride = {},
) {
  return handle(
    {
      method,
      path,
      query,
      body,
      rawBody: '',
      headers,
      ip: '10.30.0.1',
      agencyKey: baseEnv.AGENCY_KEY,
    },
    q,
    {...baseEnv, ...envOverride},
  );
}

async function createStaffSession(username, displayName, programs) {
  const created = await call('POST', '/v1/staff/users', {
    username,
    displayName,
    role: 'caseworker',
    programs,
  });
  assert.equal(created.status, 201);
  const signIn = await handle(
    {
      method: 'POST',
      path: '/v1/staff/sign-in',
      query: {},
      body: {username, password: created.body.temporaryPassword},
      rawBody: '',
      headers: {},
      ip: '10.30.0.2',
      agencyKey: baseEnv.AGENCY_KEY,
    },
    q,
    baseEnv,
  );
  assert.equal(signIn.status, 200);
  const cookie = {cookie: signIn.headers['Set-Cookie'].split(';')[0]};
  const changed = await handle(
    {
      method: 'POST',
      path: '/v1/staff/password',
      query: {},
      body: {
        currentPassword: created.body.temporaryPassword,
        newPassword: 'correct horse battery staple extra words',
      },
      rawBody: '',
      headers: cookie,
      ip: '10.30.0.2',
      agencyKey: baseEnv.AGENCY_KEY,
    },
    q,
    baseEnv,
  );
  assert.equal(changed.status, 200);
  return cookie;
}

async function addCorrespondence({
  providerId,
  providerEventId,
  receivedAt,
  programs = [],
}) {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(
    'aes-256-gcm',
    Buffer.from(correspondenceKey, 'base64'),
    nonce,
  );
  cipher.setAAD(
    Buffer.from(
      JSON.stringify({
        caseId: 'C-1001',
        provider: 'telnyx',
        providerMessageId: providerId,
        providerEventId,
        version: 1,
      }),
    ),
  );
  const contentCiphertext = Buffer.concat([
    cipher.update(
      JSON.stringify({
        senderEmail: 'private.sender@example.org',
        subject: `Private subject ${providerId}`,
        textBody: `Private body ${providerId}`,
      }),
      'utf8',
    ),
    cipher.final(),
  ]);
  return q(
    `insert into case_correspondence (
       case_id, provider, provider_message_id, provider_event_id, received_at,
       content_ciphertext, content_nonce, content_auth_tag, encryption_key_version, programs
     ) values ('C-1001','telnyx',$1,$2,$3::timestamptz,$4,$5,$6,1,$7::text[])
     returning id`,
    [
      providerId,
      providerEventId,
      receivedAt,
      contentCiphertext,
      nonce,
      cipher.getAuthTag(),
      programs,
    ],
  ).then(rows => rows[0].id);
}

before(async () => {
  const db = new PGlite();
  const rawQ = (text, params = []) => db.query(text, params).then(r => r.rows);
  rawQ.tx = statements =>
    db.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
  await provisionAgencyAdmin(rawQ, {
    agencyKey: baseEnv.AGENCY_KEY,
    username: 'opsadmin',
    displayName: 'Operations Admin',
    password: 'amber river cedar stone meadow',
  });
  ownerCookie = (
    await signInAgencyAdmin(q, baseEnv, {
      agencyKey: baseEnv.AGENCY_KEY,
      username: 'opsadmin',
      password: 'amber river cedar stone meadow',
    })
  ).headers;
  snapOnlyCookie = await createStaffSession('snapworker', 'SNAP Worker', [
    'snap',
  ]);
  medicaidOnlyCookie = await createStaffSession(
    'medworker',
    'Medicaid Worker',
    ['medicaid'],
  );
});

test('operations reporting is program-scoped, aggregates verification rates, backlog impact, and Medicaid deadlines', async () => {
  // C-1001: SNAP resolved by agency hours alone in 2027-03.
  const a1 = await call('POST', '/v1/staff/cases/C-1001/agency-records', {
    month: '2027-03',
    program: 'snap',
    kind: 'hours',
    hours: 80,
    source: 'State wage records (SWICA)',
  });
  assert.equal(a1.status, 201);

  // C-1002: SNAP has 40 agency hours + 40 pending partner hours (would resolve shortfall if approved).
  const a2 = await call('POST', '/v1/staff/cases/C-1002/agency-records', {
    month: '2027-03',
    program: 'snap',
    kind: 'hours',
    hours: 40,
    source: 'State wage records (SWICA)',
  });
  assert.equal(a2.status, 201);

  const signer = signerFor(DEMO_PARTNERS[0].privateKey);
  const p1 = await partnerCall(
    q,
    baseEnv,
    signer,
    'POST',
    '/v1/activity-certifications',
    {
      clientCaseId: 'C-1002',
      activityTypeCode: 'WEX',
      hoursCertified: 40,
      activityStartDate: '2027-03-01',
      activityEndDate: '2027-03-31',
      certifyingOfficialName: 'Pat Supervisor',
      certifyingOfficialTitle: 'Coordinator',
    },
  );
  assert.equal(p1.status, 201);

  // C-1001 also gets a redundant pending SNAP report (already resolved by agency).
  const p2 = await partnerCall(
    q,
    baseEnv,
    signer,
    'POST',
    '/v1/activity-certifications',
    {
      clientCaseId: 'C-1001',
      activityTypeCode: 'WEX',
      hoursCertified: 20,
      activityStartDate: '2027-03-01',
      activityEndDate: '2027-03-31',
      certifyingOfficialName: 'Pat Supervisor',
      certifyingOfficialTitle: 'Coordinator',
    },
  );
  assert.equal(p2.status, 201);

  // C-1003: Medicaid resolved by agency income ($600 >= $580) in 2027-03.
  const a3 = await call('POST', '/v1/staff/cases/C-1003/agency-records', {
    month: '2027-03',
    program: 'medicaid',
    kind: 'income',
    monthlyIncome: 600,
    source: 'State wage records (SWICA)',
  });
  assert.equal(a3.status, 201);

  // Admin with both programs sees both SNAP and Medicaid plus C-1002's Medicaid deadline.
  const both = await call('GET', '/v1/staff/reporting', null, ownerCookie, {
    month: '2027-03',
  });
  assert.equal(both.status, 200);
  assert.equal(both.body.trackedCaseCount, 3);
  assert.equal(both.body.byProgram.length, 2);

  const snap = both.body.byProgram.find(p => p.program === 'snap');
  assert.equal(snap.resolution.agencyOnly, 1);
  assert.equal(snap.resolution.agencyAndPartner, 0);
  assert.equal(snap.resolution.actionNeeded, 2);
  assert.equal(snap.administrativeVerificationRate, 33.3);
  assert.equal(snap.byReason.agency_hours, 1);
  assert.equal(snap.byReason.shortfall, 2);
  assert.equal(snap.pendingReviewImpact.pendingReports, 2);
  assert.equal(snap.pendingReviewImpact.wouldResolveShortfall, 1);
  assert.equal(snap.pendingReviewImpact.redundantWithAgency, 1);

  const medicaid = both.body.byProgram.find(p => p.program === 'medicaid');
  assert.equal(medicaid.resolution.agencyOnly, 1);
  assert.equal(medicaid.byReason.agency_income, 1);
  assert.equal(both.body.upcomingDeadlines.length, 1);
  assert.equal(both.body.upcomingDeadlines[0].caseId, 'C-1002');
  // 42 CFR 435.558(a)(2), (c)(4): 5-day presumed receipt + 30-day response period starting on receipt day = notice date + 34 days.
  const expectedDue = (
    await q(
      "select (noncompliance_notice_date + 34)::text as due from tracked_cases where case_id = 'C-1002'",
    )
  )[0].due;
  assert.equal(both.body.upcomingDeadlines[0].responseDue, expectedDue);

  // Program isolation: SNAP-only worker sees only SNAP and no Medicaid deadlines.
  const snapOnly = await call(
    'GET',
    '/v1/staff/reporting',
    null,
    snapOnlyCookie,
    {month: '2027-03'},
  );
  assert.equal(snapOnly.status, 200);
  assert.deepEqual(snapOnly.body.programs, ['snap']);
  assert.equal(snapOnly.body.byProgram.length, 1);
  assert.equal(snapOnly.body.byProgram[0].program, 'snap');
  assert.deepEqual(snapOnly.body.upcomingDeadlines, []);

  // Medicaid-only worker sees only Medicaid and Medicaid deadlines.
  const medOnly = await call(
    'GET',
    '/v1/staff/reporting',
    null,
    medicaidOnlyCookie,
    {month: '2027-03'},
  );
  assert.equal(medOnly.status, 200);
  assert.deepEqual(medOnly.body.programs, ['medicaid']);
  assert.equal(medOnly.body.byProgram.length, 1);
  assert.equal(medOnly.body.upcomingDeadlines.length, 1);

  // Bad month rejected with 422.
  const bad = await call('GET', '/v1/staff/reporting', null, ownerCookie, {
    month: '2027-13',
  });
  assert.equal(bad.status, 422);
});

test('contact preferences validate inputs, keep PII out of audit log, and stay private from partners', async () => {
  // Missing phone when smsEnabled is true -> 422
  const invalid = await call(
    'POST',
    '/v1/staff/cases/C-1001/contact-preferences',
    {
      smsEnabled: true,
      smsPhone: 'not-a-phone',
    },
  );
  assert.equal(invalid.status, 422);

  // Save valid preferences across SMS, email, and mail.
  const saved = await call(
    'POST',
    '/v1/staff/cases/C-1001/contact-preferences',
    {
      smsEnabled: true,
      smsPhone: '(215) 555-0142',
      emailEnabled: true,
      emailAddress: 'resident.test@example.org',
      mailEnabled: true,
      mailAddress: {
        name: 'Jordan Resident',
        addressLine1: '123 Market St',
        addressLine2: 'Apt 4B',
        city: 'Philadelphia',
        state: 'pa',
        zip: '19107',
      },
    },
  );
  assert.equal(saved.status, 200);
  assert.equal(saved.body.preferences.smsPhone, '+12155550142');
  assert.equal(saved.body.preferences.mailAddress.state, 'PA');

  // Audit log must never contain phone, email, or street address.
  const auditRows = await q(
    "select detail from audit_log where action = 'CONTACT_PREFERENCES_UPDATED' order by id desc limit 1",
  );
  assert.equal(auditRows.length, 1);
  const serialized = JSON.stringify(auditRows[0].detail);
  assert.doesNotMatch(
    serialized,
    /2155550142|resident\.test@example\.org|123 Market St|Jordan Resident/,
  );
  assert.deepEqual(auditRows[0].detail.channelsEnabled, [
    'sms',
    'email',
    'mail',
  ]);

  // Partner compliance response never exposes contact details.
  const signer = signerFor(DEMO_PARTNERS[0].privateKey);
  const comp = await partnerCall(
    q,
    baseEnv,
    signer,
    'GET',
    '/v1/cases/C-1001/compliance',
  );
  assert.equal(comp.status, 200);
  const compText = JSON.stringify(comp.body);
  assert.doesNotMatch(
    compText,
    /2155550142|resident\.test@example\.org|123 Market St/,
  );
});

test('case correspondence is encrypted, admin-assigned, program-scoped, reviewed, and retention-gated', async () => {
  const forbiddenStatus = await call(
    'POST',
    '/v1/staff/cases/C-1001/program-status',
    {program: 'medicaid', status: 'closed', closedAt: '2020-01-31'},
    snapOnlyCookie,
  );
  assert.equal(forbiddenStatus.status, 403);

  const snapStatus = await call(
    'POST',
    '/v1/staff/cases/C-1001/program-status',
    {program: 'snap', status: 'closed', closedAt: '2020-02-01'},
    snapOnlyCookie,
  );
  assert.equal(snapStatus.status, 200);
  const medicaidStatus = await call(
    'POST',
    '/v1/staff/cases/C-1001/program-status',
    {program: 'medicaid', status: 'closed', closedAt: '2020-01-31'},
    medicaidOnlyCookie,
  );
  assert.equal(medicaidStatus.status, 200);
  const statusView = await call(
    'GET',
    '/v1/staff/cases/C-1001/program-status',
    null,
    snapOnlyCookie,
  );
  assert.deepEqual(
    statusView.body.statuses.map(item => item.program),
    ['snap'],
  );
  assert.equal(statusView.body.statuses[0].status, 'closed');

  const snapMessageId = await addCorrespondence({
    providerId: 'telnyx-correspondence-snap',
    providerEventId: 'telnyx-correspondence-event-snap',
    receivedAt: '2018-02-15T12:00:00.000Z',
    programs: ['snap'],
  });
  const medicaidMessageId = await addCorrespondence({
    providerId: 'telnyx-correspondence-medicaid',
    providerEventId: 'telnyx-correspondence-event-medicaid',
    receivedAt: '2018-01-15T12:00:00.000Z',
    programs: ['medicaid'],
  });
  const unassignedMessageId = await addCorrespondence({
    providerId: 'telnyx-correspondence-unassigned',
    providerEventId: 'telnyx-correspondence-event-unassigned',
    receivedAt: '2018-03-15T12:00:00.000Z',
  });
  const encryptedRow = (
    await q(
      `select case_id, provider, provider_message_id, provider_event_id, encryption_key_version,
            content_ciphertext, content_nonce, content_auth_tag
     from case_correspondence where id = $1`,
      [snapMessageId],
    )
  )[0];
  assert.doesNotMatch(
    Buffer.from(encryptedRow.content_ciphertext).toString('utf8'),
    /private\.sender|Private subject|Private body/,
  );
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    Buffer.from(correspondenceKey, 'base64'),
    Buffer.from(encryptedRow.content_nonce),
  );
  decipher.setAAD(
    Buffer.from(
      JSON.stringify({
        caseId: encryptedRow.case_id,
        provider: encryptedRow.provider,
        providerMessageId: encryptedRow.provider_message_id,
        providerEventId: encryptedRow.provider_event_id,
        version: encryptedRow.encryption_key_version,
      }),
    ),
  );
  decipher.setAuthTag(Buffer.from(encryptedRow.content_auth_tag));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encryptedRow.content_ciphertext)),
    decipher.final(),
  ]).toString('utf8');
  assert.match(plaintext, /private\.sender@example\.org/);

  const wrongKey = await call(
    'GET',
    '/v1/staff/cases/C-1001/correspondence',
    null,
    snapOnlyCookie,
    {},
    {
      CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1: Buffer.alloc(32, 8).toString(
        'base64',
      ),
    },
  );
  assert.equal(wrongKey.status, 503);

  const snapView = await call(
    'GET',
    '/v1/staff/cases/C-1001/correspondence',
    null,
    snapOnlyCookie,
    {},
    correspondenceEnv,
  );
  assert.equal(snapView.status, 200);
  assert.deepEqual(
    snapView.body.messages.map(item => item.id),
    [snapMessageId],
  );
  assert.equal(
    snapView.body.messages[0].senderEmail,
    'private.sender@example.org',
  );
  assert.equal(
    snapView.body.messages[0].subject,
    'Private subject telnyx-correspondence-snap',
  );
  assert.equal(snapView.body.messages[0].retentionReviewAfter, '2021-03-01');
  const hexKeyView = await call(
    'GET',
    '/v1/staff/cases/C-1001/correspondence',
    null,
    snapOnlyCookie,
    {},
    {
      CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1: Buffer.alloc(32, 9).toString(
        'hex',
      ),
    },
  );
  assert.equal(hexKeyView.status, 200);

  const adminView = await call(
    'GET',
    '/v1/staff/cases/C-1001/correspondence',
    null,
    ownerCookie,
    {},
    correspondenceEnv,
  );
  assert.deepEqual(
    new Set(adminView.body.messages.map(item => item.id)),
    new Set([snapMessageId, medicaidMessageId, unassignedMessageId]),
  );
  const unassigned = adminView.body.messages.find(
    item => item.id === unassignedMessageId,
  );
  assert.deepEqual(unassigned.programs, []);
  assert.equal(unassigned.reviewStatus, 'unreviewed');

  const assign = await call(
    'POST',
    `/v1/staff/cases/C-1001/correspondence/${unassignedMessageId}/programs`,
    {programs: ['medicaid']},
    ownerCookie,
  );
  assert.equal(assign.status, 200);
  const medicaidView = await call(
    'GET',
    '/v1/staff/cases/C-1001/correspondence',
    null,
    medicaidOnlyCookie,
    {},
    correspondenceEnv,
  );
  assert.deepEqual(
    new Set(medicaidView.body.messages.map(item => item.id)),
    new Set([medicaidMessageId, unassignedMessageId]),
  );
  assert.equal(
    medicaidView.body.messages.find(item => item.id === medicaidMessageId)
      .retentionReviewAfter,
    '2023-02-01',
  );

  const forbiddenReview = await call(
    'POST',
    `/v1/staff/cases/C-1001/correspondence/${medicaidMessageId}/review`,
    {},
    snapOnlyCookie,
  );
  assert.equal(forbiddenReview.status, 404);
  const reviewed = await call(
    'POST',
    `/v1/staff/cases/C-1001/correspondence/${snapMessageId}/review`,
    {},
    snapOnlyCookie,
  );
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.body.message.reviewStatus, 'reviewed');

  const notConfirmed = await call(
    'DELETE',
    `/v1/staff/cases/C-1001/correspondence/${snapMessageId}`,
    {retentionScheduleReviewed: false},
    ownerCookie,
  );
  assert.equal(notConfirmed.status, 422);
  const deleted = await call(
    'DELETE',
    `/v1/staff/cases/C-1001/correspondence/${snapMessageId}`,
    {retentionScheduleReviewed: true},
    ownerCookie,
  );
  assert.equal(deleted.status, 200);
  assert.equal(
    (
      await q(
        'select count(*)::int as n from case_correspondence where id = $1',
        [snapMessageId],
      )
    )[0].n,
    0,
  );
  const deletionAudit = await q(
    "select detail from audit_log where action = 'CASE_CORRESPONDENCE_DELETED'",
  );
  assert.doesNotMatch(
    JSON.stringify(deletionAudit),
    /private\.sender|Private subject|Private body/,
  );
});

test('plain-language notice preview enforces program access and privacy-safe SMS content', async () => {
  // SNAP-only worker cannot preview a Medicaid notice.
  const forbidden = await call(
    'GET',
    '/v1/staff/cases/C-1001/months/2027-03/notice-preview',
    null,
    snapOnlyCookie,
    {program: 'medicaid'},
  );
  assert.equal(forbidden.status, 403);

  // Verified SNAP month says no extra paperwork needed and keeps SMS strictly generic.
  const preview = await call(
    'GET',
    '/v1/staff/cases/C-1001/months/2027-03/notice-preview',
    null,
    snapOnlyCookie,
    {program: 'snap'},
  );
  assert.equal(preview.status, 200);
  assert.equal(preview.body.notice.actionNeeded, false);
  assert.match(preview.body.notice.subject, /no extra paperwork needed/i);
  assert.match(
    preview.body.notice.bodyText,
    /eligibility worker makes official benefit decisions/i,
  );
  assert.equal(preview.body.notice.smsText, PRIVACY_SAFE_SMS_TEXT);
  assert.doesNotMatch(
    preview.body.notice.smsText,
    /SNAP|Medicaid|C-1001|hours|exemption|medical/i,
  );
});

test('outbound delivery adapters use Telnyx and Lob, handle SMS opt-out, and report unconfigured providers', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsed = JSON.parse(init.body);
    calls.push({
      url,
      auth: init.headers.Authorization,
      idempotencyKey: init.headers['Idempotency-Key'],
      body: parsed,
    });
    if (url === 'https://api.telnyx.com/v2/messages') {
      return new Response(JSON.stringify({data: {id: 'telnyx-msg-101'}}), {
        status: 200,
      });
    }
    if (url === 'https://api.telnyx.com/v2/email_messages') {
      return new Response(JSON.stringify({data: {id: 'telnyx-email-202'}}), {
        status: 202,
      });
    }
    if (url === 'https://api.lob.com/v1/letters') {
      return new Response(JSON.stringify({id: 'ltr_lob_303'}), {status: 200});
    }
    return new Response('{}', {status: 404});
  };

  const configuredEnv = {
    TELNYX_API_KEY: 'test-telnyx-key',
    TELNYX_FROM_NUMBER: '+12155550199',
    TELNYX_EMAIL_FROM_ADDRESS: 'notices@agency.example.gov',
    TELNYX_EMAIL_REPLY_TO: 'replies@agency.example.gov',
    TELNYX_EMAIL_INBOX_ID: 'inbox_test_123',
    LOB_API_KEY: 'test-lob-key',
    LOB_FROM_NAME: 'Benefits Agency',
    LOB_FROM_ADDRESS_LINE1: '100 Agency Plaza',
    LOB_FROM_CITY: 'Philadelphia',
    LOB_FROM_STATE: 'PA',
    LOB_FROM_ZIP: '19107',
    __fetch: mockFetch,
  };

  const sent = await call(
    'POST',
    '/v1/staff/cases/C-1001/months/2027-03/notices',
    {program: 'snap'},
    ownerCookie,
    {},
    configuredEnv,
  );
  assert.equal(sent.status, 201);
  assert.equal(calls.length, 3);
  const byCh = Object.fromEntries(
    sent.body.notice.deliveries.map(d => [d.channel, d]),
  );
  assert.equal(byCh.sms.provider, 'telnyx');
  assert.equal(byCh.sms.status, 'queued');
  assert.equal(byCh.sms.providerMessageId, 'telnyx-msg-101');
  assert.equal(byCh.email.provider, 'telnyx');
  assert.equal(byCh.email.status, 'queued');
  assert.equal(byCh.email.providerMessageId, 'telnyx-email-202');
  assert.equal(byCh.mail.provider, 'lob');
  assert.equal(byCh.mail.status, 'queued');
  assert.equal(byCh.mail.providerMessageId, 'ltr_lob_303');

  // Verify Telnyx received only generic privacy-safe SMS text.
  const smsCall = calls.find(c => c.url.includes('telnyx'));
  assert.equal(smsCall.body.text, PRIVACY_SAFE_SMS_TEXT);
  const emailCall = calls.find(c => c.url.endsWith('/email_messages'));
  assert.equal(emailCall.body.text_body.length > 0, true);
  assert.equal(emailCall.body.reply_to, 'replies@agency.example.gov');
  assert.equal(
    emailCall.idempotencyKey,
    `notice-${sent.body.notice.id.slice(2)}-email`,
  );

  // Telnyx STOP opt-out (40300) is recorded cleanly as OPTED_OUT.
  const optOutFetch = async () =>
    new Response(
      JSON.stringify({
        errors: [{code: '40300', title: 'Blocked due to STOP message'}],
      }),
      {status: 403},
    );
  const optOut = await call(
    'POST',
    '/v1/staff/cases/C-1001/months/2027-03/notices',
    {program: 'snap', channels: ['sms']},
    ownerCookie,
    {},
    {
      TELNYX_API_KEY: 'k',
      TELNYX_FROM_NUMBER: '+12155550199',
      __fetch: optOutFetch,
    },
  );
  assert.equal(optOut.status, 201);
  assert.equal(optOut.body.notice.deliveries[0].status, 'opted_out');
  assert.equal(optOut.body.notice.deliveries[0].errorCode, 'OPTED_OUT');
  const optedOutPreferences = await call(
    'GET',
    '/v1/staff/cases/C-1001/contact-preferences',
  );
  assert.equal(optedOutPreferences.body.preferences.smsEnabled, false);

  // Unconfigured providers make zero network calls and record "unconfigured".
  let networkTouched = false;
  const unconfigured = await call(
    'POST',
    '/v1/staff/cases/C-1001/months/2027-03/notices',
    {program: 'snap'},
    ownerCookie,
    {},
    {
      __fetch: async () => {
        networkTouched = true;
        throw new Error('should not fetch');
      },
    },
  );
  assert.equal(unconfigured.status, 201);
  assert.equal(networkTouched, false);
  assert.ok(
    unconfigured.body.notice.deliveries.every(d => d.status === 'unconfigured'),
  );
});

test('approving a partner report that resolves a shortfall automatically triggers a client notice', async () => {
  // Enable email for C-1002 (no secrets configured, so delivery records as unconfigured cleanly).
  const pref = await call(
    'POST',
    '/v1/staff/cases/C-1002/contact-preferences',
    {
      emailEnabled: true,
      emailAddress: 'c1002@example.org',
    },
  );
  assert.equal(pref.status, 200);

  // Find C-1002's pending 40-hour SNAP report in the queue (created in the first test).
  const queue = await call('GET', '/v1/staff/queue');
  const pending = queue.body.items.find(
    i => i.clientCaseId === 'C-1002' && i.status === 'pending',
  );
  assert.ok(pending);
  assert.equal(
    pending.monthlyVerification.approvalEffect,
    'would_resolve_shortfall',
  );

  const decided = await call(
    'POST',
    `/v1/staff/submissions/${pending.id}/decision`,
    {
      decision: 'approve',
      notes: 'Verified hours',
    },
  );
  assert.equal(decided.status, 200);
  assert.ok(decided.body.noticeId);
  assert.equal(decided.body.noticeDeliveries.length, 1);
  assert.equal(decided.body.noticeDeliveries[0].channel, 'email');
  assert.equal(decided.body.noticeDeliveries[0].status, 'unconfigured');
});

test('signed-in resident on consent portal sees own verification status and notice history', async () => {
  // Unauthenticated calls are rejected with 401.
  const unauthStatus = await call(
    'GET',
    '/v1/person/verification-status',
    null,
    {},
  );
  assert.equal(unauthStatus.status, 401);
  const unauthNotices = await call('GET', '/v1/person/notices', null, {});
  assert.equal(unauthNotices.status, 401);

  // Issue one-time code for C-1001 and sign in as resident.
  const issued = await call('POST', '/v1/staff/people/C-1001/access-code');
  assert.equal(issued.status, 201);
  const signedIn = await handle(
    {
      method: 'POST',
      path: '/v1/person/sign-in',
      query: {},
      body: {caseId: 'C-1001', code: issued.body.code},
      rawBody: '',
      headers: {},
      ip: '10.30.0.5',
    },
    q,
    baseEnv,
  );
  assert.equal(signedIn.status, 200);
  const personCookie = {cookie: signedIn.headers['Set-Cookie'].split(';')[0]};

  // Add a current-month SNAP agency record for C-1001 so it appears in the resident's 24-month window.
  const currentMonth = new Date().toISOString().slice(0, 7);
  const currentRec = await call(
    'POST',
    '/v1/staff/cases/C-1001/agency-records',
    {
      month: currentMonth,
      program: 'snap',
      kind: 'hours',
      hours: 80,
      source: 'State wage records (SWICA)',
    },
  );
  assert.equal(currentRec.status, 201);

  const statusRes = await call(
    'GET',
    '/v1/person/verification-status',
    null,
    personCookie,
  );
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.caseId, 'C-1001');
  const shown = statusRes.body.months.find(m => m.month === currentMonth);
  assert.ok(shown);
  const snapMonth = shown.results.find(r => r.program === 'snap');
  assert.equal(snapMonth.status, 'met');
  assert.equal(snapMonth.actionNeeded, false);
  assert.match(snapMonth.headline, /no extra paperwork needed/i);

  const noticesRes = await call(
    'GET',
    '/v1/person/notices',
    null,
    personCookie,
  );
  assert.equal(noticesRes.status, 200);
  assert.equal(noticesRes.body.caseId, 'C-1001');
  assert.ok(noticesRes.body.notices.length >= 1);
  assert.equal(noticesRes.body.notices[0].caseId, undefined); // resident response omits redundant internal fields
  assert.ok(Array.isArray(noticesRes.body.notices[0].deliveries));
});

test('OpenAPI 3.1 spec documents reporting, contact preferences, notices, and resident status endpoints', async () => {
  const spec = await call('GET', '/openapi.json', null, {});
  assert.equal(spec.status, 200);
  assert.match(
    spec.body.info.description,
    /\/developer\/api#partner-onboarding/,
  );
  assert.match(
    spec.body.info.description,
    /staging origin and test details the agency has expressly approved/,
  );
  for (const p of [
    '/v1/staff/reporting',
    '/v1/staff/cases/{caseId}/contact-preferences',
    '/v1/staff/cases/{caseId}/months/{month}/notice-preview',
    '/v1/staff/cases/{caseId}/months/{month}/notices',
    '/v1/staff/cases/{caseId}/notices',
    '/v1/webhooks/telnyx',
    '/v1/staff/cases/{caseId}/program-status',
    '/v1/staff/cases/{caseId}/correspondence',
    '/v1/staff/cases/{caseId}/correspondence/{messageId}/programs',
    '/v1/webhooks/lob',
    '/v1/person/verification-status',
    '/v1/person/notices',
  ]) {
    assert.ok(spec.body.paths[p], `OpenAPI spec missing ${p}`);
  }
});

test('OpenAPI documents eligibility conflict sources and supersede contracts', async () => {
  const response = await call('GET', '/openapi.json', null, {});
  assert.equal(response.status, 200);
  const {paths, components} = response.body;

  const sources = paths['/v1/staff/cases/{caseId}/eligibility-sources'].get;
  assert.ok(sources);
  assert.deepEqual(
    Object.keys(
      sources.responses[200].content['application/json'].schema.properties,
    ),
    [
      'success',
      'caseId',
      'profileVersions',
      'agencyFacts',
      'agencyRecords',
      'partnerReports',
    ],
  );

  const supersedePaths = [
    '/v1/staff/cases/{caseId}/eligibility-profile/versions/{versionId}/supersede',
    '/v1/staff/cases/{caseId}/agency-facts/{factId}/supersede',
    '/v1/staff/cases/{caseId}/agency-records/{recordId}/supersede',
    '/v1/staff/cases/{caseId}/partner-reports/{reportId}/supersede',
  ];
  for (const path of supersedePaths) {
    const operation = paths[path]?.post;
    assert.ok(operation, `OpenAPI spec missing POST ${path}`);
    assert.equal(
      operation.requestBody.content['application/json'].schema.$ref,
      '#/components/schemas/ResolutionReasonRequest',
    );
    for (const status of [403, 409, 422]) {
      assert.ok(operation.responses[status], `POST ${path} missing ${status}`);
    }
  }

  const reason = components.schemas.ResolutionReasonRequest;
  assert.deepEqual(reason.required, ['reason']);
  assert.equal(reason.properties.reason.minLength, 1);
  assert.equal(reason.properties.reason.maxLength, 500);
  assert.match(reason.properties.reason.description, /whitespace-only/);
  assert.match(reason.properties.reason.description, /Social Security number/);
});
