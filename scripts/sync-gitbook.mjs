#!/usr/bin/env node
/**
 * Syncs the pages in docs/ to the GitBook space "APS sites (apsllccode)".
 *
 * The space has no Git Sync, so this script is the sync. It reads docs/*.md,
 * looks up each page id from the live space, opens a GitBook change request,
 * updates the pages, merges it, and checks that the published site answers HTTP 200.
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
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS_DIR = join(ROOT, 'docs');
const LOCK_FILE = join(ROOT, 'scripts', 'gitbook-sync.lock.json');

const API = 'https://api.gitbook.com/v1';
const SPACE_ID = 'bsAW6Zw1RLMHEQ5f9NYm';

// Repo file name to the page path in GitBook. Page ids are looked up at run time.
const PAGE_PATHS = {
  'README.md': 'applied-policy-systems-sites',
  'getting-started.md': 'getting-started',
  'deployment.md': 'deployment',
  'api.md': 'api-reference',
  'demos.md': 'demo-tools',
  'code-quality.md': 'code-quality',
};

// Published URLs that must return HTTP 200 after a merge.
const PUBLIC_CHECK_URLS = [
  'https://aps-llc.gitbook.io/aps-docs-1/',
  'https://aps-llc.gitbook.io/aps-docs-1/getting-started',
  'https://aps-llc.gitbook.io/aps-docs-1/deployment',
  'https://aps-llc.gitbook.io/aps-docs-1/api-reference',
  'https://aps-llc.gitbook.io/aps-docs-1/demo-tools',
  'https://aps-llc.gitbook.io/aps-docs-1/code-quality',
];

const apply = process.argv.includes('--apply');

async function readDocs() {
  // SUMMARY.md is the Git navigation file. GitBook builds its own navigation, so it is not a page.
  const files = (await readdir(DOCS_DIR)).filter((f) => f.endsWith('.md') && f !== 'SUMMARY.md').sort();
  for (const file of files) {
    if (!PAGE_PATHS[file]) throw new Error(`docs/${file} has no GitBook page path in PAGE_PATHS`);
  }
  for (const file of Object.keys(PAGE_PATHS)) {
    if (!files.includes(file)) throw new Error(`PAGE_PATHS lists ${file}, which is missing from docs/`);
  }
  const docs = [];
  for (const file of files) {
    docs.push({ file, text: await readFile(join(DOCS_DIR, file), 'utf8') });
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

// GitBook ids are alphanumeric. Reject anything else, then URL-encode it.
function pathId(value) {
  const id = String(value);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('Unexpected GitBook id format.');
  return encodeURIComponent(id);
}

function authHeaders(withBody) {
  const headers = { Authorization: `Bearer ${process.env.GITBOOK_TOKEN}` };
  if (withBody) headers['Content-Type'] = 'application/json';
  return headers;
}

async function parse(res, label) {
  const text = await res.text();
  if (!res.ok) throw new Error(`${label} failed: HTTP ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function getSpace() {
  const res = await fetch(`${API}/spaces/${SPACE_ID}`, { headers: authHeaders(false) });
  return parse(res, 'get space');
}

async function getRevision(revisionId) {
  const res = await fetch(`${API}/spaces/${SPACE_ID}/revisions/${pathId(revisionId)}`, { headers: authHeaders(false) });
  return parse(res, 'get revision');
}

// GitBook expects the description as a rich-text document, not a string.
function richText(text) {
  return {
    object: 'document',
    data: { schemaVersion: 9, schemaType: 'basic' },
    nodes: [
      {
        object: 'block',
        type: 'paragraph',
        isVoid: false,
        data: {},
        nodes: [{ object: 'text', leaves: [{ object: 'leaf', text, marks: [] }] }],
      },
    ],
  };
}

async function createChangeRequest(subject, description) {
  const res = await fetch(`${API}/spaces/${SPACE_ID}/change-requests`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({ subject, description: richText(description) }),
  });
  return parse(res, 'create change request');
}

async function updateContent(changeRequestId, changes) {
  const res = await fetch(`${API}/spaces/${SPACE_ID}/change-requests/${pathId(changeRequestId)}/content?compat=false`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({ changes }),
  });
  return parse(res, 'update change request content');
}

async function mergeChangeRequest(changeRequestId) {
  const res = await fetch(`${API}/spaces/${SPACE_ID}/change-requests/${pathId(changeRequestId)}/merge`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({}),
  });
  return parse(res, 'merge change request');
}

function flattenPages(pages) {
  return pages.flatMap((p) => [p, ...flattenPages(p.pages ?? [])]);
}

// Reads the live space revision and returns { 'README.md': '<page id>', ... }.
async function resolvePageIds() {
  const space = await getSpace();
  const revision = await getRevision(space.revision);
  const idByPath = new Map(flattenPages(revision.pages ?? []).map((p) => [p.path, p.id]));
  const ids = {};
  for (const [file, path] of Object.entries(PAGE_PATHS)) {
    const id = idByPath.get(path);
    if (!id) throw new Error(`GitBook has no page at path "${path}" for docs/${file}`);
    ids[file] = id;
  }
  return ids;
}

// Converts a repo page for GitBook: drops the leading "# " title (GitBook sets
// the title from the page), and rewrites links to other docs as /pages/<id>.
// Accepts "x.md", "./x.md" and "x.md#anchor". The anchor is kept.
function toGitBookMarkdown(text, ids) {
  const body = text.replace(/^# [^\n]*\n+/, '');
  return body.replace(/\]\((\.\/)?([^)\s#/]+\.md)(#[^)\s]*)?\)/g, (match, _dot, file, anchor = '') =>
    ids[file] ? `](/pages/${ids[file]}${anchor})` : match,
  );
}

function changesFrom(docs, ids) {
  return docs.map(({ file, text }) => ({
    operation: 'update_page',
    page: ids[file],
    document: { markdown: toGitBookMarkdown(text, ids) },
  }));
}

// Retries each URL with a growing delay, because a fresh merge can take a few seconds to propagate.
async function checkPublished(delays = [0, 10000, 30000]) {
  const failures = [];
  for (const url of PUBLIC_CHECK_URLS) {
    let status = null;
    for (const delay of delays) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      status = (await fetch(url, { redirect: 'follow' })).status;
      if (status === 200) break;
    }
    if (status !== 200) failures.push(`${url} returned HTTP ${status} after ${delays.length} attempts`);
  }
  return failures;
}

async function readLock() {
  try {
    return JSON.parse(await readFile(LOCK_FILE, 'utf8'));
  } catch {
    return null; // No lock file yet. Treat as never synced.
  }
}

async function writeLock(state) {
  await writeFile(LOCK_FILE, JSON.stringify(state, null, 2) + '\n');
}

async function main() {
  const docs = await readDocs();
  const hash = hashDocs(docs);
  const lock = await readLock();

  // status "merged": the change is live but the publication check has not passed yet.
  // Re-run the check only. Do not open another change request for the same docs.
  if (sameHash(hash, lock?.sha256) && lock.status === 'merged') {
    console.log('docs/ was merged earlier. Re-checking the published site.');
    if (!apply) {
      console.log('Dry run. Re-run with --apply to re-check.');
      return;
    }
    const failures = await checkPublished();
    if (failures.length) {
      console.error('Published site check failed:\n  ' + failures.join('\n  '));
      process.exitCode = 1;
      return;
    }
    await writeLock({ sha256: hash, pages: docs.length, status: 'verified' });
    console.log('Published site checked. Lock file set to verified.');
    return;
  }

  if (sameHash(hash, lock?.sha256)) {
    console.log('GitBook is up to date with docs/. Nothing to do.');
    return;
  }

  console.log(`docs/ changed since last sync (${docs.length} pages).`);
  for (const { file } of docs) console.log(`  update ${file} -> ${PAGE_PATHS[file]}`);

  if (!apply) {
    console.log('Dry run. Re-run with --apply to write to GitBook.');
    return;
  }
  if (!process.env.GITBOOK_TOKEN) throw new Error('GITBOOK_TOKEN is not set.');

  const ids = await resolvePageIds();
  const cr = await createChangeRequest(
    `Sync docs from apsllccode main (${hash.slice(0, 7)})`,
    'Automated sync of the docs/ folder. Source: scripts/sync-gitbook.mjs.',
  );
  console.log(`Opened change request ${cr.number ?? ''} (${cr.id}).`);

  try {
    await updateContent(cr.id, changesFrom(docs, ids));
    console.log('Updated pages in the change request.');

    await mergeChangeRequest(cr.id);
    console.log('Merged the change request into the live space.');
  } catch (err) {
    console.error(`Sync failed. Change request ${cr.id} is left open for review.`);
    throw err;
  }

  // Record the merge before the publication check, so a failed check does not cause a second merge.
  await writeLock({ sha256: hash, pages: docs.length, status: 'merged' });

  const failures = await checkPublished();
  if (failures.length) {
    console.error('Published site check failed:\n  ' + failures.join('\n  '));
    console.error('Lock stays at "merged". Re-run with --apply to re-check without re-merging.');
    process.exitCode = 1;
    return;
  }

  await writeLock({ sha256: hash, pages: docs.length, status: 'verified' });
  console.log(`Published site checked: ${PUBLIC_CHECK_URLS.length} URLs return HTTP 200.`);
  console.log('Lock file set to verified. Commit scripts/gitbook-sync.lock.json.');
}

// Run main only when this file is the entry point, so tests can import the helpers.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}

export { PAGE_PATHS, changesFrom, createChangeRequest, flattenPages, hashDocs, pathId, resolvePageIds, richText, sameHash, toGitBookMarkdown };
