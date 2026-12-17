// The person's consent: one-time codes, person sign-in, giving and stopping consent, and the partner check.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {DEMO_PARTNERS} from '../src/partner-reporting/store.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {
  normalizeCode,
  PERSON_MAXIMUM_FAILED_TRIES,
  MAX_CONSENT_DAYS,
} from '../src/partner-reporting/person-consent.js';
import {signerFor, partnerCall} from './partner-request.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

setBreachRangeLookup(async () => '');
const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'https://reports.example.gov',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
let q;
let staff;
let address = 0;
const call = (method, path, body = null, headers = {}) => {
  address += 1;
  return handle(
    {
      method,
      path,
      body,
      rawBody: '',
      headers,
      ip: `10.9.${Math.floor(address / 250)}.${address % 250}`,
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
};
const cookieOf = r => ({cookie: r.headers['Set-Cookie'].split(';')[0]});
const day = offset =>
  new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const eastsideRow = () =>
  DEMO_PARTNERS.find(p => p.name.startsWith('Eastside'));
const report = caseId => ({
  clientCaseId: caseId,
  activityTypeCode: 'WEX',
  hoursCertified: 10,
  activityStartDate: '2026-11-01',
  activityEndDate: '2026-11-30',
  certifyingOfficialName: 'A. Rivera',
  certifyingOfficialTitle: 'Manager',
});

async function codeFor(caseId) {
  const r = await call(
    'POST',
    `/v1/staff/people/${caseId}/access-code`,
    null,
    staff,
  );
  assert.equal(r.status, 201);
  return r.body.code;
}
async function personSignIn(caseId) {
  const r = await call('POST', '/v1/person/sign-in', {
    caseId,
    code: await codeFor(caseId),
  });
  assert.equal(r.status, 200);
  return cookieOf(r);
}
async function partnerIdOf(name) {
  return (await q('select id from partners where name = $1', [name]))[0].id;
}

before(async () => {
  const pg = new PGlite();
  const rawQ = async (text, params = []) => (await pg.query(text, params)).rows;
  rawQ.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    displayName: 'Agency Owner',
    password: 'river lantern copper meadow',
  });
  staff = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'owner',
      password: 'river lantern copper meadow',
    })
  ).headers;
});

test('codes are 12 characters in 3 groups with no look-alike letters, typed in any case or spacing', async () => {
  const code = await codeFor('C-8001');
  assert.match(
    code,
    /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/,
  );
  const r = await call('POST', '/v1/person/sign-in', {
    caseId: 'C-8001',
    code: code.toLowerCase().replace(/-/g, ' '),
  });
  assert.equal(r.status, 200);
  const cookie = r.headers['Set-Cookie'];
  for (const part of [
    'HttpOnly',
    'Secure',
    'SameSite=Strict',
    'Path=/v1/person',
    'Max-Age=3600',
  ])
    assert.ok(cookie.includes(part), part);
  assert.equal(normalizeCode(' ab-cd '), 'ABCD');
});

test('a code works once, a new code replaces an unused one, and an expired code fails', async () => {
  const code = await codeFor('C-8002');
  assert.equal(
    (await call('POST', '/v1/person/sign-in', {caseId: 'C-8002', code})).status,
    200,
  );
  assert.equal(
    (await call('POST', '/v1/person/sign-in', {caseId: 'C-8002', code})).status,
    401,
    'used once',
  );
  const first = await codeFor('C-8002');
  const second = await codeFor('C-8002');
  assert.equal(
    (await call('POST', '/v1/person/sign-in', {caseId: 'C-8002', code: first}))
      .status,
    401,
    'replaced',
  );
  await q(
    "update person_codes set expires_at = now() - interval '1 minute' where case_id = 'C-8002' and used_at is null",
  );
  assert.equal(
    (await call('POST', '/v1/person/sign-in', {caseId: 'C-8002', code: second}))
      .status,
    401,
    'expired',
  );
});

test('five wrong codes lock the case for 15 minutes, even for the right code', async () => {
  const code = await codeFor('C-8003');
  for (let i = 0; i < PERSON_MAXIMUM_FAILED_TRIES; i++)
    await call('POST', '/v1/person/sign-in', {
      caseId: 'C-8003',
      code: 'AAAA-BBBB-CCCC',
    });
  assert.equal(
    (await call('POST', '/v1/person/sign-in', {caseId: 'C-8003', code})).status,
    401,
  );
  await q(
    "update person_access set locked_until = now() - interval '1 second' where case_id = 'C-8003'",
  );
  assert.equal(
    (await call('POST', '/v1/person/sign-in', {caseId: 'C-8003', code})).status,
    200,
    'works once the lock ends',
  );
});

test('a person session ends after 15 minutes idle; only signed-in people reach consent', async () => {
  assert.equal((await call('GET', '/v1/person/consents')).status, 401);
  const cookie = await personSignIn('C-8004');
  assert.equal(
    (await call('GET', '/v1/person/session', null, cookie)).body.caseId,
    'C-8004',
  );
  await q(
    "update person_sessions set last_seen_at = now() - interval '16 minutes' where case_id = 'C-8004'",
  );
  assert.equal(
    (await call('GET', '/v1/person/session', null, cookie)).status,
    401,
  );
});

test('a partner report counts only while the person has said yes to that partner', async () => {
  const signer = signerFor(eastsideRow().privateKey);
  const before = await partnerCall(
    q,
    env,
    signer,
    'POST',
    '/v1/activity-certifications',
    report('C-8005'),
  );
  assert.equal(before.status, 403);
  assert.equal(before.body.code, 'CONSENT_REQUIRED');
  assert.equal(
    (await partnerCall(q, env, signer, 'GET', '/v1/cases/C-8005/compliance'))
      .status,
    403,
    'no reading either',
  );

  const cookie = await personSignIn('C-8005');
  const listed = await call('GET', '/v1/person/consents', null, cookie);
  assert.ok(
    listed.body.notice.some(line => line.includes('not told which benefits')),
  );
  const partnerId = await partnerIdOf(eastsideRow().name);
  assert.ok(listed.body.partners.some(p => p.id === partnerId));
  assert.ok(
    !listed.body.partners.some(p => p.name.startsWith('Riverbend')),
    'partners without an agreement are not offered',
  );

  assert.equal(
    (
      await call(
        'POST',
        '/v1/person/consents',
        {partnerId, endsOn: day(MAX_CONSENT_DAYS + 1)},
        cookie,
      )
    ).status,
    422,
    'over 365 days',
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/person/consents',
        {partnerId, endsOn: day(-1)},
        cookie,
      )
    ).status,
    422,
    'in the past',
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/person/consents',
        {partnerId, endsOn: day(90)},
        cookie,
      )
    ).status,
    201,
  );
  const after = await partnerCall(
    q,
    env,
    signer,
    'POST',
    '/v1/activity-certifications',
    report('C-8005'),
  );
  assert.equal(after.status, 201);
  assert.ok(
    after.body.checks.some(
      c => c.check === 'Person consent' && c.result === 'pass',
    ),
  );

  assert.equal(
    (await call('POST', '/v1/person/consents/revoke', {partnerId}, cookie))
      .status,
    200,
  );
  assert.equal(
    (
      await partnerCall(
        q,
        env,
        signer,
        'POST',
        '/v1/activity-certifications',
        report('C-8005'),
      )
    ).body.code,
    'CONSENT_REQUIRED',
  );
  assert.equal(
    (await call('POST', '/v1/person/consents/revoke', {partnerId}, cookie))
      .status,
    404,
    'nothing left to stop',
  );
});

test('a yes that has ended no longer counts, and the database refuses a yes longer than 365 days', async () => {
  const signer = signerFor(eastsideRow().privateKey);
  const partnerId = await partnerIdOf(eastsideRow().name);
  await q(
    `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
           values ('C-8006', $1, 'test', current_date - 30, current_date - 1, 'test')`,
    [partnerId],
  );
  assert.equal(
    (
      await partnerCall(
        q,
        env,
        signer,
        'POST',
        '/v1/activity-certifications',
        report('C-8006'),
      )
    ).body.code,
    'CONSENT_REQUIRED',
  );
  await assert.rejects(
    q(
      `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
           values ('C-8007', $1, 'test', current_date, current_date + 366, 'test')`,
      [partnerId],
    ),
    /check/i,
  );
});

test('a new yes replaces the older one for the same partner, and the audit log holds no code', async () => {
  const cookie = await personSignIn('C-8008');
  const partnerId = await partnerIdOf(eastsideRow().name);
  await call(
    'POST',
    '/v1/person/consents',
    {partnerId, endsOn: day(30)},
    cookie,
  );
  await call(
    'POST',
    '/v1/person/consents',
    {partnerId, endsOn: day(200)},
    cookie,
  );
  const rows = await q(
    "select status, ends_on from partner_consents where case_id = 'C-8008' order by id",
  );
  assert.deepEqual(
    rows.map(r => r.status),
    ['inactive', 'active'],
  );
  const codes = await q(
    "select count(*)::int as n from audit_log where action = 'PERSON_CODE_ISSUED'",
  );
  assert.ok(codes[0].n > 0);
  const issued = await call(
    'POST',
    '/v1/staff/people/C-8009/access-code',
    null,
    staff,
  );
  const text = (
    await q("select string_agg(detail::text, ' ') as t from audit_log")
  )[0].t;
  assert.ok(
    !text.includes(issued.body.code) &&
      !text.includes(normalizeCode(issued.body.code)),
  );
  for (const action of [
    'PERSON_SIGNED_IN',
    'CONSENT_GIVEN',
    'CONSENT_STOPPED',
    'CONSENT_REFUSED',
    'PERSON_SIGN_IN_REFUSED',
  ])
    assert.ok(
      (await q('select 1 from audit_log where action = $1', [action])).length,
      action,
    );
});

test('tries made at once cannot pass the limit, and a code cannot sign in twice at once', async () => {
  const code = await codeFor('C-8011');
  const guesses = await Promise.all(
    Array.from({length: 12}, () =>
      call('POST', '/v1/person/sign-in', {
        caseId: 'C-8011',
        code: 'AAAA-BBBB-CCCC',
      }),
    ),
  );
  assert.ok(guesses.every(r => r.status === 401));
  const tries = (
    await q(
      "select count(*)::int as n from audit_log where action = 'PERSON_SIGN_IN_REFUSED' and detail->>'reason' = 'wrong or used code' and actor = 'person:C-8011'",
    )
  )[0].n;
  assert.equal(
    tries,
    PERSON_MAXIMUM_FAILED_TRIES,
    'only 5 guesses reached the code check',
  );
  await q(
    "update person_access set locked_until = now() - interval '1 second' where case_id = 'C-8011'",
  );
  const both = await Promise.all(
    [1, 2].map(() =>
      call('POST', '/v1/person/sign-in', {caseId: 'C-8011', code}),
    ),
  );
  assert.deepEqual(both.map(r => r.status).sort(), [200, 401]);
});

test('a report sent after the yes was stopped is refused by the insert itself', async () => {
  const signer = signerFor(eastsideRow().privateKey);
  const partnerId = await partnerIdOf(eastsideRow().name);
  await q(
    `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
           values ('C-8012', $1, 'test', current_date, current_date + 30, 'test')`,
    [partnerId],
  );
  // Stop the yes between the consent check and the insert, by stopping it inside the check's query.
  const original = q;
  q = async (text, params) => {
    const rows = await original(text, params);
    if (
      /from partner_consents where case_id/.test(text) &&
      params[0] === 'C-8012'
    )
      await original(
        "update partner_consents set status = 'inactive' where case_id = 'C-8012'",
      );
    return rows;
  };
  q.tx = original.tx;
  const r = await partnerCall(
    q,
    env,
    signer,
    'POST',
    '/v1/activity-certifications',
    report('C-8012'),
  );
  q = original;
  assert.equal(r.status, 403);
  assert.equal(
    (
      await q(
        "select count(*)::int as n from submissions where case_id = 'C-8012'",
      )
    )[0].n,
    0,
  );
});

test('only signed-in staff issue codes', async () => {
  assert.equal(
    (await call('POST', '/v1/staff/people/C-8010/access-code')).status,
    401,
  );
  assert.equal(
    (await call('POST', '/v1/staff/people/bad%20id/access-code', null, staff))
      .status,
    422,
  );
});

test('staff see every yes and stop on a case, and stop a yes when the person calls', async () => {
  const caseId = 'C-8100';
  const person = await personSignIn(caseId);
  const eastside = await partnerIdOf(eastsideRow().name);
  assert.equal(
    (
      await call(
        'POST',
        '/v1/person/consents',
        {partnerId: eastside, endsOn: day(30)},
        person,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/person/consents',
        {partnerId: eastside, endsOn: day(60)},
        person,
      )
    ).status,
    201,
  );
  let list = await call(
    'GET',
    `/v1/staff/cases/${caseId}/consents`,
    null,
    staff,
  );
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.consents.map(c => [c.status, c.inEffect, c.endsOn]),
    [
      ['active', true, day(60)],
      ['inactive', false, day(30)],
    ],
  );
  assert.equal(list.body.consents[0].grantedBy, 'person:' + caseId);

  const stop = await call(
    'POST',
    `/v1/staff/cases/${caseId}/consents/revoke`,
    {partnerId: eastside},
    staff,
  );
  assert.equal(stop.status, 200);
  list = await call('GET', `/v1/staff/cases/${caseId}/consents`, null, staff);
  assert.equal(list.body.consents[0].status, 'inactive');
  assert.equal(list.body.consents[0].stoppedBy, 'staff:owner');
  const entry = (
    await q(
      "select actor, detail from audit_log where action = 'CONSENT_STOPPED' order by id desc limit 1",
    )
  )[0];
  assert.equal(entry.actor, 'staff:owner');
  assert.equal(entry.detail.caseId, caseId);
  // The partner is refused from then on.
  const refused = await partnerCall(
    q,
    env,
    signerFor(eastsideRow().privateKey),
    'POST',
    '/v1/activity-certifications',
    report(caseId),
  );
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'CONSENT_REQUIRED');
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/cases/${caseId}/consents/revoke`,
        {partnerId: eastside},
        staff,
      )
    ).status,
    404,
  );
});

test('only signed-in staff see or stop consents, and a bad case number is refused', async () => {
  assert.equal(
    (await call('GET', '/v1/staff/cases/C-1001/consents')).status,
    401,
  );
  assert.equal(
    (
      await call('POST', '/v1/staff/cases/C-1001/consents/revoke', {
        partnerId: 1,
      })
    ).status,
    401,
  );
  assert.equal(
    (await call('GET', '/v1/staff/cases/ab/consents', null, staff)).status,
    422,
  );
  const person = await personSignIn('C-8101');
  assert.equal(
    (await call('GET', '/v1/staff/cases/C-8101/consents', null, person)).status,
    401,
  );
});
