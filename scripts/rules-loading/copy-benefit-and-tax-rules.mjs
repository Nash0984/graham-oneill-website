// Copies the rules the tax credits and benefits screening reads from a local clone of
// Nash0984/benefit-and-tax-rules into artifacts/personal-portfolio/src/tools/benefit-and-tax-rules, with every rule they refer to,
// and the rules repository's own engine (rule-engine/rule-book.js and rule-engine/rule-book.d.ts) unchanged in a
// rule-engine folder beside them, the same path it has in the rules repository.
//
//   node scripts/rules-loading/copy-benefit-and-tax-rules.mjs   (from the repository root)
//
// The rules clone must sit beside this repository's clone, in a folder named benefit-and-tax-rules, with the
// commit to copy checked out. A fixed place, not a path typed on the command line, keeps every file this
// script reads and writes inside the two clones.
//
// It writes rules.json, snap-worksheet-rules.json, medicaid-and-chip-rules.json, wic-and-liheap-rules.json,
// school-meals-and-summer-ebt-rules.json, tanf-rules.json and state-eitc-rules.json (what the browser needs of each rule, in id order: its id, title, statement, and each
// version's dates, status, value or logic, the citation and link of each source and the evidence tier; the
// quotes stay in the rules repo, behind each link and the source file hashes below), worked-examples.json (each rule's
// own worked examples, which only the tests read), rule-engine/rule-book.js and rule-engine/rule-book.d.ts (the engine, byte for byte) and release.json (the repository, its commit and
// branch on GitHub whose tip it is, and the SHA-256 of each source file). The site's no accents and no typographic marks
// rule applies here too, so marks in titles, statements and citations become plain ASCII. Do not edit the
// copied files by hand. rule-book.js, beside the rule-engine folder, is the site's own file: it builds the site's rule book from them.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The SNAP worksheet lines (FNS-380 lines 1 to 34), the eligibility tests and the other SNAP rules the SNAP screen reads.
const SNAP_WORKSHEET_ROOTS = [
  'snap.l1', 'snap.l9', 'snap.l10', 'snap.l11', 'snap.l12', 'snap.l13', 'snap.l14', 'snap.l15', 'snap.l17', 'snap.l19',
  'snap.l21', 'snap.l22', 'snap.l23', 'snap.l24', 'snap.l25', 'snap.l26', 'snap.l27', 'snap.l29', 'snap.l30', 'snap.l31',
  'snap.l32', 'snap.l33', 'snap.l34', 'snap.gross-fail', 'snap.net-fail', 'snap.eligible', 'snap.allotment', 'snap.ineligible-reason',
  // Expedited service within 7 days (7 CFR 273.2(i)), with the new-source figures of a destitute migrant or seasonal
  // farmworker household that the intake's question explains (7 CFR 273.10(e)(3)); the medical deduction for an elderly
  // or disabled member and the age that makes a member elderly (7 CFR 273.9(d)(3)); and the jurisdiction's standard
  // utility allowance (7 CFR 273.9(d)(6)(iii)).
  'snap.exp.entitled', 'snap.exp.issue-days', 'snap.msfw.new-source-income-threshold-cents', 'snap.msfw.new-source-days-after-application',
  'snap.elig.elderly-age', 'snap.medical-deduction', 'snap.standard-medical-deduction-applies',
  'snap.standard-utility-allowance', 'snap.standard-utility-allowance.published',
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
// The school meals and Summer EBT rules the benefits checks read: each child's free, reduced price or full price
// result (7 CFR 245.6(c)), categorical eligibility and direct certification (7 CFR 245.2 and 245.6(b)), and Summer EBT
// eligibility, streamlined certification, the agency's plan and the benefit per child (7 CFR 292).
const SCHOOL_MEALS_AND_SUMMER_EBT_ROOTS = [
  'free-and-reduced-price-meals.eligibility',
  'free-and-reduced-price-meals.categorically-eligible',
  'free-and-reduced-price-meals.direct-certification',
  'free-and-reduced-price-meals.free-meals-income-eligibility-guideline-for-household-size.monthly',
  'free-and-reduced-price-meals.reduced-price-meals-income-eligibility-guideline-for-household-size.monthly',
  'summer-ebt.eligible-child',
  'summer-ebt.streamlined-certification',
  'summer-ebt.jurisdiction-takes-part',
  'summer-ebt.summer-benefit-per-child',
];
// The TANF screening rules: whether the rules hold the jurisdiction's figures, the income test and the maximum grant.
// Only Pennsylvania is held, by county.
const TANF_ROOTS = ['tanf.screen.published', 'tanf.screen.income-under-limit', 'tanf.screen.maximum-grant'];
// The State earned income credit on the tax year 2026 State return, from the federal credit.
const STATE_EITC_ROOTS = ['state-eitc.published', 'state-eitc.credit-amount'];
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
  ...SCHOOL_MEALS_AND_SUMMER_EBT_ROOTS,
  ...TANF_ROOTS,
  ...STATE_EITC_ROOTS,
  ...SNAP_WORKSHEET_ROOTS,
];
// Every jurisdiction's Medicaid and CHIP income standards: the screening picks the record for the place the household lives.
const ROOT_PREFIXES = ['medicaid.magi-income-standards.'];

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '..', '..', 'artifacts', 'personal-portfolio', 'src', 'tools', 'benefit-and-tax-rules');
const clone = path.resolve(here, '..', '..', '..', 'benefit-and-tax-rules');
if (!fs.existsSync(path.join(clone, 'rules'))) throw new Error(`Clone Nash0984/benefit-and-tax-rules to ${clone} first.`);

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
  ['‘', "'"], ['’', "'"], ['“', '"'], ['”', '"'], ['–', '-'], ['—', '-'], ['−', '-'], ['\u2010', '-'], ['\u2011', '-'],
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
// The school meals and Summer EBT, TANF and State earned income credit rules each go in a file of their own too, which
// loads only with its own part of the results.
const OWN_FILES = [
  { file: 'school-meals-and-summer-ebt-rules.json', key: 'schoolMealsAndSummerEbtRulesJsonSha256', prefixes: ['free-and-reduced-price-meals.', 'summer-ebt.'] },
  { file: 'tanf-rules.json', key: 'tanfRulesJsonSha256', prefixes: ['tanf.'] },
  { file: 'state-eitc-rules.json', key: 'stateEitcRulesJsonSha256', prefixes: ['state-eitc.'] },
];
const inOwnFile = (rule) => OWN_FILES.some((own) => own.prefixes.some((prefix) => rule.id.startsWith(prefix)));
const ownTexts = OWN_FILES.map((own) => ({ ...own, text: `${JSON.stringify(plainRules.filter((rule) => own.prefixes.some((prefix) => rule.id.startsWith(prefix))).map(forBrowser))}\n` }));
// The SNAP worksheet rules go in a file of their own too, which the build puts in its own chunk, so the results
// screen's code stays under Vite's 500 kB chunk warning. A rule another root also reads stays in rules.json.
const readByOthers = reachedFrom([...ROOTS.filter((root) => !SNAP_WORKSHEET_ROOTS.includes(root)), ...prefixRoots]);
const snapOnly = new Set([...reachedFrom(SNAP_WORKSHEET_ROOTS)].filter((id) => !readByOthers.has(id)));
const isSnapWorksheet = (rule) => snapOnly.has(rule.id);
const rulesText = `${JSON.stringify(plainRules.filter((rule) => !isMedicaidAndChip(rule) && !isSnapWorksheet(rule) && !isWicAndLiheap(rule) && !inOwnFile(rule)).map(forBrowser))}\n`;
const snapWorksheetText = `${JSON.stringify(plainRules.filter(isSnapWorksheet).map(forBrowser))}\n`;
const medicaidAndChipText = `${JSON.stringify(plainRules.filter(isMedicaidAndChip).map(forBrowser))}\n`;
const wicAndLiheapText = `${JSON.stringify(plainRules.filter(isWicAndLiheap).map(forBrowser))}\n`;
// The engine is copied byte for byte: the site never keeps its own copy of the evaluator.
// It keeps the path it has in the rules repository, rule-engine/, so its name never meets the site's own rule-book.js.
const ENGINE_FILES = ['rule-engine/rule-book.js', 'rule-engine/rule-book.d.ts'];
const engine = Object.fromEntries(ENGINE_FILES.map((name) => [name, fs.readFileSync(path.join(clone, name))]));
const examplesText = `${JSON.stringify(Object.fromEntries(plainRules.filter((rule) => rule.tests?.length).map((rule) => [rule.id, rule.tests])), null, 1)}\n`;
const { branch, commit } = checkedOut();
const note = branch === 'main' ? null : `The commit is the head of ${branch}, an open pull request branch not yet on main. Copy again from main once it merges.`;
const release = {
  repository: 'Nash0984/benefit-and-tax-rules',
  commit,
  branch,
  ...(note ? { note } : {}),
  roots: ROOTS,
  rules: ids.length,
  rulesJsonSha256: sha256(rulesText),
  snapWorksheetRulesJsonSha256: sha256(snapWorksheetText),
  medicaidAndChipRulesJsonSha256: sha256(medicaidAndChipText),
  wicAndLiheapRulesJsonSha256: sha256(wicAndLiheapText),
  ...Object.fromEntries(ownTexts.map((own) => [own.key, sha256(own.text)])),
  engineSha256: Object.fromEntries(ENGINE_FILES.map((name) => [name, sha256(engine[name])])),
  workedExamplesJsonSha256: sha256(examplesText),
  sourceFiles: Object.fromEntries(ids.map((id) => [byId.get(id).file, byId.get(id).hash])),
};
fs.mkdirSync(target, { recursive: true });
fs.writeFileSync(path.join(target, 'rules.json'), rulesText);
fs.writeFileSync(path.join(target, 'snap-worksheet-rules.json'), snapWorksheetText);
fs.writeFileSync(path.join(target, 'medicaid-and-chip-rules.json'), medicaidAndChipText);
fs.writeFileSync(path.join(target, 'wic-and-liheap-rules.json'), wicAndLiheapText);
for (const own of ownTexts) fs.writeFileSync(path.join(target, own.file), own.text);
fs.mkdirSync(path.join(target, 'rule-engine'), { recursive: true });
for (const name of ENGINE_FILES) fs.writeFileSync(path.join(target, name), engine[name]);
fs.writeFileSync(path.join(target, 'worked-examples.json'), examplesText);
fs.writeFileSync(path.join(target, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
console.log(`Copied ${ids.length} rules and the engine from ${branch} at ${commit}.`);
