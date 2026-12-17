// First owner setup with a server-made, single-use, expiring code (OWASP ASVS 5.0.0 V6.4.1, V6.5.1, V6.5.2).
import {test, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {ensureSchema} from '../src/partner-reporting/store.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {prepareOwnerSetup} from '../src/partner-api.js';
import {
  OWNER_SETUP_CODE_HOURS,
  OWNER_SETUP_MAX_WRONG_TRIES,
  OWNER_SETUP_LOCK_MINUTES,
  ensureOwnerSetupCode,
  issueFreshOwnerSetupCode,
  describeOwnerSetupAtStartup,
} from '../src/partner-reporting/owner-setup-code.js';

setBreachRangeLookup(async () => '');
const PASSWORD = 'river lantern copper meadow';
let q;

beforeEach(async () => {
  const pg = new PGlite();
  q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  await ensureSchema(q);
});

const call = (method, path, body = null, ip = '203.0.113.7') =>
  handle(
    {method, path, body, rawBody: '', headers: {}, ip, agencyKey: null},
    q,
    {},
  );
const setup = (code, over = {}, ip) =>
  call(
    'POST',
    '/v1/staff/owner-setup',
    {
      code,
      username: 'owner',
      displayName: 'Owner',
      password: PASSWORD,
      ...over,
    },
    ip,
  );
const auditActions = async () =>
  (await q('select action from audit_log order by id')).map(r => r.action);

test('the code is random with at least 128 bits, shown once, and only its hash is stored', async () => {
  const issued = await ensureOwnerSetupCode(q);
  assert.match(
    issued.code,
    /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){4}-[0-9A-HJKMNP-TV-Z]$/,
    'Crockford base 32, 26 characters, 130 bits',
  );
  const other = await issueFreshOwnerSetupCode(q);
  assert.notEqual(other.code, issued.code);
  const rows = await q('select * from owner_setup_codes order by id');
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.match(row.code_hash, /^[0-9a-f]{64}$/);
    assert.ok(
      !JSON.stringify(row).includes(issued.code.replaceAll('-', '')),
      'no plain code in the row',
    );
  }
  assert.equal(OWNER_SETUP_CODE_HOURS, 24);
  const open = rows.find(r => r.closed_at === null);
  const hours =
    (new Date(open.expires_at) - new Date(open.created_at)) / 3_600_000;
  assert.ok(Math.abs(hours - 24) < 0.01, `expires after ${hours} hours`);
  assert.equal(rows[0].closed_reason, 'replaced');
});

test('starting again does not print a second code while one is open, and four starts at once make one', async () => {
  const first = await ensureOwnerSetupCode(q);
  assert.ok(first.code);
  assert.equal(
    await ensureOwnerSetupCode(q),
    null,
    'an open code is not shown again',
  );
  await q('delete from owner_setup_codes');
  const results = await Promise.all(
    [1, 2, 3, 4].map(() => ensureOwnerSetupCode(q)),
  );
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(
    (
      await q(
        'select count(*)::int as n from owner_setup_codes where closed_at is null',
      )
    )[0].n,
    1,
  );
});

test('an expired code is closed and a new one is made at the next start', async () => {
  const first = await ensureOwnerSetupCode(q);
  await q(
    "update owner_setup_codes set expires_at = now() - interval '1 minute'",
  );
  const expired = await setup(first.code);
  assert.equal(expired.status, 410);
  assert.match(expired.body.error, /expired/i);
  const next = await ensureOwnerSetupCode(q);
  assert.ok(next.code && next.code !== first.code);
  const closed = await q(
    'select closed_reason from owner_setup_codes where closed_at is not null',
  );
  assert.deepEqual(
    closed.map(r => r.closed_reason),
    ['expired'],
  );
});

test('the right code creates the owner once and cannot be used again', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  const made = await setup(code);
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.equal(made.body.user.role, 'platform_admin');
  const again = await setup(code, {username: 'owner2'});
  assert.equal(again.status, 409);
  assert.match(again.body.error, /already set up/i);
  const row = (await q('select closed_reason from owner_setup_codes'))[0];
  assert.equal(row.closed_reason, 'used');
  assert.equal(
    await ensureOwnerSetupCode(q),
    null,
    'no new code once an owner exists',
  );
});

test('a mistake in the username or password does not use up the code', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  const weak = await setup(code, {password: 'short'});
  assert.equal(weak.status, 422);
  const badName = await setup(code, {username: 'X'});
  assert.equal(badName.status, 422);
  assert.equal(
    (
      await q(
        'select count(*)::int as n from owner_setup_codes where closed_at is null',
      )
    )[0].n,
    1,
  );
  assert.equal((await setup(code)).status, 201);
});

test('the code is read without case, hyphens or spaces, and the old OWNER_SETUP_CODE setting is no longer accepted', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  const old = await handle(
    {
      method: 'POST',
      path: '/v1/staff/owner-setup',
      body: {
        code: 'owner-setup-code-for-tests-0123456789abcdef',
        username: 'owner',
        displayName: 'Owner',
        password: PASSWORD,
      },
      rawBody: '',
      headers: {},
      ip: '203.0.113.7',
      agencyKey: null,
    },
    q,
    {OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef'},
  );
  assert.equal(
    old.status,
    401,
    'a fixed code in the environment opens nothing',
  );
  const typed = code.toLowerCase().replaceAll('-', ' ');
  assert.equal((await setup(typed)).status, 201);
});

test('5 wrong tries lock setup for 15 minutes for every address, each try is audited, and the right code waits', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  assert.equal(OWNER_SETUP_MAX_WRONG_TRIES, 5);
  assert.equal(OWNER_SETUP_LOCK_MINUTES, 15);
  for (let i = 1; i <= 5; i++) {
    const wrong = await setup(
      'WRONG-CODE-0000-0000-0000-0',
      {},
      `203.0.113.${i}`,
    );
    assert.equal(wrong.status, 401, `try ${i}`);
  }
  const locked = await setup(code, {}, '198.51.100.99');
  assert.equal(
    locked.status,
    429,
    'the right code from a new address is refused during the lock',
  );
  assert.ok(
    locked.body.retryAfterSeconds > 14 * 60 &&
      locked.body.retryAfterSeconds <= 15 * 60,
  );
  const actions = await auditActions();
  assert.equal(actions.filter(a => a === 'OWNER_SETUP_REFUSED').length, 5);
  assert.ok(actions.includes('OWNER_SETUP_LOCKED'));
  assert.equal((await q('select count(*)::int as n from staff_users'))[0].n, 0);

  await q(
    "update owner_setup_codes set locked_until = now() - interval '1 second'",
  );
  assert.equal(
    (await setup(code)).status,
    201,
    'after the lock ends the right code works',
  );
});

test('fewer than 5 wrong tries do not lock, and a right code in between does not reset the count', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  for (let i = 0; i < 4; i++)
    assert.equal((await setup('WRONG-CODE-0000-0000-0000-0')).status, 401);
  assert.equal(
    (await q('select wrong_tries from owner_setup_codes'))[0].wrong_tries,
    4,
  );
  const weak = await setup(code, {password: 'short'});
  assert.equal(weak.status, 422);
  assert.equal(
    (await q('select wrong_tries from owner_setup_codes'))[0].wrong_tries,
    4,
  );
  assert.equal((await setup('WRONG-CODE-0000-0000-0000-0')).status, 401);
  assert.equal((await setup(code)).status, 429);
});

test('a new code from the operator replaces the open one and ends a lock, and it is refused once an owner exists', async () => {
  const first = await ensureOwnerSetupCode(q);
  for (let i = 0; i < 5; i++) await setup('WRONG-CODE-0000-0000-0000-0');
  assert.equal((await setup(first.code)).status, 429);
  const fresh = await issueFreshOwnerSetupCode(q);
  assert.equal(
    (await setup(first.code)).status,
    401,
    'the replaced code no longer works',
  );
  assert.equal((await setup(fresh.code)).status, 201);
  assert.equal(
    await issueFreshOwnerSetupCode(q),
    null,
    'no code once an owner exists',
  );
});

test('the status page says only whether an owner exists', async () => {
  await ensureOwnerSetupCode(q);
  const before = await call('GET', '/v1/staff/owner-setup/status');
  assert.equal(before.status, 200);
  assert.deepEqual(before.body, {success: true, ownerExists: false});
  const {code} = await issueFreshOwnerSetupCode(q);
  await setup(code);
  assert.deepEqual((await call('GET', '/v1/staff/owner-setup/status')).body, {
    success: true,
    ownerExists: true,
  });
});

test('with no open code, setup says so and nothing is created', async () => {
  const none = await setup('ANYTHING-0000');
  assert.equal(none.status, 503);
  assert.match(none.body.error, /no setup code/i);
  assert.equal((await q('select count(*)::int as n from staff_users'))[0].n, 0);
});

test('the code never appears in the audit log, and a wrong code is not stored', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  await setup('NOT-THE-CODE-0000-0000-0000-0');
  await setup(code);
  const text =
    (await q("select string_agg(detail::text, ' ') as t from audit_log"))[0]
      .t || '';
  assert.ok(!text.includes(code) && !text.includes(code.replaceAll('-', '')));
  assert.ok(!text.includes('NOT-THE-CODE'));
});

test('startup says how the operator gets the code, and warns about an old OWNER_SETUP_CODE setting', () => {
  const issued = describeOwnerSetupAtStartup({
    ownerExists: false,
    issued: {
      code: 'ABCDE-FGHJK-MNPQR-STVWX-YZ012-3',
      expiresAt: new Date('2026-12-13T12:00:00Z'),
    },
    envCodeSet: false,
  });
  assert.match(issued.level, /warn/);
  assert.match(issued.message, /ABCDE-FGHJK-MNPQR-STVWX-YZ012-3/);
  assert.match(issued.message, /expires/i);
  assert.match(issued.message, /once/i);

  const open = describeOwnerSetupAtStartup({
    ownerExists: false,
    issued: null,
    envCodeSet: false,
  });
  assert.match(open.message, /already issued|earlier/i);
  assert.ok(
    !/[0-9A-Z]{5}-[0-9A-Z]{5}/.test(open.message),
    'an earlier code is never reprinted',
  );

  const stale = describeOwnerSetupAtStartup({
    ownerExists: true,
    issued: null,
    envCodeSet: true,
  });
  assert.match(stale.level, /warn/);
  assert.match(stale.message, /OWNER_SETUP_CODE is still set/);
  assert.match(stale.message, /delete/i);

  const ignored = describeOwnerSetupAtStartup({
    ownerExists: false,
    issued: {code: 'ABCDE-FGHJK-MNPQR-STVWX-YZ012-3', expiresAt: new Date()},
    envCodeSet: true,
  });
  assert.match(ignored.extra, /OWNER_SETUP_CODE is set but no longer used/);

  assert.equal(
    describeOwnerSetupAtStartup({
      ownerExists: true,
      issued: null,
      envCodeSet: false,
    }),
    null,
    'nothing to say once an owner exists and the old setting is gone',
  );
});

test('an agency address cannot open owner setup, and reports an existing agency owner', async () => {
  const {code} = await ensureOwnerSetupCode(q);
  const refused = await handle(
    {
      method: 'POST',
      path: '/v1/staff/owner-setup',
      body: {code, username: 'owner', displayName: 'Owner', password: PASSWORD},
      rawBody: '',
      headers: {},
      ip: '203.0.113.7',
      agencyKey: 'some-agency',
    },
    q,
    {},
  );
  assert.equal(refused.status, 403);
  assert.equal(
    (
      await q(
        'select count(*)::int as n from owner_setup_codes where closed_at is null',
      )
    )[0].n,
    1,
    'the code is not used up',
  );
  assert.equal((await q('select count(*)::int as n from staff_users'))[0].n, 0);
});

test('an agency owner does not close platform setup: status, startup and code creation agree', async () => {
  await q(
    `insert into agency_tenants (agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, status, created_by)
     values ('some-agency', 'Some Agency', 'US', array['snap'], 'uswds', 'active', 'test')`,
  );
  await q(
    `insert into staff_users (username, display_name, role, password_hash, is_owner, must_change_password, agency_key)
     values ('agency.owner', 'Agency Owner', 'admin', 'x', true, false, 'some-agency')`,
  );
  assert.deepEqual((await call('GET', '/v1/staff/owner-setup/status')).body, {
    success: true,
    ownerExists: false,
  });
  const notice = await prepareOwnerSetup(q, {});
  assert.match(
    notice.message,
    /First owner setup code, shown once: [0-9A-Z-]{31}/,
    'the code is printed',
  );
  const code = notice.message.match(/shown once: ([0-9A-Z-]{31})/)[1];
  assert.equal(
    (await setup(code)).status,
    201,
    'the platform owner can be made',
  );
});
