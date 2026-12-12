import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { RULE_BOOK, RuleBook } from '../src/tools/benefit-and-tax-rules/rule-book.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const folder = path.resolve(here, '..', 'src', 'tools', 'benefit-and-tax-rules');
const release = JSON.parse(fs.readFileSync(path.join(folder, 'release.json'), 'utf8'));
const rulesText = fs.readFileSync(path.join(folder, 'rules.json'), 'utf8');
const rules = JSON.parse(rulesText);
const snapWorksheetText = fs.readFileSync(path.join(folder, 'snap-worksheet-rules.json'), 'utf8');
const snapWorksheetRules = JSON.parse(snapWorksheetText);
const medicaidAndChipText = fs.readFileSync(path.join(folder, 'medicaid-and-chip-rules.json'), 'utf8');
const medicaidAndChipRules = JSON.parse(medicaidAndChipText);
const wicAndLiheapText = fs.readFileSync(path.join(folder, 'wic-and-liheap-rules.json'), 'utf8');
const wicAndLiheapRules = JSON.parse(wicAndLiheapText);
// The examples of the Medicaid, CHIP, WIC and LIHEAP rules need the files their screens load together.
const BOTH = new RuleBook([...rules, ...snapWorksheetRules, ...medicaidAndChipRules, ...wicAndLiheapRules]);
const rulesClone = path.resolve(here, '..', '..', '..', '..', 'benefit-and-tax-rules');
const hasRulesClone = fs.existsSync(path.join(rulesClone, '.git', 'HEAD'));
/** The commit the rules clone beside this repository has checked out (a loose or packed ref, or a detached HEAD). */
function cloneCommit() {
  const gitDir = path.join(rulesClone, '.git');
  const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
  if (!head.startsWith('ref: ')) return head;
  const ref = head.slice('ref: '.length);
  const loose = path.join(gitDir, ...ref.split('/'));
  if (fs.existsSync(loose)) return fs.readFileSync(loose, 'utf8').trim();
  const packed = path.join(gitDir, 'packed-refs');
  const line = fs.existsSync(packed) ? fs.readFileSync(packed, 'utf8').split('\n').find((entry) => entry.endsWith(` ${ref}`)) : undefined;
  return line ? line.split(' ')[0] : null;
}
const examplesText = fs.readFileSync(path.join(folder, 'worked-examples.json'), 'utf8');
const examples = JSON.parse(examplesText);

test('the copied rules are the ones release.json records', () => {
  assert.equal(crypto.createHash('sha256').update(rulesText).digest('hex'), release.rulesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(examplesText).digest('hex'), release.workedExamplesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(snapWorksheetText).digest('hex'), release.snapWorksheetRulesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(medicaidAndChipText).digest('hex'), release.medicaidAndChipRulesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(wicAndLiheapText).digest('hex'), release.wicAndLiheapRulesJsonSha256);
  assert.equal(rules.length + snapWorksheetRules.length + medicaidAndChipRules.length + wicAndLiheapRules.length, release.rules);
  assert.equal(Object.keys(release.sourceFiles).length, release.rules);
  assert.match(release.commit, /^[0-9a-f]{40}$/u);
});

/** The references a file's rules make that no rule in `available` answers. */
function unanswered(fileRules, available) {
  const ids = new Set(available.map((rule) => rule.id));
  const missing = [];
  const walk = (node, from) => {
    if (Array.isArray(node)) node.forEach((item) => walk(item, from));
    else if (node && typeof node === 'object') {
      for (const key of ['ref', 'table', 'addl']) if (typeof node[key] === 'string' && !ids.has(node[key])) missing.push(`${from} > ${node[key]}`);
      Object.values(node).forEach((value) => walk(value, from));
    }
  };
  for (const rule of fileRules) for (const version of rule.versions) walk(version.logic, rule.id);
  return missing;
}

const ENGINE_FILES = ['run-rule.js', 'run-rule.d.ts'];
// With the rules clone beside this one (a working session), the copied engine must match it byte for byte, and the
// clone must be at the commit release.json names (its local merge, when the copy joins open pull requests). Without it
// (CI), only the SHA-256 release.json records is checked.
const copiedFrom = release.localMerge ?? release.commit;
test(hasRulesClone
  ? 'the engine matches the rules clone byte for byte, and the clone is at the commit release.json names'
  : 'the engine matches the SHA-256 release.json records (no rules clone beside this repository, so no byte comparison)', () => {
  for (const name of ENGINE_FILES) {
    const copied = fs.readFileSync(path.join(folder, name));
    assert.equal(crypto.createHash('sha256').update(copied).digest('hex'), release.engineSha256[`engine/${name}`], `${name} differs from the engine release.json records`);
  }
  if (!hasRulesClone) return;
  assert.equal(cloneCommit(), copiedFrom, `the rules clone at ${rulesClone} is not at the commit release.json names: check out ${copiedFrom} there, or copy the rules again`);
  for (const name of ENGINE_FILES) {
    assert.deepEqual(fs.readFileSync(path.join(folder, name)), fs.readFileSync(path.join(rulesClone, 'engine', name)), `${name} differs from the rules clone's engine`);
  }
});

test('the site keeps no evaluator of its own', () => {
  const siteFiles = fs.readdirSync(folder).filter((name) => name.endsWith('.js'));
  assert.deepEqual(siteFiles.sort(), ['rule-book.js', 'run-rule.js']);
  assert.doesNotMatch(fs.readFileSync(path.join(folder, 'rule-book.js'), 'utf8'), /\bclass\b|function /u, 'rule-book.js only builds the book; the engine evaluates');
});

test('release.json names a commit on GitHub, and each open pull request a local merge joins', () => {
  assert.match(release.branch, /^(main|claude\/[a-z0-9.-]+)$/u);
  if (release.localMerge === undefined) {
    assert.equal(release.pullRequestHeads, undefined);
    if (release.branch === 'main') assert.equal(release.note, undefined);
    else assert.match(release.note, /open pull request branch not yet on main/u);
    return;
  }
  // A local merge joins main's tip on GitHub with the heads of open pull requests, each named by branch and commit.
  assert.equal(release.branch, 'main');
  assert.match(release.localMerge, /^[0-9a-f]{40}$/u);
  assert.ok(release.pullRequestHeads.length > 0);
  for (const head of release.pullRequestHeads) {
    assert.match(head.branch, /^claude\/[a-z0-9.-]+$/u);
    assert.match(head.commit, /^[0-9a-f]{40}$/u);
    assert.ok(release.note.includes(`${head.branch} (${head.commit.slice(0, 7)})`), `the note names ${head.branch}`);
  }
  assert.match(release.note, /not on main yet: copy again from main once they merge/u);
});

test('the engine reads only active versions: a rule that is only a draft decides nothing', () => {
  const draft = { id: 't.draft', versions: [{ effective: { from: '2026-01-01' }, status: 'draft', logic: { expr: 1 } }] };
  assert.throws(() => new RuleBook([draft]).value('t.draft', {}, '2026-06-01'), /no version in force/u);
  assert.equal(new RuleBook([draft], { includeDrafts: true }).value('t.draft', {}, '2026-06-01'), 1);
  const onlyDrafts = [...rules, ...snapWorksheetRules, ...medicaidAndChipRules, ...wicAndLiheapRules]
    .filter((rule) => !rule.versions.some((version) => version.status === 'active')).map((rule) => rule.id);
  assert.deepEqual(onlyDrafts, [], 'a copied rule the screening reads has no active version');
});

test('every rule a copied rule refers to was copied too', () => {
  assert.deepEqual(unanswered(rules, rules), []);
  // wic-and-liheap.js loads the WIC and LIHEAP rules with rules.json and the Medicaid file, which holds the poverty guidelines.
  assert.deepEqual(unanswered(wicAndLiheapRules, [...rules, ...medicaidAndChipRules, ...wicAndLiheapRules]), []);
  // run-screening.js reads the SNAP worksheet rules on their own, so that file answers every reference it makes.
  assert.deepEqual(unanswered(snapWorksheetRules, snapWorksheetRules), []);
});

test('every source a copied rule cites links to its page', () => {
  const missing = [];
  for (const rule of [...rules, ...snapWorksheetRules, ...medicaidAndChipRules, ...wicAndLiheapRules]) for (const version of rule.versions) for (const basis of version.legal_basis) {
    if (basis.url && !/^https:\/\//u.test(basis.url)) missing.push(`${rule.id}: ${basis.url}`);
  }
  assert.deepEqual(missing, []);
});

test('the browser runner gives every worked example the rules carry', () => {
  let ran = 0;
  const failed = [];
  for (const [id, list] of Object.entries(examples)) for (const example of list) {
    ran += 1;
    try {
      const got = BOTH.value(id, example.facts, example.on);
      if (got !== example.expect) failed.push(`${id}: "${example.name}" gave ${JSON.stringify(got)}, expected ${JSON.stringify(example.expect)}`);
    } catch (error) {
      failed.push(`${id}: "${example.name}" could not run: ${error.message}`);
    }
  }
  assert.deepEqual(failed, []);
  assert.ok(ran >= 100, `only ${ran} worked examples ran`);
});

test('the runner rounds and refuses the way the rules repo does', () => {
  const book = new RuleBook([
    { id: 't.pct', versions: [{ effective: { from: '2026-01-01' }, status: 'active', logic: { expr: { op: 'pct', of: { fact: 'x' }, rate: 30, mode: 'ceil', step: 100 } } }] },
    { id: 't.div', versions: [{ effective: { from: '2026-01-01' }, status: 'active', logic: { expr: { op: 'div', args: [{ fact: 'x' }, 4] } } }] },
    { id: 't.loop', versions: [{ effective: { from: '2026-01-01' }, status: 'active', logic: { expr: { ref: 't.loop' } } }] },
  ]);
  assert.equal(book.value('t.pct', { x: 1001 }, '2026-06-01'), 400);
  assert.equal(book.value('t.div', { x: -5 }, '2026-06-01'), -2);
  assert.throws(() => book.value('t.loop', {}, '2026-06-01'), /refers to itself/u);
  assert.throws(() => book.value('t.div', {}, '2026-06-01'), /no fact x/u);
  assert.throws(() => book.value('t.div', { x: 1 }, '2025-06-01'), /no version in force/u);
});

test('each rule explains itself with its quoted sources', () => {
  const explained = RULE_BOOK.explain('federal.income-tax.regular-tax', '2026-12-31');
  assert.equal(explained.versionFrom, '2026-01-01');
  assert.ok(explained.sources.length > 0);
  for (const source of explained.sources) assert.match(source.url, /^https:\/\//u);
});
