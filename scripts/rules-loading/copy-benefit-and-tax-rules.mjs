// Copies the rules the tax credits and benefits screening reads from a local clone of
// Nash0984/benefit-and-tax-rules into artifacts/personal-portfolio/src/tools/benefit-and-tax-rules, with every rule they refer to.
//
//   node scripts/rules-loading/copy-benefit-and-tax-rules.mjs   (from the repository root)
//
// The rules clone must sit beside this repository's clone, in a folder named benefit-and-tax-rules, with the
// commit to copy checked out. A fixed place, not a path typed on the command line, keeps every file this
// script reads and writes inside the two clones.
//
// It writes rules.json, snap-worksheet-rules.json and medicaid-and-chip-rules.json (what the browser needs of each rule, in id order: its id, title, statement, and each
// version's dates, status, value or logic, the citation and link of each source and the evidence tier; the
// quotes stay in the rules repo, behind each link and the source file hashes below), worked-examples.json (each rule's
// own worked examples, which only the tests read) and release.json (the repository, its commit, and the SHA-256
// of each source file as it is in that commit). The site's no accents and no typographic marks
// rule applies here too, so marks in titles, statements and citations become plain ASCII. Do not edit the
// copied files by hand.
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
const MEDICAID_AND_CHIP_PREFIXES = [...ROOT_PREFIXES, 'fpl.annual.', 'medicaid.magi.family-size', 'medicaid.magi.poverty-guideline-for-family-size', 'medicaid.magi-income-at-or-under-standard'];
const isMedicaidAndChip = (rule) => MEDICAID_AND_CHIP_PREFIXES.some((prefix) => rule.id.startsWith(prefix));
// The SNAP worksheet rules go in a file of their own too, which the build puts in its own chunk, so the results
// screen's code stays under Vite's 500 kB chunk warning. A rule another root also reads stays in rules.json.
const readByOthers = reachedFrom([...ROOTS.filter((root) => !SNAP_WORKSHEET_ROOTS.includes(root)), ...prefixRoots]);
const snapOnly = new Set([...reachedFrom(SNAP_WORKSHEET_ROOTS)].filter((id) => !readByOthers.has(id)));
const isSnapWorksheet = (rule) => snapOnly.has(rule.id);
const rulesText = `${JSON.stringify(plainRules.filter((rule) => !isMedicaidAndChip(rule) && !isSnapWorksheet(rule)).map(forBrowser))}\n`;
const snapWorksheetText = `${JSON.stringify(plainRules.filter(isSnapWorksheet).map(forBrowser))}\n`;
const medicaidAndChipText = `${JSON.stringify(plainRules.filter(isMedicaidAndChip).map(forBrowser))}\n`;
const examplesText = `${JSON.stringify(Object.fromEntries(plainRules.filter((rule) => rule.tests?.length).map((rule) => [rule.id, rule.tests])), null, 1)}\n`;
const release = {
  repository: 'Nash0984/benefit-and-tax-rules',
  commit: headCommit(),
  roots: ROOTS,
  rules: ids.length,
  rulesJsonSha256: sha256(rulesText),
  snapWorksheetRulesJsonSha256: sha256(snapWorksheetText),
  medicaidAndChipRulesJsonSha256: sha256(medicaidAndChipText),
  workedExamplesJsonSha256: sha256(examplesText),
  sourceFiles: Object.fromEntries(ids.map((id) => [byId.get(id).file, byId.get(id).hash])),
};
fs.mkdirSync(target, { recursive: true });
fs.writeFileSync(path.join(target, 'rules.json'), rulesText);
fs.writeFileSync(path.join(target, 'snap-worksheet-rules.json'), snapWorksheetText);
fs.writeFileSync(path.join(target, 'medicaid-and-chip-rules.json'), medicaidAndChipText);
fs.writeFileSync(path.join(target, 'worked-examples.json'), examplesText);
fs.writeFileSync(path.join(target, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
console.log(`Copied ${ids.length} rules from ${release.commit}.`);
