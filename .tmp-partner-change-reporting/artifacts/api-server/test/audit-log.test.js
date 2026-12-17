// The audit log: entry hashes, refused changes, RFC 9162 tree roots and C2SP signed checkpoints.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';

// No network in tests: the breached-password list answers that nothing matches.
setBreachRangeLookup(async () => '');
import {
  resetDemo,
  ensureSchema,
  DEMO_PARTNERS,
} from '../src/partner-reporting/store.js';
import {signerFor, partnerCall} from './partner-request.js';
import {
  merkleRoot,
  checkpointIfDue,
  checkAuditLog,
  checkpointOrigin,
  readCheckpoint,
} from '../src/partner-reporting/audit-log.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'https://reports.example.gov',
  AUDIT_CHECKPOINT_SIGNING_KEY: privateKey.export({
    format: 'pem',
    type: 'pkcs8',
  }),
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
const sha256 = (...parts) =>
  crypto.createHash('sha256').update(Buffer.concat(parts)).digest();
let q, agencyQuery;
const call = (method, path, body = null, headers = {}) =>
  handle(
    {method, path, body, headers, ip: '203.0.113.7', agencyKey: env.AGENCY_KEY},
    agencyQuery,
    {...env, AUDIT_CHECKPOINT_QUERY: q},
  );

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
  // Five entries from two minutes ago, before anything else, so a checkpoint has settled entries to cover.
  await ensureSchema(q);
  ({agencyQuery} = await provisionTestAgency(q, {seedDemo: false}));
  await q(
    `insert into audit_log (agency_key, at, actor, action)
     select $1, now() - interval '2 minutes', 'system', 'SETTLED_' || g from generate_series(1, 5) g`,
    [env.AGENCY_KEY],
  );
  await resetDemo(q, agencyQuery);
  await provisionAgencyAdmin(q, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    displayName: 'Agency Owner',
    password: 'river lantern copper meadow',
  });
});

test('RFC 9162 tree hash: empty, one leaf, and an uneven split', () => {
  assert.equal(
    merkleRoot([]).toString('hex'),
    sha256(Buffer.alloc(0)).toString('hex'),
  );
  const leaves = ['a', 'b', 'c'].map(s =>
    sha256(Buffer.from([0]), Buffer.from(s)),
  );
  assert.equal(merkleRoot([leaves[0]]), leaves[0]);
  const left = sha256(Buffer.from([1]), leaves[0], leaves[1]);
  assert.deepEqual(
    merkleRoot(leaves),
    sha256(Buffer.from([1]), left, leaves[2]),
  );
});

test('every entry hash is SHA-256 over 0x00 and the documented entry text', async () => {
  const rows = await q(`select entry_hash, convert_to(jsonb_build_object(
      'id', id, 'at', to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'actor', actor, 'action', action, 'detail', detail)::text, 'UTF8') as entry from audit_log`);
  assert.ok(rows.length > 0);
  for (const r of rows)
    assert.equal(
      r.entry_hash,
      sha256(Buffer.from([0]), Buffer.from(r.entry)).toString('hex'),
    );
});

test('no checkpoint is served before one is signed, and none is signed without a key', async () => {
  assert.equal(
    await checkpointIfDue(q, {...env, AUDIT_CHECKPOINT_SIGNING_KEY: undefined}),
    null,
  );
  const r = await handle(
    {method: 'GET', path: '/v1/audit-log/checkpoint', headers: {}, ip: '1'},
    q,
    {...env, AUDIT_CHECKPOINT_SIGNING_KEY: undefined},
  );
  assert.equal(r.status, 404);
});

test('the database refuses to change, delete or empty the audit log', async () => {
  await assert.rejects(
    q("update audit_log set action = 'X'"),
    /cannot be changed or deleted/,
  );
  await assert.rejects(
    q('delete from audit_log'),
    /cannot be changed or deleted/,
  );
  await assert.rejects(q('truncate audit_log'), /cannot be changed or deleted/);
});

test('refused partner keys and staff tokens are logged without the secret', async () => {
  await call(
    'POST',
    '/v1/activity-certifications',
    {},
    {
      'signature-input': 'sig1=("@method");keyid="wrongwrongwrong"',
      signature: 'sig1=:AAAA:',
    },
  );
  await call('GET', '/v1/staff/queue', null, {
    cookie: 'staff_session=guessguessguessguessguessguessguessguess123',
  });
  await partnerCall(
    agencyQuery,
    env,
    signerFor(DEMO_PARTNERS.find(p => !p.dsa).privateKey),
    'POST',
    '/v1/activity-certifications',
    {},
    '203.0.113.7',
  );
  const rows =
    await q(`select actor, action, detail::text as detail from audit_log
    where action in ('PARTNER_SIGNATURE_REFUSED', 'STAFF_ACCESS_REFUSED', 'DSA_REFUSED')`);
  assert.deepEqual(rows.map(r => r.action).sort(), [
    'DSA_REFUSED',
    'PARTNER_SIGNATURE_REFUSED',
    'STAFF_ACCESS_REFUSED',
  ]);
  for (const r of rows) {
    assert.ok(
      !r.detail.includes('wrongwrong') && !r.detail.includes('guess'),
      r.detail,
    );
    assert.ok(
      r.detail.includes('203.0.113.7'),
      'records where the request came from',
    );
  }
});

test('a signed checkpoint covers settled entries, verifies, and is served in public', async () => {
  const settled = 5;
  const made = await checkpointIfDue(q, env);
  assert.ok(made);
  assert.equal(
    await checkpointIfDue(q, env),
    null,
    'only one checkpoint a day',
  );
  assert.equal(
    (await q('select count(*)::int as n from audit_checkpoints'))[0].n,
    1,
  );

  const served = await call('GET', '/v1/audit-log/checkpoint');
  assert.equal(served.status, 200);
  const [body, signatureLine] = served.text.split('\n\n');
  const [origin, size, root] = body.split('\n');
  assert.equal(origin, checkpointOrigin(env.AUDIT_CHECKPOINT_SIGNING_KEY));
  assert.match(origin, /^partner-change-reporting\/audit-log\/[0-9a-f]{16}$/);
  assert.deepEqual(
    readCheckpoint(served.text, env.AUDIT_CHECKPOINT_SIGNING_KEY),
    {origin, treeSize: settled, rootHash: root},
  );
  assert.equal(Number(size), settled);
  const leaves = (
    await q('select entry_hash from audit_log order by id limit $1', [settled])
  ).map(r => Buffer.from(r.entry_hash, 'hex'));
  assert.equal(root, merkleRoot(leaves).toString('base64'));

  const match = /^— (\S+) (\S+)\n$/.exec(signatureLine);
  assert.ok(match, signatureLine);
  assert.equal(match[1], origin);
  const raw = Buffer.from(match[2], 'base64');
  const rawKey = publicKey.export({format: 'der', type: 'spki'}).subarray(-32);
  assert.deepEqual(
    raw.subarray(0, 4),
    sha256(Buffer.from(origin + '\n'), Buffer.from([1]), rawKey).subarray(0, 4),
  );
  assert.ok(
    crypto.verify(null, Buffer.from(body + '\n'), publicKey, raw.subarray(4)),
  );

  const check = await checkAuditLog(q, env);
  assert.deepEqual(check.changedEntryIds, []);
  assert.equal(check.checkpointMatches, true);
});

test('an edit made around the triggers is caught by the entry hash and the checkpoint', async () => {
  await q('alter table audit_log disable trigger audit_log_refuse_changes');
  await q("update audit_log set action = 'EDITED' where id = 1");
  await q('alter table audit_log enable trigger audit_log_refuse_changes');
  const check = await checkAuditLog(q, env);
  assert.deepEqual(check.changedEntryIds, [1]);
  assert.equal(
    check.checkpointMatches,
    true,
    'the stored hash still matches the checkpoint',
  );

  await q('alter table audit_log disable trigger audit_log_refuse_changes');
  await q(
    'update audit_log set entry_hash = audit_log_entry_hash(id, at, actor, action, detail) where id = 1',
  );
  await q('alter table audit_log enable trigger audit_log_refuse_changes');
  const rehashed = await checkAuditLog(q, env);
  assert.deepEqual(
    rehashed.changedEntryIds,
    [],
    'a rewritten hash hides the edit from the row check',
  );
  assert.equal(
    rehashed.checkpointMatches,
    false,
    'but the signed checkpoint no longer matches',
  );

  const signedIn = await signInAgencyAdmin(agencyQuery, env, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    password: 'river lantern copper meadow',
  });
  const staff = await call('GET', '/v1/staff/audit', null, signedIn.headers);
  assert.equal(staff.body.check.checkpointMatches, false);

  // Rewriting the stored root copy as well does not help: the check reads the signed note.
  const newRoot = merkleRoot(
    (await q('select entry_hash from audit_log order by id limit 5')).map(r =>
      Buffer.from(r.entry_hash, 'hex'),
    ),
  );
  await q(
    'alter table audit_checkpoints disable trigger audit_checkpoints_refuse_changes',
  );
  await q('update audit_checkpoints set root_hash = $1', [
    newRoot.toString('base64'),
  ]);
  await q(
    'alter table audit_checkpoints enable trigger audit_checkpoints_refuse_changes',
  );
  assert.equal((await checkAuditLog(q, env)).checkpointMatches, false);

  // A note signed by another key does not verify.
  const other = crypto
    .generateKeyPairSync('ed25519')
    .privateKey.export({format: 'pem', type: 'pkcs8'});
  const note = (await q('select signed_note from audit_checkpoints'))[0]
    .signed_note;
  assert.equal(readCheckpoint(note, other), null);
});

test('two checkpoints on the same day are refused by the database, not just by the code', async () => {
  await assert.rejects(
    q(
      "insert into audit_checkpoints (tree_size, root_hash, signed_note) values (1, 'x', 'y')",
    ),
    /duplicate key|unique/,
  );
});

test('the schema update runs again on an existing database without error', async () => {
  await ensureSchema(q);
  await ensureSchema(q);
  assert.equal(
    (
      await q(
        'select count(*)::int as n from audit_log where entry_hash is null',
      )
    )[0].n,
    0,
  );
});

test('an existing database from before this change upgrades in place', async () => {
  const pg = new PGlite();
  const old = async (text, params = []) => (await pg.query(text, params)).rows;
  old.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  await old(`create table partners (id serial primary key, name text not null, key_prefix text not null, key_hash text not null unique,
    dsa_active boolean not null default false, allowed_activity_codes jsonb not null default '[]')`);
  await old(`create table submissions (id serial primary key, partner_id int not null references partners(id), kind text not null,
    case_id text not null, body jsonb not null, hours numeric not null default 0, risk_score int not null, review_band text not null,
    risk_reasons jsonb not null default '[]', citation text not null, status text not null default 'pending', seeded boolean not null default false,
    created_at timestamptz not null default now(), reviewed_at timestamptz, review_notes text)`);
  await old(
    "insert into partners (name, key_prefix, key_hash) values ('Legacy partner', 'prefix', 'hash')",
  );
  await old(`insert into submissions (partner_id, kind, case_id, body, risk_score, review_band, citation, seeded)
    values (1, 'activity', 'case-old', '{}', 7, 'review', 'legacy', true)`);
  await old(
    "create table audit_log (id serial primary key, at timestamptz not null default now(), actor text not null, action text not null, detail jsonb not null default '{}')",
  );
  await old(
    "insert into audit_log (actor, action) values ('staff', 'REPORT_APPROVED'), ('system', 'DEMO_RESET')",
  );
  await ensureSchema(old);
  assert.equal(
    (
      await old(
        'select count(*)::int as n from audit_log where entry_hash is null',
      )
    )[0].n,
    0,
  );
  const columns = (
    await old(
      "select column_name from information_schema.columns where table_name = 'submissions'",
    )
  ).map(r => r.column_name);
  assert.ok(columns.includes('risk_score') && columns.includes('seeded'));
  assert.ok(
    columns.includes('partner_key_id') && columns.includes('signature'),
  );
  const legacy = (
    await old(
      "select risk_score, seeded from submissions where case_id = 'case-old'",
    )
  )[0];
  assert.equal(legacy.risk_score, 7);
  assert.equal(legacy.seeded, true);
  await assert.rejects(
    old('delete from audit_log'),
    /cannot be changed or deleted/,
  );
});
