#!/usr/bin/env node
/**
 * Syncs the six pages in docs/ to the GitBook space "APS sites (apsllccode)".
 *
 * The space has no Git Sync, so this script is the sync. It reads docs/*.md,
 * opens a GitBook change request, updates the pages, merges it, and checks
 * that the published site answers HTTP 200.
 *
 * Usage:
 *   GITBOOK_TOKEN=... node scripts/sync-gitbook.mjs            # dry run (default)
 *   GITBOOK_TOKEN=... node scripts/sync-gitbook.mjs --apply    # write to GitBook
 *
 * Idempotent: scripts/gitbook-sync.lock.json stores the hash of the synced
 * docs/. When the hash matches, the script exits without writing.
 *
 * Environment:
 *   GITBOOK_TOKEN  personal access token from https://app.gitbook.com/account/developer
 *                  Never commit it. Never print it.
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS_DIR = join(ROOT, 'docs');
const LOCK_FILE = join(ROOT, 'scripts', 'gitbook-sync.lock.json');

const API = 'https://api.gitbook.com/v1';
const ORG_ID = '6wG4rGI7LRv6k701O4y5';
const SPACE_ID = 'bsAW6Zw1RLMHEQ5f9NYm';
const PUBLIC_BASE = 'https://aps-llc.gitbook.io/aps-docs-1';
const CHECK_PATHS = ['', 'getting-started', 'deployment', 'api-reference', 'demo-tools', 'code-quality'];

// Repo file name to GitBook page id. Page ids are stable; do not change them.
// These are public GitBook page identifiers, not credentials.
const PAGE_MAP = {
  'README.md': '6XcQE3PlC4FlVnNzzmoH',
  'getting-started.md': 'GaPbdYzMHb0pC3mWTy8p',
  'deployment.md': 'c4vpUPWdzM9ZaFWfwN38',
  'api.md': 'WJA33ZQgrhUTFl0Wja63',
  'demos.md': 'NOOTrDrncxrEkNrn2nuO',
  'code-quality.md': 'nZKMUMEP1hDkD3hpFWxc',
};

const apply = process.argv.includes('--apply');

async function readDocs() {
  // SUMMARY.md is the Git navigation file. GitBook builds its own navigation, so it is not a page.
  const files = (await readdir(DOCS_DIR)).filter((f) => f.endsWith('.md') && f !== 'SUMMARY.md').sort();
  const docs = [];
  for (const file of files) {
    if (!PAGE_MAP[file]) throw new Error(`docs/${file} has no page id in PAGE_MAP`);
    docs.push({ file, text: await readFile(join(DOCS_DIR, file), 'utf8') });
  }
  for (const file of Object.keys(PAGE_MAP)) {
    if (!files.includes(file)) throw new Error(`PAGE_MAP lists ${file}, which is missing from docs/`);
  }
  return docs;
}

function hashDocs(docs) {
  const h = createHash('sha256');
  for (const { file, text } of docs) h.update(`${file}\n${text}\n`);
  return h.digest('hex');
}

// Constant-time comparison. The hashes cover public docs, so this is hygiene, not a secret check.
function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

// Converts a repo page for GitBook: drops the leading "# " title (GitBook sets
// the title from the page), rewrites links to other docs as /pages/<id>.
function toGitBookMarkdown(text) {
  const body = text.replace(/^# [^\n]*\n+/, '');
  return body.replace(/\]\(([^)\s]+\.md)\)/g, (match, target) => {
    const id = PAGE_MAP[target];
    return id ? `](/pages/${id})` : match;
  });
}

function changesFrom(docs) {
  return docs.map(({ file, text }) => ({
    operation: 'update_page',
    page: PAGE_MAP[file],
    document: { markdown: toGitBookMarkdown(text) },
  }));
}

// Only the space and change-request endpoints this script uses are allowed.
const ALLOWED_PATH = /^\/spaces\/[A-Za-z0-9]+\/change-requests(\/[A-Za-z0-9]+(\/(content|merge))?)?(\?compat=false)?$/;

async function gitbook(method, path, body) {
  const token = process.env.GITBOOK_TOKEN;
  if (!ALLOWED_PATH.test(path)) throw new Error(`Refusing unexpected API path: ${path}`);
  const url = new URL(`${API}${path}`);
  if (url.origin !== new URL(API).origin) throw new Error('Refusing request outside the GitBook API host.');
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} failed: HTTP ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function checkPublished() {
  const failures = [];
  for (const p of CHECK_PATHS) {
    const url = `${PUBLIC_BASE}/${p}`;
    // CHECK_PATHS is a fixed list in this file. The host is fixed to PUBLIC_BASE.
    const res = await fetch(url, { redirect: 'follow' });
    if (res.status !== 200) failures.push(`${url} returned HTTP ${res.status}`);
  }
  return failures;
}

async function main() {
  const docs = await readDocs();
  const hash = hashDocs(docs);

  let lastHash = null;
  try {
    lastHash = JSON.parse(await readFile(LOCK_FILE, 'utf8')).sha256;
  } catch {
    // No lock file yet. Treat as never synced.
  }

  if (sameHash(hash, lastHash)) {
    console.log('GitBook is up to date with docs/. Nothing to do.');
    return;
  }

  console.log(`docs/ changed since last sync (${docs.length} pages).`);
  for (const { file } of docs) console.log(`  update ${file} -> page ${PAGE_MAP[file]}`);

  if (!apply) {
    console.log('Dry run. Re-run with --apply to write to GitBook.');
    return;
  }
  if (!process.env.GITBOOK_TOKEN) throw new Error('GITBOOK_TOKEN is not set.');

  const cr = await gitbook('POST', `/spaces/${SPACE_ID}/change-requests`, {
    subject: `Sync docs from apsllccode main (${hash.slice(0, 7)})`,
    description: 'Automated sync of the docs/ folder. Source: scripts/sync-gitbook.mjs.',
  });
  const crId = cr.id;
  console.log(`Opened change request ${cr.number ?? ''} (${crId}).`);

  try {
    await gitbook('POST', `/spaces/${SPACE_ID}/change-requests/${crId}/content?compat=false`, {
      changes: changesFrom(docs),
    });
    console.log('Updated pages in the change request.');

    await gitbook('POST', `/spaces/${SPACE_ID}/change-requests/${crId}/merge`, {});
    console.log('Merged the change request into the live space.');
  } catch (err) {
    console.error(`Sync failed. Change request ${crId} is left open for review.`);
    throw err;
  }

  const failures = await checkPublished();
  if (failures.length) {
    console.error('Published site check failed:\n  ' + failures.join('\n  '));
    process.exitCode = 1;
    return;
  }

  await writeFile(LOCK_FILE, JSON.stringify({ sha256: hash, pages: docs.length }, null, 2) + '\n');
  console.log(`Published site checked: ${CHECK_PATHS.length} paths return HTTP 200.`);
  console.log(`Lock file updated. Commit scripts/gitbook-sync.lock.json.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
