// Partner keys and signatures.
//
// Each partner holds up to 5 active Ed25519 keys (RFC 8032), so a new key can be added before an old one
// is revoked. A revoked key never verifies again. A key is named by its fingerprint: the SHA-256 of its
// SubjectPublicKeyInfo DER, in hex.
//
// Every partner request is signed under RFC 9421 HTTP Message Signatures with algorithm "ed25519"
// (section 3.3.6). The signature must cover "@method" and "@target-uri", and "content-digest" when there
// is a body, with the RFC 9530 Content-Digest field (sha-256) over the exact body bytes. It must carry
// created, expires (at most 5 minutes later), a single-use nonce and keyid. A nonce is kept until its
// signature expires, so a captured request cannot be sent again.
//
// Each report inside the body is also signed: "signature" is Ed25519 over the RFC 8785 JSON
// Canonicalization Scheme form of "record", made with the same key. That signature is stored with the
// report, so anyone holding the partner's public key can check the report later, apart from the request.
import crypto from 'node:crypto';
import canonicalize from 'canonicalize';
import {audit} from './audit-log.js';
import {PARTNER_ERROR_CODES} from './error-codes.js';
import {
  isPartnerType,
  isStorableText,
  PARTNER_TYPE_IDS,
  PARTNER_TYPES,
} from './rules.js';
import {
  changePartnerStatus,
  changePartnerType,
  partnerView,
  readReason,
} from './partner-lifecycle.js';
import {
  createPartnerUser,
  listPartnerUsers,
  setPartnerUserStatus,
} from './partner-mobile-accounts.js';

// Statements in one transaction (q.tx), returning each statement's rows. store.js imports this module,
// so this one does not import store.js back.
async function runAll(q, statements) {
  if (q.tx) return q.tx(statements);
  const out = [];
  for (const [text, params] of statements) out.push(await q(text, params));
  return out;
}

export const MAX_ACTIVE_PARTNER_KEYS = 5;
export const MAX_SIGNATURE_LIFETIME_SECONDS = 300;
export const ALLOWED_CLOCK_SKEW_SECONDS = 60;

export const PARTNER_KEY_SCHEMA = [
  `create table if not exists partner_keys (
     id serial primary key, partner_id int not null references partners(id), public_key_pem text not null,
     fingerprint text not null unique, status text not null default 'active' check (status in ('active','revoked')),
     added_at timestamptz not null default now(), added_by text not null,
     revoked_at timestamptz, revoked_by text)`,
  'create index if not exists partner_keys_partner on partner_keys (partner_id)',
  `create table if not exists seen_request_ids (
     fingerprint text not null, nonce text not null, expires_at timestamptz not null, primary key (fingerprint, nonce))`,
  'create index if not exists seen_request_ids_expires on seen_request_ids (expires_at)',
  'alter table submissions add column if not exists partner_key_id int references partner_keys(id)',
  'alter table submissions add column if not exists signature text',
];

export function keyFingerprint(publicKeyPem) {
  const der = crypto
    .createPublicKey(publicKeyPem)
    .export({type: 'spki', format: 'der'});
  return crypto.createHash('sha256').update(der).digest('hex');
}

// A PEM public key that is Ed25519 and nothing else, or null.
export function readEd25519PublicKey(pem) {
  if (typeof pem !== 'string' || pem.length > 1000 || !isStorableText(pem))
    return null;
  // Node derives a public key from a private one, so refuse private key text before parsing: the agency
  // never takes a private key.
  if (pem.includes('PRIVATE KEY')) return null;
  try {
    const key = crypto.createPublicKey(pem);
    if (key.asymmetricKeyType !== 'ed25519') return null;
    return key.export({type: 'spki', format: 'pem'});
  } catch {
    return null;
  }
}

// An Ed25519 private key from its 32-byte seed (the JWK "d" value), as PKCS #8.
export function privateKeyFromSeed(seedBase64url) {
  const der = Buffer.concat([
    Buffer.from('302e020100300506032b657004220420', 'hex'),
    Buffer.from(seedBase64url, 'base64url'),
  ]);
  return crypto.createPrivateKey({key: der, format: 'der', type: 'pkcs8'});
}

export function canonicalRecordBytes(record) {
  return Buffer.from(canonicalize(record), 'utf8');
}

// SHA-256 of the RFC 8785 form of a record. Two identical records have the same digest, whichever key signed them.
export function recordDigest(record) {
  return crypto
    .createHash('sha256')
    .update(canonicalRecordBytes(record))
    .digest('hex');
}

export function signRecord(record, privateKey) {
  return crypto
    .sign(null, canonicalRecordBytes(record), privateKey)
    .toString('base64');
}

export function verifyRecord(record, signature, publicKeyPem) {
  if (typeof signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(signature))
    return false;
  try {
    return crypto.verify(
      null,
      canonicalRecordBytes(record),
      crypto.createPublicKey(publicKeyPem),
      Buffer.from(signature, 'base64'),
    );
  } catch {
    return false;
  }
}

// RFC 9530 Content-Digest over the exact body bytes (a Buffer, or text as UTF-8).
export function contentDigest(rawBody) {
  return `sha-256=:${crypto
    .createHash('sha256')
    .update(rawBody ?? '')
    .digest('base64')}:`;
}

// One component's value for the signature base (RFC 9421 section 2.2 and 2.1).
function componentValue(name, message) {
  const url = new URL(message.targetUri);
  if (name === '@method') return message.method.toUpperCase();
  if (name === '@target-uri') return message.targetUri;
  if (name === '@authority') return url.host.toLowerCase();
  if (name === '@path') return url.pathname;
  if (name === '@query') return url.search || '?';
  if (name === '@scheme') return url.protocol.replace(':', '');
  if (name.startsWith('@')) return null;
  const value = message.headers[name];
  if (value === undefined) return null;
  return (Array.isArray(value) ? value : [value])
    .map(v => String(v).trim())
    .join(', ');
}

// The signature base, section 2.5. signatureParams is the serialized inner list with its parameters,
// exactly as it appears after "label=" in Signature-Input.
export function signatureBase(components, signatureParams, message) {
  const lines = [];
  for (const name of components) {
    const value = componentValue(name, message);
    if (value === null) return null;
    lines.push(`"${name}": ${value}`);
  }
  lines.push(`"@signature-params": ${signatureParams}`);
  return lines.join('\n');
}

// Parse one Signature-Input member and its Signature. Only plain component names and the parameters
// created, expires, nonce, keyid, alg and tag are accepted.
export function parseSignatureFields(headers) {
  const input = String(headers['signature-input'] || '').trim();
  const sig = String(headers['signature'] || '').trim();
  const m =
    /^([a-z*][a-z0-9_.*-]{0,63})=(\(((?:"[a-z0-9@_.-]+"(?: "[a-z0-9@_.-]+")*)?)\)((?:;[a-z]+=(?:\d{1,12}|"[\x20-\x21\x23-\x5b\x5d-\x7e]{1,200}"))*))$/.exec(
      input,
    );
  if (!m) return null;
  const [, label, signatureParams, list, rawParams] = m;
  const components = list ? list.split(' ').map(c => c.slice(1, -1)) : [];
  const params = {};
  for (const p of rawParams.split(';').slice(1)) {
    const [key, ...rest] = p.split('=');
    const value = rest.join('=');
    if (
      key in params ||
      !['created', 'expires', 'nonce', 'keyid', 'alg', 'tag'].includes(key)
    )
      return null;
    params[key] = value.startsWith('"') ? value.slice(1, -1) : Number(value);
  }
  const s = new RegExp(
    `^${label.replace(/[.*]/g, '\\$&')}=:([A-Za-z0-9+/]+={0,2}):$`,
  ).exec(sig);
  if (!s) return null;
  return {
    label,
    components,
    params,
    signatureParams,
    signature: Buffer.from(s[1], 'base64'),
  };
}

// Sign a request as a partner would. Used by the tests and shown in the README for partners.
export function signRequest({
  method,
  targetUri,
  body = '',
  privateKey,
  keyid,
  nonce = crypto.randomBytes(16).toString('base64url'),
  created = Math.floor(Date.now() / 1000),
  lifetime = 120,
}) {
  const headers = {};
  const components = ['@method', '@target-uri'];
  if (body) {
    headers['content-digest'] = contentDigest(body);
    components.push('content-digest');
  }
  const signatureParams = `(${components.map(c => `"${c}"`).join(' ')});created=${created};expires=${created + lifetime};nonce="${nonce}";keyid="${keyid}";alg="ed25519"`;
  const base = signatureBase(components, signatureParams, {
    method,
    targetUri,
    headers,
  });
  headers['signature-input'] = `sig1=${signatureParams}`;
  headers['signature'] =
    `sig1=:${crypto.sign(null, Buffer.from(base), privateKey).toString('base64')}:`;
  return headers;
}

const refuse = (status, check, detail, error, code) => ({
  status,
  check: {check, result: 'fail', detail},
  error,
  code,
});

// Check a partner request's RFC 9421 signature. Returns { partner, key } or a refusal.
export async function verifyPartnerRequest(q, req, env) {
  const parsed = parseSignatureFields(req.headers);
  if (!parsed)
    return refuse(
      401,
      'Request signature',
      'No readable Signature-Input and Signature fields.',
      'Sign the request under RFC 9421 with your Ed25519 key. See /openapi.json.',
      PARTNER_ERROR_CODES.SIGNATURE_REQUIRED,
    );
  const {components, params, signatureParams, signature} = parsed;
  const hasBody = Boolean(req.rawBody && req.rawBody.length);
  // Checks that need no database come first.
  const needed = [
    '@method',
    '@target-uri',
    ...(hasBody ? ['content-digest'] : []),
  ];
  if (!needed.every(c => components.includes(c)))
    return refuse(
      401,
      'Request signature',
      `The signature must cover ${needed.join(', ')}.`,
      'Cover the method, the full address and the body digest in the signature.',
      PARTNER_ERROR_CODES.SIGNATURE_COVERAGE,
    );
  if (params.alg !== undefined && params.alg !== 'ed25519')
    return refuse(
      401,
      'Request signature',
      'alg must be ed25519.',
      'Sign with Ed25519.',
      PARTNER_ERROR_CODES.SIGNATURE_ALGORITHM,
    );
  const now = Math.floor(Date.now() / 1000);
  const {created, expires, nonce} = params;
  if (
    !Number.isInteger(created) ||
    !Number.isInteger(expires) ||
    typeof nonce !== 'string' ||
    nonce.length < 16 ||
    nonce.length > 128 ||
    created > now + ALLOWED_CLOCK_SKEW_SECONDS ||
    expires <= now ||
    expires <= created ||
    expires - created > MAX_SIGNATURE_LIFETIME_SECONDS
  )
    return refuse(
      401,
      'Request signature',
      `The signature needs created and expires (at most ${MAX_SIGNATURE_LIFETIME_SECONDS} seconds apart, not expired) and a nonce of 16 to 128 characters.`,
      'Sign again with a fresh time and nonce.',
      PARTNER_ERROR_CODES.SIGNATURE_TIME,
    );
  if (
    hasBody &&
    String(req.headers['content-digest'] || '') !== contentDigest(req.rawBody)
  )
    return refuse(
      401,
      'Request signature',
      'Content-Digest does not match the body, or is not sha-256.',
      'Send Content-Digest: sha-256 over the exact body bytes.',
      PARTNER_ERROR_CODES.DIGEST_MISMATCH,
    );
  const targetUri = `${env.PUBLIC_ORIGIN}${req.path}`;
  const base = signatureBase(components, signatureParams, {
    method: req.method,
    targetUri,
    headers: req.headers,
  });
  if (!base)
    return refuse(
      401,
      'Request signature',
      'A covered component is missing from the request.',
      'Sign only the method, the address and the body digest.',
      PARTNER_ERROR_CODES.SIGNATURE_COVERAGE,
    );
  const keyid = typeof params.keyid === 'string' ? params.keyid : '';
  const rows = /^[0-9a-f]{64}$/.test(keyid)
    ? await q(
        `select k.id as key_id, k.public_key_pem, k.status, p.id, p.name, p.dsa_active, p.allowed_activity_codes,
                      p.partner_type, p.status as partner_status
               from partner_keys k join partners p on p.id = k.partner_id where k.fingerprint = $1`,
        [keyid],
      )
    : [];
  const row = rows[0];
  if (!row || row.status !== 'active')
    return refuse(
      401,
      'Request signature',
      row ? 'This key was revoked.' : 'No partner key has this keyid.',
      'This key is not valid. Ask the agency to add your key.',
      PARTNER_ERROR_CODES.KEY_NOT_ACTIVE,
    );
  let ok = false;
  try {
    ok = crypto.verify(
      null,
      Buffer.from(base),
      crypto.createPublicKey(row.public_key_pem),
      signature,
    );
  } catch {
    ok = false;
  }
  if (!ok)
    return refuse(
      401,
      'Request signature',
      'The signature does not match the request.',
      'The signature does not match. Check the address you signed and the key.',
      PARTNER_ERROR_CODES.SIGNATURE_MISMATCH,
    );
  // Only a verified signature may use up a nonce, so nobody can block a partner's nonces in advance. The
  // nonce is kept past expiry by the allowed clock skew, so a database clock ahead of this server's cannot
  // drop it while the signature still counts as unexpired here.
  await q('delete from seen_request_ids where expires_at < now()');
  const fresh = await q(
    `insert into seen_request_ids (fingerprint, nonce, expires_at) values ($1, $2, to_timestamp($3))
    on conflict do nothing returning 1`,
    [keyid, nonce, expires + ALLOWED_CLOCK_SKEW_SECONDS],
  );
  if (!fresh.length)
    return refuse(
      401,
      'Request signature',
      'This nonce was already used with this key.',
      'This request was already received. Sign a new one.',
      PARTNER_ERROR_CODES.REPLAYED,
    );
  return {
    partner: {
      id: row.id,
      name: row.name,
      dsa_active: row.dsa_active,
      allowed_activity_codes: row.allowed_activity_codes,
      partner_type: row.partner_type,
      status: row.partner_status,
    },
    key: {id: row.key_id, fingerprint: keyid, publicKeyPem: row.public_key_pem},
  };
}

// Admin routes for partners and their keys.
const json = (status, body) => ({status, body});

async function listPartners(q) {
  const partners = await q(
    `select id, name, dsa_active, partner_type, status, status_changed_at, status_changed_by, status_reason
     from partners order by id`,
  );
  const keys = await q(
    'select id, partner_id, fingerprint, status, added_at, added_by, revoked_at, revoked_by, revoked_reason from partner_keys order by id',
  );
  return json(200, {
    success: true,
    partnerTypes: PARTNER_TYPES,
    partnersNeedingType: partners.filter(p => !p.partner_type).length,
    partners: partners.map(p => ({
      ...partnerView(p),
      partnerTypeNeeded: !p.partner_type,
      keys: keys
        .filter(k => k.partner_id === p.id)
        .map(k => ({
          id: k.id,
          fingerprint: k.fingerprint,
          status: k.status,
          addedAt: k.added_at,
          addedBy: k.added_by,
          revokedAt: k.revoked_at,
          revokedBy: k.revoked_by,
          revokedReason: k.revoked_reason,
        })),
    })),
  });
}

// The partner's advisory lock and the insert run in one transaction, so two adds at once take turns and
// cannot pass 5 active keys between them.
async function insertKey(q, staff, partnerId, publicKeyPem, fingerprint) {
  const results = await runAll(q, [
    [
      'select pg_advisory_xact_lock(hashtext($1))',
      ['partner-keys:' + partnerId],
    ],
    [
      `insert into partner_keys (partner_id, public_key_pem, fingerprint, added_by)
      select $1, $2, $3, $4 where (select count(*) from partner_keys where partner_id = $1 and status = 'active') < $5
      returning id, fingerprint, status`,
      [
        partnerId,
        publicKeyPem,
        fingerprint,
        'staff:' + staff.username,
        MAX_ACTIVE_PARTNER_KEYS,
      ],
    ],
  ]);
  return results[1];
}

async function addKey(q, staff, partnerId, pem) {
  const publicKeyPem = readEd25519PublicKey(pem);
  if (!publicKeyPem)
    return json(422, {
      success: false,
      error: 'Send publicKeyPem as an Ed25519 public key in PEM form.',
    });
  const fingerprint = keyFingerprint(publicKeyPem);
  let rows;
  try {
    rows = await insertKey(q, staff, partnerId, publicKeyPem, fingerprint);
  } catch (err) {
    if (err && err.code === '23505')
      return json(409, {
        success: false,
        error:
          'This key is already on file, or was revoked. A revoked key cannot be added back.',
      });
    throw err;
  }
  if (!rows.length)
    return json(409, {
      success: false,
      error: `A partner can hold ${MAX_ACTIVE_PARTNER_KEYS} active keys. Revoke one first.`,
    });
  await audit(q, 'staff:' + staff.username, 'PARTNER_KEY_ADDED', {
    partnerId,
    fingerprint,
  });
  return json(201, {success: true, key: rows[0]});
}

// The partner and its first key are added together or not at all.
async function addPartner(q, staff, b) {
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!isStorableText(name) || name.length < 1 || name.length > 200)
    return json(422, {success: false, error: 'name is 1 to 200 characters.'});
  if (typeof b.dataSharingAgreement !== 'boolean')
    return json(422, {
      success: false,
      error: 'Send dataSharingAgreement as true or false.',
    });
  if (!isPartnerType(b.partnerType))
    return json(422, {
      success: false,
      error: `Send partnerType as one of: ${PARTNER_TYPE_IDS.join(', ')}.`,
    });
  const publicKeyPem = readEd25519PublicKey(b.publicKeyPem);
  if (!publicKeyPem)
    return json(422, {
      success: false,
      error: 'Send publicKeyPem as an Ed25519 public key in PEM form.',
    });
  const fingerprint = keyFingerprint(publicKeyPem);
  let results;
  try {
    results = await runAll(q, [
      [
        `with partner as (
            insert into partners (name, dsa_active, partner_type, status, status_changed_at, status_changed_by, status_reason)
            values ($1, $2, $6, 'pending', now(), $5, 'Added. Waiting for approval.')
            returning id, name, dsa_active, partner_type, status, status_changed_at, status_changed_by, status_reason),
          k as (insert into partner_keys (partner_id, public_key_pem, fingerprint, added_by)
                select id, $3, $4, $5 from partner returning id, fingerprint, status)
        select partner.*, k.id as key_id, k.fingerprint, k.status as key_status from partner, k`,
        [
          name,
          b.dataSharingAgreement,
          publicKeyPem,
          fingerprint,
          'staff:' + staff.username,
          b.partnerType,
        ],
      ],
    ]);
  } catch (err) {
    if (err && err.code === '23505')
      return json(409, {
        success: false,
        error:
          'This key is already on file for a partner, or was revoked. Use a new key.',
      });
    throw err;
  }
  const row = results[0][0];
  await audit(q, 'staff:' + staff.username, 'PARTNER_ADDED', {
    partnerId: row.id,
    name,
    dataSharingAgreement: b.dataSharingAgreement,
    partnerType: b.partnerType,
    fingerprint,
  });
  return json(201, {
    success: true,
    partner: partnerView(row),
    key: {id: row.key_id, fingerprint: row.fingerprint, status: row.key_status},
  });
}

async function revokeKey(q, staff, partnerId, keyId, body) {
  const read = readReason((body || {}).reason);
  if (read.stop) return read.stop;
  const rows = await q(
    `update partner_keys set status = 'revoked', revoked_at = now(), revoked_by = $3, revoked_reason = $4
     where id = $1 and partner_id = $2 and status = 'active' returning id, fingerprint`,
    [keyId, partnerId, 'staff:' + staff.username, read.reason],
  );
  if (!rows.length)
    return json(404, {
      success: false,
      error: 'No active key with that id for this partner.',
    });
  await audit(q, 'staff:' + staff.username, 'PARTNER_KEY_REVOKED', {
    partnerId,
    fingerprint: rows[0].fingerprint,
    reason: read.reason,
  });
  return json(200, {
    success: true,
    key: {
      id: rows[0].id,
      fingerprint: rows[0].fingerprint,
      status: 'revoked',
      revokedReason: read.reason,
    },
  });
}

// Returns a response for a partner admin route, or null when the path is not one.
export async function partnerAdminRoutes(q, req, staff) {
  const {method, path} = req;
  if (path !== '/v1/staff/partners' && !path.startsWith('/v1/staff/partners/'))
    return null;
  if (staff.role !== 'admin') {
    await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
      ip: req.ip,
      path: path.slice(0, 100),
      reason: 'admin role needed',
    });
    return json(403, {success: false, error: 'Only an admin can do this.'});
  }
  let userRoute = path.match(/^\/v1\/staff\/partners\/(\d{1,9})\/users$/);
  if (userRoute && method === 'GET')
    return listPartnerUsers(q, Number(userRoute[1]));
  if (userRoute && method === 'POST')
    return createPartnerUser(q, req, staff, Number(userRoute[1]));
  userRoute = path.match(
    /^\/v1\/staff\/partners\/(\d{1,9})\/users\/([^/]+)\/status$/,
  );
  if (userRoute && method === 'POST') {
    let username;
    try {
      username = decodeURIComponent(userRoute[2]);
    } catch {
      username = '';
    }
    return setPartnerUserStatus(q, req, staff, Number(userRoute[1]), username);
  }
  if (path === '/v1/staff/partners' && method === 'GET') return listPartners(q);
  if (path === '/v1/staff/partners' && method === 'POST')
    return addPartner(q, staff, req.body || {});
  let m = path.match(/^\/v1\/staff\/partners\/(\d{1,9})\/keys$/);
  if (m && method === 'POST') {
    const exists = await q('select 1 from partners where id = $1', [
      Number(m[1]),
    ]);
    return exists.length
      ? addKey(q, staff, Number(m[1]), (req.body || {}).publicKeyPem)
      : json(404, {success: false, error: 'No partner with that id.'});
  }
  m = path.match(/^\/v1\/staff\/partners\/(\d{1,9})\/keys\/(\d{1,9})\/revoke$/);
  if (m && method === 'POST')
    return revokeKey(q, staff, Number(m[1]), Number(m[2]), req.body);
  m = path.match(/^\/v1\/staff\/partners\/(\d{1,9})\/(approve|suspend)$/);
  if (m && method === 'POST')
    return changePartnerStatus(
      q,
      staff,
      Number(m[1]),
      m[2] === 'approve' ? 'approved' : 'suspended',
      req.body,
    );
  m = path.match(/^\/v1\/staff\/partners\/(\d{1,9})\/type$/);
  if (m && method === 'POST')
    return changePartnerType(q, staff, Number(m[1]), req.body);
  return json(404, {
    success: false,
    error: `No route for ${method} ${path}. See /openapi.json.`,
  });
}
