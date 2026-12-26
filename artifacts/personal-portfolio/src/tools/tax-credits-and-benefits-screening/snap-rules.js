// The SNAP rules the screening reads besides the FNS-380 worksheet lines: the age that makes a member elderly, the
// medical deduction for an elderly or disabled member (7 CFR 273.9(d)(3)), the jurisdiction's standard utility
// allowance (7 CFR 273.9(d)(6)(iii)) and expedited service within 7 days (7 CFR 273.2(i)). Every figure and every
// decision comes from a rule copied from Nash0984/benefit-and-tax-rules into
// ../benefit-and-tax-rules/snap-worksheet-rules.json and run by the rules repository's own engine. This file only turns
// the intake's answers into each rule's facts and reads the answers. The questions screen loads it to know which
// questions to ask; run-screening.js loads it to work the SNAP screen.
import { SNAP_WORKSHEET_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { SAMPLE_FAMILY } from './sample-family.js';
import { ALASKA, NEW_YORK } from './snap-answers.js';

/** February 2027, the month the family files: the day the SNAP rules are read for (fiscal year 2027 figures). */
export const SNAP_RULES_DAY = SAMPLE_FAMILY.screeningRulesOn;
export const SNAP_RULE_BOOK = new RuleBook(SNAP_WORKSHEET_RULES);

const value = (id, facts = {}) => SNAP_RULE_BOOK.value(id, facts, SNAP_RULES_DAY);

export { ALASKA, ALASKA_AREAS, ALASKA_UTILITY_REGIONS, NEW_YORK, NEW_YORK_AREAS, UTILITY_KINDS, isUtilityKind } from './snap-answers.js';

/** The place code the SNAP rules hold for the 48-State figures, for an intake that does not say where the household lives. */
const NO_PLACE_GIVEN = 'US';
/**
 * Where the household lives, as the worksheet rules read it (snap.benefit-area and snap.allotment-area): Alaska and Hawaii
 * have income limits, deductions and benefit amounts of their own, and Alaska's benefit amounts differ by area.
 */
export const snapPlace = ({ jurisdiction = '', alaskaArea = null }) => ({
  jurisdiction_code: jurisdiction || NO_PLACE_GIVEN,
  ...(jurisdiction === ALASKA ? { alaska_allotment_area: alaskaArea } : {}),
});
/** The set of SNAP figures that applies where the household lives (rule snap.benefit-area), such as 48-states-and-dc or hawaii. */
export const snapBenefitArea = (jurisdiction) => value('snap.benefit-area', snapPlace({ jurisdiction }));

/** The age at which a household member is elderly (rule snap.elig.elderly-age, 7 U.S.C. 2012(j)). */
export const elderlyAge = () => value('snap.elig.elderly-age');

/** The age from which Georgia's "all adult members" test counts someone here. */
const ADULT_AGE = 18;
/**
 * Whether each of `ages` is elderly or gets disability benefits: true, false, or null when it turns on who gets the benefits. The
 * intake asks whether anyone in the household gets them and not who, so a yes settles it only for someone who lives alone.
 */
function everyOne(ages, alone, disabilityBenefits, elderlyFrom) {
  if (ages.length > 0 && ages.every((age) => age >= elderlyFrom)) return true;
  if (!disabilityBenefits) return false;
  return alone ? true : null;
}

/**
 * Whether the SNAP household has an elderly or disabled member: someone at or over the elderly age, or someone who gets
 * disability benefits. The ages come from the household step; disability benefits from the income step. `everyMember` and
 * `everyAdult` say whether all of them, or all the adults, are.
 */
export function elderlyOrDisabled({ memberAges = [], disabilityBenefits = false }) {
  const age = elderlyAge();
  const elderly = memberAges.filter((memberAge) => memberAge >= age).length;
  const alone = memberAges.length === 1;
  return {
    elderlyOrDisabled: disabilityBenefits || elderly > 0, elderly, disabilityBenefits, age,
    everyMember: everyOne(memberAges, alone, disabilityBenefits, age),
    everyAdult: everyOne(memberAges.filter((memberAge) => memberAge >= ADULT_AGE), alone, disabilityBenefits, age),
  };
}

/**
 * The figures of the destitute farmworker test the intake's question explains (7 CFR 273.10(e)(3)): income from a new
 * source counts only when more than this amount arrives by this day after the application.
 */
export const farmworkerNewSource = () => ({
  incomeCents: value('snap.msfw.new-source-income-threshold-cents'),
  days: value('snap.msfw.new-source-days-after-application'),
});

/** The code the allowance rule reads for a household: New York City is a SNAP jurisdiction of its own. */
const allowanceJurisdiction = (jurisdiction, newYorkArea) => (jurisdiction === NEW_YORK && newYorkArea === 'new-york-city' ? 'NYC' : jurisdiction);

/**
 * The jurisdiction's standard utility allowance for the kind of utilities the household pays. `published` is the rule
 * snap.standard-utility-allowance.published: false means the shared rules hold no figure for that jurisdiction, kind
 * and month, so the screen cannot tell the allowance and uses the costs the household enters.
 */
export function utilityAllowance({ jurisdiction = '', newYorkArea = '', alaskaUtilityRegion = '', kind = 'none', size }) {
  if (kind === 'none') return { kind, published: false, allowanceCents: 0, facts: null };
  const facts = {
    jurisdiction_code: allowanceJurisdiction(jurisdiction, newYorkArea),
    snap_utility_allowance_kind: kind,
    hh: size,
    lives_in_nassau_or_suffolk: jurisdiction === NEW_YORK && newYorkArea === 'nassau-or-suffolk',
    // Alaska's allowances differ by region. The rule reads it for Alaska alone.
    alaska_utility_area: jurisdiction === ALASKA ? alaskaUtilityRegion ?? '' : '',
  };
  // The rule answers true or false; anything else would be a broken copy, read here as no figure held.
  const answer = value('snap.standard-utility-allowance.published', facts);
  const published = typeof answer === 'boolean' && answer;
  return { kind, published, allowanceCents: published ? value('snap.standard-utility-allowance', facts) : 0, facts };
}

/**
 * The medical deduction for an elderly or disabled member (rule snap.medical-deduction): the jurisdiction's standard
 * where snap.standard-medical-deduction-applies, and otherwise the costs over the threshold. `worksheetMedicalCents` is
 * what the FNS-380 worksheet takes as `medical`: line 15 subtracts the threshold (snap.param.medical-threshold) from
 * it, so where the standard applies the worksheet takes the standard plus the threshold, and line 15 shows the standard.
 */
export function medicalDeduction({ jurisdiction = '', elderlyOrDisabled: ed, medicalCents }) {
  const facts = { jurisdiction_code: jurisdiction, ed, medical: medicalCents };
  const deductionCents = value('snap.medical-deduction', facts);
  const standard = value('snap.standard-medical-deduction-applies', facts) === true;
  const thresholdCents = value('snap.param.medical-threshold');
  return { deductionCents, standard, thresholdCents, worksheetMedicalCents: standard ? deductionCents + thresholdCents : medicalCents };
}

/** Roman numerals of the tests in 7 CFR 273.2(i)(1), in the order rule snap.exp.entitled lists them. */
const EXPEDITED_TESTS = [
  { id: 'i', words: 'Monthly gross income under the limit, with cash and bank accounts at or under the limit' },
  { id: 'ii', words: 'A destitute migrant or seasonal farmworker household, with cash and bank accounts at or under the limit' },
  { id: 'iii', words: 'Monthly gross income plus cash and bank accounts less than rent or mortgage plus utilities' },
];

/**
 * Expedited service (rule snap.exp.entitled, 7 CFR 273.2(i)(1)): whether the household is entitled, and which of the
 * three tests passed. The rule is one "or" of the three tests; each test is read by the same engine from the rule's own
 * formal form, so a test's answer is the rule's, never the page's.
 */
export function expeditedService({ monthlyGrossIncomeCents, liquidResourcesCents, destituteFarmworker, rentOrMortgageAndUtilitiesCents }) {
  const facts = {
    'hh.monthly_gross_income': monthlyGrossIncomeCents,
    liquid_resources: liquidResourcesCents,
    'hh.migrant_or_seasonal_farmworker_destitute': destituteFarmworker,
    'hh.monthly_rent_or_mortgage_and_utilities': rentOrMortgageAndUtilitiesCents,
  };
  const entitled = value('snap.exp.entitled', facts) === true;
  const { expr } = SNAP_RULE_BOOK.versionOn('snap.exp.entitled', SNAP_RULES_DAY).logic;
  if (expr?.op !== 'or' || expr.args.length !== EXPEDITED_TESTS.length) throw new Error('snap.exp.entitled is no longer the three tests of 7 CFR 273.2(i)(1); update expeditedService.');
  const env = { facts, day: SNAP_RULES_DAY, stack: ['snap.exp.entitled'] };
  const { sources } = shownRule('snap.exp.entitled');
  const tests = EXPEDITED_TESTS.map((test, index) => ({
    ...test,
    passed: SNAP_RULE_BOOK.evaluate(expr.args[index], env) === true,
    source: sources.find((source) => source.label.startsWith(`7 CFR 273.2(i)(1)(${test.id})`)) ?? null,
  }));
  if (tests.some((test) => test.passed) !== entitled) throw new Error('The tests of snap.exp.entitled disagree with the rule.');
  return {
    entitled,
    tests,
    issueDays: value('snap.exp.issue-days'),
    grossIncomeLimitCents: value('snap.exp.gross-income-max'),
    liquidResourcesLimitCents: value('snap.exp.liquid-resources-max'),
    facts,
  };
}

/**
 * A rule as the results show it: its id, title, the day its answer took its current form and its sources with links,
 * one per link. A rule that picks a figure from another rule, such as a State's allowance, also shows that rule's
 * sources. The long eCFR read note in a citation is cut, since the link opens the paragraph. `keep`, when given, picks
 * the sources that bear on this household, such as the federal rule alone where a State's standard does not apply.
 */
export function shownRule(id, facts = {}, keep = () => true) {
  const explained = SNAP_RULE_BOOK.explain(id, SNAP_RULES_DAY);
  const picked = pickedRules(id, facts).map((ref) => SNAP_RULE_BOOK.explain(ref, SNAP_RULES_DAY));
  const seen = new Set();
  // A rule with a figure for each jurisdiction lists every jurisdiction's notice beside the federal rule. This household needs
  // the federal rule and its own agency's notice, which is either on the rule its figure comes from or in that list.
  const ownPage = AGENCY_PAGES[facts.jurisdiction_code];
  const general = facts.jurisdiction_code
    ? { ...explained, sources: explained.sources.filter((source) => isFederalRegulation(source) || (ownPage && new URL(source.url).hostname.endsWith(ownPage))) }
    : explained;
  const sources = [general, ...picked].flatMap((rule) => rule.sources)
    .map((source) => ({ label: source.label.replace(/ \(eCFR, .*\)$/u, ''), url: source.url, detail: null }))
    .filter((source) => keep(source) && !seen.has(source.url) && seen.add(source.url));
  return { rule: { id: explained.id, title: explained.title, versionFrom: explained.inForceFrom }, sources };
}

const isFederalRegulation = (source) => source.label.startsWith('7 CFR');
/** Whose page each agency notice is, for the jurisdictions whose allowance the rule holds itself, with no rule of its own. */
const AGENCY_PAGES = {
  AK: 'health.alaska.gov', CO: 'coloradosos.gov', DC: 'dhs.dc.gov', IN: 'in.gov', MI: 'michigan.gov', MN: 'state.mn.us', MO: 'mo.gov', MT: 'mt.gov',
  NC: 'ncdhhs.gov', ND: 'nd.gov', NE: 'ne.gov', NH: 'nh.gov', OR: 'oregon.gov', SD: 'sd.gov', WV: 'wv.gov',
};

/** The rules a case rule's matching case reads its figure from, such as snap.state.hcsua.ca for California. */
function pickedRules(id, facts) {
  const { logic } = SNAP_RULE_BOOK.versionOn(id, SNAP_RULES_DAY);
  if (!logic?.cases) return [];
  const env = { facts, day: SNAP_RULES_DAY, stack: [id] };
  const match = [...logic.cases].sort((a, b) => b.priority - a.priority).find((item) => SNAP_RULE_BOOK.evaluate(item.when, env) === true);
  const then = match ? match.then : logic.default;
  return then && typeof then === 'object' && typeof then.ref === 'string' ? [then.ref] : [];
}
