// Pins the immigration rules the Benefits By Immigration Status tool loads: the rules whose id starts with "immigration"
// in one release of the rules repository, read through its HTTP API and checked against that release's manifest.
//
//   node scripts/rules-loading/copy-immigration-rules.mjs <release commit>   (pnpm run rules:immigration -- <commit>, or pnpm run rules:pin <commit> --tool immigration)
//
// It writes release.json (the commit, the manifest's SHA-256 and the SHA-256 of every rule, which the page checks before it
// trusts a pack from the API) and rules.json (the same records, which the page loads when the API cannot be reached) into
// artifacts/personal-portfolio/src/tools/benefits-by-immigration-status/. Unlike the screening's pin, the build does not
// move this one: a newer release is a reviewed pull request that runs this script. Do not edit either file by hand.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { retryTransient, TransientError } from './retry-transient.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '..', '..', 'artifacts', 'personal-portfolio', 'src', 'tools', 'benefits-by-immigration-status');
const screeningPin = JSON.parse(fs.readFileSync(path.resolve(target, '..', 'benefit-and-tax-rules', 'release.json'), 'utf8'));
// The same API the screening reads, which the Content-Security-Policy in public/_headers already allows.
const API = screeningPin.api;
const PREFIXES = ['immigration'];
const FETCH_SECONDS = 30;
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const commit = process.argv[2];
if (!/^[0-9a-f]{40}$/u.test(commit ?? '')) throw new Error('Name the release commit: node scripts/rules-loading/copy-immigration-rules.mjs <40 hex digits>');

const get = (route, as = 'json') => retryTransient(async () => {
  let response;
  let body;
  try {
    response = await fetch(`${API}${route}`, { signal: AbortSignal.timeout(FETCH_SECONDS * 1000), headers: { accept: as === 'json' ? 'application/json' : '*/*' } });
    body = await response.text();
  } catch (error) {
    throw new TransientError(`${API}${route} could not be read: ${error.message}`, { cause: error });
  }
  if (!response.ok) {
    const message = `${API}${route} answered ${response.status}: ${body.slice(0, 300)}`;
    throw response.status >= 500 || response.status === 429 ? new TransientError(message) : new Error(message);
  }
  return as === 'json' ? JSON.parse(body) : body;
}, { onRetry: (_error, attempt, delayMs) => console.log(`Rules API try ${attempt} failed; trying again in ${delayMs / 1000} s.`) });

const base = `/v1/releases/${commit}`;
const manifest = await get(`${base}/manifest`, 'text');
const pack = await get(`${base}/pack?prefixes=${PREFIXES.join(',')}&view=running`);
const manifestSha256 = sha256(manifest);
if (pack.release.commit !== commit || pack.release.manifestSha256 !== manifestSha256) throw new Error(`The pack is not from release ${commit}.`);
const listed = new Map(manifest.trim().split('\n').map((line) => { const [, running, id] = line.split(' '); return [id, running]; }));
for (const rule of pack.rules) {
  if (sha256(JSON.stringify(rule.record)) !== rule.sha256 || listed.get(rule.id) !== rule.sha256) throw new Error(`${rule.id} does not match the manifest of ${commit}.`);
}
const release = {
  repository: 'Nash0984/rules-jawn',
  commit,
  version: pack.release.version,
  api: API,
  manifestSha256,
  roots: [],
  prefixes: PREFIXES,
  runningSha256: Object.fromEntries(pack.rules.map((rule) => [rule.id, rule.sha256])),
};
fs.writeFileSync(path.join(target, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
// The records keep their exact text, so each hash still holds, but the file is plain ASCII: every other character is written
// as a \u escape, which parses back to the same character (the site's no typographic marks rule covers source files).
const ascii = JSON.stringify(pack.rules.map((rule) => rule.record)).replace(/[^\x00-\x7f]/gu, (mark) => `\\u${mark.charCodeAt(0).toString(16).padStart(4, '0')}`);
fs.writeFileSync(path.join(target, 'rules.json'), `${ascii}\n`);
console.log(`Pinned ${pack.rules.length} immigration rules from release ${commit} (${pack.release.version}).`);
