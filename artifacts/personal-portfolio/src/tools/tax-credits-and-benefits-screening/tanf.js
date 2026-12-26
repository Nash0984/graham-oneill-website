// Screens the family for TANF cash assistance. Each decision and figure comes from a rule copied from
// Nash0984/benefit-and-tax-rules, run by the copied engine: Pennsylvania's county-level screening tests and maximum
// grant (tanf.screen.published, tanf.screen.income-under-limit, tanf.screen.maximum-grant, 55 Pa. Code Chapter 183);
// the jurisdictions in INCOME_TESTS their own income test, whose deductions the screen brackets; and the rest their
// screening test for a new applicant, tanf.screen.income-under-limit.<code>, which works the deductions itself. The
// largest grant shows where the rules hold one. A jurisdiction with neither test would get no income answer. This file only
// builds the facts and reads the answers. The TANF rules sit in tanf-rules.json, which loads only with this file; the poverty
// guidelines sit in medicaid-and-chip-rules.json.
//
// The TANF family is the taxpayer, a spouse and each child of theirs in the home under 18, or 18 and a full-time
// student; TANF serves only a family with a minor child or a pregnant woman (42 U.S.C. 608(a)(1)). Whether the family
// got TANF in any of the 4 months before applying changes Pennsylvania's test, and the intake does not ask it, so the
// rule runs both ways. tests/tools-school-meals-summer-ebt-tanf-and-state-eitc.test.mjs checks it.
import { MEDICAID_AND_CHIP_RULES, TANF_RULES } from '../benefit-and-tax-rules/rule-files.js';
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { withPlainCitations } from './citations.js';
import { BENEFIT_RULES_DAY, CHILD_RELATIONSHIPS, OTHER_INCOME_NOT_ADDED, isTaxUnitAdult, membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';
import { PENNSYLVANIA_COUNTIES } from './pennsylvania-counties.js';
import { SNAP_RULE_BOOK, snapPlace } from './snap-rules.js';

const BOOK = new RuleBook([...MEDICAID_AND_CHIP_RULES, ...TANF_RULES]);
const MONTHS_PER_YEAR = 12;
/** A minor child: under 18, or 18 and a full-time student (45 CFR 260.30). */
const MINOR_UNDER_AGE = 18;
export const MINOR_CHILD_SOURCE = { label: '42 U.S.C. 608(a)(1)', url: 'https://uscode.house.gov/us/usc/t42/s608', detail: 'a family with a minor child or a pregnant woman' };

const explain = (id) => withPlainCitations(BOOK.explain(id, BENEFIT_RULES_DAY));
const value = (id, facts) => BOOK.value(id, facts, BENEFIT_RULES_DAY);
const line = (label, cents, id) => { const explained = explain(id); return { label, cents, sources: explained.sources, rule: { id, title: explained.title, versionFrom: explained.inForceFrom } }; };

const isMinorChild = (member) => CHILD_RELATIONSHIPS.has(member.relation) && (member.age < MINOR_UNDER_AGE || (member.age === MINOR_UNDER_AGE && member.student));

/**
 * Each other jurisdiction's TANF income test in the shared rules, read there in the jurisdiction's own law or agency
 * manual. `rules` must all pass. Two things in a test are not on the intake: the deductions the agency takes off earnings
 * before it compares them with a lower limit, and that lower limit where the shared rules do not hold it (`more`). So the
 * screen runs each test twice, once with no deductions and once with every deduction it could take (see earningsBounds).
 *   standard  the figure the test calls the payment standard is the largest grant, or `need` for the need standard
 *   more      another test follows that the shared rules hold no figure for, so passing this one is not enough
 *   gross     a new applicant gets no deduction, so the test runs on gross earnings alone (N.J.A.C. 10:90-3.8(a))
 *   perWorker the test allows one worker's deduction, and a second worker gets the same one (89 Ill. Adm. Code 112.141(a))
 *   takesOff  a cost the agency takes off before the first test, which this screen does not read, named in the answer
 *   conclusion  the rule says "if the test passes, this fact is true", so it is read with the fact set to false
 * Every other jurisdiction outside Pennsylvania has a test that works its own deductions (newApplicantTest).
 */
const INCOME_TESTS = {
  AL: { rules: ['fr-al-tanf-income-20fpl'], standard: 'grant' },
  AZ: { rules: ['fr-az-tanf-income-46fpl', 'fr-az-tanf-income-gross'], standard: 'grant' },
  CA: { rules: ['fr-ca-tanf-income-gross'], standard: 'need', more: true },
  CT: { rules: ['fr-ct-tanf-income-30fpl'] },
  DE: { rules: ['fr-de-tanf-income-gross'], standard: 'grant' },
  FL: { rules: ['fr-fl-tanf-income-gross'], standard: 'grant' },
  GA: { rules: ['fr-ga-tanf-income-gross'], more: true },
  HI: { rules: ['fr-hi-tanf-income-gross'], more: true },
  IA: { rules: ['fr-ia-tanf-income-21fpl'], more: true },
  ID: { rules: ['fr-id-tanf-income-gross'] },
  IL: { rules: ['fr-il-tanf-income-gross'], standard: 'grant', perWorker: true },
  IN: { rules: ['fr-in-tanf-income-gross'], more: true },
  KS: { rules: ['fr-ks-tanf-income-38fpl'], more: true },
  KY: { rules: ['fr-ky-tanf-income-56fpl'], more: true },
  LA: { rules: ['fr-la-tanf-income-15fpl'] },
  MD: { rules: ['ontology.md-tanf-tca-income'], standard: 'grant', conclusion: 'tanf_md_income_eligible' },
  NJ: { rules: ['fr-nj-tanf-income-gross'], gross: true },
  NM: { rules: ['ontology.nm-tanf-income'], more: true, conclusion: 'tanf_nm_income_eligible' },
  NV: { rules: ['fr-nv-tanf-income-37fpl'], more: true },
  OH: { rules: ['fr-oh-tanf-income-gross'], standard: 'grant', takesOff: 'child care the family pays for (Ohio Adm. Code 5101:1-23-20(H)(1)(b))' },
  OK: { rules: ['fr-ok-tanf-income-17fpl'], more: true },
  OR: { rules: ['fr-or-tanf-income-60fpl'] },
  SC: { rules: ['fr-sc-tanf-income-28fpl'] },
  TN: { rules: ['fr-tn-tanf-income-17fpl'] },
  WA: { rules: ['fr-wa-tanf-income-gross'] },
  WI: { rules: ['fr-wi-tanf-income-115fpl'] },
  WV: { rules: ['fr-wv-tanf-income-35fpl'], more: true },
};
/** The highest earnings a month the screen looks for a limit under. A test still passing here has no limit on gross pay. */
const SEARCH_CEILING_CENTS = 2000000;

/** The highest whole-cent amount up to the search ceiling for which `passes` is true, or null when it fails at 0. */
function highestPassing(passes) {
  if (!passes(0)) return null;
  if (passes(SEARCH_CEILING_CENTS)) return SEARCH_CEILING_CENTS;
  let low = 0; let high = SEARCH_CEILING_CENTS;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (passes(middle)) low = middle; else high = middle;
  }
  return low;
}

/**
 * The two pay levels a jurisdiction's test turns on for a family of this size with earnings only. At or under `sureCents`
 * the test passes even with no deductions. Over `mostCents` it fails even with every deduction. Between them the answer
 * rests on deductions, or on a later test, that this screen does not work out.
 */
function earningsBounds(code, size, adults, monthlyFplCents, grantCents) {
  const test = INCOME_TESTS[code];
  const standardCents = test.standard === 'need' ? value(`workbook.tanf-need-standard.${size}.monthly.${code.toLowerCase()}`, {}) : grantCents;
  const passes = (earnedCents, countableCents, workers) => test.rules.every((id) => {
    const facts = {
      gross_monthly_income: earnedCents, gross_income: earnedCents, monthlyEarnedIncome: earnedCents, tanf_monthly_gross_earned_income: earnedCents,
      tanf_monthly_unearned_income: 0, countable_income: countableCents, adjusted_income: countableCents,
      household_size: size, federal_poverty_level: monthlyFplCents, tanf_employed_members: workers,
      tanf_received_in_last_4_months: false, tanf_nonparent_relative_child_only_request: false, oregon_exit_limit_increase_applies: false,
      tanf_need_standard: standardCents ?? 0,
      // With no unearned income and every deduction taken, countable income is 0 and passes under any standard above 0.
      tanfPaymentStandard: test.standard === 'grant' ? grantCents : 1,
      ...(test.conclusion ? { [test.conclusion]: false } : {}),
    };
    return value(id, facts) === !test.conclusion;
  });
  const most = highestPassing((cents) => passes(cents, test.gross ? cents : 0, adults));
  const secondWorkerCents = test.perWorker && most !== null ? (adults - 1) * (most - standardCents) : 0;
  // Where a later test follows, only a family with no earnings is sure to pass it.
  const sureCents = test.more ? 0 : highestPassing((cents) => passes(cents, cents, 1));
  return { sureCents, mostCents: most === null || most === SEARCH_CEILING_CENTS ? null : most + secondWorkerCents };
}

const RULES_BY_ID = new Map(TANF_RULES.map((rule) => [rule.id, rule]));
/** The other jurisdictions' screening test for a new applicant, or null where the shared rules hold none. */
const newApplicantTest = (code) => {
  const id = `tanf.screen.income-under-limit.${code.toLowerCase()}`;
  return code !== 'PA' && RULES_BY_ID.has(id) ? id : null;
};
/** Every fact a TANF rule reads, through the rules it refers to. */
function factsRead(id, seen = new Set()) {
  const read = new Set();
  const walk = (node) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      if (typeof node.fact === 'string') read.add(node.fact);
      if (typeof node.ref === 'string' && !seen.has(node.ref)) { seen.add(node.ref); factsRead(node.ref, seen).forEach((fact) => read.add(fact)); }
      Object.values(node).forEach(walk);
    }
  };
  for (const version of RULES_BY_ID.get(id)?.versions ?? []) walk(version.logic);
  return read;
}

/** New York's social services districts, as its shelter allowance rule names them. */
const newYorkDistricts = () => BOOK.versionOn('tanf.shelter-allowance-maximum.ny', BENEFIT_RULES_DAY).logic.cases.map((item) => item.when.args[1]);
/** The districts the household can live in, from where in New York the intake says it lives: all of them when it does not say. */
function districtsFor(area) {
  const named = { 'new-york-city': ['newyorkcity'], 'nassau-or-suffolk': ['nassau', 'suffolk'] };
  if (Object.hasOwn(named, area ?? '')) return named[area];
  const elsewhere = Object.values(named).flat();
  return newYorkDistricts().filter((district) => area !== 'rest-of-state' || !elsewhere.includes(district));
}
/** Vermont counts housing up to $540 a month (Procedure P-2230A). The intake asks rent alone, so what the family pays may be more. */
const VERMONT_HOUSING_COUNTED_CENTS = 54000;
/** More rent than any of the tests counts, for a household whose rent is not given. */
const ANY_RENT_CENTS = 1000000;

/** What the test turns on where the intake does not settle a fact, in words that follow "It turns on". */
const OPEN_FACT_WORDS = {
  tanf_employed_members: () => 'whether one adult works or both',
  tanf_both_parents_able_to_work: () => 'whether both parents are able to work',
  two_parent_family: (code) => (code === 'WY' ? 'whether the couple has a child in common' : 'whether both adults are parents of the children'),
  tanf_lower_housing_standard_applies: (code) => ({
    SD: 'whether the family lives on its own and pays all of its housing costs', WY: 'whether the family pays any of its own housing costs, without a housing subsidy',
  }[code] ?? 'whether the family lives in public or subsidized housing'),
  virginia_tanf_group_iii_locality: () => 'which city or county the family lives in',
  vermont_chittenden_county: () => 'whether the family lives in Chittenden County',
  new_york_social_services_district: () => 'which county the family lives in',
  shelter_costs: () => 'what the family pays for housing',
};

/**
 * The values each fact the intake does not settle can take for this family. The screen runs the test on every mix of them,
 * so an answer it gives holds whichever is true, and an answer that rests on one is "can't tell".
 */
function openFacts(code, adults, { rentCents = null, newYorkArea = null }) {
  // Massachusetts uses its lower standard for a family that pays no rent, which the intake says.
  const lowerStandard = code === 'MA' && rentCents === 0 ? [true] : [true, false];
  const eitherForCouple = adults > 1 ? [true, false] : [false];
  const rentCounted = { NY: [rentCents], VT: [rentCents, Math.max(rentCents ?? 0, VERMONT_HOUSING_COUNTED_CENTS)] }[code] ?? [];
  return {
    tanf_employed_members: adults > 1 ? [1, 2] : [1],
    tanf_both_parents_able_to_work: eitherForCouple,
    two_parent_family: eitherForCouple,
    tanf_lower_housing_standard_applies: lowerStandard,
    virginia_tanf_group_iii_locality: [true, false],
    vermont_chittenden_county: [true, false],
    new_york_social_services_district: code === 'NY' ? districtsFor(newYorkArea) : [],
    shelter_costs: rentCents === null ? [0, ANY_RENT_CENTS] : [...new Set(rentCounted)],
  };
}

/**
 * The most an agency takes off pay for one child's care, in cents a month, where the shared rules hold no figure for it: the
 * highest any of them holds. Its test says it leaves child care out, and not how much.
 */
const CHILD_CARE_NOT_HELD_CENTS = 20000;
/** The keys a child care record can give its most under, by the child's age; the first that fits is the one. */
const CARE_BY_AGE = [
  { key: 'max_cents_each_child_any_age', fits: () => true },
  { key: 'max_cents_under_age_2', fits: (age) => age < 2 },
  { key: 'max_cents_age_2_or_older', fits: (age) => age >= 2 },
  { key: 'max_cents_under_age_6', fits: (age) => age < 6 },
  { key: 'max_cents_age_6_or_older', fits: (age) => age >= 6 },
];
/** Some records give the most by hours of work, which the intake does not ask. The full-time one is the most it can be. */
const FULL_TIME_CARE = ['full_time', 'full_time_131_or_more_hours_a_month', 'full_time_gross_377_or_more'];
/** The most the agency takes off this family's pay for child care (tanf.child-care-deduction.<code>), before what it pays. No cap is Infinity. */
export function mostForChildCare(code, ages) {
  const id = `tanf.child-care-deduction.${code.toLowerCase()}`;
  if (!RULES_BY_ID.has(id)) return ages.length * CHILD_CARE_NOT_HELD_CENTS;
  const held = value(id, {});
  if (held.no_cap) return Infinity;
  const caps = held[FULL_TIME_CARE.find((key) => key in held)] ?? held;
  return ages.reduce((sum, age) => {
    const cap = CARE_BY_AGE.find((entry) => entry.key in caps && entry.fits(age));
    if (!cap) throw new Error(`${id} gives no most for a child of ${age}; update CARE_BY_AGE.`);
    return sum + caps[cap.key];
  }, 0);
}
/**
 * What Maine adds to its standard for a family whose rent or mortgage reaches its share of income, or 0. The income is what the
 * agency counts after its deductions, so it is read from how far that is over the standard: the least that, taken off, passes the
 * test. A family more than the addition over the standard is over the limit with it too.
 */
function maineHousing(size, rentCents, passesWithLess) {
  const need = value('tanf.special-housing-need.me', {});
  const most = need.addition_to_standard_of_need_cents;
  if (!passesWithLess(most)) return 0;
  const overBy = most - highestPassing((cents) => cents <= most && passesWithLess(most - cents));
  const countedCents = value('tanf.standard-of-need.me', { tanf_budget_group_size: size, caretaker_included_in_unit: true }) + overBy;
  return rentCents * 100 >= countedCents * need.housing_costs_at_least_percent_of_income ? most : 0;
}
/**
 * The most New York adds for a family that pays for its own heat: the highest of its three fuel tables for the family's size, in
 * the county group the family can live in. The intake asks neither the fuel nor, outside New York City and Long Island, the county.
 */
function newYorkHeat(familySize, area) {
  const byFuel = Object.values(value('tanf.fuel-for-heating-allowance.ny', {}).monthly_cents_for_1_to_8_or_more_people);
  const inCityOrLongIsland = area === 'new-york-city' || area === 'nassau-or-suffolk';
  return Math.max(...byFuel.flatMap((groups) => (inCityOrLongIsland ? [groups.nyc_nassau_suffolk_westchester] : Object.values(groups))).map((bySize) => bySize[Math.min(familySize, bySize.length) - 1]));
}

/**
 * Costs on the intake that a new applicant's test leaves out, each with the most it could lift the family's limit. A family over
 * the limit that these could bring under it gets "can't tell", with the cost named. Vermont takes no child care off: it pays for
 * care another way.
 */
function costsLeftOut(code, group, passesWithLess, { childCareCents = 0, rentCents = null, utilityKind = 'none', newYorkArea = null }) {
  const care = code === 'VT' ? 0 : Math.min(childCareCents, mostForChildCare(code, group.filter(isMinorChild).map((child) => child.age)));
  return [
    { cents: care, words: 'what the family pays for child care' },
    { cents: code === 'ME' ? maineHousing(group.length, rentCents ?? 0, (cents) => passesWithLess(care + cents)) : 0, words: "housing costs that reach half of the family's income" },
    { cents: code === 'NY' && utilityKind === 'heating-and-cooling' ? newYorkHeat(group.length, newYorkArea) : 0, words: 'what the family pays for its own heat' },
  ].filter((cost) => cost.cents > 0);
}

/**
 * The jurisdiction's screening test for a new applicant, which takes the agency's deductions off earnings itself. Returns the
 * highest pay that passes whatever the open facts are (`sureCents`), the highest that passes for some mix of them
 * (`mostCents`), `turnsOn`, the words for the open facts that decide it at a given pay, and `passesWith`, whether a given pay
 * passes for some mix once a further amount comes off countable income. A test of gross pay takes nothing further off.
 */
function newApplicantBounds(code, id, { size, adults, monthlyFplCents, input }) {
  const read = factsRead(id);
  const known = {
    tanf_budget_group_size: size, tanf_monthly_unearned_income: 0, federal_poverty_level: monthlyFplCents,
    // The taxpayer is in every family this screen checks.
    caretaker_included_in_unit: true,
    // Virginia takes the SNAP standard deduction for the family's size off earnings.
    ...(read.has('snap_standard_deduction') ? { snap_standard_deduction: SNAP_RULE_BOOK.value('snap.l13', { hh: size, ...snapPlace({ jurisdiction: code }) }, BENEFIT_RULES_DAY) } : {}),
  };
  const open = Object.entries(openFacts(code, adults, input)).filter(([fact]) => read.has(fact));
  let mixes = [{}];
  for (const [fact, values] of open) mixes = mixes.flatMap((mix) => values.map((each) => ({ ...mix, [fact]: each })));
  const passes = (mix, earnedCents) => value(id, { ...known, ...mix, tanf_monthly_gross_earned_income: earnedCents }) === true;
  const highest = mixes.map((mix) => highestPassing((cents) => passes(mix, cents)) ?? -1);
  const turnsOn = (earnedCents) => open.filter(([fact, values]) => values.length > 1 && mixes.some((mix) => {
    const first = passes(mix, earnedCents);
    return values.some((each) => each !== mix[fact] && passes({ ...mix, [fact]: each }, earnedCents) !== first);
  })).map(([fact]) => OPEN_FACT_WORDS[fact](code));
  const grossLimit = `tanf.gross-income-limit.${code.toLowerCase()}`;
  const passesWith = (earnedCents, lessCents) => mixes.some((mix) => {
    const facts = { ...known, ...mix };
    if (RULES_BY_ID.has(grossLimit) && earnedCents > value(grossLimit, facts)) return false;
    return value(id, read.has('tanf_monthly_unearned_income')
      ? { ...facts, tanf_monthly_gross_earned_income: earnedCents, tanf_monthly_unearned_income: -lessCents }
      : { ...facts, tanf_monthly_gross_earned_income: Math.max(0, earnedCents - lessCents) }) === true;
  });
  return { sureCents: Math.min(...highest), mostCents: Math.max(...highest), turnsOn, passesWith };
}

/** Phrases as one: "a", "a and b", "a, b and c". */
const listOf = (phrases) => (phrases.length < 2 ? phrases.join('') : `${phrases.slice(0, -1).join(', ')} and ${phrases.at(-1)}`);

/** The largest grant for this family size in the shared rules, with the rule's id, or null where they hold none. */
function largestGrant(code, size) {
  const id = `workbook.snap-tanf-config.tanf-max-benefit.hh${size}.${code.toLowerCase()}`;
  try { return { id, cents: value(id, {}) }; } catch { return null; }
}

/**
 * The TANF check for the family. `county` is the Pennsylvania county code from the household step, or '' when not given.
 * Results: may_be_eligible, only_if_recent (passes only for a family that got TANF in the last 4 months), not_likely,
 * cant_tell (income the screen does not know), no_minor_child, needs_county and not_held (the shared rules hold no income figures for the jurisdiction).
 */
export function tanf(input, evaluation, jurisdictionCode, county) {
  const code = jurisdictionCode.toUpperCase();
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === code) ?? { code, name: code };
  const countyName = PENNSYLVANIA_COUNTIES.find((entry) => entry.code === county)?.name ?? null;
  const home = membersOf(input, evaluation).filter((member) => member.livesHere);
  const group = home.filter((member) => isTaxUnitAdult(member) || isMinorChild(member));
  const base = { jurisdiction, county: countyName, familySize: group.length, family: group.map((member) => member.label), lines: [], maximumGrantCents: null };
  const published = value('tanf.screen.published', { jurisdiction_code: code, pennsylvania_county: county });
  const publishedRule = explain('tanf.screen.published');

  if (!group.some(isMinorChild) && !group.some((member) => member.pregnant)) {
    return { ...base, result: 'no_minor_child', reason: 'TANF serves only a family with a child under 18, or 18 and a full-time student, or a pregnant woman, and this family has neither.', rules: [explain('ontology.tanf-minor-child-requirement')] };
  }

  const unasked = group.filter((member) => !isTaxUnitAdult(member) && !member.claimedByFiler);
  const incomeNotKnown = [
    unasked.length > 0 ? `The family includes ${unasked.map((member) => member.label).join(' and ')}, whose income this screen does not ask.` : '',
    input.otherIncome === true ? `${OTHER_INCOME_NOT_ADDED} TANF counts child support, Social Security and other income too.` : '',
  ].filter(Boolean).join(' ') || null;
  const monthlyEarningsCents = Math.round(input.wagesCents / MONTHS_PER_YEAR);

  if (code === 'PA') {
    if (!published) {
      return {
        ...base,
        result: 'needs_county',
        reason: "Pennsylvania's grant and income limits differ by county, and the intake does not say which county the family lives in.",
        rules: [publishedRule],
      };
    }
    const facts = {
      jurisdiction_code: code, pennsylvania_county: county, tanf_budget_group_size: group.length,
      tanf_monthly_gross_earned_income: monthlyEarningsCents, tanf_monthly_unearned_income: 0,
    };
    const newApplicant = value('tanf.screen.income-under-limit', { ...facts, tanf_received_in_last_4_months: false }) === true;
    const recent = value('tanf.screen.income-under-limit', { ...facts, tanf_received_in_last_4_months: true }) === true;
    const maximumGrantCents = value('tanf.screen.maximum-grant', { ...facts, tanf_received_in_last_4_months: false });
    const standardCents = value('tanf.standard-of-need.pa', facts);
    const place = `${countyName} County`;

    let result; let reason;
    if ((newApplicant || recent) && incomeNotKnown) { result = 'cant_tell'; reason = `Wages alone pass the income tests. ${incomeNotKnown}`; }
    else if (newApplicant) { result = 'may_be_eligible'; reason = `Earnings pass both of Pennsylvania's income tests for a family of ${group.length} in ${place}.`; }
    else if (recent) { result = 'only_if_recent'; reason = 'Earnings pass only for a family that got TANF in any of the 4 months before applying. A new applicant must first be under the standard of need, after the work deduction, and these earnings are not.'; }
    else { result = 'not_likely'; reason = `${input.otherIncome === true ? 'Wages alone are' : 'Earnings are'} over Pennsylvania's income limits for a family of ${group.length} in ${place}.`; }

    return {
      ...base,
      result, reason, maximumGrantCents, incomeNotKnown,
      lines: [
        { label: 'Earnings a month: wages divided by 12', cents: monthlyEarningsCents, sources: [], entered: true },
        line(`Standard of need a month for ${group.length} in ${place}`, standardCents, 'tanf.standard-of-need.pa'),
        line(`Largest grant a month for ${group.length} in ${place}`, maximumGrantCents, 'tanf.screen.maximum-grant'),
      ],
      rules: [publishedRule, ...['tanf.screen.income-under-limit', 'tanf.screen.income-under-limit.pa', 'tanf.screen.maximum-grant', 'tanf.family-size-allowance.pa', 'tanf.standard-of-need.pa'].map(explain)],
    };
  }

  const grant = largestGrant(code, group.length);
  const maximumGrantCents = grant?.cents ?? null;
  const grantLine = grant ? [line(`Largest grant a month for ${group.length} in ${jurisdiction.name}`, grant.cents, grant.id)] : [];
  const testForNew = newApplicantTest(code);
  if (!testForNew && (!INCOME_TESTS[code] || (INCOME_TESTS[code].standard === 'grant' && !grant))) {
    return {
      ...base,
      result: 'not_held', maximumGrantCents, lines: grantLine,
      reason: `The shared rules do not hold the figures for ${jurisdiction.name}'s TANF income test yet, so the screen can't tell.`,
      rules: grant ? [explain(grant.id)] : [publishedRule],
    };
  }

  const annualFplCents = value('fpl.annual.guideline-for-household', { household_size: group.length, lives_in_alaska: code === 'AK', lives_in_hawaii: code === 'HI' });
  const adults = Math.max(1, group.filter(isTaxUnitAdult).length);
  const monthlyFplCents = Math.round(annualFplCents / MONTHS_PER_YEAR);
  if (testForNew) return newApplicantAnswer({ base, group, code, id: testForNew, adults, monthlyFplCents, input, monthlyEarningsCents, incomeNotKnown, grant, grantLine });

  const { rules: ruleIds, takesOff } = INCOME_TESTS[code];
  const { sureCents, mostCents } = earningsBounds(code, group.length, adults, monthlyFplCents, maximumGrantCents);
  const testRule = ruleIds[0];

  let result; let reason;
  if (mostCents !== null && monthlyEarningsCents > mostCents) {
    result = 'not_likely';
    reason = `${input.otherIncome === true ? 'Wages alone are' : 'Earnings are'} over ${jurisdiction.name}'s TANF income limit for a family of ${group.length}.${takesOff ? ` ${jurisdiction.name} first takes off ${takesOff}, which this check does not read.` : ''}`;
  } else if (incomeNotKnown) {
    result = 'cant_tell';
    reason = `Wages alone are not over a TANF limit the screen knows for ${jurisdiction.name}. ${incomeNotKnown}`;
  } else if (sureCents !== null && monthlyEarningsCents <= sureCents) {
    result = 'may_be_eligible';
    reason = `Earnings are within ${jurisdiction.name}'s TANF income limit for a family of ${group.length}.`;
  } else {
    result = 'cant_tell';
    reason = mostCents === null
      ? `${jurisdiction.name} takes deductions off earnings before it compares them with its TANF income limit, and this screen does not work those deductions out.`
      : `Earnings are within ${jurisdiction.name}'s first TANF income limit. ${jurisdiction.name} then takes deductions off earnings and compares what is left with a lower limit, and this screen does not work that out.`;
  }

  return {
    ...base,
    result, reason, incomeNotKnown, maximumGrantCents,
    lines: [
      { label: 'Earnings a month: wages divided by 12', cents: monthlyEarningsCents, sources: [], entered: true },
      ...(sureCents === null || sureCents === 0 || sureCents === mostCents ? [] : [line(`Highest earnings a month that pass for ${group.length} in ${jurisdiction.name} with no deductions`, sureCents, testRule)]),
      ...(mostCents === null ? [] : [line(`Highest earnings a month that can pass for ${group.length} in ${jurisdiction.name}`, mostCents, testRule)]),
      ...grantLine,
    ],
    rules: ['ontology.tanf-minor-child-requirement', ...ruleIds, ...(grant ? [grant.id] : []), 'fpl.annual.guideline-for-household', 'fr-fed-tanf-lifetime-limit'].map(explain),
  };
}

/** The answer where the shared rules hold the jurisdiction's screening test for a new applicant, deductions included. */
function newApplicantAnswer({ base, group, code, id, adults, monthlyFplCents, input, monthlyEarningsCents, incomeNotKnown, grant, grantLine }) {
  const { jurisdiction, familySize } = base;
  const { sureCents, mostCents, turnsOn, passesWith } = newApplicantBounds(code, id, { size: familySize, adults, monthlyFplCents, input });
  const over = monthlyEarningsCents > mostCents;
  const leftOut = over ? costsLeftOut(code, group, (cents) => passesWith(monthlyEarningsCents, cents), input) : [];
  let result; let reason;
  if (leftOut.length > 0 && passesWith(monthlyEarningsCents, leftOut.reduce((sum, cost) => sum + cost.cents, 0))) {
    result = 'cant_tell';
    reason = `Pay alone is over ${jurisdiction.name}'s TANF income limit for a family of ${familySize}. The agency may also count ${listOf(leftOut.map((cost) => cost.words))}. That could bring the family under the limit, and this screen does not work it out.${incomeNotKnown ? ` ${incomeNotKnown}` : ''}`;
  } else if (over) {
    result = 'not_likely';
    reason = `${input.otherIncome === true ? 'Wages alone are' : 'Earnings are'} over ${jurisdiction.name}'s TANF income limit for a family of ${familySize}, after the deductions the agency takes off pay.${{
      NY: ' A family that pays for its own heat has a higher limit.', ME: ' A family whose housing costs reach half of its income has a higher limit.',
    }[code] ?? ''} This check leaves out ${code === 'VT' ? '' : 'child care costs and '}special cases, so a family near the limit can still apply.`;
  } else if (incomeNotKnown) {
    result = 'cant_tell';
    reason = `Wages alone are not over a TANF limit the screen knows for ${jurisdiction.name}. ${incomeNotKnown}`;
  } else if (monthlyEarningsCents <= sureCents) {
    result = 'may_be_eligible';
    reason = `Earnings are within ${jurisdiction.name}'s TANF income limit for a family of ${familySize}, after the deductions the agency takes off pay.`;
  } else {
    result = 'cant_tell';
    reason = `At this pay, ${jurisdiction.name}'s TANF income test turns on ${listOf(turnsOn(monthlyEarningsCents))}, which the intake does not say.`;
  }
  const own = [...RULES_BY_ID.keys()].filter((rule) => rule !== id && rule.startsWith('tanf.') && rule.endsWith(`.${code.toLowerCase()}`));
  return {
    ...base,
    result, reason, incomeNotKnown, maximumGrantCents: grant?.cents ?? null, deductionsWorked: true,
    lines: [
      { label: 'Earnings a month: wages divided by 12', cents: monthlyEarningsCents, sources: [], entered: true },
      ...(sureCents === mostCents || sureCents < 0 ? [] : [line(`Highest earnings a month that pass for ${familySize} in ${jurisdiction.name} in every case`, sureCents, id)]),
      ...(mostCents < 0 ? [] : [line(`Highest earnings a month that can pass for ${familySize} in ${jurisdiction.name}`, mostCents, id)]),
      ...grantLine,
    ],
    rules: [
      'ontology.tanf-minor-child-requirement', id, ...own, ...(grant ? [grant.id] : []),
      ...(factsRead(id).has('federal_poverty_level') ? ['fpl.annual.guideline-for-household'] : []), 'fr-fed-tanf-lifetime-limit',
    ].map(explain),
  };
}
