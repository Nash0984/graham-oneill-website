import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {DEMO_PARTNERS, ensureSchema} from '../src/partner-reporting/store.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';
import {grantConsent} from './partner-request.js';

const env = {
  PUBLIC_ORIGIN: 'https://agency.example.test',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
const ADMIN_PASSWORD = 'river lantern copper meadow';
const ACTIVE_PASSWORD = 'quiet orchard ladder stone';
let q;
let admin;
let nextIp = 1;
let partnerIds;

function call(method, path, {body = null, headers = {}, query = {}} = {}) {
  return handle(
    {
      method,
      path,
      body,
      headers,
      query,
      ip: `198.51.100.${nextIp++}`,
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
}

async function createAccount(partnerId, username) {
  return call('POST', `/v1/staff/partners/${partnerId}/users`, {
    body: {username, displayName: `${username} User`},
    headers: admin.headers,
  });
}

async function signIn(username, password) {
  return call('POST', '/v1/partner/mobile/sign-in', {
    body: {username, password},
    headers: {'x-session-mode': 'bearer'},
  });
}

function partnerHeaders(token) {
  return {authorization: `Bearer ${token}`};
}

async function activatePartnerAccount(partnerId, username) {
  const created = await createAccount(partnerId, username);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const signedIn = await signIn(username, created.body.temporaryPassword);
  assert.equal(signedIn.status, 200, JSON.stringify(signedIn.body));
  const changed = await call('POST', '/v1/partner/mobile/password', {
    headers: partnerHeaders(signedIn.body.sessionToken),
    body: {
      currentPassword: created.body.temporaryPassword,
      newPassword: ACTIVE_PASSWORD,
    },
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  return {created, session: signedIn.body};
}

before(async () => {
  setBreachRangeLookup(async () => '');
  const pg = new PGlite();
  const rawQuery = async (text, params = []) =>
    (await pg.query(text, params)).rows;
  rawQuery.tx = statements =>
    pg.transaction(async tx => {
      const output = [];
      for (const [text, params] of statements)
        output.push((await tx.query(text, params)).rows);
      return output;
    });
  await ensureSchema(rawQuery);
  ({agencyQuery: q} = await provisionTestAgency(rawQuery));
  await provisionAgencyAdmin(rawQuery, {
    agencyKey: env.AGENCY_KEY,
    username: 'agency.owner',
    displayName: 'Agency Owner',
    password: ADMIN_PASSWORD,
  });
  admin = await signInAgencyAdmin(q, env, {
    username: 'agency.owner',
    password: ADMIN_PASSWORD,
  });
  partnerIds = Object.fromEntries(
    (
      await q('select id, name from partners where name = any($1::text[])', [
        DEMO_PARTNERS.slice(0, 2).map(partner => partner.name),
      ])
    ).map(row => [row.name, row.id]),
  );
});

test('partner account needs a password change and reads only status fields', async () => {
  const partnerId = partnerIds['Eastside Workforce Center'];
  const created = await createAccount(partnerId, 'east.mobile');
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const temporaryPassword = created.body.temporaryPassword;
  assert.equal(temporaryPassword.length, 20);
  const listed = await call('GET', `/v1/staff/partners/${partnerId}/users`, {
    headers: admin.headers,
  });
  assert.equal(listed.status, 200);
  assert.equal(listed.body.users[0].username, 'east.mobile');
  assert.equal('temporaryPassword' in listed.body.users[0], false);
  assert.equal('passwordHash' in listed.body.users[0], false);
  const stored = (
    await q('select password_hash from partner_users where username = $1', [
      'east.mobile',
    ])
  )[0].password_hash;
  assert.match(stored, /^scrypt\$/);
  assert.ok(!stored.includes(temporaryPassword));

  const firstSignIn = await signIn('east.mobile', temporaryPassword);
  assert.equal(firstSignIn.status, 200);
  assert.equal(firstSignIn.body.user.mustChangePassword, true);
  const token = firstSignIn.body.sessionToken;
  assert.equal(token.length, 43);
  const tokenHash = (
    await q(
      'select token_hash from partner_sessions where user_id = (select id from partner_users where username = $1)',
      ['east.mobile'],
    )
  )[0].token_hash;
  assert.equal(
    tokenHash,
    crypto.createHash('sha256').update(token).digest('hex'),
  );
  assert.notEqual(tokenHash, token);

  const blocked = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(token),
    query: {caseId: 'C-7100'},
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED');

  const changed = await call('POST', '/v1/partner/mobile/password', {
    headers: partnerHeaders(token),
    body: {
      currentPassword: temporaryPassword,
      newPassword: ACTIVE_PASSWORD,
    },
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  const session = await call('GET', '/v1/partner/mobile/session', {
    headers: partnerHeaders(token),
  });
  assert.equal(session.body.user.mustChangePassword, false);

  await grantConsent(q, 'C-7100', ['Eastside Workforce Center']);
  await q(
    `insert into submissions
       (partner_id, kind, case_id, body, hours, citation, status, report_id)
     values ($1, 'activity', 'C-7100', '{"program":"snap"}', 12,
             'test citation', 'pending', 'mobile-report-1')`,
    [partnerId],
  );
  const statuses = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(token),
    query: {caseId: 'C-7100'},
  });
  assert.equal(statuses.status, 200, JSON.stringify(statuses.body));
  assert.equal(statuses.body.reports.length, 1);
  assert.equal(statuses.body.reports[0].status, 'pending');
  assert.equal(statuses.body.reports[0].reportId, 'mobile-report-1');
  assert.equal('report' in statuses.body.reports[0], false);
  assert.equal('body' in statuses.body.reports[0], false);

  const cookieSignIn = await call('POST', '/v1/partner/mobile/sign-in', {
    body: {username: 'east.mobile', password: ACTIVE_PASSWORD},
  });
  assert.equal(cookieSignIn.status, 200);
  assert.equal('sessionToken' in cookieSignIn.body, false);
  const cookie = cookieSignIn.headers['Set-Cookie'].split(';')[0];
  const cookieSession = await call('GET', '/v1/partner/mobile/session', {
    headers: {cookie},
  });
  assert.equal(cookieSession.status, 200);
  assert.equal(cookieSession.body.user.username, 'east.mobile');
  assert.equal(
    (
      await call('POST', '/v1/partner/mobile/sign-out', {
        headers: {cookie},
      })
    ).status,
    200,
  );

  const signedOut = await call('POST', '/v1/partner/mobile/sign-out', {
    headers: partnerHeaders(token),
  });
  assert.equal(signedOut.status, 200);
  assert.equal(
    (
      await call('GET', '/v1/partner/mobile/session', {
        headers: partnerHeaders(token),
      })
    ).status,
    401,
  );
});

test('partner account status lookup cannot show another organization reports', async () => {
  const eastside = partnerIds['Eastside Workforce Center'];
  const lakeshore = partnerIds['Lakeshore Job Club'];
  await grantConsent(q, 'C-7101', [
    'Eastside Workforce Center',
    'Lakeshore Job Club',
  ]);
  await q(
    `insert into submissions
       (partner_id, kind, case_id, body, hours, citation, status, report_id)
     values
       ($1, 'activity', 'C-7101', '{"program":"snap"}', 10, 'test', 'approved', 'east-report'),
       ($2, 'exemption', 'C-7101', '{"program":"snap"}', 0, 'test', 'returned', 'lake-report')`,
    [eastside, lakeshore],
  );

  const {session: eastSession} = await activatePartnerAccount(
    eastside,
    'east.read',
  );
  const {session: lakeSession} = await activatePartnerAccount(
    lakeshore,
    'lake.read',
  );
  const eastRows = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(eastSession.sessionToken),
    query: {caseId: 'C-7101'},
  });
  const lakeRows = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(lakeSession.sessionToken),
    query: {caseId: 'C-7101'},
  });
  assert.deepEqual(
    eastRows.body.reports.map(report => report.reportId),
    ['east-report'],
  );
  assert.deepEqual(
    lakeRows.body.reports.map(report => report.reportId),
    ['lake-report'],
  );
});

test('partner status changes revoke sessions and reset passwords only once', async () => {
  const partnerId = partnerIds['Eastside Workforce Center'];
  const created = await createAccount(partnerId, 'east.status');
  const session = await signIn('east.status', created.body.temporaryPassword);
  const headers = admin.headers;

  const turnedOff = await call(
    'POST',
    `/v1/staff/partners/${partnerId}/users/east.status/status`,
    {headers, body: {active: false}},
  );
  assert.equal(turnedOff.status, 200);
  assert.equal(turnedOff.body.user.status, 'turned off');
  assert.equal(
    (
      await call('GET', '/v1/partner/mobile/session', {
        headers: partnerHeaders(session.body.sessionToken),
      })
    ).status,
    401,
  );

  const turnedOn = await call(
    'POST',
    `/v1/staff/partners/${partnerId}/users/east.status/status`,
    {headers, body: {active: true}},
  );
  assert.equal(turnedOn.status, 200);
  assert.equal(turnedOn.body.temporaryPassword.length, 20);
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/partners/${partnerId}/users/east.status/status`,
        {headers, body: {active: true}},
      )
    ).status,
    409,
  );
  assert.equal(
    (await signIn('east.status', turnedOn.body.temporaryPassword)).status,
    200,
  );

  const expiredAccount = await createAccount(partnerId, 'east.expired');
  await q(
    `update partner_users
     set password_set_at = now() - interval '25 hours'
     where username = 'east.expired'`,
  );
  const listed = await call('GET', `/v1/staff/partners/${partnerId}/users`, {
    headers,
  });
  const expiredRow = listed.body.users.find(
    user => user.username === 'east.expired',
  );
  assert.equal(expiredRow.status, 'temporary password expired');
  assert.equal(
    (await signIn('east.expired', expiredAccount.body.temporaryPassword))
      .status,
    401,
  );
  const resetExpired = await call(
    'POST',
    `/v1/staff/partners/${partnerId}/users/east.expired/status`,
    {headers, body: {active: true}},
  );
  assert.equal(resetExpired.status, 200);
  assert.equal(
    (await signIn('east.expired', resetExpired.body.temporaryPassword)).status,
    200,
  );
});

test('status lookup requires current consent and an approved partner organization', async () => {
  const partnerId = partnerIds['Eastside Workforce Center'];
  const {session} = await activatePartnerAccount(partnerId, 'east.consent');
  const token = session.sessionToken;

  const noConsent = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(token),
    query: {caseId: 'C-7102'},
  });
  assert.equal(noConsent.status, 403);
  assert.equal(noConsent.body.code, 'CONSENT_REQUIRED');

  await grantConsent(q, 'C-7102', ['Eastside Workforce Center']);
  const withoutCase = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(token),
    query: {},
  });
  assert.equal(withoutCase.status, 422);
  assert.match(withoutCase.body.error, /case number/i);

  await q("update partners set status = 'suspended' where id = $1", [
    partnerId,
  ]);
  const suspended = await call('GET', '/v1/partner/mobile/submissions', {
    headers: partnerHeaders(token),
    query: {caseId: 'C-7102'},
  });
  assert.equal(suspended.status, 403);
  assert.equal(suspended.body.code, 'PARTNER_SUSPENDED');
});

test('OpenAPI describes partner mobile sign-in, status lookup, and admin accounts', async () => {
  const response = await call('GET', '/openapi.json');
  assert.equal(response.status, 200);
  for (const path of [
    '/v1/partner/mobile/sign-in',
    '/v1/partner/mobile/session',
    '/v1/partner/mobile/sign-out',
    '/v1/partner/mobile/password',
    '/v1/partner/mobile/submissions',
    '/v1/staff/partners/{partnerId}/users',
    '/v1/staff/partners/{partnerId}/users/{username}/status',
  ]) {
    assert.ok(response.body.paths[path], `OpenAPI spec missing ${path}`);
  }
  assert.equal(
    response.body.components.securitySchemes.partnerMobileSession.scheme,
    'bearer',
  );
});
