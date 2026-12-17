// Staff accounts: owner setup, sign-in, password rules, lockout, session limits, roles and program access.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {DEMO_PARTNERS} from '../src/partner-reporting/store.js';
import {signerFor, partnerCall, grantConsent} from './partner-request.js';
import crypto from 'node:crypto';
import {
  passwordProblems,
  hashPassword,
  checkPassword,
  isBreached,
  setBreachRangeLookup,
  MAXIMUM_FAILED_SIGN_INS,
} from '../src/partner-reporting/staff-accounts.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
} from './agency-fixture.js';

// No network in tests. The fake list holds one breached password, in the Pwned Passwords range format.
const BREACHED = 'autumn breeze silver morning';
const breachedSha1 = crypto
  .createHash('sha1')
  .update(BREACHED)
  .digest('hex')
  .toUpperCase();
let listReachable = true;
setBreachRangeLookup(async prefix => {
  if (!listReachable) throw new Error('offline');
  return prefix === breachedSha1.slice(0, 5)
    ? `${breachedSha1.slice(5)}:12\r\nABCDEF0123456789ABCDEF0123456789ABC:0`
    : 'ABCDEF0123456789ABCDEF0123456789ABC:0';
});

const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'http://test',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
const OWNER_PASSWORD = 'river lantern copper meadow';
let q;
const call = (method, path, body = null, headers = {}, ip = '198.51.100.1') =>
  handle({method, path, body, headers, ip, agencyKey: env.AGENCY_KEY}, q, env);
const cookieOf = r => ({cookie: r.headers['Set-Cookie'].split(';')[0]});
let owner;

// Each sign-in comes from its own address here, so the per-address limit is tested only where meant.
let address = 0;
async function signIn(username, password) {
  address += 1;
  return call(
    'POST',
    '/v1/staff/sign-in',
    {username, password},
    {},
    `10.0.${Math.floor(address / 250)}.${address % 250}`,
  );
}

// Creates an account, signs in with the temporary password and sets a real one.
async function newStaff(
  username,
  role,
  programs,
  password = 'pebble harbor window lantern',
) {
  const made = await call(
    'POST',
    '/v1/staff/users',
    {username, displayName: username, role, programs},
    owner,
  );
  assert.equal(made.status, 201, JSON.stringify(made.body));
  const first = await signIn(username, made.body.temporaryPassword);
  assert.equal(first.status, 200);
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/password',
        {currentPassword: made.body.temporaryPassword, newPassword: password},
        cookieOf(first),
      )
    ).status,
    200,
  );
  return cookieOf(await signIn(username, password));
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
  await grantConsent(q, 'C-7000');
  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    displayName: 'Agency Owner',
    password: OWNER_PASSWORD,
  });
});

test('password rules follow NIST SP 800-63B-4: length and context, no composition rules', () => {
  assert.deepEqual(
    passwordProblems('correct horse battery'),
    [],
    'lowercase words with spaces are fine',
  );
  assert.ok(
    passwordProblems('Sh0rt!Pass#1').length,
    'under 15 characters fails even with symbols',
  );
  assert.ok(
    passwordProblems('maria lopez blue garden', {
      username: 'mlopez',
      displayName: 'Maria Lopez',
    }).length,
  );
  assert.ok(passwordProblems('aaaaaaaaaaaaaaaaaaaa').length);
  assert.ok(passwordProblems('abcdefghijk river lantern').length);
  assert.ok(passwordProblems('x'.repeat(201)).length);
  assert.ok(passwordProblems('qwertyuiop garden').length, 'keyboard row');
  assert.ok(
    passwordProblems('bluebird bluebird bluebird').length,
    'one chunk repeated',
  );
  assert.deepEqual(
    passwordProblems('ｒｉｖｅｒ ｌａｎｔｅｒｎ ｃｏｐｐｅｒ'),
    [],
    'full-width text is normalized and counted',
  );
});

test('passwords are stored with scrypt N=2^17 and checked after NFKC normalization', async () => {
  const stored = await hashPassword('ｒｉｖｅｒ ｌａｎｔｅｒｎ ｃｏｐｐｅｒ');
  assert.match(stored, /^scrypt\$131072\$8\$1\$/);
  assert.ok(await checkPassword('river lantern copper', stored));
  assert.ok(!(await checkPassword('river lantern copped', stored)));
});

test('the breached-password list is read by SHA-1 prefix and padded entries are ignored', async () => {
  assert.equal(await isBreached(BREACHED), true);
  assert.equal(await isBreached('river lantern copper meadow'), false);
  listReachable = false;
  assert.equal(await isBreached(BREACHED), null);
  listReachable = true;
});

test('existing owner blocks duplicate setup, and agency admin sign-in sets a safe cookie', async () => {
  const setup = await call('POST', '/v1/staff/owner-setup', {
    code: env.OWNER_SETUP_CODE,
    username: 'owner2',
    displayName: 'Owner',
    password: OWNER_PASSWORD,
  });
  assert.equal(setup.status, 409);
  assert.match(setup.body.error, /owner is already set up/i);
  const signedIn = await signIn('owner', OWNER_PASSWORD);
  assert.equal(signedIn.status, 200);
  assert.deepEqual(signedIn.body.user.programs, ['medicaid', 'snap']);
  const cookie = signedIn.headers['Set-Cookie'];
  for (const part of [
    'HttpOnly',
    'Secure',
    'SameSite=Strict',
    'Path=/',
    'Max-Age=86400',
  ])
    assert.ok(cookie.includes(part), part);
  assert.match(cookie, /^staff_session=[A-Za-z0-9_-]{43};/);
  owner = cookieOf(signedIn);
});
test('sign-in gives the same answer for every failure and a new token each time', async () => {
  const unknown = await signIn('nobody', OWNER_PASSWORD);
  const wrong = await signIn('owner', 'wrong password entirely');
  assert.equal(unknown.status, 401);
  assert.deepEqual(unknown.body, wrong.body);
  const a = await signIn('owner', OWNER_PASSWORD);
  const b = await signIn('owner', OWNER_PASSWORD);
  assert.notEqual(cookieOf(a).cookie, cookieOf(b).cookie);
  const session = await call('GET', '/v1/staff/session', null, cookieOf(a));
  assert.equal(session.body.user.username, 'owner');
});

test('the old shared staff token no longer opens anything', async () => {
  assert.equal(
    (
      await call('GET', '/v1/staff/queue', null, {
        'x-staff-token': 'test-staff-token',
      })
    ).status,
    401,
  );
  assert.equal((await call('GET', '/v1/demo/credentials')).status, 404);
});

test('a new account must change its temporary password before reviewing', async () => {
  const made = await call(
    'POST',
    '/v1/staff/users',
    {
      username: 'jkim',
      displayName: 'J. Kim',
      role: 'caseworker',
      programs: ['snap'],
    },
    owner,
  );
  assert.equal(made.status, 201);
  assert.equal(made.body.temporaryPassword.length, 20);
  const first = cookieOf(await signIn('jkim', made.body.temporaryPassword));
  const blocked = await call('GET', '/v1/staff/queue', null, first);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED');
  const second = cookieOf(await signIn('jkim', made.body.temporaryPassword));
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/password',
        {
          currentPassword: made.body.temporaryPassword,
          newPassword: 'harbor pebble window garden',
        },
        first,
      )
    ).status,
    200,
  );
  assert.equal((await call('GET', '/v1/staff/queue', null, first)).status, 200);
  assert.equal(
    (await call('GET', '/v1/staff/session', null, second)).status,
    401,
    'the change ends the other session',
  );
});

test('a breached password is refused; when the list cannot be read the change goes ahead and is logged', async () => {
  const cookie = await newStaff('breachtest', 'caseworker', ['snap']);
  const refused = await call(
    'POST',
    '/v1/staff/password',
    {currentPassword: 'pebble harbor window lantern', newPassword: BREACHED},
    cookie,
  );
  assert.equal(refused.status, 422);
  assert.match(refused.body.error, /breached/);
  listReachable = false;
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/password',
        {
          currentPassword: 'pebble harbor window lantern',
          newPassword: 'quiet orchard ladder stone',
        },
        cookie,
      )
    ).status,
    200,
  );
  listReachable = true;
  const entry = await q(
    "select detail from audit_log where action = 'PASSWORD_CHANGED' and actor = 'staff:breachtest' order by id desc limit 1",
  );
  assert.equal(entry[0].detail.breachedPasswordCheck, 'unavailable');
});

test('wrong current passwords count toward the lockout, so a stolen session cannot guess freely', async () => {
  const cookie = await newStaff('guesstest', 'caseworker', ['snap']);
  await q(
    "update staff_users set failed_sign_ins = $1 where username = 'guesstest'",
    [MAXIMUM_FAILED_SIGN_INS - 1],
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/password',
        {
          currentPassword: 'a wrong guess here',
          newPassword: 'quiet orchard ladder stone',
        },
        cookie,
      )
    ).status,
    401,
  );
  assert.equal(
    (await call('GET', '/v1/staff/session', null, cookie)).status,
    401,
    'the lock ends the session',
  );
});

test('a temporary password stops working after 24 hours', async () => {
  const made = await call(
    'POST',
    '/v1/staff/users',
    {username: 'late.start', displayName: 'Late Start', role: 'caseworker'},
    owner,
  );
  await q(
    "update staff_users set password_set_at = now() - interval '25 hours' where username = 'late.start'",
  );
  assert.equal(
    (await signIn('late.start', made.body.temporaryPassword)).status,
    401,
  );
});

test('100 failed sign-ins in a row lock the account until an admin turns it back on', async () => {
  const cookie = await newStaff('locktest', 'caseworker', ['snap']);
  await q(
    "update staff_users set failed_sign_ins = $1 where username = 'locktest'",
    [MAXIMUM_FAILED_SIGN_INS - 1],
  );
  assert.equal(
    (await signIn('locktest', 'not the password at all')).status,
    401,
  );
  assert.equal(
    (await signIn('locktest', 'pebble harbor window lantern')).status,
    401,
    'locked even with the right password',
  );
  assert.equal(
    (await call('GET', '/v1/staff/session', null, cookie)).status,
    401,
    'locked accounts lose their sessions',
  );
  const back = await call(
    'POST',
    '/v1/staff/users/locktest/status',
    {active: true},
    owner,
  );
  assert.equal(back.status, 200);
  assert.equal(
    (await signIn('locktest', back.body.temporaryPassword)).status,
    200,
  );
});

test('turning an account off ends its sessions; owners and yourself cannot be turned off', async () => {
  const cookie = await newStaff('leaving', 'caseworker', ['snap']);
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/users/leaving/status',
        {active: false},
        owner,
      )
    ).status,
    200,
  );
  assert.equal(
    (await call('GET', '/v1/staff/session', null, cookie)).status,
    401,
  );
  assert.equal(
    (await signIn('leaving', 'pebble harbor window lantern')).status,
    401,
  );
  assert.equal(
    (await call('POST', '/v1/staff/users/owner/status', {active: false}, owner))
      .status,
    409,
  );
});

test('another admin cannot reset the owner or an active account to take it over', async () => {
  const admin = await newStaff('second.admin', 'admin', ['snap']);
  const onOwner = await call(
    'POST',
    '/v1/staff/users/owner/status',
    {active: true},
    admin,
  );
  assert.equal(onOwner.status, 409);
  assert.equal(onOwner.body.temporaryPassword, undefined);
  await newStaff('peer', 'caseworker', ['snap']);
  const onActive = await call(
    'POST',
    '/v1/staff/users/peer/status',
    {active: true},
    admin,
  );
  assert.equal(onActive.status, 409);
  assert.equal(onActive.body.temporaryPassword, undefined);
  assert.equal(
    (await signIn('owner', OWNER_PASSWORD)).status,
    200,
    'the owner password still works',
  );
});

test('sessions end after 1 hour idle and after 24 hours', async () => {
  const idle = cookieOf(await signIn('owner', OWNER_PASSWORD));
  await q(
    "update staff_sessions set last_seen_at = now() - interval '61 minutes' where user_id = (select id from staff_users where username = 'owner')",
  );
  assert.equal(
    (await call('GET', '/v1/staff/session', null, idle)).status,
    401,
  );
  const old = cookieOf(await signIn('owner', OWNER_PASSWORD));
  await q("update staff_sessions set created_at = now() - interval '25 hours'");
  assert.equal((await call('GET', '/v1/staff/session', null, old)).status, 401);
  owner = cookieOf(await signIn('owner', OWNER_PASSWORD));
});

test('caseworkers see and decide only their own programs, and cannot manage accounts', async () => {
  const eastside = signerFor(
    DEMO_PARTNERS.find(p => p.name.startsWith('Eastside')).privateKey,
  );
  const report = o => ({
    clientCaseId: 'C-7000',
    activityTypeCode: 'work',
    hoursCertified: 20,
    activityStartDate: '2026-11-01',
    activityEndDate: '2026-11-30',
    certifyingOfficialName: 'A',
    certifyingOfficialTitle: 'B',
    ...o,
  });
  const medicaid = await partnerCall(
    q,
    env,
    eastside,
    'POST',
    '/v1/activity-certifications',
    report({program: 'medicaid'}),
  );
  const snap = await partnerCall(
    q,
    env,
    eastside,
    'POST',
    '/v1/activity-certifications',
    report({activityTypeCode: 'WEX'}),
  );
  const snapOnly = await newStaff('snap.reviewer', 'caseworker', ['snap']);
  const ids = (
    await call('GET', '/v1/staff/queue', null, snapOnly)
  ).body.items.map(i => i.id);
  assert.ok(ids.includes(snap.body.id) && !ids.includes(medicaid.body.id));
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/submissions/${medicaid.body.id}/decision`,
        {decision: 'approve'},
        snapOnly,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/submissions/${snap.body.id}/decision`,
        {decision: 'approve'},
        snapOnly,
      )
    ).status,
    200,
  );
  assert.equal(
    (await call('GET', '/v1/staff/users', null, snapOnly)).status,
    403,
  );
  assert.equal(
    (await call('GET', '/v1/staff/audit', null, snapOnly)).status,
    403,
  );
  const actor = await q(
    "select actor from audit_log where action = 'REPORT_APPROVED' and detail->>'id' = $1",
    [snap.body.id],
  );
  assert.equal(
    actor[0].actor,
    'staff:snap.reviewer',
    'the audit log names the real person',
  );
  const medicaidOnly = await newStaff('mcd.reviewer', 'caseworker', [
    'medicaid',
  ]);
  assert.equal(
    (await call('GET', '/v1/staff/ledger/C-1001', null, medicaidOnly)).status,
    403,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/users/mcd.reviewer/program-access',
        {programs: ['medicaid', 'snap']},
        owner,
      )
    ).status,
    200,
  );
  assert.equal(
    (await call('GET', '/v1/staff/ledger/C-1001', null, medicaidOnly)).status,
    200,
  );
});

test('only well-formed session cookies are logged as refused, at most 100 a minute per address', async () => {
  const count = async () =>
    (
      await q(
        "select count(*)::int as n from audit_log where action = 'STAFF_ACCESS_REFUSED'",
      )
    )[0].n;
  const start = await count();
  await call(
    'GET',
    '/v1/staff/queue',
    null,
    {cookie: 'staff_session=short'},
    '192.0.2.99',
  );
  assert.equal(await count(), start, 'a malformed cookie is not logged');
  for (let i = 0; i < 105; i++)
    await call(
      'GET',
      '/v1/staff/queue',
      null,
      {cookie: 'staff_session=' + 'a'.repeat(43)},
      '192.0.2.99',
    );
  assert.equal(await count(), start + 100);
});

test('sign-in tries are limited per address, and no password reaches the audit log', async () => {
  for (let i = 0; i < 20; i++)
    await call(
      'POST',
      '/v1/staff/sign-in',
      {username: 'nobody', password: 'x'},
      {},
      '192.0.2.50',
    );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/sign-in',
        {username: 'owner', password: OWNER_PASSWORD},
        {},
        '192.0.2.50',
      )
    ).status,
    429,
  );
  const text = (
    await q("select string_agg(detail::text, ' ') as t from audit_log")
  )[0].t;
  for (const secret of [
    OWNER_PASSWORD,
    'pebble harbor window',
    env.OWNER_SETUP_CODE,
  ])
    assert.ok(!text.includes(secret), secret);
});
