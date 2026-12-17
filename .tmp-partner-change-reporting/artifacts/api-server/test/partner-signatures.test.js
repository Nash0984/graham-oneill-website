// Partner signatures: the RFC 9421 test vector, request checks, record signatures and key management.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {DEMO_PARTNERS} from '../src/partner-reporting/store.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {
  signatureBase,
  parseSignatureFields,
  signRequest,
  signRecord,
  verifyRecord,
  contentDigest,
  MAX_ACTIVE_PARTNER_KEYS,
} from '../src/partner-reporting/partner-signatures.js';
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
const eastside = () =>
  signerFor(DEMO_PARTNERS.find(p => p.name.startsWith('Eastside')).privateKey);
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

// Send a raw request with chosen headers and body, for tests that break one part of a signed request.
function rawCall(method, path, payload, headers) {
  return handle(
    {
      method,
      path,
      body: payload,
      rawBody: payload ? JSON.stringify(payload) : '',
      headers,
      ip: '127.0.0.1',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );
}
function signedPieces(signer, record, options = {}) {
  const payload = {record, signature: signRecord(record, signer.privateKey)};
  const rawBody = JSON.stringify(payload);
  const headers = signRequest({
    method: 'POST',
    targetUri: env.PUBLIC_ORIGIN + '/v1/activity-certifications',
    body: rawBody,
    privateKey: signer.privateKey,
    keyid: signer.keyid,
    ...options,
  });
  return {payload, rawBody, headers};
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
  admin = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'owner',
      password: 'river lantern copper meadow',
    })
  ).headers;
});

test('RFC 9421 appendix B.2.6: the signature base and the published ed25519 signature match', () => {
  // Key, message and values copied from RFC 9421 appendices B.1.4, B.2 and B.2.6.
  const publicKey = crypto.createPublicKey(
    '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAJrQLj5P/89iXES9+vFgrIy29clF9CC/oPPsw3c5D0bs=\n-----END PUBLIC KEY-----\n',
  );
  const headers = {
    date: 'Tue, 20 Apr 2021 02:07:55 GMT',
    'content-type': 'application/json',
    'content-length': '18',
    'signature-input':
      'sig-b26=("date" "@method" "@path" "@authority" "content-type" "content-length");created=1618884473;keyid="test-key-ed25519"',
    signature:
      'sig-b26=:wqcAqbmYJ2ji2glfAMaRy4gruYYnx2nEFN2HN6jrnDnQCK1u02Gb04v9EDgwUPiu4A0w6vuQv5lIp5WPpBKRCw==:',
  };
  const parsed = parseSignatureFields(headers);
  assert.equal(parsed.label, 'sig-b26');
  assert.deepEqual(parsed.params, {
    created: 1618884473,
    keyid: 'test-key-ed25519',
  });
  const base = signatureBase(parsed.components, parsed.signatureParams, {
    method: 'POST',
    targetUri: 'https://example.com/foo?param=Value&Pet=dog',
    headers,
  });
  assert.equal(
    base,
    [
      '"date": Tue, 20 Apr 2021 02:07:55 GMT',
      '"@method": POST',
      '"@path": /foo',
      '"@authority": example.com',
      '"content-type": application/json',
      '"content-length": 18',
      '"@signature-params": ("date" "@method" "@path" "@authority" "content-type" "content-length");created=1618884473;keyid="test-key-ed25519"',
    ].join('\n'),
  );
  assert.ok(
    crypto.verify(null, Buffer.from(base), publicKey, parsed.signature),
  );
});

test('a signed record verifies over its RFC 8785 form, whatever the key order', () => {
  const signer = eastside();
  const signature = signRecord({b: 1, a: [1, 'é']}, signer.privateKey);
  assert.ok(
    verifyRecord({a: [1, 'é'], b: 1}, signature, DEMO_PARTNERS[0].publicKeyPem),
  );
  assert.ok(
    !verifyRecord(
      {a: [1, 'é'], b: 2},
      signature,
      DEMO_PARTNERS[0].publicKeyPem,
    ),
  );
});

test('a correctly signed report is accepted and stored with its signature and key', async () => {
  const r = await partnerCall(
    q,
    env,
    eastside(),
    'POST',
    '/v1/activity-certifications',
    report(),
  );
  assert.equal(r.status, 201);
  assert.ok(
    r.body.checks.some(
      c => c.check === 'Request signature' && c.result === 'pass',
    ),
  );
  assert.ok(
    r.body.checks.some(
      c => c.check === 'Record signature' && c.result === 'pass',
    ),
  );
  const row = (
    await q(
      'select s.body, s.signature, k.public_key_pem from submissions s join partner_keys k on k.id = s.partner_key_id where s.id = $1',
      [Number(r.body.id.slice(2))],
    )
  )[0];
  assert.ok(
    verifyRecord(row.body, row.signature, row.public_key_pem),
    'the stored report can be checked later',
  );
});

test('a request sent twice is refused the second time', async () => {
  const {payload, headers} = signedPieces(
    eastside(),
    report({hoursCertified: 3}),
  );
  assert.equal(
    (await rawCall('POST', '/v1/activity-certifications', payload, headers))
      .status,
    201,
  );
  const again = await rawCall(
    'POST',
    '/v1/activity-certifications',
    payload,
    headers,
  );
  assert.equal(again.status, 401);
  assert.equal(again.body.code, 'REPLAYED');
});

test('expired, long-lived and nonce-less signatures are refused', async () => {
  const now = Math.floor(Date.now() / 1000);
  for (const options of [
    {created: now - 600, lifetime: 120},
    {lifetime: 3600},
    {nonce: 'short'},
  ]) {
    const {payload, headers} = signedPieces(eastside(), report(), options);
    const r = await rawCall(
      'POST',
      '/v1/activity-certifications',
      payload,
      headers,
    );
    assert.equal(r.body.code, 'SIGNATURE_TIME', JSON.stringify(options));
  }
});

test('a changed body, a missing digest, another address or another key is refused', async () => {
  const signer = eastside();
  const changed = signedPieces(signer, report());
  const tampered = {
    ...changed.payload,
    record: {...changed.payload.record, hoursCertified: 99},
  };
  assert.equal(
    (
      await rawCall(
        'POST',
        '/v1/activity-certifications',
        tampered,
        changed.headers,
      )
    ).body.code,
    'DIGEST_MISMATCH',
  );

  const noDigest = signRequest({
    method: 'POST',
    targetUri: env.PUBLIC_ORIGIN + '/v1/activity-certifications',
    privateKey: signer.privateKey,
    keyid: signer.keyid,
  });
  assert.equal(
    (
      await rawCall('POST', '/v1/activity-certifications', changed.payload, {
        ...noDigest,
        'content-digest': contentDigest(JSON.stringify(changed.payload)),
      })
    ).body.code,
    'SIGNATURE_COVERAGE',
  );

  const elsewhere = signedPieces(signer, report(), {
    targetUri: 'https://other.example/v1/activity-certifications',
  });
  elsewhere.headers = signRequest({
    method: 'POST',
    targetUri: 'https://other.example/v1/activity-certifications',
    body: elsewhere.rawBody,
    privateKey: signer.privateKey,
    keyid: signer.keyid,
  });
  assert.equal(
    (
      await rawCall(
        'POST',
        '/v1/activity-certifications',
        elsewhere.payload,
        elsewhere.headers,
      )
    ).body.code,
    'SIGNATURE_MISMATCH',
  );

  const other = signerFor(
    DEMO_PARTNERS.find(p => p.name.startsWith('Harbor')).privateKey,
  );
  const mixed = signedPieces(signer, report());
  mixed.payload.signature = signRecord(mixed.payload.record, other.privateKey);
  const raw = JSON.stringify(mixed.payload);
  const headers = signRequest({
    method: 'POST',
    targetUri: env.PUBLIC_ORIGIN + '/v1/activity-certifications',
    body: raw,
    privateKey: signer.privateKey,
    keyid: signer.keyid,
  });
  assert.equal(
    (
      await rawCall(
        'POST',
        '/v1/activity-certifications',
        mixed.payload,
        headers,
      )
    ).body.code,
    'RECORD_SIGNATURE_MISMATCH',
  );

  assert.equal(
    (await rawCall('POST', '/v1/activity-certifications', changed.payload, {}))
      .body.code,
    'SIGNATURE_REQUIRED',
  );
});

test('admins add partners and up to 5 keys, revoke keys, and a revoked key stops at once', async () => {
  const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
  const pem = publicKey.export({type: 'spki', format: 'pem'});
  const added = await staffCall('POST', '/v1/staff/partners', {
    name: 'Southside Tutoring',
    dataSharingAgreement: true,
    partnerType: 'employer',
    publicKeyPem: pem,
  });
  assert.equal(added.status, 201);
  const partnerId = added.body.partner.id;
  assert.equal(
    added.body.partner.status,
    'pending',
    'a new partner waits for approval',
  );
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partnerId}/approve`, {
        reason: 'Agreement signed',
      })
    ).status,
    200,
  );
  await grantConsent(q, 'C-1001', ['Southside Tutoring']);
  const signer = signerFor(privateKey);
  assert.equal(
    (
      await partnerCall(
        q,
        env,
        signer,
        'POST',
        '/v1/activity-certifications',
        report(),
      )
    ).status,
    201,
  );

  for (let i = 1; i < MAX_ACTIVE_PARTNER_KEYS; i++) {
    const extra = crypto
      .generateKeyPairSync('ed25519')
      .publicKey.export({type: 'spki', format: 'pem'});
    assert.equal(
      (
        await staffCall('POST', `/v1/staff/partners/${partnerId}/keys`, {
          publicKeyPem: extra,
        })
      ).status,
      201,
    );
  }
  const sixth = crypto
    .generateKeyPairSync('ed25519')
    .publicKey.export({type: 'spki', format: 'pem'});
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partnerId}/keys`, {
        publicKeyPem: sixth,
      })
    ).status,
    409,
  );
  const rsa = crypto
    .generateKeyPairSync('rsa', {modulusLength: 2048})
    .publicKey.export({type: 'spki', format: 'pem'});
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partnerId}/keys`, {
        publicKeyPem: rsa,
      })
    ).status,
    422,
    'only Ed25519 keys',
  );

  const listed = (
    await staffCall('GET', '/v1/staff/partners')
  ).body.partners.find(p => p.id === partnerId);
  const first = listed.keys.find(k => k.fingerprint === signer.keyid);
  assert.equal(
    (
      await staffCall(
        'POST',
        `/v1/staff/partners/${partnerId}/keys/${first.id}/revoke`,
        {reason: 'Key rotated'},
      )
    ).status,
    200,
  );
  const refused = await partnerCall(
    q,
    env,
    signer,
    'POST',
    '/v1/activity-certifications',
    report(),
  );
  assert.equal(refused.body.code, 'KEY_NOT_ACTIVE');
  assert.equal(
    (
      await staffCall('POST', `/v1/staff/partners/${partnerId}/keys`, {
        publicKeyPem: pem,
      })
    ).status,
    409,
    'a revoked key cannot come back',
  );
  const actions = (
    await q(
      "select action from audit_log where action like 'PARTNER_%' order by id",
    )
  ).map(r => r.action);
  for (const a of ['PARTNER_ADDED', 'PARTNER_KEY_ADDED', 'PARTNER_KEY_REVOKED'])
    assert.ok(actions.includes(a), a);
});

test('only admins manage partners', async () => {
  const made = await staffCall('POST', '/v1/staff/users', {
    username: 'cw.one',
    displayName: 'Case Worker',
    role: 'caseworker',
    programs: ['snap'],
  });
  const first = await staffCall(
    'POST',
    '/v1/staff/sign-in',
    {username: 'cw.one', password: made.body.temporaryPassword},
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
  assert.equal(
    (await staffCall('GET', '/v1/staff/partners', null, cookie)).status,
    403,
  );
});

test('adds at once cannot pass 5 active keys, and a failed partner add leaves nothing behind', async () => {
  const first = crypto
    .generateKeyPairSync('ed25519')
    .publicKey.export({type: 'spki', format: 'pem'});
  const added = await staffCall('POST', '/v1/staff/partners', {
    name: 'Bayview Volunteers',
    dataSharingAgreement: true,
    partnerType: 'volunteer_site',
    publicKeyPem: first,
  });
  const id = added.body.partner.id;
  const pems = Array.from({length: 8}, () =>
    crypto
      .generateKeyPairSync('ed25519')
      .publicKey.export({type: 'spki', format: 'pem'}),
  );
  const results = await Promise.all(
    pems.map(publicKeyPem =>
      staffCall('POST', `/v1/staff/partners/${id}/keys`, {publicKeyPem}),
    ),
  );
  assert.equal(
    results.filter(r => r.status === 201).length,
    MAX_ACTIVE_PARTNER_KEYS - 1,
  );
  const active = (
    await q(
      "select count(*)::int as n from partner_keys where partner_id = $1 and status = 'active'",
      [id],
    )
  )[0].n;
  assert.equal(active, MAX_ACTIVE_PARTNER_KEYS);

  const before = (await q('select count(*)::int as n from partners'))[0].n;
  const dup = await staffCall('POST', '/v1/staff/partners', {
    name: 'Duplicate Key Org',
    dataSharingAgreement: true,
    partnerType: 'employer',
    publicKeyPem: first,
  });
  assert.equal(dup.status, 409);
  assert.equal(
    (await q('select count(*)::int as n from partners'))[0].n,
    before,
    'no partner without a key',
  );
});

test('the body digest is taken over the exact bytes, including a byte-order mark', async () => {
  const signer = eastside();
  const record = report({hoursCertified: 2});
  const payload = {record, signature: signRecord(record, signer.privateKey)};
  const bytes = Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    Buffer.from(JSON.stringify(payload)),
  ]);
  const headers = signRequest({
    method: 'POST',
    targetUri: env.PUBLIC_ORIGIN + '/v1/activity-certifications',
    body: bytes,
    privateKey: signer.privateKey,
    keyid: signer.keyid,
  });
  const r = await handle(
    {
      method: 'POST',
      path: '/v1/activity-certifications',
      body: payload,
      rawBody: bytes,
      headers,
      ip: '127.0.0.1',
    },
    q,
    env,
  );
  assert.equal(r.status, 201);
});
