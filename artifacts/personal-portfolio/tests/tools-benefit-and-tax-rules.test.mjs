import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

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
// The school meals and Summer EBT, TANF and State earned income credit rules each load in a file of their own.
const OWN_FILES = [
  ['school-meals-and-summer-ebt-rules.json', 'schoolMealsAndSummerEbtRulesJsonSha256'],
  ['tanf-rules.json', 'tanfRulesJsonSha256'],
  ['state-eitc-rules.json', 'stateEitcRulesJsonSha256'],
].map(([file, key]) => { const text = fs.readFileSync(path.join(folder, file), 'utf8'); return { file, key, text, rules: JSON.parse(text) }; });
const ownRules = OWN_FILES.flatMap((own) => own.rules);
const allRules = [...rules, ...snapWorksheetRules, ...medicaidAndChipRules, ...wicAndLiheapRules, ...ownRules];
// The examples of the Medicaid, CHIP, WIC and LIHEAP rules need the files their screens load together.
const BOTH = new RuleBook(allRules);
// The rules repository is named rules-jawn; a clone made before the rename sits in a folder named benefit-and-tax-rules.
const rulesClone = ['rules-jawn', 'benefit-and-tax-rules'].map((name) => path.resolve(here, '..', '..', '..', '..', name)).find((dir) => fs.existsSync(dir)) ?? path.resolve(here, '..', '..', '..', '..', 'rules-jawn');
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
  for (const own of OWN_FILES) assert.equal(crypto.createHash('sha256').update(own.text).digest('hex'), release[own.key], `${own.file} differs from release.json`);
  assert.equal(allRules.length, release.rules);
  // A copy from a local clone records each rule file's SHA-256. A copy from a published release records the running-view
  // SHA-256 of every rule in the release's pack, which the page checks fetched rules against: the rules above, and any retired
  // record a prefix brings, which the page drops.
  if (release.sourceFiles) assert.equal(Object.keys(release.sourceFiles).length, release.rules);
  else {
    const copied = new Set(allRules.map((rule) => rule.id));
    assert.deepEqual([...copied].filter((id) => !(id in release.runningSha256)), [], 'every copied rule is pinned');
    const pinnedOnly = Object.keys(release.runningSha256).filter((id) => !copied.has(id));
    assert.ok(pinnedOnly.every((id) => release.prefixes.some((prefix) => id.startsWith(prefix))), `only a prefix brings a rule the page drops: ${pinnedOnly}`);
  }
  if (release.api) assert.match(release.manifestSha256, /^[0-9a-f]{64}$/u);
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

const ENGINE_FILES = ['rule-engine/rule-book.js', 'rule-engine/rule-book.d.ts'];
// With the rules clone beside this one (a working session), the copied engine must match it byte for byte, and the
// clone must be at the commit release.json names. Without it (CI), only the SHA-256 release.json records is checked.
const copiedFrom = release.commit;
test(hasRulesClone
  ? 'the engine matches the rules clone byte for byte, and the clone is at the commit release.json names'
  : 'the engine matches the SHA-256 release.json records (no rules clone beside this repository, so no byte comparison)', () => {
  for (const name of ENGINE_FILES) {
    const copied = fs.readFileSync(path.join(folder, name));
    assert.equal(crypto.createHash('sha256').update(copied).digest('hex'), release.engineSha256[name], `${name} differs from the engine release.json records`);
  }
  if (!hasRulesClone) return;
  assert.equal(cloneCommit(), copiedFrom, `the rules clone at ${rulesClone} is not at the commit release.json names: check out ${copiedFrom} there, or copy the rules again`);
  for (const name of ENGINE_FILES) {
    const bundler = path.join(rulesClone, 'rule-engine', 'browser-engine.js');
    let expected;
    if (name === 'rule-engine/rule-book.js' && fs.existsSync(bundler)) {
      const script = 'import(process.argv[1]).then(({ buildBrowserEngine }) => process.stdout.write(buildBrowserEngine(process.cwd())))';
      const built = spawnSync(process.execPath, ['--input-type=module', '-e', script, pathToFileURL(bundler).href], { cwd: rulesClone, maxBuffer: 64 * 1024 * 1024 });
      assert.equal(built.status, 0, built.stderr.toString());
      expected = built.stdout;
    } else {
      expected = fs.readFileSync(path.join(rulesClone, name));
    }
    assert.deepEqual(fs.readFileSync(path.join(folder, name)), expected, `${name} differs from the rules clone's engine`);
  }
});

test('the site keeps no evaluator of its own', () => {
  const siteFiles = fs.readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js')).map((name) => name.split(path.sep).join('/'));
  assert.deepEqual(siteFiles.sort(), ['pinned-pack.js', 'rule-book.js', 'rule-engine/rule-book.js', 'rule-files.js', 'rules-for-the-browser.js']);
  for (const name of ['pinned-pack.js', 'rule-files.js', 'rules-for-the-browser.js']) assert.doesNotMatch(fs.readFileSync(path.join(folder, name), 'utf8'), /\bclass\b|evaluate\(|\.value\(/u, `${name} loads and splits rules; the engine evaluates`);
  assert.doesNotMatch(fs.readFileSync(path.join(folder, 'rule-book.js'), 'utf8'), /\bclass\b|function /u, 'rule-book.js only builds the book; the engine evaluates');
});

test('the rule lists the screens read are the bundled files, split the same way as at build time', async () => {
  const loaded = await import('../src/tools/benefit-and-tax-rules/rule-files.js');
  assert.equal(loaded.RULES_SOURCE, 'bundled copy');
  assert.equal(loaded.RULES_LOADED, true);
  assert.deepEqual(loaded.RULES, rules);
  assert.deepEqual(loaded.SNAP_WORKSHEET_RULES, snapWorksheetRules);
  assert.deepEqual(loaded.MEDICAID_AND_CHIP_RULES, medicaidAndChipRules);
  assert.deepEqual(loaded.WIC_AND_LIHEAP_RULES, wicAndLiheapRules);
  const { splitRuleFiles } = await import('../src/tools/benefit-and-tax-rules/rules-for-the-browser.js');
  const again = splitRuleFiles(allRules).files;
  assert.equal(`${JSON.stringify(again.rules)}\n`, rulesText, 'splitting the bundled rules again gives rules.json byte for byte');
  for (const own of OWN_FILES) assert.equal(`${JSON.stringify(again[{ 'school-meals-and-summer-ebt-rules.json': 'schoolMealsAndSummerEbt', 'tanf-rules.json': 'tanf', 'state-eitc-rules.json': 'stateEitc' }[own.file]])}\n`, own.text, own.file);
  const withEvidence = allRules.map((rule) => ({ ...rule, versions: rule.versions.map((v) => ({ ...v, evidence: { tier: 0 } })) }));
  assert.deepEqual(splitRuleFiles(withEvidence).files, again, 'full records with version.evidence split identically to running records without it');
});

test('the browser takes rules from the API only when every rule matches the pinned release, and otherwise the bundled copy', async () => {
  const { loadRuleFiles } = await import('../src/tools/benefit-and-tax-rules/rule-files.js');
  const hash = (text) => crypto.createHash('sha256').update(text).digest('hex');
  const bundledFiles = { rules, snapWorksheet: snapWorksheetRules, medicaidAndChip: medicaidAndChipRules, wicAndLiheap: wicAndLiheapRules, schoolMealsAndSummerEbt: OWN_FILES[0].rules, tanf: OWN_FILES[1].rules, stateEitc: OWN_FILES[2].rules };
  const pinned = { api: 'https://rules.test', commit: 'a'.repeat(40), manifestSha256: 'b'.repeat(64), roots: release.roots, prefixes: ['medicaid.magi-income-standards.'], runningSha256: Object.fromEntries(allRules.map((rule) => [rule.id, hash(JSON.stringify(rule))])) };
  const packOf = (list, extra = {}) => ({ release: { commit: pinned.commit, manifestSha256: pinned.manifestSha256 }, rules: list.map((rule) => ({ id: rule.id, sha256: hash(JSON.stringify(rule)), record: rule })), ...extra });
  const answering = (body, status = 200) => { const asked = []; const fetchRules = async (url) => { asked.push(url); return new Response(JSON.stringify(body), { status }); }; return { asked, fetchRules }; };
  const quiet = { warn: console.warn, error: console.error };
  console.warn = () => {}; console.error = () => {};
  try {
    const good = answering(packOf(allRules));
    const fromApi = await loadRuleFiles({ release: pinned, inBrowser: true, fetchRules: good.fetchRules, bundled: async () => { throw new Error('not needed'); } });
    assert.equal(fromApi.source, 'rules API');
    assert.deepEqual(fromApi.files, bundledFiles, 'the API pack splits into the bundled files');
    assert.equal(good.asked.length, 1);
    assert.match(good.asked[0], /^https:\/\/rules\.test\/v1\/releases\/a{40}\/pack\?roots=[^&]+&prefixes=medicaid\.magi-income-standards\.&view=running$/u, 'the request names only the release and rule ids');

    // Dec 26, 2026: a pack holds the retired records its prefixes match, and the pin left them out, so the live page refused
    // every pack and always read the bundled copy. The pin now names them, and the page drops them.
    const retired = { id: 'medicaid.magi-income-standards.retired', title: 'Retired', versions: [{ effective: { from: '2020-01-01' }, status: 'retired', value: 1, legal_basis: [] }] };
    const withRetired = answering(packOf([...allRules, retired]));
    const pinnedWithRetired = { ...pinned, runningSha256: { ...pinned.runningSha256, [retired.id]: hash(JSON.stringify(retired)) } };
    const dropped = await loadRuleFiles({ release: pinnedWithRetired, inBrowser: true, fetchRules: withRetired.fetchRules, bundled: async () => { throw new Error('not needed'); } });
    assert.equal(dropped.source, 'rules API');
    assert.deepEqual(dropped.files, bundledFiles, 'a retired record the pin names is dropped');
    assert.equal((await loadRuleFiles({ release: pinned, inBrowser: true, fetchRules: withRetired.fetchRules, bundled: async () => bundledFiles })).source, 'bundled copy', 'a rule the pin does not name is refused');

    const changed = structuredClone(allRules);
    changed[0].title = 'Changed';
    const missing = allRules.slice(1);
    for (const [name, answer] of [
      ['a changed rule', answering(packOf(changed))],
      ['a missing rule', answering(packOf(missing))],
      ['another release', answering(packOf(allRules, { release: { commit: 'c'.repeat(40), manifestSha256: pinned.manifestSha256 } }))],
      ['an error answer', answering({ error: { code: 'internal' } }, 500)],
      ['no answer', { fetchRules: async () => { throw new TypeError('Failed to fetch'); } }],
    ]) {
      const loaded = await loadRuleFiles({ release: pinned, inBrowser: true, fetchRules: answer.fetchRules, bundled: async () => bundledFiles });
      assert.equal(loaded.source, 'bundled copy', name);
    }
    const neither = await loadRuleFiles({ release: pinned, inBrowser: true, fetchRules: async () => { throw new TypeError('offline'); }, bundled: async () => { throw new Error('offline'); } });
    assert.equal(neither.source, null);
    assert.deepEqual(Object.values(neither.files).map((list) => list.length), [0, 0, 0, 0, 0, 0, 0]);
    const notBrowser = answering(packOf(allRules));
    assert.equal((await loadRuleFiles({ release: pinned, inBrowser: false, fetchRules: notBrowser.fetchRules, bundled: async () => bundledFiles })).source, 'bundled copy');
    assert.equal(notBrowser.asked.length, 0, 'outside a browser nothing is fetched');
    assert.equal((await loadRuleFiles({ release: { ...pinned, api: undefined }, inBrowser: true, fetchRules: notBrowser.fetchRules, bundled: async () => bundledFiles })).source, 'bundled copy');
    assert.equal(notBrowser.asked.length, 0, 'a release copied from a clone pins nothing to fetch');
  } finally {
    console.warn = quiet.warn; console.error = quiet.error;
  }
});

test('release.json names a branch tip on GitHub', () => {
  assert.match(release.commit, /^[0-9a-f]{40}$/u);
  assert.match(release.branch, /^(main|claude\/[a-z0-9.-]+)$/u);
  if (release.branch === 'main') assert.equal(release.note, undefined);
  else assert.match(release.note, /open pull request branch not yet on main/u);
});

test('the engine reads only active versions: a rule that is only a draft decides nothing', () => {
  const draft = { id: 't.draft', versions: [{ effective: { from: '2026-01-01' }, status: 'draft', logic: { expr: 1 } }] };
  assert.throws(() => new RuleBook([draft]).value('t.draft', {}, '2026-06-01'), /no version in force/u);
  assert.equal(new RuleBook([draft], { includeDrafts: true }).value('t.draft', {}, '2026-06-01'), 1);
  const onlyDrafts = allRules
    .filter((rule) => !rule.versions.some((version) => version.status === 'active')).map((rule) => rule.id);
  assert.deepEqual(onlyDrafts, [], 'a copied rule the screening reads has no active version');
});

test('every rule a copied rule refers to was copied too', () => {
  assert.deepEqual(unanswered(rules, rules), []);
  // wic-and-liheap.js loads the WIC and LIHEAP rules with rules.json and the Medicaid file, which holds the poverty guidelines.
  assert.deepEqual(unanswered(wicAndLiheapRules, [...rules, ...medicaidAndChipRules, ...wicAndLiheapRules]), []);
  // run-screening.js reads the SNAP worksheet rules on their own, so that file answers every reference it makes.
  assert.deepEqual(unanswered(snapWorksheetRules, snapWorksheetRules), []);
  // school-meals-and-summer-ebt.js, tanf.js and state-eitc.js each read their own file alone.
  for (const own of OWN_FILES) assert.deepEqual(unanswered(own.rules, own.rules), [], own.file);
});

test('every source a copied rule cites links to its page', () => {
  const missing = [];
  for (const rule of allRules) for (const version of rule.versions) for (const basis of version.legal_basis) {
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
      if (!isDeepStrictEqual(got, example.expect)) failed.push(`${id}: "${example.name}" gave ${JSON.stringify(got)}, expected ${JSON.stringify(example.expect)}`);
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

test('every tool reads the rules from one address fixed to a named release, and no script or build step asks for the newest', () => {
  const root = path.resolve(import.meta.dirname, '..', '..', '..');
  const tools = path.resolve(import.meta.dirname, '..', 'src', 'tools');
  const screening = JSON.parse(fs.readFileSync(path.join(tools, 'benefit-and-tax-rules', 'release.json'), 'utf8'));
  const immigration = JSON.parse(fs.readFileSync(path.join(tools, 'benefits-by-immigration-status', 'release.json'), 'utf8'));
  assert.equal(screening.api, immigration.api, 'both tools use the same rules address');
  assert.match(screening.commit, /^[0-9a-f]{40}$/u);
  for (const script of ['copy-benefit-and-tax-rules.mjs', 'copy-immigration-rules.mjs']) {
    const text = fs.readFileSync(path.join(root, 'scripts', 'rules-loading', script), 'utf8');
    assert.doesNotMatch(text.replace(/^\/\/.*$/gmu, ''), /releases\/latest/u, `${script} must not ask for the newest release`);
  }
  const scripts = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts;
  assert.doesNotMatch(scripts['ci:cloudflare'], /rules:/u, 'the Cloudflare build must not move a rules pin');
});
