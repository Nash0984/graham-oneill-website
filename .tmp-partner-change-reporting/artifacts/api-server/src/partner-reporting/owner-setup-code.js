// The code that opens first owner setup.
//
// The server makes the code, shows it once to the operator, keeps only its SHA-256 hash, and ends it after 24
// hours or its first use. A fixed secret in the environment cannot do those things, so OWNER_SETUP_CODE is no
// longer read. This follows OWASP ASVS 5.0.0 V6.4.1 (system generated initial secrets are securely random,
// expire after a short time or first use, and do not become the long-term password), V6.5.1 (usable only once)
// and V6.5.2 (a secret with at least 112 bits of entropy may be stored with a standard hash such as SHA-256).
//
// The code is 26 characters of Crockford base 32 (no I, L, O or U), which is 130 bits. Five wrong tries lock
// setup for 15 minutes for every address, because a distributed guesser would otherwise get 20 tries a minute
// per address.
import crypto from 'node:crypto';
import {audit} from './audit-log.js';

export const OWNER_SETUP_CODE_HOURS = 24;
export const OWNER_SETUP_MAX_WRONG_TRIES = 5;
export const OWNER_SETUP_LOCK_MINUTES = 15;

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 26;

export const OWNER_SETUP_SCHEMA = [
  `create table if not exists owner_setup_codes (
     id serial primary key,
     code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
     created_at timestamptz not null default now(),
     expires_at timestamptz not null,
     wrong_tries int not null default 0,
     locked_until timestamptz,
     closed_at timestamptz,
     closed_reason text check (closed_reason in ('used','replaced','expired','owner_exists')),
     check ((closed_at is null) = (closed_reason is null)))`,
  // One open code at a time, so two instances starting together cannot both print one.
  'create unique index if not exists owner_setup_codes_one_open on owner_setup_codes ((true)) where closed_at is null',
  `do $$
     begin
       if exists (select 1 from pg_roles where rolname = 'agency_tenant_runtime') then
         grant select, insert, update on owner_setup_codes to agency_tenant_runtime;
         grant usage, select on sequence owner_setup_codes_id_seq to agency_tenant_runtime;
       end if;
     end
   $$`,
];

function makeCode() {
  let text = '';
  for (let i = 0; i < CODE_LENGTH; i++)
    text += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return (text.match(/.{1,5}/g) || []).join('-');
}

// Read the code as people type it: any case, with or without hyphens and spaces, O as 0, I and L as 1.
function normalize(code) {
  return String(code ?? '')
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

const hashOf = code =>
  crypto.createHash('sha256').update(normalize(code)).digest('hex');

function sameHash(a, b) {
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

const ownerExists = async q =>
  (
    await q(
      'select 1 from staff_users where is_owner and agency_key is null limit 1',
    )
  ).length > 0;

async function runAll(q, statements) {
  if (q.tx) return q.tx(statements);
  const out = [];
  for (const [text, params] of statements) out.push(await q(text, params));
  return out;
}

const insertCode = `insert into owner_setup_codes (code_hash, expires_at)
  select $1, now() + make_interval(hours => $2)
  where not exists (select 1 from owner_setup_codes where closed_at is null)
    and not exists (select 1 from staff_users where is_owner and agency_key is null)
  returning expires_at`;

// Start of the service. Makes a code when no owner exists and no unexpired code is open. Returns
// { code, expiresAt } to print once, or null when there is nothing new to show.
export async function ensureOwnerSetupCode(q) {
  if (await ownerExists(q)) {
    await q(
      "update owner_setup_codes set closed_at = now(), closed_reason = 'owner_exists' where closed_at is null",
    );
    return null;
  }
  await q(
    `update owner_setup_codes set closed_at = now(), closed_reason = 'expired'
     where closed_at is null and expires_at <= now()`,
  );
  const code = makeCode();
  try {
    const rows = await q(insertCode, [hashOf(code), OWNER_SETUP_CODE_HOURS]);
    return rows.length ? {code, expiresAt: rows[0].expires_at} : null;
  } catch (err) {
    if (err && err.code === '23505') return null;
    throw err;
  }
}

// The operator asks for a new code: it replaces the open one and ends a lock. Returns null once an owner exists.
export async function issueFreshOwnerSetupCode(q) {
  if (await ownerExists(q)) return null;
  const code = makeCode();
  const results = await runAll(q, [
    [
      "update owner_setup_codes set closed_at = now(), closed_reason = 'replaced' where closed_at is null",
      [],
    ],
    [insertCode, [hashOf(code), OWNER_SETUP_CODE_HOURS]],
  ]);
  const rows = results[1];
  return rows.length ? {code, expiresAt: rows[0].expires_at} : null;
}

// Checks a code someone typed. Counts a wrong try, locks setup after the fifth, and writes each to the audit log.
// Does not use the code up: that happens in the same statement that creates the owner.
export async function checkOwnerSetupCode(q, given, req = {}) {
  const rows = await q(
    `select id, code_hash, expires_at <= now() as expired,
            coalesce(greatest(ceil(extract(epoch from (locked_until - now())))::int, 0), 0) as lock_seconds
     from owner_setup_codes where closed_at is null`,
  );
  const open = rows[0];
  if (!open) return {status: 'none'};
  if (open.expired) return {status: 'expired'};
  if (open.lock_seconds > 0)
    return {status: 'locked', retryAfterSeconds: open.lock_seconds};
  if (
    typeof given === 'string' &&
    given.length <= 200 &&
    sameHash(hashOf(given), open.code_hash)
  )
    return {status: 'ok', id: open.id};
  const after = await q(
    `update owner_setup_codes
     set wrong_tries = case when wrong_tries + 1 >= $2 then 0 else wrong_tries + 1 end,
         locked_until = case when wrong_tries + 1 >= $2 then now() + make_interval(mins => $3) else locked_until end
     where id = $1 and closed_at is null
     returning wrong_tries, (locked_until is not null and locked_until > now()) as locked`,
    [open.id, OWNER_SETUP_MAX_WRONG_TRIES, OWNER_SETUP_LOCK_MINUTES],
  );
  const locked = Boolean(after[0] && after[0].locked);
  await audit(q, 'staff:unknown', 'OWNER_SETUP_REFUSED', {ip: req.ip, locked});
  if (locked)
    await audit(q, 'staff:unknown', 'OWNER_SETUP_LOCKED', {
      minutes: OWNER_SETUP_LOCK_MINUTES,
    });
  return {status: 'wrong'};
}

// What the service says when it starts. Returns null when there is nothing to say.
export function describeOwnerSetupAtStartup({
  ownerExists: exists,
  issued,
  envCodeSet,
}) {
  if (exists) {
    return envCodeSet
      ? {
          level: 'warn',
          message:
            'An owner account exists, but OWNER_SETUP_CODE is still set. Nothing reads it any more. Delete it from the service settings.',
        }
      : null;
  }
  const extra = envCodeSet
    ? 'OWNER_SETUP_CODE is set but no longer used. Delete it from the service settings.'
    : undefined;
  if (issued) {
    return {
      level: 'warn',
      message: `No owner account exists. First owner setup code, shown once: ${issued.code} . It works once and expires ${new Date(issued.expiresAt).toISOString()}. Open /staff/owner-setup and enter it. For a new code, run the owner-setup:issue script.`,
      extra,
    };
  }
  return {
    level: 'warn',
    message:
      'No owner account exists. A setup code was already issued earlier and has not expired. It is not shown again. For a new code, run the owner-setup:issue script.',
    extra,
  };
}
