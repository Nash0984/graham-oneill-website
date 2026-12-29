// What the screening needs of the shared rules, and how they become the files its screens read. The build-time loader
// (scripts/rules-loading/copy-benefit-and-tax-rules.mjs) and the browser's loader (rule-files.js) both use this file, so
// a pack fetched at run time and the bundled copy turn into the same seven lists, byte for byte.
//
// The roots: each screen's rules. A pack is every rule the roots read, with every rule whose id starts with a prefix.
// The SNAP worksheet lines (FNS-380 lines 1 to 34), the eligibility tests and the other SNAP rules the SNAP screen reads.
export const SNAP_WORKSHEET_ROOTS = [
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
  // The federal asset limits (7 CFR 273.8(b)), without and with an elderly or disabled member.
  'snap.param.resource-limit', 'snap.param.resource-limit-ed',
];
// Each SNAP agency's own gross income and asset limits under broad-based categorical eligibility (7 CFR 273.2(j)(2)).
export const SNAP_LIMIT_PREFIXES = ['snap.categorical-eligibility-limits.'];
// The WIC and LIHEAP rules the benefits checks read: WIC category, family size, income guideline and income test, and
// the LIHEAP published-figures check, federal limits, 110 percent floor and categorical eligibility.
export const WIC_AND_LIHEAP_ROOTS = [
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
// coverage group test (they read the dependent child and caretaker relative definitions), the 5 point disregard,
// and Minnesota's standard for young adults 19 and 20, which its income standards record lacks (the group rule's notes).
export const MEDICAID_AND_CHIP_GROUP_ROOTS = [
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
  // California's CHIP limit for a child, by age, county and whether the parent had the Medi-Cal Access Program.
  'workbook.chip-income-limit.fpl-pct.ca',
];
// The Basic Health Program of each jurisdiction whose income standards record does not hold its percent: DC and Oregon.
export const BASIC_HEALTH_PROGRAM_PREFIX = 'basic-health-program.standards.';
// Each jurisdiction's programs for a pregnant person whose income is over the Medicaid limit, or whom Medicaid leaves out for immigration status.
export const PREGNANCY_COVERAGE_PREFIX = 'pregnancy.coverage-beyond-medicaid.';
// The school meals and Summer EBT rules the benefits checks read: each child's free, reduced price or full price
// result (7 CFR 245.6(c)), categorical eligibility and direct certification (7 CFR 245.2 and 245.6(b)), and Summer EBT
// eligibility, streamlined certification, the agency's plan and the benefit per child (7 CFR 292).
export const SCHOOL_MEALS_AND_SUMMER_EBT_ROOTS = [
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
// The TANF screening rules: Pennsylvania's county-level screening tests and maximum grant, the federal minor-child and
// lifetime-limit baseline rules, and each other jurisdiction's own income test, where the rules repository has read the
// test in the jurisdiction's law or agency manual and holds every figure it needs. tanf.js says how each one is run. A rule
// id can still name an old percent (fr-ok-tanf-income-17fpl); its title and its test are the corrected ones.
export const TANF_ROOTS = [
  'tanf.screen.published',
  'tanf.screen.income-under-limit',
  'tanf.screen.maximum-grant',
  'fr-fed-tanf-lifetime-limit',
  'ontology.tanf-minor-child-requirement',
  'fr-al-tanf-income-20fpl',
  'fr-az-tanf-income-46fpl',
  'fr-az-tanf-income-gross',
  'fr-ca-tanf-income-gross',
  'fr-ct-tanf-income-30fpl',
  'fr-de-tanf-income-gross',
  'fr-fl-tanf-income-gross',
  'fr-ga-tanf-income-gross',
  'fr-hi-tanf-income-gross',
  'fr-ia-tanf-income-21fpl',
  'fr-id-tanf-income-gross',
  'fr-il-tanf-income-gross',
  'fr-in-tanf-income-gross',
  'fr-ks-tanf-income-38fpl',
  'fr-ky-tanf-income-56fpl',
  'fr-la-tanf-income-15fpl',
  'ontology.md-tanf-tca-income',
  'fr-nj-tanf-income-gross',
  'ontology.nm-tanf-income',
  'fr-nv-tanf-income-37fpl',
  'fr-oh-tanf-income-gross',
  'fr-ok-tanf-income-17fpl',
  'fr-or-tanf-income-60fpl',
  'fr-sc-tanf-income-28fpl',
  'fr-tn-tanf-income-17fpl',
  'fr-wa-tanf-income-gross',
  'fr-wi-tanf-income-115fpl',
  'fr-wv-tanf-income-35fpl',
  'workbook.tanf-need-standard.1.monthly.ca',
  'workbook.tanf-need-standard.2.monthly.ca',
  'workbook.tanf-need-standard.3.monthly.ca',
  'workbook.tanf-need-standard.4.monthly.ca',
  'workbook.tanf-need-standard.5.monthly.ca',
  'workbook.tanf-need-standard.6.monthly.ca',
  'workbook.tanf-need-standard.7.monthly.ca',
  'workbook.tanf-need-standard.8.monthly.ca',
];
// The other 23 jurisdictions' income tests for a new applicant, one rule each, with the deductions the agency takes off
// earnings worked in the rule. tanf.js tests every rule with this prefix, so the pin decides which jurisdictions have one.
export const TANF_INCOME_TEST_PREFIX = 'tanf.screen.income-under-limit.';
// What those tests leave out, for a family that has the cost: the most each agency takes off pay for child care, Maine's special
// housing need and New York's allowance for a family that pays for its own heat.
export const TANF_LEFT_OUT_PREFIXES = ['tanf.child-care-deduction.', 'tanf.special-housing-need.', 'tanf.fuel-for-heating-allowance.'];
// The largest TANF grant by family size, for every jurisdiction the rules repository holds one for.
export const TANF_PARAMETER_PREFIXES = ['workbook.snap-tanf-config.tanf-max-benefit.'];
// The State earned income credit on the tax year 2026 State return, from the federal credit.
export const STATE_EITC_ROOTS = ['state-eitc.published', 'state-eitc.credit-amount'];
export const ROOTS = [
  'federal.income-tax.standard-deduction',
  'federal.income-tax.taxable-income',
  'federal.income-tax.regular-tax',
  'federal.ctc.credit-before-tax-limit',
  'federal.ctc.credit-used-against-tax',
  'federal.ctc.additional-child-tax-credit',
  'federal.eitc.credit-amount',
  // The part of the credits over the income tax owed, and how much of it the IRS leaves out (26 CFR 1.24-3 and 1.32-4).
  'federal.refundable-credits.refunded-portion',
  'federal.refundable-credits.refunded-portion-not-paid',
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
// Every jurisdiction's Medicaid and CHIP income standards, SNAP income and asset limits, TANF income test and largest TANF grants: the screening picks
// the records for the place the household lives.
export const ROOT_PREFIXES = ['medicaid.magi-income-standards.', ...SNAP_LIMIT_PREFIXES, TANF_INCOME_TEST_PREFIX, ...TANF_LEFT_OUT_PREFIXES, BASIC_HEALTH_PROGRAM_PREFIX, PREGNANCY_COVERAGE_PREFIX, ...TANF_PARAMETER_PREFIXES];

// The typographic marks the rules use, each with its plain ASCII form, written as escapes so this file stays ASCII.
const MARKS = new Map([
  ['\u2018', "'"], ['\u2019', "'"], ['\u201c', '"'], ['\u201d', '"'], ['\u2013', '-'], ['\u2014', '-'], ['\u2212', '-'], ['\u2010', '-'], ['\u2011', '-'],
  ['\u2026', '...'], ['\u00a0', ' '], ['\u00b7', '-'], ['\u2022', '-'], ['\u00d7', 'x'], ['\u2032', "'"], ['\u2033', '"'],
]);
/** Text in plain ASCII: accents dropped, marks replaced, the section sign written out. */
export function plain(text) {
  let out = text.normalize('NFKD').replace(/[\u0300-\u036f]/gu, '');
  for (const [mark, ascii] of MARKS) out = out.split(mark).join(ascii);
  out = out.replace(/(CFR|U\.S\.C\.)\s*\u00a7+\s*/gu, '$1 ').replace(/\u00a7\u00a7\s*/gu, 'sections ').replace(/\u00a7\s*/gu, 'section ');
  const left = out.match(/[^\x00-\x7f]/u);
  if (left) throw new Error(`No plain ASCII form for U+${left[0].codePointAt(0).toString(16)} in: ${text}`);
  return out;
}
export function toAscii(node) {
  if (Array.isArray(node)) return node.map(toAscii);
  if (typeof node === 'string') return plain(node);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, toAscii(value)]));
}

const pick = (object, keys) => Object.fromEntries(keys.filter((key) => key in object).map((key) => [key, object[key]]));
export const forBrowser = (rule) => ({
  ...pick(rule, ['id', 'title', 'statement', 'jurisdiction', 'program', 'kind', 'unit', 'period']),
  versions: rule.versions.map((version) => ({
    ...pick(version, ['effective', 'status', 'value', 'logic']),
    legal_basis: (version.legal_basis ?? []).map((basis) => pick(basis, ['citation', 'url', 'locator'])),
  })),
});
const byCodeUnit = (a, b) => (a < b ? -1 : Number(a > b));

/** Every rule the given roots read in `byId` (a Map of rules), the roots included. */
export function reachedFrom(roots, byId) {
  const reached = new Set();
  const queue = [...roots];
  while (queue.length) {
    const id = queue.shift();
    if (reached.has(id)) continue;
    if (!byId.has(id)) throw new Error(`The rules have no rule ${id}.`);
    reached.add(id);
    const found = new Set();
    for (const version of byId.get(id).versions) references(version.logic, found);
    queue.push(...found);
  }
  return reached;
}

/** The keys that name another rule in a rule's formal form, as rulesRead in the rules repository's build-release.js follows them. */
const REFERENCE_KEYS = new Set(['ref', 'table', 'addl', 'schedule']);
function references(node, out) {
  if (Array.isArray(node)) node.forEach((item) => references(item, out));
  else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (REFERENCE_KEYS.has(key) && typeof value === 'string') out.add(value);
      else references(value, out);
    }
  }
}

// The Medicaid and CHIP income rules and every jurisdiction's standards go in a file of their own, which the results
// screen loads only when it shows Medicaid and CHIP, so the rest of the results stays small.
const MEDICAID_AND_CHIP_PREFIXES = ['medicaid.magi-income-standards.', BASIC_HEALTH_PROGRAM_PREFIX, PREGNANCY_COVERAGE_PREFIX, ...MEDICAID_AND_CHIP_GROUP_ROOTS, 'fpl.annual.', 'medicaid.magi.family-size', 'medicaid.magi.poverty-guideline-for-family-size', 'medicaid.magi-income-at-or-under-standard'];
// The WIC and LIHEAP rules go in a file of their own too.
const WIC_AND_LIHEAP_PREFIXES = ['wic.', 'liheap.'];
// The school meals and Summer EBT, TANF and State earned income credit rules each go in a file of their own too.
export const OWN_FILES = [
  { name: 'schoolMealsAndSummerEbt', file: 'school-meals-and-summer-ebt-rules.json', key: 'schoolMealsAndSummerEbtRulesJsonSha256', prefixes: ['free-and-reduced-price-meals.', 'summer-ebt.'] },
  { name: 'tanf', file: 'tanf-rules.json', key: 'tanfRulesJsonSha256', prefixes: ['tanf.', 'workbook.tanf-need-standard.', ...TANF_PARAMETER_PREFIXES, ...TANF_ROOTS] },
  { name: 'stateEitc', file: 'state-eitc-rules.json', key: 'stateEitcRulesJsonSha256', prefixes: ['state-eitc.'] },
];
/** The seven rule files: each one's name in the result, its file name and its key in release.json. */
export const RULE_FILES = [
  { name: 'rules', file: 'rules.json', key: 'rulesJsonSha256' },
  { name: 'snapWorksheet', file: 'snap-worksheet-rules.json', key: 'snapWorksheetRulesJsonSha256' },
  { name: 'medicaidAndChip', file: 'medicaid-and-chip-rules.json', key: 'medicaidAndChipRulesJsonSha256' },
  { name: 'wicAndLiheap', file: 'wic-and-liheap-rules.json', key: 'wicAndLiheapRulesJsonSha256' },
  ...OWN_FILES,
];

/**
 * Splits the pack's rules (whole records or running views, in any order) into the seven files' lists, each rule in
 * plain ASCII with only what the browser needs, in id order. Every rule the roots read must be among them.
 */
export function splitRuleFiles(records) {
  const byId = new Map(records.map((rule) => [rule.id, rule]));
  // A record whose every version is retired or a draft decides nothing, so it stays in the rules repository.
  const decides = (id) => byId.get(id).versions.some((version) => version.status === 'active');
  const prefixRoots = [...byId.keys()].filter((id) => ROOT_PREFIXES.some((prefix) => id.startsWith(prefix)) && decides(id)).sort(byCodeUnit);
  const wanted = reachedFrom([...ROOTS, ...prefixRoots], byId);
  // Only what the browser gets, and the tests the build runs, must have a plain form: a quote from a source stays in the rules repository.
  const plainRules = Array.from(wanted).toSorted(byCodeUnit).map((id) => byId.get(id)).map((rule) => toAscii({ ...forBrowser(rule), ...pick(rule, ['tests']) }));
  const isMedicaidAndChip = (rule) => MEDICAID_AND_CHIP_PREFIXES.some((prefix) => rule.id.startsWith(prefix));
  const isWicAndLiheap = (rule) => WIC_AND_LIHEAP_PREFIXES.some((prefix) => rule.id.startsWith(prefix));
  const inOwnFile = (rule) => OWN_FILES.some((own) => own.prefixes.some((prefix) => rule.id.startsWith(prefix)));
  // The SNAP worksheet rules go in a file of their own too, which the build puts in its own chunk. A rule another root
  // also reads stays in rules.json.
  const isSnapLimit = (id) => SNAP_LIMIT_PREFIXES.some((prefix) => id.startsWith(prefix));
  const readByOthers = reachedFrom([...ROOTS.filter((root) => !SNAP_WORKSHEET_ROOTS.includes(root)), ...prefixRoots.filter((id) => !isSnapLimit(id))], byId);
  const snapOnly = new Set([...reachedFrom([...SNAP_WORKSHEET_ROOTS, ...prefixRoots.filter(isSnapLimit)], byId)].filter((id) => !readByOthers.has(id)));
  const isSnapWorksheet = (rule) => snapOnly.has(rule.id);
  const lists = {
    rules: plainRules.filter((rule) => !isMedicaidAndChip(rule) && !isSnapWorksheet(rule) && !isWicAndLiheap(rule) && !inOwnFile(rule)),
    snapWorksheet: plainRules.filter(isSnapWorksheet),
    medicaidAndChip: plainRules.filter(isMedicaidAndChip),
    wicAndLiheap: plainRules.filter(isWicAndLiheap),
    ...Object.fromEntries(OWN_FILES.map((own) => [own.name, plainRules.filter((rule) => own.prefixes.some((prefix) => rule.id.startsWith(prefix)))])),
  };
  return { ids: plainRules.map((rule) => rule.id), plainRules, files: Object.fromEntries(Object.entries(lists).map(([name, list]) => [name, list.map(forBrowser)])) };
}
