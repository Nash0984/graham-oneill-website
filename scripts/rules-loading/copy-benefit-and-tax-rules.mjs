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
// own worked examples, which only the tests read), run-rule.js and run-rule.d.ts (the engine, byte for byte) and release.json (the repository, its commit and
// branch on GitHub, the open pull request heads and local merge when the clone joins them, and the SHA-256 of each source file). The site's no accents and no typographic marks
// rule applies here too, so marks in titles, statements and citations become plain ASCII. Do not edit the
// copied files by hand. rule-book.js, beside them, is the site's own file: it builds the site's rule book from them.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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
// coverage group test (they read the dependent child and caretaker relative definitions), the 5 point disregard, and
// Minnesota's standard for young adults 19 and 20, which its income standards record lacks (the group rule's notes).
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
  'medicaid.mn.income-limit-percent.young-adults-19-to-20',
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
/** Runs git in the clone and returns its output, trimmed. */
const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' }).trim();
const byCodeUnit = (a, b) => (a < b ? -1 : Number(a > b));
/**
 * What the clone has checked out, as release.json records it. Either the commit is a branch's tip on GitHub (origin),
 * or it is a merge made in the clone of main's tip on GitHub and the heads of open pull request branches, each on
 * GitHub, so the site can use rules that wait on those pull requests. Then release.json names main's commit, each
 * head and the local merge, and says to copy again from main once the pull requests merge. Any other commit that is
 * not on GitHub is refused, so release.json only ever names commits anyone can open.
 */
function checkedOut() {
  const commit = git('rev-parse', 'HEAD');
  const tips = new Map();
  for (const line of git('for-each-ref', '--format=%(objectname) %(refname:strip=3)', 'refs/remotes/origin').split('\n')) {
    const [tip, branch] = line.split(' ');
    if (branch && branch !== 'HEAD') tips.set(tip, [...(tips.get(tip) ?? []), branch].sort(byCodeUnit));
  }
  const mainTip = git('rev-parse', 'refs/remotes/origin/main');
  const own = tips.get(commit);
  if (own) return { commit, branch: own.includes('main') ? 'main' : own[0] };
  const isAncestor = (a, b) => { try { git('merge-base', '--is-ancestor', a, b); return true; } catch { return false; } };
  if (!isAncestor(mainTip, commit)) throw new Error(`The clone's ${commit} does not contain origin/main (${mainTip}): fetch and merge main first.`);
  /** The pull request heads a local merge joins: each parent is a branch tip on GitHub or another local merge. */
  const heads = (local) => {
    const parents = git('rev-list', '--parents', '-n', '1', local).split(' ').slice(1);
    if (parents.length < 2) throw new Error(`${local} is not on GitHub and is not a merge: push it, fetch, and copy again.`);
    return parents.flatMap((parent) => {
      if (parent === mainTip || isAncestor(parent, mainTip)) return [];
      const branches = (tips.get(parent) ?? []).filter((name) => name !== 'main');
      return branches.length ? [{ branch: branches[0], commit: parent }] : heads(parent);
    });
  };
  const pullRequestHeads = [...new Map(heads(commit).map((head) => [head.commit, head])).values()].sort((a, b) => byCodeUnit(a.branch, b.branch));
  return { commit: mainTip, branch: 'main', pullRequestHeads, localMerge: commit };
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
const { branch, commit, pullRequestHeads, localMerge } = checkedOut();
/** A list in words: a, b and c. */
const inWords = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const short = (sha) => sha.slice(0, 7);
let note;
if (localMerge) {
  note = `The rules are main at ${short(commit)} with the heads of ${inWords(pullRequestHeads.map((head) => `${head.branch} (${short(head.commit)})`))} merged in the local clone as ${short(localMerge)}, which is not on GitHub. Those pull requests are not on main yet: copy again from main once they merge.`;
} else if (branch !== 'main') {
  note = `The commit is the head of ${branch}, an open pull request branch not yet on main. Copy again from main once it merges.`;
}
const release = {
  repository: 'Nash0984/benefit-and-tax-rules',
  commit,
  branch,
  ...(localMerge ? { pullRequestHeads, localMerge } : {}),
  ...(note ? { note } : {}),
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
console.log(`Copied ${ids.length} rules and the engine from ${branch} at ${commit}${localMerge ? ` with ${pullRequestHeads.map((head) => head.branch).join(' + ')} (local merge ${localMerge})` : ''}.`);
