// Audit log that cannot be quietly changed.
//
// Each entry gets a leaf hash under RFC 9162 section 2.1.1: SHA-256 over 0x00 followed by the entry's bytes.
// The database computes it in a trigger, so every insert path gets one. A second trigger refuses UPDATE,
// DELETE and TRUNCATE (the Nava Strata audit log docs recommend this, because an application-only rule can
// be bypassed). Once a day the service signs a checkpoint in the C2SP tlog-checkpoint format: origin, entry
// count and the RFC 9162 Merkle tree root. Anyone who saved an older checkpoint can tell if earlier entries
// were rewritten.
//
// Entry bytes: the UTF-8 text Postgres gives for jsonb_build_object('id','at','actor','action','detail'),
// with "at" written as UTC microseconds, for example 2026-12-05T19:40:01.123456Z.
import crypto from 'node:crypto';

export const AUDIT_SCHEMA = [
  "create table if not exists audit_log (id serial primary key, at timestamptz not null default now(), actor text not null, action text not null, detail jsonb not null default '{}')",
  'alter table audit_log add column if not exists entry_hash text',
  `create or replace function audit_log_entry_hash(id int, at timestamptz, actor text, action text, detail jsonb) returns text
     language sql immutable as $$
       select encode(sha256('\\x00'::bytea || convert_to(jsonb_build_object(
         'id', id, 'at', to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         'actor', actor, 'action', action, 'detail', detail)::text, 'UTF8')), 'hex')
     $$`,
  `create or replace function audit_log_set_entry_hash() returns trigger language plpgsql as $$
     begin
       new.entry_hash := audit_log_entry_hash(new.id, new.at, new.actor, new.action, new.detail);
       return new;
     end $$`,
  // The insert trigger comes before the backfill, so no new entry can be left without a hash.
  `create or replace trigger audit_log_set_entry_hash before insert on audit_log
     for each row execute function audit_log_set_entry_hash()`,
  // Existing entries get their hash before the refuse-change trigger is installed.
  'update audit_log set entry_hash = audit_log_entry_hash(id, at, actor, action, detail) where entry_hash is null',
  'alter table audit_log alter column entry_hash set not null',
  `create or replace function audit_log_refuse_changes() returns trigger language plpgsql as $$
     begin
       raise exception 'Audit log entries cannot be changed or deleted (table %).', tg_table_name;
     end $$`,
  `create or replace trigger audit_log_refuse_changes before update or delete on audit_log
     for each row execute function audit_log_refuse_changes()`,
  `create or replace trigger audit_log_refuse_truncate before truncate on audit_log
     for each statement execute function audit_log_refuse_changes()`,
  `create table if not exists audit_checkpoints (
     id serial primary key, made_at timestamptz not null default now(), tree_size int not null,
     root_hash text not null, signed_note text not null)`,
  // One checkpoint per UTC day, so two requests at once cannot both sign one.
  "create unique index if not exists audit_checkpoints_one_per_day on audit_checkpoints (((made_at at time zone 'UTC')::date))",
  `create or replace trigger audit_checkpoints_refuse_changes before update or delete on audit_checkpoints
     for each row execute function audit_log_refuse_changes()`,
  `create or replace trigger audit_checkpoints_refuse_truncate before truncate on audit_checkpoints
     for each statement execute function audit_log_refuse_changes()`,
];

// Write one audit entry. Never pass a key, password or code in detail (OWASP ASVS 5.0 16.2.5).
export async function audit(q, actor, action, detail = {}) {
  await q(
    'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
    [actor, action, JSON.stringify(detail)],
  );
}

const sha256 = (...parts) =>
  crypto.createHash('sha256').update(Buffer.concat(parts)).digest();

// RFC 9162 section 2.1.1 Merkle Tree Hash over leaf hashes that are already SHA-256(0x00 || entry).
export function merkleRoot(leafHashes) {
  if (leafHashes.length === 0) return sha256(Buffer.alloc(0));
  if (leafHashes.length === 1) return leafHashes[0];
  let k = 1;
  while (k * 2 < leafHashes.length) k *= 2;
  return sha256(
    Buffer.from([1]),
    merkleRoot(leafHashes.slice(0, k)),
    merkleRoot(leafHashes.slice(k)),
  );
}

// C2SP signed-note key id for Ed25519: the first 4 bytes of SHA-256(name || "\n" || 0x01 || public key).
function noteKeyId(name, publicKey) {
  const raw = publicKey.export({format: 'der', type: 'spki'}).subarray(-32);
  return sha256(Buffer.from(name + '\n'), Buffer.from([1]), raw).subarray(0, 4);
}

// C2SP tlog-checkpoint body signed as a C2SP signed note with Ed25519.
export function signCheckpoint(origin, treeSize, rootHash, privateKeyPem) {
  const privateKey = crypto.createPrivateKey(privateKeyPem);
  const body = `${origin}\n${treeSize}\n${rootHash.toString('base64')}\n`;
  const signature = crypto.sign(null, Buffer.from(body), privateKey);
  const keyId = noteKeyId(origin, crypto.createPublicKey(privateKey));
  return `${body}\n— ${origin} ${Buffer.concat([keyId, signature]).toString('base64')}\n`;
}

// The log's name in every checkpoint. It comes from the signing key, never from the request, so the
// same log always signs under the same name: "partner-change-reporting/audit-log/" and the first 16 hex
// characters of SHA-256 over the raw Ed25519 public key.
export function checkpointOrigin(privateKeyPem) {
  const raw = crypto
    .createPublicKey(crypto.createPrivateKey(privateKeyPem))
    .export({format: 'der', type: 'spki'})
    .subarray(-32);
  return `partner-change-reporting/audit-log/${sha256(raw).toString('hex').slice(0, 16)}`;
}

// Read and verify a signed checkpoint with the configured key. Returns null if the note is not
// well formed or its signature does not verify.
export function readCheckpoint(note, privateKeyPem) {
  const match =
    /^([^\n]+)\n(\d+)\n([A-Za-z0-9+/=]+)\n\n\u2014 (\S+) ([A-Za-z0-9+/=]+)\n$/.exec(
      note,
    );
  if (!match) return null;
  const [, origin, size, root, keyName, signed] = match;
  const publicKey = crypto.createPublicKey(
    crypto.createPrivateKey(privateKeyPem),
  );
  const raw = Buffer.from(signed, 'base64');
  const body = `${origin}\n${size}\n${root}\n`;
  const ok =
    keyName === origin &&
    origin === checkpointOrigin(privateKeyPem) &&
    raw.length === 68 &&
    raw.subarray(0, 4).equals(noteKeyId(origin, publicKey)) &&
    crypto.verify(null, Buffer.from(body), publicKey, raw.subarray(4));
  return ok ? {origin, treeSize: Number(size), rootHash: root} : null;
}

// The longest run of entries, in id order from the first, that are all older than one minute. Each
// request's transaction commits in well under a minute, so no entry can still appear inside that run.
async function settledLeaves(q) {
  const rows = await q(
    "select entry_hash, at < now() - interval '1 minute' as settled from audit_log order by id",
  );
  const end = rows.findIndex(r => !r.settled);
  return rows
    .slice(0, end === -1 ? rows.length : end)
    .map(r => Buffer.from(r.entry_hash, 'hex'));
}

// Sign a checkpoint when none was made in the last 24 hours and the settled log has grown.
export async function checkpointIfDue(q, env) {
  if (!env.AUDIT_CHECKPOINT_SIGNING_KEY) return null;
  const last = (
    await q(
      'select made_at, tree_size from audit_checkpoints order by id desc limit 1',
    )
  )[0];
  if (
    last &&
    Date.now() - new Date(last.made_at).getTime() < 24 * 60 * 60 * 1000
  )
    return null;
  const leaves = await settledLeaves(q);
  if (leaves.length === 0 || (last && leaves.length <= last.tree_size))
    return null;
  const root = merkleRoot(leaves);
  const key = env.AUDIT_CHECKPOINT_SIGNING_KEY;
  const note = signCheckpoint(checkpointOrigin(key), leaves.length, root, key);
  try {
    const rows = await q(
      'insert into audit_checkpoints (tree_size, root_hash, signed_note) values ($1, $2, $3) returning id, made_at',
      [leaves.length, root.toString('base64'), note],
    );
    return rows[0];
  } catch (err) {
    if (err && err.code === '23505') return null; // Another request signed today's checkpoint first.
    throw err;
  }
}

// Recompute every entry hash, and the root that the latest checkpoint's signed note states. The
// root_hash column is only a copy: the check reads the signed note and verifies its signature, so
// someone with direct database access cannot change an entry and the stored root together.
export async function checkAuditLog(q, env = {}, checkpointQuery = q) {
  const changed = await q(
    'select id from audit_log where entry_hash is distinct from audit_log_entry_hash(id, at, actor, action, detail) order by id limit 20',
  );
  const total = (await q('select count(*)::int as n from audit_log'))[0].n;
  const checkpoint =
    (
      await checkpointQuery(
        'select made_at, tree_size, root_hash, signed_note from audit_checkpoints order by id desc limit 1',
      )
    )[0] || null;
  let checkpointMatches = null;
  if (checkpoint && env.AUDIT_CHECKPOINT_SIGNING_KEY) {
    const signed = readCheckpoint(
      checkpoint.signed_note,
      env.AUDIT_CHECKPOINT_SIGNING_KEY,
    );
    if (!signed) checkpointMatches = false;
    else {
      const leaves = (
        await checkpointQuery(
          'select entry_hash from audit_log order by id limit $1',
          [signed.treeSize],
        )
      ).map(r => Buffer.from(r.entry_hash, 'hex'));
      checkpointMatches =
        leaves.length === signed.treeSize &&
        merkleRoot(leaves).toString('base64') === signed.rootHash;
    }
  }
  return {
    entriesChecked: total,
    changedEntryIds: changed.map(r => r.id),
    checkpoint: checkpoint && {
      madeAt: checkpoint.made_at,
      treeSize: checkpoint.tree_size,
      rootHash: checkpoint.root_hash,
      signedNote: checkpoint.signed_note,
    },
    checkpointMatches,
  };
}

export async function latestCheckpointNote(q) {
  const row = (
    await q(
      'select signed_note from audit_checkpoints order by id desc limit 1',
    )
  )[0];
  return row ? row.signed_note : null;
}
