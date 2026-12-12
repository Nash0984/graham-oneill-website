import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { RULE_BOOK, RuleBook } from '../src/tools/benefit-and-tax-rules/run-rule.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const folder = path.resolve(here, '..', 'src', 'tools', 'benefit-and-tax-rules');
const release = JSON.parse(fs.readFileSync(path.join(folder, 'release.json'), 'utf8'));
const rulesText = fs.readFileSync(path.join(folder, 'rules.json'), 'utf8');
const rules = JSON.parse(rulesText);
const snapWorksheetText = fs.readFileSync(path.join(folder, 'snap-worksheet-rules.json'), 'utf8');
const snapWorksheetRules = JSON.parse(snapWorksheetText);
const medicaidAndChipText = fs.readFileSync(path.join(folder, 'medicaid-and-chip-rules.json'), 'utf8');
const medicaidAndChipRules = JSON.parse(medicaidAndChipText);
// The examples of the Medicaid and CHIP rules need both files, as medicaid-and-chip.js loads them.
const BOTH = new RuleBook([...rules, ...snapWorksheetRules, ...medicaidAndChipRules]);
const examplesText = fs.readFileSync(path.join(folder, 'worked-examples.json'), 'utf8');
const examples = JSON.parse(examplesText);

test('the copied rules are the ones release.json records', () => {
  assert.equal(crypto.createHash('sha256').update(rulesText).digest('hex'), release.rulesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(examplesText).digest('hex'), release.workedExamplesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(snapWorksheetText).digest('hex'), release.snapWorksheetRulesJsonSha256);
  assert.equal(crypto.createHash('sha256').update(medicaidAndChipText).digest('hex'), release.medicaidAndChipRulesJsonSha256);
  assert.equal(rules.length + snapWorksheetRules.length + medicaidAndChipRules.length, release.rules);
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

test('every rule a copied rule refers to was copied too', () => {
  assert.deepEqual(unanswered(rules, rules), []);
  // run-screening.js reads the SNAP worksheet rules on their own, so that file answers every reference it makes.
  assert.deepEqual(unanswered(snapWorksheetRules, snapWorksheetRules), []);
});

test('every source a copied rule cites links to its page', () => {
  const missing = [];
  for (const rule of [...rules, ...snapWorksheetRules]) for (const version of rule.versions) for (const basis of version.legal_basis) {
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
