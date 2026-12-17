// Upgrading a database that already holds partners (migration 0015): existing partners keep sending, old
// revoked keys get a reason, and the migration still works when its role cannot bypass row-level security.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {migrateSchema} from '../src/partner-reporting/schema-migrations.js';
import {keyFingerprint} from '../src/partner-reporting/partner-signatures.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {signerFor, partnerCall, grantConsent} from './partner-request.js';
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
const pemOf = publicKey => publicKey.export({type: 'spki', format: 'pem'});
const report = (o = {}) => ({
  clientCaseId: 'C-1001',
  activityTypeCode: 'WEX',
  hoursCertified: 12,
  activityStartDate: '2026-11-01',
  activityEndDate: '2026-11-30',
  certifyingOfficialName: 'A. Rivera',
  certifyingOfficialTitle: 'Manager',
  ...o,
});

// Puts a fully migrated test database back into the shape it had before migration 0015.
const BEFORE_0015 = [
  'alter table submissions drop constraint submissions_status_check',
  "alter table submissions add constraint submissions_status_check check (status in ('pending','approved','returned'))",
  'drop index submissions_partner_report_id',
  'drop index submissions_partner_record_digest',
  'alter table submissions drop column report_id, drop column record_sha256, drop column replaces_submission_id, drop column superseded_by, drop column superseded_at',
  'alter table partner_keys drop constraint partner_keys_revoked_reason_check',
  'alter table partner_keys drop column revoked_reason',
  'alter table partners drop column partner_type, drop column status, drop column status_changed_at, drop column status_changed_by, drop column status_reason',
  "delete from schema_migrations where migration_id like '0015_%'",
];

// A database with the old partner rows in it: one partner with an active key, one with a revoked key.
async function oldDatabase() {
  const pg = new PGlite();
  const rawQ = async (text, params = []) => (await pg.query(text, params)).rows;
  rawQ.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  const {agencyQuery: q} = await provisionTestAgency(rawQ);
  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    displayName: 'Agency Owner',
    password: 'river lantern copper meadow',
    programs: ['snap', 'medicaid'],
  });
  const admin = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'owner',
      password: 'river lantern copper meadow',
    })
  ).headers;
  await rawQ('truncate partner_keys, partners restart identity cascade');
  for (const statement of BEFORE_0015) await rawQ(statement);

  const active = crypto.generateKeyPairSync('ed25519');
  const retired = crypto.generateKeyPairSync('ed25519');
  await q(
    "insert into partners (name, dsa_active) values ('Old Workforce Center', true), ('Old Food Pantry', true)",
  );
  await q(
    `insert into partner_keys (partner_id, public_key_pem, fingerprint, added_by)
           values (1, $1, $2, 'system'), (2, $3, $4, 'system')`,
    [
      pemOf(active.publicKey),
      keyFingerprint(pemOf(active.publicKey)),
      pemOf(retired.publicKey),
      keyFingerprint(pemOf(retired.publicKey)),
    ],
  );
  await q(
    `insert into partner_keys (partner_id, public_key_pem, fingerprint, added_by, status, revoked_at, revoked_by)
           select 2, $1, $2, 'system', 'revoked', now(), 'staff:owner'`,
    [pemOf(crypto.generateKeyPairSync('ed25519').publicKey), 'f'.repeat(64)],
  );
  await grantConsent(q, 'C-1001', ['Old Workforce Center']);
  return {rawQ, q, admin, signer: signerFor(active.privateKey)};
}

test('upgraded partners stay approved, can still send, and are listed as needing a partner type', async () => {
  const {rawQ, q, admin, signer} = await oldDatabase();
  assert.deepEqual((await migrateSchema(rawQ)).applied, [
    '0015_partner_lifecycle_and_report_replacement',
  ]);

  const partners = await q(
    'select name, status, partner_type, status_changed_by, status_reason from partners order by id',
  );
  assert.equal(partners.length, 2);
  for (const partner of partners) {
    assert.equal(partner.status, 'approved');
    assert.equal(partner.partner_type, null);
    assert.equal(partner.status_changed_by, 'system');
    assert.equal(
      partner.status_reason,
      'Active before partner approval was added.',
    );
  }
  const revoked = await q(
    "select revoked_reason from partner_keys where status = 'revoked'",
  );
  assert.equal(revoked.length, 1);
  assert.equal(
    revoked[0].revoked_reason,
    'Revoked before reasons were recorded.',
  );
  const active = await q(
    "select count(*)::int as n from partner_keys where status = 'active' and revoked_reason is not null",
  );
  assert.equal(active[0].n, 0, 'active keys get no reason');

  const sent = await partnerCall(
    q,
    env,
    signer,
    'POST',
    '/v1/activity-certifications',
    report(),
  );
  assert.equal(sent.status, 201, JSON.stringify(sent.body));
  assert.ok(
    sent.body.checks.some(
      c => c.check === 'Partner type' && c.result === 'flag',
    ),
    'the check says no partner type is set',
  );

  const listed = await handle(
    {
      method: 'GET',
      path: '/v1/staff/partners',
      body: null,
      rawBody: '',
      headers: admin,
      ip: '198.51.100.9',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
  assert.equal(listed.status, 200);
  assert.equal(listed.body.partnersNeedingType, 2);
  assert.ok(listed.body.partners.every(p => p.partnerTypeNeeded === true));

  const set = await handle(
    {
      method: 'POST',
      path: '/v1/staff/partners/1/type',
      body: {partnerType: 'employer'},
      rawBody: '',
      headers: admin,
      ip: '198.51.100.9',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
  assert.equal(set.status, 200);
  const after = await handle(
    {
      method: 'GET',
      path: '/v1/staff/partners',
      body: null,
      rawBody: '',
      headers: admin,
      ip: '198.51.100.9',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
  assert.equal(after.body.partnersNeedingType, 1);
  assert.equal(
    after.body.partners.find(p => p.id === 1).partnerTypeNeeded,
    false,
  );
});

test('an upgraded partner without a type is limited once an admin sets one', async () => {
  const {rawQ, q, admin, signer} = await oldDatabase();
  await migrateSchema(rawQ);
  await handle(
    {
      method: 'POST',
      path: '/v1/staff/partners/1/type',
      body: {partnerType: 'volunteer_site'},
      rawBody: '',
      headers: admin,
      ip: '198.51.100.9',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
  const refused = await partnerCall(
    q,
    env,
    signer,
    'POST',
    '/v1/activity-certifications',
    report(),
  );
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'PARTNER_TYPE_NOT_ALLOWED');
});

test('migration 0015 works when its role cannot bypass row-level security', async () => {
  const {rawQ, q} = await oldDatabase();
  // Row-level security is forced on these tables. This role owns them but has no BYPASSRLS, so with no agency
  // set it sees no rows: a backfill written as a plain update would change nothing.
  await rawQ('create role legacy_migrator nologin nobypassrls');
  for (const table of [
    'partners',
    'partner_keys',
    'submissions',
    'schema_migrations',
  ])
    await rawQ(`alter table ${table} owner to legacy_migrator`);
  await rawQ('grant usage, create on schema public to legacy_migrator');
  await rawQ('grant references on agency_tenants to legacy_migrator');
  await rawQ('set role legacy_migrator');
  try {
    assert.equal(
      (await rawQ('select count(*)::int as n from partners'))[0].n,
      0,
      'the role cannot see the partners',
    );
    assert.deepEqual((await migrateSchema(rawQ)).applied, [
      '0015_partner_lifecycle_and_report_replacement',
    ]);
  } finally {
    await rawQ('reset role');
  }
  const partners = await q('select status, status_reason from partners');
  assert.equal(partners.length, 2);
  for (const partner of partners) {
    assert.equal(partner.status, 'approved');
    assert.equal(
      partner.status_reason,
      'Active before partner approval was added.',
    );
  }
  // The constraint still refuses a new revoked key with no reason.
  await assert.rejects(() =>
    q(
      "insert into partner_keys (partner_id, public_key_pem, fingerprint, added_by, status) values (1, 'x', $1, 'test', 'revoked')",
      ['e'.repeat(64)],
    ),
  );
});
