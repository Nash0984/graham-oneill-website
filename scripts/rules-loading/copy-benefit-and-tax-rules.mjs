// Pins the rules the tax credits and benefits screening reads in artifacts/personal-portfolio/src/tools/benefit-and-tax-rules,
// with every rule they refer to and the rules repository's engine, to one release of Nash0984/rules-jawn, from one of two places:
//
//   node scripts/rules-loading/copy-benefit-and-tax-rules.mjs --from-api <release commit>   (pnpm run rules:pin -- <commit>)
//   node scripts/rules-loading/copy-benefit-and-tax-rules.mjs                               (from a local clone)
//
// --from-api reads the named release through the rules repository's HTTP API worker at the one address below, as the
// immigration pin does (copy-immigration-rules.mjs). It never asks for the newest release, and the build does not run it:
// a newer release is a reviewed pull request that runs this script. It checks the manifest's SHA-256, every rule against the
// manifest and that the release runs the reviewed engine already in rule-engine/, and fails on any difference. A release that
// runs another engine fails too: copy the engine, with its types, from a clone of that commit first (the clone mode below)
// and run --from-api after it. The files it writes are the bundled copy: the page fetches the same release from the API at run
// time (src/tools/benefit-and-tax-rules/rule-files.js) and falls back to them.
//
// Without --from-api, the rules clone must sit beside this repository's clone, in a folder named rules-jawn (a clone made
// before the rename may still be named benefit-and-tax-rules), with the commit to copy checked out.
//
// It writes the seven rule files (rules.json, snap-worksheet-rules.json, medicaid-and-chip-rules.json,
// wic-and-liheap-rules.json, school-meals-and-summer-ebt-rules.json, tanf-rules.json and state-eitc-rules.json: what the
// browser needs of each rule, in plain ASCII; see rules-for-the-browser.js), worked-examples.json (which only the
// tests read), rule-engine/rule-book.js and rule-engine/rule-book.d.ts (the engine, byte for byte) and release.json
// (the release, the SHA-256 of each file and of each rule). Do not edit the copied files by hand.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  ROOTS, ROOT_PREFIXES, RULE_FILES, splitRuleFiles,
} from '../../artifacts/personal-portfolio/src/tools/benefit-and-tax-rules/rules-for-the-browser.js';
import { recordsFromApi } from '../../artifacts/personal-portfolio/src/tools/benefit-and-tax-rules/pinned-pack.js';
import { retryTransient, TransientError } from './retry-transient.mjs';


export const DEFAULT_RULES_API = 'https://benefit-and-tax-rules-api.graham-oneill.workers.dev';
const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '..', '..', 'artifacts', 'personal-portfolio', 'src', 'tools', 'benefit-and-tax-rules');
// A clone made before the rename sits in a folder named benefit-and-tax-rules.
const clone = ['rules-jawn', 'benefit-and-tax-rules'].map((name) => path.resolve(here, '..', '..', '..', name)).find((dir) => fs.existsSync(dir)) ?? path.resolve(here, '..', '..', '..', 'rules-jawn');
const fromApi = process.argv.includes('--from-api');
const requestedCommit = process.argv.slice(2).find((arg) => !arg.startsWith('--'));

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const byCodeUnit = (a, b) => (a < b ? -1 : Number(a > b));
const gitDir = path.join(clone, '.git');
const SHA = /^[0-9a-f]{40}$/u;
/** Every ref in the clone with its commit, read from the .git folder so no program needs to run. */
function refs() {
  const out = new Map();
  const packed = path.join(gitDir, 'packed-refs');
  if (fs.existsSync(packed)) {
    for (const line of fs.readFileSync(packed, 'utf8').split('\n')) {
      const [commit, ref] = line.split(' ');
      if (SHA.test(commit) && ref) out.set(ref, commit);
    }
  }
  const walkRefs = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkRefs(full, `${prefix}${entry.name}/`);
      else {
        const commit = fs.readFileSync(full, 'utf8').trim();
        if (SHA.test(commit)) out.set(`${prefix}${entry.name}`, commit);
      }
    }
  };
  walkRefs(path.join(gitDir, 'refs'), 'refs/');
  return out;
}
/**
 * The commit the clone has checked out and the branch on GitHub whose tip it is, as release.json records it. Only a
 * branch tip on GitHub (origin) is accepted, so release.json only ever names a commit anyone can open: merge the
 * rules pull requests first, fetch, and copy from main.
 */
function checkedOut() {
  const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
  const all = refs();
  let commit = head;
  if (head.startsWith('ref: ')) {
    const ref = head.slice(5);
    if (!/^refs\/heads\/[A-Za-z0-9._/-]+$/u.test(ref) || ref.includes('..')) throw new Error(`Unexpected HEAD in the clone: ${head}`);
    commit = all.get(ref);
  }
  if (!SHA.test(commit ?? '')) throw new Error(`Cannot find the commit the clone has checked out (${head}).`);
  const branches = [...all].filter(([ref, tip]) => tip === commit && ref.startsWith('refs/remotes/origin/') && !ref.endsWith('/HEAD'))
    .map(([ref]) => ref.slice('refs/remotes/origin/'.length)).sort(byCodeUnit);
  if (!branches.length) throw new Error(`The clone's ${commit} is not a branch tip on GitHub: push it or check out origin/main, fetch, and copy again.`);
  return { commit, branch: branches.includes('main') ? 'main' : branches[0] };
}

const ENGINE_FILES = ['rule-engine/rule-book.js', 'rule-engine/rule-book.d.ts'];


/**
 * The engine as a release publishes it. Since rules-jawn PR of December 29, 2026 (commit 847c78b9), a release's engine is
 * rule-book.js bundled with the files it imports by the clone's own rule-engine/browser-engine.js, and the release's
 * engineSha256 is the SHA-256 of that bundle. The bundle is built in the clone's folder, as the release build is, so the
 * file names esbuild writes in it match. A clone from before that commit has no browser-engine.js, and its rule-book.js is
 * the engine as it stands.
 */
function cloneEngine() {
  const bundler = path.join(clone, 'rule-engine', 'browser-engine.js');
  if (!fs.existsSync(bundler)) return fs.readFileSync(path.join(clone, ENGINE_FILES[0]));
  const script = "import(process.argv[1]).then(({ buildBrowserEngine }) => process.stdout.write(buildBrowserEngine(process.cwd())))";
  const built = spawnSync(process.execPath, ['--input-type=module', '-e', script, pathToFileURL(bundler).href], { cwd: clone, maxBuffer: 64 * 1024 * 1024 });
  if (built.status !== 0) throw new Error(`The clone's rule-engine/browser-engine.js could not bundle the engine: ${built.stderr.toString().slice(0, 500)}`);
  return built.stdout;
}

/** The rules, engine and provenance from a local clone. */
function fromClone() {
  if (!fs.existsSync(path.join(clone, 'rules'))) throw new Error(`Clone Nash0984/rules-jawn to ${clone} first, or use --from-api.`);
  const byId = new Map();
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
  for (const file of walk(path.join(clone, 'rules')).filter((name) => name.endsWith('.json'))) {
    const text = fs.readFileSync(file);
    const rule = JSON.parse(text);
    if (!byId.has(rule.id)) byId.set(rule.id, { rule, file: path.relative(clone, file).split(path.sep).join('/'), hash: sha256(text) });
  }
  const { branch, commit } = checkedOut();
  const note = branch === 'main' ? null : `The commit is the head of ${branch}, an open pull request branch not yet on main. Copy again from main once it merges.`;
  return {
    records: [...byId.values()].map((entry) => entry.rule),
    engine: Object.fromEntries(ENGINE_FILES.map((name) => [name, name === ENGINE_FILES[0] ? cloneEngine() : fs.readFileSync(path.join(clone, name))])),
    release: { repository: 'Nash0984/rules-jawn', commit, branch, ...(note ? { note } : {}) },
    provenance: (ids) => ({ sourceFiles: Object.fromEntries(ids.map((id) => [byId.get(id).file, byId.get(id).hash])) }),
  };
}

// The published release runs an engine other than the reviewed copy in rule-engine/. A reviewed pull request copies the new
// engine (and its types) with the clone mode of this script first.
class EngineChanged extends Error {}
const FETCH_SECONDS = 60;

/** The rules and provenance of the named release, read from the rules API and checked against its manifest. */
async function fromPublishedRelease(requested) {
  // The API is the fixed address above. Nothing in the environment changes it, so nothing can send this script elsewhere.
  const api = DEFAULT_RULES_API;
  // A timeout, a dropped connection, a 429 or a 5xx answer is tried again after 2 and then 6 seconds. If it lasts, the script
  // still fails with the full error. The retry notice names only the try and the pause, so nothing from an answer reaches
  // the log. Any other failure is not retried.
  const get = (route, as = 'json') => retryTransient(async () => {
    // The deadline covers the body too, so a stalled answer cannot hold the script.
    const signal = AbortSignal.timeout(FETCH_SECONDS * 1000);
    let response;
    let body;
    try {
      response = await fetch(`${api}${route}`, { signal, headers: { accept: as === 'json' ? 'application/json' : '*/*' } });
      body = await response.text();
    } catch (error) {
      throw new TransientError(`${api}${route} could not be read: ${error.message}`, { cause: error });
    }
    if (!response.ok) {
      const message = `${api}${route} answered ${response.status}: ${body.slice(0, 300)}`;
      throw response.status >= 500 || response.status === 429 ? new TransientError(message) : new Error(message);
    }
    return as === 'json' ? JSON.parse(body) : body;
  }, { onRetry: (_error, attempt, delayMs) => console.log(`Rules API try ${attempt} failed; trying again in ${delayMs / 1000} s.`) });
  const base = `/v1/releases/${requested}`;
  const release = await get(base);
  if (release.commit !== requested) throw new Error(`The API answered for ${release.commit}, not the requested release.`);
  const manifest = await get(`${base}/manifest`, 'text');
  if (sha256(manifest) !== release.manifestSha256) throw new Error(`The manifest of ${release.commit} does not have the SHA-256 the release records.`);
  const listed = new Map(manifest.trim().split('\n').map((line) => { const [full, running, id] = line.split(' '); return [id, { full, running }]; }));
  const query = `roots=${ROOTS.join(',')}&prefixes=${ROOT_PREFIXES.join(',')}`;
  const [full, running] = await Promise.all([get(`${base}/pack?${query}&view=full`), get(`${base}/pack?${query}&view=running`)]);
  for (const [pack, which] of [[full, 'full'], [running, 'running']]) {
    if (pack.release.commit !== release.commit || pack.release.manifestSha256 !== release.manifestSha256) throw new Error(`The ${which} pack is not from release ${release.commit}.`);
    for (const rule of pack.rules) {
      if (sha256(JSON.stringify(rule.record)) !== rule.sha256 || listed.get(rule.id)?.[which] !== rule.sha256) throw new Error(`${rule.id} in the ${which} pack does not match the manifest of ${release.commit}.`);
    }
  }
  // The engine is code the page runs, so this script never takes it from the API: the release must use the engine
  // already reviewed into rule-engine/rule-book.js.
  const reviewedEngine = fs.readFileSync(path.join(target, 'rule-engine', 'rule-book.js'));
  if (sha256(reviewedEngine) !== release.engineSha256) throw new EngineChanged(`Release ${release.commit} runs another engine than rule-engine/rule-book.js. Copy the new engine from a rules clone of that commit in a reviewed pull request (node scripts/rules-loading/copy-benefit-and-tax-rules.mjs), then run this script again.`);
  // The running pack is what the page fetches at run time. It must split into the same files as the full records.
  const fromRunning = splitRuleFiles(running.rules.map((rule) => rule.record));
  const fromFull = splitRuleFiles(full.rules.map((rule) => rule.record));
  if (JSON.stringify(fromRunning.files) !== JSON.stringify(fromFull.files)) throw new Error(`The running pack of ${release.commit} does not give the files the full records give.`);
  return {
    records: full.rules.map((rule) => rule.record),
    engine: Object.fromEntries(ENGINE_FILES.map((name) => [name, fs.readFileSync(path.join(target, name))])),
    release: { repository: 'Nash0984/rules-jawn', commit: release.commit, branch: 'main', version: release.version, api, manifestSha256: release.manifestSha256, prefixes: ROOT_PREFIXES },
    // The SHA-256 of the running view of every rule in the pack, which the page checks each fetched rule against. It covers
    // the retired records that a prefix brings and splitRuleFiles then drops, because the page takes a pack only when it
    // holds exactly the pinned rules.
    provenance: () => ({ runningSha256: Object.fromEntries(running.rules.map((rule) => [rule.id, rule.sha256])) }),
    // What the page's own loader does with this pack at run time: it throws when the page would fall back to the bundled copy.
    checkAsPage: (pinned) => recordsFromApi(pinned, async () => Response.json(running)),
  };
}

if (fromApi && !SHA.test(requestedCommit ?? '')) throw new Error('Name the release commit: node scripts/rules-loading/copy-benefit-and-tax-rules.mjs --from-api <40 hex digits>');
const source = fromApi ? await fromPublishedRelease(requestedCommit) : fromClone();

const { ids, plainRules, files } = splitRuleFiles(source.records);
const texts = Object.fromEntries(RULE_FILES.map((entry) => [entry.name, `${JSON.stringify(files[entry.name])}\n`]));
const examplesText = `${JSON.stringify(Object.fromEntries(plainRules.filter((rule) => rule.tests?.length).map((rule) => [rule.id, rule.tests])), null, 1)}\n`;
const release = {
  ...source.release,
  roots: ROOTS,
  rules: ids.length,
  ...Object.fromEntries(RULE_FILES.map((entry) => [entry.key, sha256(texts[entry.name])])),
  engineSha256: Object.fromEntries(ENGINE_FILES.map((name) => [name, sha256(source.engine[name])])),
  workedExamplesJsonSha256: sha256(examplesText),
  ...source.provenance(ids),
};
await source.checkAsPage?.(release);
fs.mkdirSync(path.join(target, 'rule-engine'), { recursive: true });
for (const entry of RULE_FILES) fs.writeFileSync(path.join(target, entry.file), texts[entry.name]);
for (const name of ENGINE_FILES) fs.writeFileSync(path.join(target, name), source.engine[name]);
fs.writeFileSync(path.join(target, 'worked-examples.json'), examplesText);
fs.writeFileSync(path.join(target, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
// src/tools/shared-files.json lists the SHA-256 of every file under src/tools, so the tests catch a hand edit. These
// files are written here on purpose, so their entries are updated with them.
const manifestPath = path.resolve(target, '..', 'shared-files.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const written = [...RULE_FILES.map((entry) => entry.file), ...ENGINE_FILES, 'worked-examples.json', 'release.json'];
for (const name of written) manifest.files[`benefit-and-tax-rules/${name}`] = sha256(fs.readFileSync(path.join(target, name)));
manifest.files = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => byCodeUnit(a, b)));
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
// Only checked values are printed: the commit matched /^[0-9a-f]{40}$/ and the branch is a ref name from the clone.
const printable = (text) => String(text).replace(/[^0-9A-Za-z._/-]/gu, '');
console.log(`Loaded ${ids.length} rules and the engine from ${fromApi ? `the pinned release ${printable(release.commit)}` : `${printable(release.branch)} at ${printable(release.commit)}`}.`);
