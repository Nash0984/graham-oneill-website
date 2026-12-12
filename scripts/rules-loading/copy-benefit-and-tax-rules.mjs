// Copies the rules the tax credits and benefits screening reads from a local clone of
// Nash0984/benefit-and-tax-rules into artifacts/personal-portfolio/src/tools/benefit-and-tax-rules, with every rule they refer to,
// and the rules repository's own engine (engine/run-rule.js and engine/run-rule.d.ts) unchanged beside them.
//
//   node scripts/rules-loading/copy-benefit-and-tax-rules.mjs   (from the repository root)
//
// The rules clone must sit beside this repository's clone, in a folder named benefit-and-tax-rules, with the
// commit to copy checked out. A fixed place, not a path typed on the command line, keeps every file this
// script reads and writes inside the two clones.
//
// It writes rules.json, snap-worksheet-rules.json, medicaid-and-chip-rules.json and wic-and-liheap-rules.json (what the browser needs of each rule, in id order: its id, title, statement, and each
// version's dates, status, value or logic, the citation and link of each source and the evidence tier; the
// quotes stay in the rules repo, behind each link and the source file hashes below), worked-examples.json (each rule's
// own worked examples, which only the tests read), run-rule.js and run-rule.d.ts (the engine, byte for byte) and release.json (the repository, its commit,
// the branch heads a local merge commit joins, and the SHA-256 of each source file as it is in that commit). The site's no accents and no typographic marks
// rule applies here too, so marks in titles, statements and citations become plain ASCII. Do not edit the
// copied files by hand. rule-book.js, beside them, is the site's own file: it builds the site's rule book from them.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

// The SNAP worksheet lines (FNS-380 lines 1 to 34) and the eligibility tests the SNAP screen reads.
const SNAP_WORKSHEET_ROOTS = [
  'snap.l1', 'snap.l9', 'snap.l10', 'snap.l11', 'snap.l12', 'snap.l13', 'snap.l14', 'snap.l15', 'snap.l17', 'snap.l19',
  'snap.l21', 'snap.l22', 'snap.l23', 'snap.l24', 'snap.l25', 'snap.l26', 'snap.l27', 'snap.l29', 'snap.l30', 'snap.l31',
  'snap.l32', 'snap.l33', 'snap.l34', 'snap.gross-fail', 'snap.net-fail', 'snap.eligible', 'snap.allotment', 'snap.ineligible-reason',
];
// The WIC and LIHEAP rules the benefits checks read: WIC category, family size, income guideline and income test, and
// the LIHEAP published-figures check, federal limits, 110 percent floor and categorical eligibility.
const WIC_AND_LIHEAP_ROOTS = [
  'wic.category',
  'wic.family-size',
  'wic.monthly-income-eligibility-guideline-for-family-size',
  'wic.income-eligibility',
  'liheap.state-median-income-figures-published',
  'liheap.sixty-percent-of-state-median-income-for-household',
  'liheap.income-at-or-under-federal-maximum',
  'liheap.income-below-110-percent-of-poverty',
  'liheap.categorical-eligibility',
  'liheap.within-federal-eligibility-limits',
];
// The Medicaid and CHIP coverage group rules the Medicaid and CHIP screen reads: the age 65 limit on MAGI methods, each
// coverage group test (they read the dependent child and caretaker relative definitions) and the 5 point disregard.
const MEDICAID_AND_CHIP_GROUP_ROOTS = [
  'medicaid.magi.methods-apply-by-age',
  'medicaid.dependent-child.fits',
  'medicaid.caretaker-relative.fits',
  'medicaid.coverage-group.infants.fits',
  'medicaid.coverage-group.children-1-to-5.fits',
  'medicaid.coverage-group.children-6-to-18.fits',
  'medicaid.coverage-group.young-adults-19-and-20.fits',
  'medicaid.coverage-group.pregnant-women.fits',
  'medicaid.coverage-group.parents-and-caretaker-relatives.fits',
  'medicaid.coverage-group.adult-group.fits',
  'chip.coverage-group.children.fits',
  'chip.coverage-group.pregnant-women.fits',
  'medicaid.magi.group-gets-five-point-disregard',
];
const ROOTS = [
  'federal.income-tax.standard-deduction',
  'federal.income-tax.taxable-income',
  'federal.income-tax.regular-tax',
  'federal.ctc.credit-before-tax-limit',
  'federal.ctc.credit-used-against-tax',
  'federal.ctc.additional-child-tax-credit',
  'federal.eitc.credit-amount',
  'federal.dependents.qualifying-child',
  'federal.dependents.qualifying-relative',
  'federal.filing-status.head-of-household',
  'snap.household.same-household',
  'medicaid.magi-household.uses-non-filer-rules',
  'medicaid.magi-household.member',
  'medicaid.magi.family-size',
  'medicaid.magi-income-at-or-under-standard',
  'fpl.annual.guideline-for-household',
  ...MEDICAID_AND_CHIP_GROUP_ROOTS,
  ...WIC_AND_LIHEAP_ROOTS,
  ...SNAP_WORKSHEET_ROOTS,
];
// Every jurisdiction's Medicaid and CHIP income standards: the screening picks the record for the place the household lives.
const ROOT_PREFIXES = ['medicaid.magi-income-standards.'];

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '..', '..', 'artifacts', 'personal-portfolio', 'src', 'tools', 'benefit-and-tax-rules');
const clone = path.resolve(here, '..', '..', '..', 'benefit-and-tax-rules');
if (!fs.existsSync(path.join(clone, 'rules'))) throw new Error(`Clone Nash0984/benefit-and-tax-rules to ${clone} first.`);

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
/** The commit the clone has checked out, read from its .git folder so no program needs to run. */
function headCommit() {
  const gitDir = path.join(clone, '.git');
  const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
  if (/^[0-9a-f]{40}$/u.test(head)) return head;
  const ref = head.replace(/^ref: /u, '');
  if (!/^refs\/heads\/[A-Za-z0-9._/-]+$/u.test(ref) || ref.includes('..')) throw new Error(`Unexpected HEAD in the clone: ${head}`);
  const loose = path.join(gitDir, ...ref.split('/'));
  if (fs.existsSync(loose)) return fs.readFileSync(loose, 'utf8').trim();
  const packed = fs.readFileSync(path.join(gitDir, 'packed-refs'), 'utf8').split('\n').find((line) => line.endsWith(` ${ref}`));
  if (!packed) throw new Error(`Cannot find the commit for ${ref} in the clone.`);
  return packed.split(' ')[0];
}
const byCodeUnit = (a, b) => (a < b ? -1 : Number(a > b));
/** Every branch tip in the clone, local and on origin, as commit -> branch names. */
function branchTips() {
  const gitDir = path.join(clone, '.git');
  const tips = new Map();
  const add = (commit, ref) => {
    const name = ref.replace(/^refs\/(heads|remotes\/origin)\//u, '');
    if (!/^[0-9a-f]{40}$/u.test(commit) || name === ref || name === 'HEAD') return;
    tips.set(commit, [...new Set([...(tips.get(commit) ?? []), name])]);
  };
  const packed = path.join(gitDir, 'packed-refs');
  if (fs.existsSync(packed)) {
    for (const line of fs.readFileSync(packed, 'utf8').split('\n')) {
      const [commit, ref] = line.split(' ');
      if (ref) add(commit, ref);
    }
  }
  const walkRefs = (dir, prefix) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walkRefs(path.join(dir, entry.name), `${prefix}${entry.name}/`);
      else add(fs.readFileSync(path.join(dir, entry.name), 'utf8').trim(), `${prefix}${entry.name}`);
    }
  };
  walkRefs(path.join(gitDir, 'refs', 'heads'), 'refs/heads/');
  walkRefs(path.join(gitDir, 'refs', 'remotes', 'origin'), 'refs/remotes/origin/');
  return tips;
}
/** The parents of a commit stored as a loose object, or [] when it is packed: a merge made in the clone is loose. */
function parentsOf(commit) {
  const loose = path.join(clone, '.git', 'objects', commit.slice(0, 2), commit.slice(2));
  if (!fs.existsSync(loose)) return [];
  const text = zlib.inflateSync(fs.readFileSync(loose)).toString('utf8');
  const header = text.slice(text.indexOf('\0') + 1, text.indexOf('\n\n'));
  return header.split('\n').filter((line) => line.startsWith('parent ')).map((line) => line.slice('parent '.length));
}
/**
 * When the checked-out commit is a merge made in the clone (such as open pull requests merged together to copy
 * before they land), the branch each parent is the tip of, so release.json says the copy comes from those branches.
 */
function pullRequestHeads(commit) {
  if (parentsOf(commit).length < 2) return null;
  const tips = branchTips();
  const branchOf = (parent) => (tips.get(parent) ?? []).filter((name) => name !== 'main').sort(byCodeUnit)[0] ?? null;
  // A parent that is itself a local merge with no branch of its own stands for the branches it joins.
  const heads = (merge) => parentsOf(merge).flatMap((parent) => (!branchOf(parent) && parentsOf(parent).length > 1
    ? heads(parent) : [{ branch: branchOf(parent), commit: parent }]));
  return heads(commit);
}


const byId = new Map();
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
for (const file of walk(path.join(clone, 'rules')).filter((name) => name.endsWith('.json'))) {
  const text = fs.readFileSync(file);
  const rule = JSON.parse(text);
  if (!byId.has(rule.id)) byId.set(rule.id, { rule, file: path.relative(clone, file).split(path.sep).join('/'), hash: sha256(text) });
}

function references(node, out) {
  if (Array.isArray(node)) node.forEach((item) => references(item, out));
  else if (node && typeof node === 'object') {
    if (typeof node.ref === 'string') out.add(node.ref);
    if ((node.op === 'lookup' || node.op === 'lookupAddl') && typeof node.table === 'string') out.add(node.table);
    if (node.op === 'lookupAddl' && typeof node.addl === 'string') out.add(node.addl);
    Object.values(node).forEach((value) => references(value, out));
  }
}

/** Every rule the given roots read, the roots included. */
function reachedFrom(roots) {
  const reached = new Set();
  const queue = [...roots];
  while (queue.length) {
    const id = queue.shift();
    if (reached.has(id)) continue;
    if (!byId.has(id)) throw new Error(`The rules clone has no rule ${id}.`);
    reached.add(id);
    const found = new Set();
    for (const version of byId.get(id).rule.versions) references(version.logic, found);
    queue.push(...found);
  }
  return reached;
}
const prefixRoots = [...byId.keys()].filter((id) => ROOT_PREFIXES.some((prefix) => id.startsWith(prefix))).sort(byCodeUnit);
const wanted = reachedFrom([...ROOTS, ...prefixRoots]);

const MARKS = new Map([
  ['‘', "'"], ['’', "'"], ['“', '"'], ['”', '"'], ['–', '-'], ['—', '-'], ['−', '-'],
  ['…', '...'], [' ', ' '], ['·', '-'], ['•', '-'], ['×', 'x'], ['′', "'"], ['″', '"'],
]);
function plain(text) {
  let out = text.normalize('NFKD').replace(/[̀-ͯ]/gu, '');
  for (const [mark, ascii] of MARKS) out = out.split(mark).join(ascii);
  out = out.replace(/(CFR|U\.S\.C\.)\s*§+\s*/gu, '$1 ').replace(/§§\s*/gu, 'sections ').replace(/§\s*/gu, 'section ');
  const left = out.match(/[^\x00-\x7f]/u);
  if (left) throw new Error(`No plain ASCII form for U+${left[0].codePointAt(0).toString(16)} in: ${text}`);
  return out;
}
function toAscii(node) {
  if (Array.isArray(node)) return node.map(toAscii);
  if (typeof node === 'string') return plain(node);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, toAscii(value)]));
}

const pick = (object, keys) => Object.fromEntries(keys.filter((key) => key in object).map((key) => [key, object[key]]));
const forBrowser = (rule) => ({
  ...pick(rule, ['id', 'title', 'statement', 'jurisdiction', 'program', 'kind', 'unit', 'period']),
  versions: rule.versions.map((version) => ({
    ...pick(version, ['effective', 'status', 'value', 'logic']),
    legal_basis: (version.legal_basis ?? []).map((basis) => pick(basis, ['citation', 'url', 'locator'])),
    evidence: { tier: version.evidence?.tier ?? null },
  })),
});
const ids = [...wanted].sort(byCodeUnit);
const plainRules = ids.map((id) => toAscii(byId.get(id).rule));
// The Medicaid and CHIP income rules and every jurisdiction's standards go in a file of their own, which the results
// screen loads only when it shows Medicaid and CHIP, so the rest of the results stays small.
const MEDICAID_AND_CHIP_PREFIXES = [...ROOT_PREFIXES, ...MEDICAID_AND_CHIP_GROUP_ROOTS, 'fpl.annual.', 'medicaid.magi.family-size', 'medicaid.magi.poverty-guideline-for-family-size', 'medicaid.magi-income-at-or-under-standard'];
const isMedicaidAndChip = (rule) => MEDICAID_AND_CHIP_PREFIXES.some((prefix) => rule.id.startsWith(prefix));
// The WIC and LIHEAP rules go in a file of their own too, which loads only with the WIC and LIHEAP checks.
const WIC_AND_LIHEAP_PREFIXES = ['wic.', 'liheap.'];
const isWicAndLiheap = (rule) => WIC_AND_LIHEAP_PREFIXES.some((prefix) => rule.id.startsWith(prefix));
// The SNAP worksheet rules go in a file of their own too, which the build puts in its own chunk, so the results
// screen's code stays under Vite's 500 kB chunk warning. A rule another root also reads stays in rules.json.
const readByOthers = reachedFrom([...ROOTS.filter((root) => !SNAP_WORKSHEET_ROOTS.includes(root)), ...prefixRoots]);
const snapOnly = new Set([...reachedFrom(SNAP_WORKSHEET_ROOTS)].filter((id) => !readByOthers.has(id)));
const isSnapWorksheet = (rule) => snapOnly.has(rule.id);
const rulesText = `${JSON.stringify(plainRules.filter((rule) => !isMedicaidAndChip(rule) && !isSnapWorksheet(rule) && !isWicAndLiheap(rule)).map(forBrowser))}\n`;
const snapWorksheetText = `${JSON.stringify(plainRules.filter(isSnapWorksheet).map(forBrowser))}\n`;
const medicaidAndChipText = `${JSON.stringify(plainRules.filter(isMedicaidAndChip).map(forBrowser))}\n`;
const wicAndLiheapText = `${JSON.stringify(plainRules.filter(isWicAndLiheap).map(forBrowser))}\n`;
// The engine is copied byte for byte: the site never keeps its own copy of the evaluator.
const ENGINE_FILES = ['run-rule.js', 'run-rule.d.ts'];
const engine = Object.fromEntries(ENGINE_FILES.map((name) => [name, fs.readFileSync(path.join(clone, 'engine', name))]));
const examplesText = `${JSON.stringify(Object.fromEntries(plainRules.filter((rule) => rule.tests?.length).map((rule) => [rule.id, rule.tests])), null, 1)}\n`;
/** A list in words: a, b and c. */
const inWords = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const commit = headCommit();
const heads = pullRequestHeads(commit);
const release = {
  repository: 'Nash0984/benefit-and-tax-rules',
  commit,
  ...(heads ? {
    pullRequestHeads: heads,
    note: `The commit is a merge made in the local clone and is not on GitHub: it joins the heads of ${inWords(heads.map((head) => head.branch ?? head.commit))}, open pull requests not yet on main. Copy again from main once they merge.`,
  } : {}),
  roots: ROOTS,
  rules: ids.length,
  rulesJsonSha256: sha256(rulesText),
  snapWorksheetRulesJsonSha256: sha256(snapWorksheetText),
  medicaidAndChipRulesJsonSha256: sha256(medicaidAndChipText),
  wicAndLiheapRulesJsonSha256: sha256(wicAndLiheapText),
  engineSha256: Object.fromEntries(ENGINE_FILES.map((name) => [`engine/${name}`, sha256(engine[name])])),
  workedExamplesJsonSha256: sha256(examplesText),
  sourceFiles: Object.fromEntries(ids.map((id) => [byId.get(id).file, byId.get(id).hash])),
};
fs.mkdirSync(target, { recursive: true });
fs.writeFileSync(path.join(target, 'rules.json'), rulesText);
fs.writeFileSync(path.join(target, 'snap-worksheet-rules.json'), snapWorksheetText);
fs.writeFileSync(path.join(target, 'medicaid-and-chip-rules.json'), medicaidAndChipText);
fs.writeFileSync(path.join(target, 'wic-and-liheap-rules.json'), wicAndLiheapText);
for (const name of ENGINE_FILES) fs.writeFileSync(path.join(target, name), engine[name]);
fs.writeFileSync(path.join(target, 'worked-examples.json'), examplesText);
fs.writeFileSync(path.join(target, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
console.log(`Copied ${ids.length} rules and the engine from ${release.commit}${heads ? ` (${heads.map((head) => head.branch ?? head.commit).join(' + ')})` : ''}.`);
