// The case record: every action as a row that stores the hash of the row before it, the row format of
// jawn_the_younger's src/audit/auditLog.js (fields joined with a newline, SHA-256, a first hash of 64 zeros).
// It uses WebCrypto so the browser and Node compute the same hashes. Changing a middle row breaks the chain.
// Cutting rows off the end cannot be detected from the rows alone.
const GENESIS_HASH = '0'.repeat(64);

async function sha256Hex(text) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const hashRow = (previousHash, row) =>
  sha256Hex([previousHash, row.at, row.actor, row.event, row.caseId ?? '', row.detailsJson].join('\n'));

/**
 * Adds one row to the end of the record and returns the new record.
 * @param {Array<{seq: number, at: string, actor: string, event: string, caseId: string | null, detailsJson: string, previousHash: string, hash: string}>} rows
 * @param {{at: string, actor: string, event: string, caseId?: string | null, details?: Record<string, unknown>}} row
 */
export async function appendRow(rows, { at, actor, event, caseId = null, details = {} }) {
  const previousHash = rows.length > 0 ? rows.at(-1).hash : GENESIS_HASH;
  const row = { seq: rows.length + 1, at, actor, event, caseId, detailsJson: JSON.stringify(details), previousHash };
  return [...rows, { ...row, hash: await hashRow(previousHash, row) }];
}

/** Rechecks every row. Names the first row whose hash or link no longer matches. */
export async function verifyRows(rows) {
  let expectedPrevious = GENESIS_HASH;
  for (const row of rows) {
    const recomputed = await hashRow(row.previousHash, row);
    if (row.previousHash !== expectedPrevious || row.hash !== recomputed) {
      return { ok: false, checked: rows.length, firstBadSequence: row.seq, head: null };
    }
    expectedPrevious = row.hash;
  }
  return { ok: true, checked: rows.length, firstBadSequence: null, head: rows.length > 0 ? expectedPrevious : null };
}

/** Changes one past row's details without fixing its hash, to show the check catching it. */
export function tamperWithRow(rows, seq, change) {
  return rows.map((row) => (row.seq === seq ? { ...row, detailsJson: JSON.stringify({ ...JSON.parse(row.detailsJson), ...change }) } : row));
}
