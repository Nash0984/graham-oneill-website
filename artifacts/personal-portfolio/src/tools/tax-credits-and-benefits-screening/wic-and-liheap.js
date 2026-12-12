// Screens the household for WIC and LIHEAP. Each decision and figure comes from a rule copied from
// Nash0984/benefit-and-tax-rules, run by the copied engine: WIC from wic.category, wic.family-size,
// wic.monthly-income-eligibility-guideline-for-family-size, wic.adjunct-income-eligibility and wic.income-eligibility
// (7 CFR 246.2 and 246.7); LIHEAP from liheap.state-median-income-figures-published,
// liheap.sixty-percent-of-state-median-income-for-household, fpl.annual.guideline-for-household,
// liheap.income-at-or-under-federal-maximum, liheap.income-below-110-percent-of-poverty, liheap.categorical-eligibility
// and liheap.within-federal-eligibility-limits (42 U.S.C. 8624(b)(2)). This file only turns the roster into each
// rule's facts and reads the answers. The WIC and LIHEAP rules sit in wic-and-liheap-rules.json, which loads only
// with this file; the poverty guidelines sit in medicaid-and-chip-rules.json. tests/tools-wic-and-liheap.test.mjs
// checks it.
import RULES from '../benefit-and-tax-rules/rules.json' with { type: 'json' };
import MEDICAID_AND_CHIP_RULES from '../benefit-and-tax-rules/medicaid-and-chip-rules.json' with { type: 'json' };
import WIC_AND_LIHEAP_RULES from '../benefit-and-tax-rules/wic-and-liheap-rules.json' with { type: 'json' };
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { BENEFIT_RULES_DAY, isTaxUnitAdult, membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';

const BOOK = new RuleBook([...RULES, ...MEDICAID_AND_CHIP_RULES, ...WIC_AND_LIHEAP_RULES]);
const MONTHS_PER_YEAR = 12;
/** A pregnant woman counts one expected baby, as the Medicaid and CHIP check does. */
const EXPECTED_BABIES = 1;
/** Breastfeeding without a pregnancy that ended in the last 6 months: 6 to 11 months after it ended. */
const MONTHS_SINCE_BIRTH_BREASTFEEDING = 6;
const MONTHS_SINCE_BIRTH_POSTPARTUM = 0;

const explain = (id) => BOOK.explain(id, BENEFIT_RULES_DAY);
const value = (id, facts) => BOOK.value(id, facts, BENEFIT_RULES_DAY);
/** A result line's rule: its id, title and the newest start day among it and the rules it reads. */
const lineRule = (id) => { const explained = explain(id); return { id, title: explained.title, versionFrom: explained.inForceFrom }; };
const line = (label, cents, id) => { const explained = explain(id); return { label, cents, sources: explained.sources, rule: lineRule(id) }; };

/** What the place adds to every rule's facts: the Alaska and Hawaii poverty guidelines differ. */
const placeFacts = (code) => ({ lives_in_alaska: code === 'AK', lives_in_hawaii: code === 'HI' });

/** Everyone in the home, and the people whose own income the intake does not ask: not the taxpayer, a spouse or a dependent the return claims. */
function homeOf(input, evaluation) {
  const home = membersOf(input, evaluation).filter((member) => member.livesHere);
  return { home, unasked: home.filter((member) => !isTaxUnitAdult(member) && !member.claimedByFiler) };
}

/** The facts wic.category reads for one person. Ages are on December 31, in whole years. */
const categoryFacts = (member) => ({
  x_is_pregnant: member.pregnant,
  x_is_breastfeeding: member.breastfeeding,
  x_pregnancy_ended: member.breastfeeding || member.postpartum,
  x_months_since_pregnancy_ended: member.postpartum ? MONTHS_SINCE_BIRTH_POSTPARTUM : MONTHS_SINCE_BIRTH_BREASTFEEDING,
  x_age_in_months: member.age * MONTHS_PER_YEAR,
});

const CATEGORY_WORDS = {
  pregnant: 'pregnant',
  breastfeeding: 'breastfeeding',
  postpartum: 'up to 6 months after a pregnancy ended',
  infant: 'an infant under 1',
  child: 'a child under 5',
};

/**
 * WIC for each person in a WIC category. `known` carries the SNAP and Medicaid results only for checks the taxpayer
 * consented to: snapKeys, the people in a SNAP household the SNAP check finds likely to qualify, and medicaidKeys, the
 * people the Medicaid check finds likely for Medicaid. Left null, they are not known.
 */
export function wic(input, evaluation, jurisdictionCode, known = { snapKeys: null, medicaidKeys: null }) {
  const code = jurisdictionCode.toUpperCase();
  const { home, unasked } = homeOf(input, evaluation);
  const monthlyIncomeCents = Math.round(input.wagesCents / MONTHS_PER_YEAR);
  const categories = new Map(home.map((member) => [member.key, value('wic.category', categoryFacts(member))]));
  const pregnantWomen = home.filter((member) => member.pregnant).length;
  const family = {
    household_size: home.length, embryos_or_fetuses_in_utero_in_family: pregnantWomen * EXPECTED_BABIES,
    x_waives_family_size_increase: false, ...placeFacts(code),
  };
  const isMedicaid = (key) => known.medicaidKeys?.includes(key) === true;
  const familyMedicaid = home.some((member) => (member.pregnant || categories.get(member.key) === 'infant') && isMedicaid(member.key));

  const people = home.filter((member) => categories.get(member.key) !== 'none').map((member) => {
    const facts = {
      ...family, x_is_pregnant: member.pregnant,
      // The pregnancy increase may be used for the pregnant woman's family members in a WIC category too (7 CFR 246.7(d)(2)(vii)).
      x_is_family_member_of_pregnant_woman_and_increase_used: !member.pregnant && pregnantWomen > 0,
      family_monthly_gross_income_cents: monthlyIncomeCents,
    };
    const adjunct = {
      x_certified_eligible_for_snap: known.snapKeys?.includes(member.key) === true,
      x_certified_or_presumptively_eligible_for_tanf: false,
      x_certified_or_presumptively_eligible_for_medicaid: isMedicaid(member.key),
      x_family_certified_eligible_for_tanf: false,
      x_family_pregnant_woman_or_infant_certified_eligible_for_medicaid: familyMedicaid,
    };
    const noProgram = Object.fromEntries(Object.keys(adjunct).map((fact) => [fact, false]));
    const onIncome = value('wic.income-eligibility', { ...facts, ...noProgram }) === true;
    const throughProgram = value('wic.adjunct-income-eligibility', adjunct) === true;
    const guidelineCents = value('wic.monthly-income-eligibility-guideline-for-family-size', facts);
    const familySize = value('wic.family-size', facts);
    const programs = [adjunct.x_certified_eligible_for_snap ? 'SNAP' : '', adjunct.x_certified_or_presumptively_eligible_for_medicaid || familyMedicaid ? 'Medicaid' : ''].filter(Boolean).join(' and ');
    const notKnown = [known.snapKeys === null ? 'SNAP' : '', known.medicaidKeys === null ? 'Medicaid' : ''].filter(Boolean).join(' or ');

    let result; let reason;
    if (onIncome && unasked.length === 0) { result = 'wic'; reason = 'Family income is at or under the WIC guideline for their family size.'; }
    else if (throughProgram) { result = 'wic'; reason = `Meets the WIC income test through ${programs} once certified, which the ${programs} check found likely.`; }
    else if (onIncome) { result = 'cant_tell'; reason = `The family includes ${unasked.map((other) => other.label).join(' and ')}, whose income this screen does not ask.`; }
    else { result = 'not_likely'; reason = 'Family income is over the WIC guideline for their family size.'; }
    if (result !== 'wic' && notKnown) reason += ` Someone certified for ${notKnown} meets the income test whatever their income; the taxpayer did not consent to the ${notKnown} check, so that is not known.`;

    return {
      key: member.key, label: member.label, age: member.age, category: categories.get(member.key), categoryWords: CATEGORY_WORDS[categories.get(member.key)],
      familySize, guidelineCents, result, reason,
      lines: [
        ...(unasked.length > 0 ? [] : [{ label: 'Family income a month: wages divided by 12', cents: monthlyIncomeCents, sources: [], entered: true }]),
        line(`WIC income limit a month for a family of ${familySize}`, guidelineCents, 'wic.monthly-income-eligibility-guideline-for-family-size'),
      ],
    };
  });

  return {
    jurisdiction: JURISDICTIONS.find((entry) => entry.code === code) ?? { code, name: code },
    familySize: home.length, family: home.map((member) => member.label),
    monthlyIncomeCents: unasked.length > 0 ? null : monthlyIncomeCents, knownMonthlyIncomeCents: monthlyIncomeCents,
    people,
    rules: ['wic.category', 'wic.family-size', 'wic.monthly-income-eligibility-guideline-for-family-size', 'wic.adjunct-income-eligibility', 'wic.income-eligibility'].map(explain),
  };
}

/**
 * The household against the federal LIHEAP limits. `snapLikely` is true only when the taxpayer consented to the SNAP
 * check and it found the household likely to qualify; null when the SNAP check did not run.
 */
export function liheap(input, evaluation, jurisdictionCode, snapLikely = null) {
  const code = jurisdictionCode.toUpperCase();
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === code) ?? { code, name: code };
  const { home, unasked } = homeOf(input, evaluation);
  const size = { household_size: home.length, ...placeFacts(code) };
  const published = value('liheap.state-median-income-figures-published', { jurisdiction_code: code }) === true;
  const rules = ['liheap.state-median-income-figures-published', 'fpl.annual.guideline-for-household'];
  const base = { jurisdiction, householdSize: home.length, household: home.map((member) => member.label), yearlyIncomeCents: unasked.length > 0 ? null : input.wagesCents };
  const guidelineCents = value('fpl.annual.guideline-for-household', size);
  if (!published) {
    return {
      ...base, result: 'cant_tell', reason: `ACF publishes no LIHEAP State median income figures for ${jurisdiction.name}, so this screen cannot tell the federal limit there.`,
      lines: [line('Poverty guideline for the household, a year', guidelineCents, 'fpl.annual.guideline-for-household')], rules: rules.map(explain),
    };
  }
  const facts = { ...size, jurisdiction_code: code, household_yearly_income_cents: input.wagesCents };
  const categorical = {
    household_member_receives_tanf_assistance: false, household_member_receives_ssi: false, household_member_receives_snap: false,
    household_member_receives_needs_based_veterans_payment: false, household_ssi_link_excluded_by_8624_i: false,
  };
  const withinOnIncome = value('liheap.within-federal-eligibility-limits', { ...facts, ...categorical }) === true;
  const underFloor = value('liheap.income-below-110-percent-of-poverty', facts) === true;
  const sixtyPercentCents = value('liheap.sixty-percent-of-state-median-income-for-household', facts);
  const throughSnap = snapLikely === true && value('liheap.categorical-eligibility', { ...categorical, household_member_receives_snap: true }) === true;

  let result; let reason;
  if (withinOnIncome && unasked.length > 0) { result = 'cant_tell'; reason = `The household includes ${unasked.map((other) => other.label).join(' and ')}, whose income this screen does not ask.`; }
  else if (withinOnIncome && underFloor) { result = 'within'; reason = 'Income is under 110 percent of the poverty guideline, which every State\'s LIHEAP income limit reaches.'; }
  else if (withinOnIncome) { result = 'within'; reason = `Income is within the federal maximum. ${jurisdiction.name} sets its own limit, from 110 percent of the poverty guideline up to that maximum, so its agency's limit decides.`; }
  else { result = 'not_likely'; reason = 'Income is over the federal maximum for the household\'s size.'; }
  if (result !== 'within') {
    reason += throughSnap
      ? ' Once a member gets SNAP, which the SNAP check found likely, the household is within the federal limits whatever its income.'
      : ' A household where someone gets TANF, SSI, SNAP or a needs-based veterans payment is within the federal limits whatever its income; this screen does not ask.';
  }
  return {
    ...base, result: throughSnap && result !== 'within' ? 'through_snap' : result, reason,
    lines: [
      ...(unasked.length > 0 ? [] : [{ label: 'Household income a year: wages', cents: input.wagesCents, sources: [], entered: true }]),
      line('Poverty guideline for the household, a year', guidelineCents, 'fpl.annual.guideline-for-household'),
      line(`60 percent of ${jurisdiction.name}'s median income for the household, a year`, sixtyPercentCents, 'liheap.sixty-percent-of-state-median-income-for-household'),
    ],
    rules: [...rules, 'liheap.sixty-percent-of-state-median-income-for-household', `liheap.sixty-percent-of-state-median-income.${code.toLowerCase()}`, 'liheap.income-at-or-under-federal-maximum', 'liheap.income-below-110-percent-of-poverty', 'liheap.categorical-eligibility', 'liheap.within-federal-eligibility-limits'].map(explain),
  };
}
