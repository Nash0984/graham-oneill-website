// Partner approval and suspension, partner types, key revocation reasons, duplicate refusal, report
// replacement and Social Security number checks.
//
// Ported from jawn_the_younger (tests/partners.test.js, tests/partnerKeyRotation.test.js) and from
// tax-benefits-policy-system (tests/test_partner_certifications.py), written against this API: signed
// reports to /v1/activity-certifications and /v1/exemption-claims, staff routes under /v1/staff/partners.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {
  PARTNER_TYPES,
  hasSocialSecurityNumber,
} from '../src/partner-reporting/rules.js';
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
let q;
let admin;
const staffCall = (method, path, body = null, headers = admin) =>
  handle(
    {
      method,
      path,
      body,
      rawBody: '',
      headers,
      ip: '198.51.100.9',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
const pemOf = publicKey => publicKey.export({type: 'spki', format: 'pem'});
const hours = (o = {}) => ({
  clientCaseId: 'C-1001',
  activityTypeCode: 'WEX',
  hoursCertified: 12,
  activityStartDate: '2026-11-01',
  activityEndDate: '2026-11-30',
  certifyingOfficialName: 'A. Rivera',
  certifyingOfficialTitle: 'Manager',
  ...o,
});
const exemption = (o = {}) => ({
  clientCaseId: 'C-1001',
  exemptionBasis: 'unfit',
  providerStatementAttached: true,
  appliesFrom: '2026-11-01',
  certifyingOfficialName: 'A. Rivera',
  certifyingOfficialTitle: 'Clinic director',
  ...o,
});
const send = (signer, path, record) =>
  partnerCall(q, env, signer, 'POST', path, record);
const sendHours = (signer, record) =>
  send(signer, '/v1/activity-certifications', record);
const sendExemption = (signer, record) =>
  send(signer, '/v1/exemption-claims', record);

let counter = 0;
// Adds a partner through the admin route, gives it consent for the test cases, and approves it unless told not to.
async function newPartner(
  partnerType,
  {approve = true, cases = ['C-1001']} = {},
) {
  const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
  const name = `Lifecycle Partner ${++counter}`;
  const added = await staffCall('POST', '/v1/staff/partners', {
    name,
    dataSharingAgreement: true,
    partnerType,
    publicKeyPem: pemOf(publicKey),
  });
  assert.equal(added.status, 201, JSON.stringify(added.body));
  const id = added.body.partner.id;
  for (const caseId of cases) await grantConsent(q, caseId, [name]);
  if (approve)
    assert.equal(
      (
        await staffCall('POST', `/v1/staff/partners/${id}/approve`, {
          reason: 'Agreement on file',
        })
      ).status,
      200,
    );
  return {
    id,
    name,
    signer: signerFor(privateKey),
    privateKey,
    publicKey,
    keyId: added.body.key.id,
  };
}
const partnerRow = async id =>
  (await staffCall('GET', '/v1/staff/partners')).body.partners.find(
    p => p.id === id,
  );
const auditActions = async () =>
  (await q('select action, detail from audit_log order by id')).map(r => ({
    action: r.action,
    detail: r.detail,
  }));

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
    programs: ['snap', 'medicaid'],
  });
  admin = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'owner',
      password: 'river lantern copper meadow',
    })
  ).headers;
});

// ---- Approval and suspension (jawn: "a suspended partner cannot send records"; policy app: pending to active) ----

test('a new partner is pending and cannot send until an admin approves it with a reason', async () => {
  const partner = await newPartner('employer', {approve: false});
  assert.equal((await partnerRow(partner.id)).status, 'pending');
  const refused = await sendHours(partner.signer, hours());
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'PARTNER_NOT_APPROVED');

  const noReason = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/approve`,
    {reason: '   '},
  );
  assert.equal(noReason.status, 422);
  assert.equal(
    (await partnerRow(partner.id)).status,
    'pending',
    'a refused approval changes nothing',
  );

  const approved = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/approve`,
    {reason: 'Agreement signed 2026-12-01'},
  );
  assert.equal(approved.status, 200);
  assert.equal(approved.body.partner.status, 'approved');
  assert.equal(approved.body.partner.statusChangedBy, 'staff:owner');
  assert.equal(
    approved.body.partner.statusReason,
    'Agreement signed 2026-12-01',
  );
  assert.equal((await sendHours(partner.signer, hours())).status, 201);

  const again = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/approve`,
    {reason: 'Again'},
  );
  assert.equal(again.status, 409);
});

test('a suspended partner cannot send, and approving it again lets it send', async () => {
  const partner = await newPartner('employer');
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 3}))).status,
    201,
  );
  const suspended = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/suspend`,
    {reason: 'Agreement under review'},
  );
  assert.equal(suspended.status, 200);
  assert.equal(suspended.body.partner.status, 'suspended');
  const refused = await sendHours(partner.signer, hours({hoursCertified: 4}));
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'PARTNER_SUSPENDED');
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/suspend`, {
        reason: 'Twice',
      })
    ).status,
    409,
  );
  assert.equal(
    (await staffCall('POST', `/v1/staff/partners/${partner.id}/suspend`, {}))
      .status,
    422,
    'a reason is required',
  );

  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/approve`, {
        reason: 'Review finished',
      })
    ).status,
    200,
  );
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 4}))).status,
    201,
  );

  const events = await auditActions();
  for (const action of [
    'PARTNER_APPROVED',
    'PARTNER_SUSPENDED',
    'PARTNER_STANDING_REFUSED',
  ])
    assert.ok(
      events.some(e => e.action === action),
      action,
    );
  const suspension = events.find(
    e => e.action === 'PARTNER_SUSPENDED' && e.detail.partnerId === partner.id,
  );
  assert.equal(suspension.detail.reason, 'Agreement under review');
});

test('a caseworker cannot approve, suspend, type or revoke, and nothing changes', async () => {
  const partner = await newPartner('employer');
  const made = await staffCall('POST', '/v1/staff/users', {
    username: `cw.lifecycle${++counter}`,
    displayName: 'Case Worker',
    role: 'caseworker',
    programs: ['snap'],
  });
  const first = await staffCall(
    'POST',
    '/v1/staff/sign-in',
    {
      username: made.body.user?.username ?? `cw.lifecycle${counter}`,
      password: made.body.temporaryPassword,
    },
    {},
  );
  const cookie = {cookie: first.headers['Set-Cookie'].split(';')[0]};
  await staffCall(
    'POST',
    '/v1/staff/password',
    {
      currentPassword: made.body.temporaryPassword,
      newPassword: 'quiet orchard ladder stone',
    },
    cookie,
  );
  const attempts = [
    [`/v1/staff/partners/${partner.id}/suspend`, {reason: 'Not allowed'}],
    [`/v1/staff/partners/${partner.id}/approve`, {reason: 'Not allowed'}],
    [`/v1/staff/partners/${partner.id}/type`, {partnerType: 'tribal_office'}],
    [
      `/v1/staff/partners/${partner.id}/keys/${partner.keyId}/revoke`,
      {reason: 'Not allowed'},
    ],
  ];
  for (const [path, body] of attempts)
    assert.equal(
      (await staffCall('POST', path, body, cookie)).status,
      403,
      path,
    );
  const after = await partnerRow(partner.id);
  assert.equal(after.status, 'approved');
  assert.equal(after.partnerType, 'employer');
  assert.equal(after.keys[0].status, 'active');
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 2}))).status,
    201,
    'the partner still sends',
  );
  assert.ok(
    (await auditActions()).some(
      e =>
        e.action === 'ACCESS_REFUSED' &&
        String(e.detail.path).endsWith('/suspend'),
    ),
  );
});

test('only admins change approval, and an unknown partner is not found', async () => {
  assert.equal(
    (
      await staffCall('POST', '/v1/staff/partners/999999/approve', {
        reason: 'x',
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await staffCall('POST', '/v1/staff/partners/999999/suspend', {
        reason: 'x',
      })
    ).status,
    404,
  );
  assert.equal(
    (await staffCall('POST', '/v1/staff/partners/1/approve', {reason: 'x'}, {}))
      .status,
    401,
    'signed-out callers are refused',
  );
});

// ---- Partner type (jawn: "a partner cannot send a record type its partner type does not allow") ----

test('the partner type limits which activities a partner may send', async () => {
  const pantry = await newPartner('volunteer_site');
  const refused = await sendHours(
    pantry.signer,
    hours({activityTypeCode: 'WEX'}),
  );
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'PARTNER_TYPE_NOT_ALLOWED');
  assert.deepEqual(refused.body.allowedPartnerTypes, ['employer']);
  assert.ok(
    refused.body.checks.some(
      c => c.check === 'Partner type' && c.result === 'fail',
    ),
  );
  assert.equal(
    (await sendHours(pantry.signer, hours({activityTypeCode: 'CSR'}))).status,
    201,
  );

  const employer = await newPartner('employer', {cases: ['C-1001', 'C-6000']});
  assert.equal(
    (await sendHours(employer.signer, hours({activityTypeCode: 'CSR'}))).body
      .code,
    'PARTNER_TYPE_NOT_ALLOWED',
  );
  const medicaidWork = await sendHours(
    employer.signer,
    hours({
      program: 'medicaid',
      clientCaseId: 'C-6000',
      activityTypeCode: 'work',
    }),
  );
  assert.equal(
    medicaidWork.status,
    201,
    'Medicaid work comes from an employer',
  );
  const medicaidService = await sendHours(
    employer.signer,
    hours({
      program: 'medicaid',
      clientCaseId: 'C-6000',
      activityTypeCode: 'community_service',
      confirmingContact: 'J. Park 410 555 0100',
    }),
  );
  assert.equal(medicaidService.body.code, 'PARTNER_TYPE_NOT_ALLOWED');
});

test('the partner type limits which exemption bases a partner may claim', async () => {
  const pantry = await newPartner('volunteer_site');
  const refused = await sendExemption(pantry.signer, exemption());
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'PARTNER_TYPE_NOT_ALLOWED');
  assert.deepEqual(refused.body.allowedPartnerTypes, ['medical_provider']);

  const clinic = await newPartner('medical_provider');
  assert.equal((await sendExemption(clinic.signer, exemption())).status, 201);
  assert.equal(
    (
      await sendExemption(
        clinic.signer,
        exemption({exemptionBasis: 'indian', appliesFrom: '2026-12-01'}),
      )
    ).body.code,
    'PARTNER_TYPE_NOT_ALLOWED',
  );
  const caseManager = await newPartner('case_manager');
  assert.equal(
    (
      await sendExemption(
        caseManager.signer,
        exemption({
          exemptionBasis: 'child_under_14',
          providerStatementAttached: false,
        }),
      )
    ).status,
    201,
  );
  const tribal = await newPartner('tribal_office');
  assert.equal(
    (
      await sendExemption(
        tribal.signer,
        exemption({exemptionBasis: 'indian', providerStatementAttached: false}),
      )
    ).status,
    201,
  );
});

test('an exemption removed by Public Law 119-21 is still refused with the reason, whatever the type', async () => {
  const caseManager = await newPartner('case_manager');
  const refused = await sendExemption(
    caseManager.signer,
    exemption({exemptionBasis: 'veteran', providerStatementAttached: false}),
  );
  assert.equal(refused.status, 422);
  assert.equal(refused.body.code, 'EXEMPTION_NOT_AVAILABLE');
});

test('a partner needs a type to be approved, and an admin can set it', async () => {
  const partner = await newPartner('employer', {approve: false});
  await q('update partners set partner_type = null where id = $1', [
    partner.id,
  ]);
  const needsType = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/approve`,
    {reason: 'Agreement on file'},
  );
  assert.equal(needsType.status, 422);
  assert.match(needsType.body.error, /partner type/);
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/type`, {
        partnerType: 'not_a_type',
      })
    ).status,
    422,
  );
  const set = await staffCall('POST', `/v1/staff/partners/${partner.id}/type`, {
    partnerType: 'employer',
  });
  assert.equal(set.status, 200);
  assert.equal(set.body.partner.partnerType, 'employer');
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/approve`, {
        reason: 'Agreement on file',
      })
    ).status,
    200,
  );

  await q('update partners set partner_type = null where id = $1', [
    partner.id,
  ]);
  const untyped = await sendHours(partner.signer, hours({hoursCertified: 6}));
  assert.equal(
    untyped.status,
    201,
    'an approved partner with no type keeps sending',
  );
  assert.ok(
    untyped.body.checks.some(
      c => c.check === 'Partner type' && c.result === 'flag',
    ),
  );
  assert.ok(
    (await auditActions()).some(
      e => e.action === 'PARTNER_TYPE_SET' && e.detail.partnerId === partner.id,
    ),
  );
});

test('adding a partner needs one of the listed partner types, and the list names them', async () => {
  const {publicKey} = crypto.generateKeyPairSync('ed25519');
  const body = {
    name: 'No Type Org',
    dataSharingAgreement: true,
    publicKeyPem: pemOf(publicKey),
  };
  assert.equal(
    (await staffCall('POST', '/v1/staff/partners', body)).status,
    422,
  );
  assert.equal(
    (
      await staffCall('POST', '/v1/staff/partners', {
        ...body,
        partnerType: 'landlord',
      })
    ).status,
    422,
  );
  const listed = await staffCall('GET', '/v1/staff/partners');
  assert.deepEqual(listed.body.partnerTypes, PARTNER_TYPES);
  assert.equal(
    listed.body.partners.find(p => p.name === 'No Type Org'),
    undefined,
    'a refused add leaves nothing behind',
  );
});

// ---- Key rotation (jawn: partnerKeyRotation.test.js) ----

test('a second key can be added and both keys sign while the partner switches over', async () => {
  const partner = await newPartner('employer');
  const second = crypto.generateKeyPairSync('ed25519');
  const added = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/keys`,
    {publicKeyPem: pemOf(second.publicKey)},
  );
  assert.equal(added.status, 201);
  assert.equal(
    (await sendHours(signerFor(second.privateKey), hours({hoursCertified: 1})))
      .status,
    201,
  );
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 2}))).status,
    201,
  );
  const listed = await partnerRow(partner.id);
  assert.equal(listed.keys.length, 2);
  assert.equal(
    JSON.stringify(listed).includes('BEGIN PUBLIC KEY'),
    false,
    'keys are listed by fingerprint only',
  );
});

test('a key revocation needs a reason, keeps it, and stops that key at once', async () => {
  const partner = await newPartner('employer');
  const second = crypto.generateKeyPairSync('ed25519');
  await staffCall('POST', `/v1/staff/partners/${partner.id}/keys`, {
    publicKeyPem: pemOf(second.publicKey),
  });
  const revokePath = `/v1/staff/partners/${partner.id}/keys/${partner.keyId}/revoke`;

  for (const reason of [undefined, '', '   ', 'x'.repeat(201)]) {
    const refused = await staffCall(
      'POST',
      revokePath,
      reason === undefined ? {} : {reason},
    );
    assert.equal(
      refused.status,
      422,
      `reason ${JSON.stringify(reason)?.slice(0, 20)}`,
    );
  }
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 5}))).status,
    201,
    'a refused revocation leaves the key working',
  );

  const revoked = await staffCall('POST', revokePath, {
    reason: 'Rotated to a new key',
  });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.body.key.revokedReason, 'Rotated to a new key');
  const stopped = await sendHours(partner.signer, hours({hoursCertified: 6}));
  assert.equal(stopped.status, 401);
  assert.equal(stopped.body.code, 'KEY_NOT_ACTIVE');
  assert.equal(
    (await sendHours(signerFor(second.privateKey), hours({hoursCertified: 7})))
      .status,
    201,
    'the other key keeps working',
  );

  const key = (await partnerRow(partner.id)).keys.find(
    k => k.id === partner.keyId,
  );
  assert.equal(key.status, 'revoked');
  assert.equal(key.revokedReason, 'Rotated to a new key');
  assert.equal(key.revokedBy, 'staff:owner');

  const stored = await q(
    'select revoked_reason from partner_keys where id = $1',
    [partner.keyId],
  );
  assert.equal(stored[0].revoked_reason, 'Rotated to a new key');
});

test('a revoked key cannot be added back, and revoking twice is refused', async () => {
  const partner = await newPartner('employer');
  const revokePath = `/v1/staff/partners/${partner.id}/keys/${partner.keyId}/revoke`;
  assert.equal(
    (await staffCall('POST', revokePath, {reason: 'Key lost'})).status,
    200,
  );
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/keys`, {
        publicKeyPem: pemOf(partner.publicKey),
      })
    ).status,
    409,
  );
  assert.equal(
    (await staffCall('POST', revokePath, {reason: 'Again'})).status,
    404,
  );
  assert.equal(
    (
      await staffCall(
        'POST',
        `/v1/staff/partners/${partner.id}/keys/999999/revoke`,
        {reason: 'No such key'},
      )
    ).status,
    404,
  );
});

test('revoking the last active key stops the partner until staff add a new one', async () => {
  const partner = await newPartner('employer');
  assert.equal(
    (
      await staffCall(
        'POST',
        `/v1/staff/partners/${partner.id}/keys/${partner.keyId}/revoke`,
        {reason: 'Key lost'},
      )
    ).status,
    200,
  );
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 8}))).status,
    401,
  );
  const next = crypto.generateKeyPairSync('ed25519');
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/keys`, {
        publicKeyPem: pemOf(next.publicKey),
      })
    ).status,
    201,
  );
  assert.equal(
    (await sendHours(signerFor(next.privateKey), hours({hoursCertified: 8})))
      .status,
    201,
  );
});

test('only Ed25519 public keys are accepted, never a private key', async () => {
  const partner = await newPartner('employer');
  const rsa = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  }).publicKey;
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/keys`, {
        publicKeyPem: pemOf(rsa),
      })
    ).status,
    422,
  );
  const privatePem = partner.privateKey.export({type: 'pkcs8', format: 'pem'});
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partner.id}/keys`, {
        publicKeyPem: privatePem,
      })
    ).status,
    422,
  );
  const again = await staffCall(
    'POST',
    `/v1/staff/partners/${partner.id}/keys`,
    {publicKeyPem: pemOf(partner.publicKey)},
  );
  assert.equal(again.status, 409, 'a key already on file is refused');
});

test('each key change is in the audit log with the fingerprint and reason, and without key text', async () => {
  const events = (await auditActions()).filter(e =>
    e.action.startsWith('PARTNER_KEY_'),
  );
  assert.ok(events.some(e => e.action === 'PARTNER_KEY_ADDED'));
  const revoked = events.filter(e => e.action === 'PARTNER_KEY_REVOKED');
  assert.ok(revoked.length > 0);
  for (const event of revoked) {
    assert.match(event.detail.fingerprint, /^[0-9a-f]{64}$/);
    assert.ok(event.detail.reason.length > 0);
  }
  assert.equal(JSON.stringify(events).includes('BEGIN PUBLIC KEY'), false);
});

// ---- Duplicates and replacement (jawn: "the same recordId cannot be sent twice", "a correction replaces the earlier record") ----

test('a report sent twice is refused the second time', async () => {
  const partner = await newPartner('employer');
  const report = hours({reportId: 'rpt-0001', hoursCertified: 20});
  const first = await sendHours(partner.signer, report);
  assert.equal(first.status, 201);
  const again = await sendHours(partner.signer, report);
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'DUPLICATE_REPORT');
  assert.ok(again.body.error.includes(first.body.id));

  const sameIdOtherFacts = await sendHours(
    partner.signer,
    hours({reportId: 'rpt-0001', hoursCertified: 21}),
  );
  assert.equal(
    sameIdOtherFacts.body.code,
    'DUPLICATE_REPORT',
    'a reportId can be used once',
  );
  const submissions = await q(
    'select count(*)::int as n from submissions where partner_id = $1',
    [partner.id],
  );
  assert.equal(submissions[0].n, 1);
});

test('an identical report with no reportId is refused, and a report that differs is accepted', async () => {
  const partner = await newPartner('employer');
  assert.equal((await sendHours(partner.signer, hours())).status, 201);
  assert.equal(
    (await sendHours(partner.signer, hours())).body.code,
    'DUPLICATE_REPORT',
  );
  assert.equal(
    (await sendHours(partner.signer, hours({hoursCertified: 13}))).status,
    201,
  );
});

test('two partners may use the same reportId', async () => {
  const one = await newPartner('employer');
  const two = await newPartner('employer');
  assert.equal(
    (await sendHours(one.signer, hours({reportId: 'shared-001'}))).status,
    201,
  );
  assert.equal(
    (await sendHours(two.signer, hours({reportId: 'shared-001'}))).status,
    201,
  );
});

test('the same report sent twice at once is saved once', async () => {
  const partner = await newPartner('employer');
  const report = hours({reportId: 'race-0001', hoursCertified: 33});
  const results = await Promise.all(
    [1, 2, 3, 4].map(() => sendHours(partner.signer, report)),
  );
  assert.equal(results.filter(r => r.status === 201).length, 1);
  assert.ok(
    results
      .filter(r => r.status !== 201)
      .every(r => r.status === 409 && r.body.code === 'DUPLICATE_REPORT'),
  );
});

test('a new report replaces an earlier one, and staff review only the new one', async () => {
  const partner = await newPartner('employer');
  const first = await sendHours(
    partner.signer,
    hours({reportId: 'jul-hours-1', hoursCertified: 20}),
  );
  assert.equal(first.status, 201);
  const fix = await sendHours(
    partner.signer,
    hours({
      reportId: 'jul-hours-2',
      replacesReportId: 'jul-hours-1',
      hoursCertified: 85,
    }),
  );
  assert.equal(fix.status, 201);
  assert.equal(fix.body.replaces, first.body.id);
  assert.ok(
    fix.body.checks.some(
      c => c.check === 'Replaces earlier report' && c.result === 'pass',
    ),
  );

  const old = (
    await q('select status, superseded_by from submissions where id = $1', [
      Number(first.body.id.slice(2)),
    ])
  )[0];
  assert.equal(old.status, 'superseded');
  assert.equal(old.superseded_by, Number(fix.body.id.slice(2)));

  const queue = (await staffCall('GET', '/v1/staff/queue')).body.items;
  assert.ok(queue.some(i => i.id === fix.body.id && i.status === 'pending'));
  assert.ok(
    !queue.some(i => i.id === first.body.id),
    'the replaced report is not in the queue',
  );
  const decide = await staffCall(
    'POST',
    `/v1/staff/submissions/${first.body.id}/decision`,
    {decision: 'approve'},
  );
  assert.equal(decide.status, 409, 'staff cannot decide a replaced report');

  assert.equal(
    (
      await staffCall('POST', `/v1/staff/submissions/${fix.body.id}/decision`, {
        decision: 'approve',
      })
    ).status,
    200,
  );
  const compliance = await partnerCall(
    q,
    env,
    partner.signer,
    'GET',
    '/v1/cases/C-1001/compliance',
  );
  assert.equal(
    compliance.body.approvedHours,
    85,
    'only the replacing report counts',
  );
  assert.ok(
    (await auditActions()).some(
      e =>
        e.action === 'ACTIVITY_REPORTED' &&
        e.detail.replaces === first.body.id &&
        e.detail.reportId === 'jul-hours-2',
    ),
  );
});

test('a report staff already approved cannot be replaced, and its hours keep counting', async () => {
  const partner = await newPartner('employer', {cases: ['C-5000']});
  const first = await sendHours(
    partner.signer,
    hours({
      clientCaseId: 'C-5000',
      reportId: 'aug-hours-1',
      hoursCertified: 30,
    }),
  );
  assert.equal(
    (
      await staffCall(
        'POST',
        `/v1/staff/submissions/${first.body.id}/decision`,
        {decision: 'approve'},
      )
    ).status,
    200,
  );
  const count = async () =>
    (
      await partnerCall(
        q,
        env,
        partner.signer,
        'GET',
        '/v1/cases/C-5000/compliance',
      )
    ).body.approvedHours;
  assert.equal(await count(), 30);
  const refused = await sendHours(
    partner.signer,
    hours({
      clientCaseId: 'C-5000',
      reportId: 'aug-hours-2',
      replacesReportId: 'aug-hours-1',
      hoursCertified: 40,
    }),
  );
  assert.equal(refused.status, 409);
  assert.equal(refused.body.code, 'REPORT_ALREADY_APPROVED');
  assert.equal(await count(), 30, 'the approved hours still count');
  const rows = await q(
    'select status from submissions where partner_id = $1 order by id',
    [partner.id],
  );
  assert.deepEqual(
    rows.map(r => r.status),
    ['approved'],
    'nothing was saved and nothing was replaced',
  );
});

test('a report staff returned can be replaced, and staff history keeps the decided report but not an unreviewed one', async () => {
  const partner = await newPartner('employer', {cases: ['C-5000']});
  const first = await sendHours(
    partner.signer,
    hours({
      clientCaseId: 'C-5000',
      reportId: 'sep-hours-1',
      hoursCertified: 10,
    }),
  );
  assert.equal(
    (
      await staffCall(
        'POST',
        `/v1/staff/submissions/${first.body.id}/decision`,
        {decision: 'return', notes: 'Hours look low'},
      )
    ).status,
    200,
  );
  const fix = await sendHours(
    partner.signer,
    hours({
      clientCaseId: 'C-5000',
      reportId: 'sep-hours-2',
      replacesReportId: 'sep-hours-1',
      hoursCertified: 55,
    }),
  );
  assert.equal(fix.status, 201);
  const unreviewed = await sendHours(
    partner.signer,
    hours({clientCaseId: 'C-5000', reportId: 'sep-hours-3', hoursCertified: 5}),
  );
  const later = await sendHours(
    partner.signer,
    hours({
      clientCaseId: 'C-5000',
      reportId: 'sep-hours-4',
      replacesReportId: 'sep-hours-3',
      hoursCertified: 6,
    }),
  );
  assert.equal(later.status, 201);
  const queue = (await staffCall('GET', '/v1/staff/queue')).body.items;
  const history = queue.filter(i => i.status !== 'pending').map(i => i.id);
  assert.ok(
    history.includes(first.body.id),
    'a report staff decided stays in the history after it is replaced',
  );
  assert.ok(
    !history.includes(unreviewed.body.id),
    'a replaced report no one reviewed is not history',
  );
  assert.ok(queue.some(i => i.id === fix.body.id && i.status === 'pending'));
});

test('a report can be replaced once, and only by the same partner for the same case, program and kind', async () => {
  const partner = await newPartner('employer', {cases: ['C-1001', 'C-1002']});
  const other = await newPartner('employer');
  assert.equal(
    (await sendHours(partner.signer, hours({reportId: 'first-aaa'}))).status,
    201,
  );
  assert.equal(
    (
      await sendHours(
        partner.signer,
        hours({
          reportId: 'second-aa',
          replacesReportId: 'first-aaa',
          hoursCertified: 14,
        }),
      )
    ).status,
    201,
  );

  const twice = await sendHours(
    partner.signer,
    hours({
      reportId: 'third-aaa',
      replacesReportId: 'first-aaa',
      hoursCertified: 15,
    }),
  );
  assert.equal(twice.status, 409);
  assert.equal(twice.body.code, 'ALREADY_REPLACED');

  const missing = await sendHours(
    partner.signer,
    hours({reportId: 'fourth-aa', replacesReportId: 'no-such-report'}),
  );
  assert.equal(missing.status, 422);
  assert.equal(missing.body.code, 'CANNOT_REPLACE_REPORT');

  const otherCase = await sendHours(
    partner.signer,
    hours({
      clientCaseId: 'C-1002',
      reportId: 'fifth-aaa',
      replacesReportId: 'second-aa',
    }),
  );
  assert.equal(otherCase.body.code, 'CANNOT_REPLACE_REPORT');
  const otherKind = await sendExemption(
    partner.signer,
    exemption({
      exemptionBasis: 'work_rule_exempt',
      providerStatementAttached: false,
      reportId: 'sixth-aaa',
      replacesReportId: 'second-aa',
    }),
  );
  assert.equal(otherKind.status, 422);
  assert.equal(
    otherKind.body.code,
    'CANNOT_REPLACE_REPORT',
    'an exemption cannot replace hours',
  );
  const strangers = await sendHours(
    other.signer,
    hours({reportId: 'seventh-a', replacesReportId: 'second-aa'}),
  );
  assert.equal(
    strangers.body.code,
    'CANNOT_REPLACE_REPORT',
    'another partner cannot replace this report',
  );
  const program = await sendHours(
    partner.signer,
    hours({
      reportId: 'eighth-aa',
      replacesReportId: 'second-aa',
      program: 'medicaid',
      activityTypeCode: 'work',
    }),
  );
  assert.equal(program.body.code, 'CANNOT_REPLACE_REPORT');

  const needsId = await sendHours(
    partner.signer,
    hours({replacesReportId: 'second-aa'}),
  );
  assert.equal(needsId.status, 422);
  const itself = await sendHours(
    partner.signer,
    hours({reportId: 'ninth-aaa', replacesReportId: 'ninth-aaa'}),
  );
  assert.equal(itself.status, 422);
  const badId = await sendHours(partner.signer, hours({reportId: 'a b'}));
  assert.equal(badId.status, 422);
});

test('two replacements of the same report at once leave one winner', async () => {
  const partner = await newPartner('employer');
  assert.equal(
    (await sendHours(partner.signer, hours({reportId: 'origin-01'}))).status,
    201,
  );
  const results = await Promise.all(
    [2, 3, 4].map(n =>
      sendHours(
        partner.signer,
        hours({
          reportId: `fix-race-${n}`,
          replacesReportId: 'origin-01',
          hoursCertified: 20 + n,
        }),
      ),
    ),
  );
  assert.equal(results.filter(r => r.status === 201).length, 1);
  assert.ok(
    results
      .filter(r => r.status !== 201)
      .every(r => r.body.code === 'ALREADY_REPLACED'),
  );
  const live = await q(
    "select count(*)::int as n from submissions where partner_id = $1 and status = 'pending'",
    [partner.id],
  );
  assert.equal(live[0].n, 1);
});

// ---- Social Security numbers in free text (policy app: SSN_PATTERN on references and review notes) ----

test('the number check finds Social Security numbers and leaves other numbers alone', () => {
  const numbers = [
    '123-45-6789',
    '123 45 6789',
    '123456789',
    'SSN 078-05-1120 on file',
    'a.b@x.org 987654321',
    'SSN-123-45-6789',
    '１２３－４５－６７８９',
    '１２３４５６７８９',
    '123‐45‐6789',
    '١٢٣-٤٥-٦٧٨٩',
  ];
  for (const text of numbers)
    assert.equal(hasSocialSecurityNumber(text), true, text);
  const others = [
    '410-555-0100',
    '(410) 555 0100',
    '4105550100',
    '2026-11-30',
    'Case C-1001',
    'order 12345678',
    '1234567890',
    'A. Rivera',
    '',
    '19103-1234',
    'Philadelphia PA 19103-1234',
    '19103 1234',
    '123-456789',
    '12345-6789',
    '123-45 6789',
    '123 45-6789',
  ];
  for (const text of others)
    assert.equal(hasSocialSecurityNumber(text), false, text);
  assert.equal(hasSocialSecurityNumber(undefined), false);
  assert.equal(
    hasSocialSecurityNumber(123456789),
    false,
    'only text is checked',
  );
});

test('identifiers a partner chooses are checked for Social Security numbers too', async () => {
  const partner = await newPartner('employer');
  for (const [field, record] of [
    ['reportId', hours({reportId: '123456789'})],
    ['clientCaseId', hours({clientCaseId: '123-45-6789'})],
    ['clientCaseId', hours({clientCaseId: '１２３４５６７８９'})],
    [
      'replacesReportId',
      hours({reportId: 'abc-0001', replacesReportId: '987654321'}),
    ],
  ]) {
    const refused = await sendHours(partner.signer, record);
    assert.equal(
      refused.status,
      422,
      `${field} ${JSON.stringify(record[field])}`,
    );
    assert.equal(refused.body.code, 'SOCIAL_SECURITY_NUMBER');
    assert.ok(
      refused.body.details.some(d => d.includes(field)),
      field,
    );
    assert.equal(
      JSON.stringify(refused.body).replace(/[-\s]/g, '').includes('123456789'),
      false,
      'the number is never echoed',
    );
  }
  const zip = await sendHours(
    partner.signer,
    hours({
      supportingEvidence: 'Office at 1 Market St, Philadelphia PA 19103-1234',
      reportId: 'zip-0001',
    }),
  );
  assert.equal(zip.status, 201, 'a ZIP+4 is not a Social Security number');
});

test('a report with a Social Security number in a free-text field is refused and the number is not repeated', async () => {
  const partner = await newPartner('employer');
  for (const field of [
    'certifyingOfficialName',
    'certifyingOfficialTitle',
    'supportingEvidence',
    'confirmingContact',
  ]) {
    const refused = await sendHours(
      partner.signer,
      hours({[field]: 'Pay stub for 123-45-6789'}),
    );
    assert.equal(refused.status, 422, field);
    assert.equal(refused.body.code, 'SOCIAL_SECURITY_NUMBER');
    assert.ok(refused.body.details.some(d => d.includes(field)));
    assert.equal(
      JSON.stringify(refused.body).includes('123-45-6789'),
      false,
      'the number is never echoed',
    );
  }
  const clinic = await newPartner('medical_provider');
  const exempt = await sendExemption(
    clinic.signer,
    exemption({certifyingOfficialName: 'Dr. Lee 123 45 6789'}),
  );
  assert.equal(exempt.status, 422);
  assert.equal(exempt.body.code, 'SOCIAL_SECURITY_NUMBER');

  const stored = await q(
    'select count(*)::int as n from submissions where partner_id = $1',
    [partner.id],
  );
  assert.equal(stored[0].n, 0, 'nothing was saved');
  const log = JSON.stringify(await auditActions());
  assert.ok(log.includes('SOCIAL_SECURITY_NUMBER_REFUSED'));
  assert.equal(
    log.includes('123-45-6789'),
    false,
    'the audit log holds no number',
  );

  const fine = await sendHours(
    partner.signer,
    hours({
      confirmingContact: 'J. Park, 410-555-0100',
      supportingEvidence: 'Timesheet 2026-11-30, order 12345678',
    }),
  );
  assert.equal(fine.status, 201, JSON.stringify(fine.body));
});

test('staff decision notes and admin reasons with a Social Security number are refused', async () => {
  const partner = await newPartner('employer');
  const sent = await sendHours(partner.signer, hours({hoursCertified: 9}));
  const refused = await staffCall(
    'POST',
    `/v1/staff/submissions/${sent.body.id}/decision`,
    {decision: 'return', notes: 'Client 123-45-6789 needs a new pay stub'},
  );
  assert.equal(refused.status, 422);
  assert.equal(refused.body.code, 'SOCIAL_SECURITY_NUMBER');
  assert.equal(JSON.stringify(refused.body).includes('123-45-6789'), false);
  const stillPending = await q('select status from submissions where id = $1', [
    Number(sent.body.id.slice(2)),
  ]);
  assert.equal(stillPending[0].status, 'pending');
  const ok = await staffCall(
    'POST',
    `/v1/staff/submissions/${sent.body.id}/decision`,
    {
      decision: 'return',
      notes: 'Send the November pay stub, phone 410-555-0100',
    },
  );
  assert.equal(ok.status, 200);

  for (const path of [
    `/v1/staff/partners/${partner.id}/suspend`,
    `/v1/staff/partners/${partner.id}/keys/${partner.keyId}/revoke`,
  ]) {
    const reason = await staffCall('POST', path, {
      reason: 'Contact 123-45-6789 reported it',
    });
    assert.equal(reason.status, 422, path);
  }
  assert.equal((await partnerRow(partner.id)).status, 'approved');
});
