// Mobile companion endpoints: shared design theme sync, bearer-token sessions, and resident status.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
} from './agency-fixture.js';

setBreachRangeLookup(async () => '');
const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'https://reports.example.gov',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};

let q, agencyQuery;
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
      ip: `10.11.${Math.floor(address / 250)}.${address % 250}`,
      agencyKey: env.AGENCY_KEY,
    },
    agencyQuery,
    env,
  );
};

before(async () => {
  const pg = new PGlite();
  q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery} = await provisionTestAgency(q));
  await provisionAgencyAdmin(q, {
    agencyKey: env.AGENCY_KEY,
    username: 'mobile.owner',
    displayName: 'Mobile Owner',
    password: 'calm-river-lantern-4829',
  });
});

test('GET /v1/design-theme returns agency branding and POST /v1/design-theme is restricted to platform admins', async () => {
  const initial = await call('GET', '/v1/design-theme');
  assert.equal(initial.status, 200);
  assert.equal(initial.body.themeId, 'uswds');
  assert.equal(initial.body.displayName, DEFAULT_TEST_AGENCY.displayName);
  assert.equal(initial.body.themes.length, 6);

  const rejected = await call('POST', '/v1/design-theme', {
    themeId: 'editorial',
  });
  assert.equal(rejected.status, 403);
});

test('Bearer session tokens work for mobile staff and resident flows without exposing tokens to web browsers', async () => {
  // Standard browser sign-in does NOT return sessionToken in JSON
  const browserSignIn = await call('POST', '/v1/staff/sign-in', {
    username: 'mobile.owner',
    password: 'calm-river-lantern-4829',
  });
  assert.equal(browserSignIn.status, 200);
  assert.equal(browserSignIn.body.sessionToken, undefined);

  // Mobile bearer-mode sign-in returns sessionToken
  const mobileStaffSignIn = await call(
    'POST',
    '/v1/staff/sign-in',
    {username: 'mobile.owner', password: 'calm-river-lantern-4829'},
    {'x-session-mode': 'bearer'},
  );
  assert.equal(mobileStaffSignIn.status, 200);
  assert.equal(typeof mobileStaffSignIn.body.sessionToken, 'string');
  const staffAuth = {
    authorization: `Bearer ${mobileStaffSignIn.body.sessionToken}`,
  };

  const queue = await call('GET', '/v1/staff/queue', null, staffAuth);
  assert.equal(queue.status, 200);
  assert.ok(Array.isArray(queue.body.items));

  const issued = await call(
    'POST',
    '/v1/staff/people/C-1001/access-code',
    null,
    staffAuth,
  );
  assert.equal(issued.status, 201);
  assert.ok(issued.body.code);

  // Resident mobile sign-in with bearer token
  const personSignIn = await call(
    'POST',
    '/v1/person/sign-in',
    {caseId: 'C-1001', code: issued.body.code},
    {'x-session-mode': 'bearer'},
  );
  assert.equal(personSignIn.status, 200);
  assert.equal(typeof personSignIn.body.sessionToken, 'string');
  const personAuth = {
    authorization: `Bearer ${personSignIn.body.sessionToken}`,
  };

  const status = await call('GET', '/v1/person/status', null, personAuth);
  assert.equal(status.status, 200);
  assert.equal(status.body.caseId, 'C-1001');
  assert.ok(Array.isArray(status.body.months));
  assert.ok(status.body.months.length >= 1);
  assert.ok(status.body.activeConsentsCount >= 1);
  assert.equal(
    status.body.noActionNotice.title,
    'Your health coverage continues',
  );
  assert.equal(
    status.body.noActionNotice.noAction,
    'You do not need to fill out or return a form.',
  );

  const consents = await call('GET', '/v1/person/consents', null, personAuth);
  assert.equal(consents.status, 200);
  assert.equal(consents.body.caseId, 'C-1001');
});
