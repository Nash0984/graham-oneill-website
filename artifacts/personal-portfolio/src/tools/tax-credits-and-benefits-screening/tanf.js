// Screens the family for TANF cash assistance. Each decision and figure comes from a rule copied from
// Nash0984/benefit-and-tax-rules, run by the copied engine: tanf.screen.published (whether the rules hold the
// jurisdiction's figures), tanf.screen.income-under-limit (the income tests) and tanf.screen.maximum-grant (the grant a
// family with no countable income gets). The rules hold Pennsylvania only, by county (55 Pa. Code Chapter 183). This
// file only builds the facts and reads the answers. The rules sit in tanf-rules.json, which loads only with this file.
//
// The TANF family is the taxpayer, a spouse and each child of theirs in the home under 18, or 18 and a full-time
// student; TANF serves only a family with a minor child or a pregnant woman (42 U.S.C. 608(a)(1)). Whether the family
// got TANF in any of the 4 months before applying changes Pennsylvania's test, and the intake does not ask it, so the
// rule runs both ways. tests/tools-school-meals-summer-ebt-tanf-and-state-eitc.test.mjs checks it.
import TANF_RULES from '../benefit-and-tax-rules/tanf-rules.json' with { type: 'json' };
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { withPlainCitations } from './citations.js';
import { BENEFIT_RULES_DAY, CHILD_RELATIONSHIPS, OTHER_INCOME_NOT_ADDED, isTaxUnitAdult, membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';
import { PENNSYLVANIA_COUNTIES } from './pennsylvania-counties.js';

const BOOK = new RuleBook(TANF_RULES);
const MONTHS_PER_YEAR = 12;
/** A minor child: under 18, or 18 and a full-time student (45 CFR 260.30). */
const MINOR_UNDER_AGE = 18;
export const MINOR_CHILD_SOURCE = { label: '42 U.S.C. 608(a)(1)', url: 'https://uscode.house.gov/us/usc/t42/s608', detail: 'a family with a minor child or a pregnant woman' };

const explain = (id) => withPlainCitations(BOOK.explain(id, BENEFIT_RULES_DAY));
const value = (id, facts) => BOOK.value(id, facts, BENEFIT_RULES_DAY);
const line = (label, cents, id) => { const explained = explain(id); return { label, cents, sources: explained.sources, rule: { id, title: explained.title, versionFrom: explained.inForceFrom } }; };

const isMinorChild = (member) => CHILD_RELATIONSHIPS.has(member.relation) && (member.age < MINOR_UNDER_AGE || (member.age === MINOR_UNDER_AGE && member.student));

/**
 * The TANF check for the family. `county` is the Pennsylvania county code from Part I, or '' when not given.
 * Results: may_be_eligible, only_if_recent (passes only for a family that got TANF in the last 4 months), not_likely,
 * cant_tell (income the screen does not know), no_minor_child, needs_county and not_held (no figures for the jurisdiction).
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
    return { ...base, result: 'no_minor_child', reason: 'TANF serves only a family with a child under 18, or 18 and a full-time student, or a pregnant woman, and this family has neither.', rules: [] };
  }
  if (!published) {
    return {
      ...base,
      result: code === 'PA' ? 'needs_county' : 'not_held',
      reason: code === 'PA'
        ? "Pennsylvania's grant and income limits differ by county, and Part I does not say which county the family lives in."
        : `The shared rules hold TANF figures only for Pennsylvania, so the screen can't tell for ${jurisdiction.name}. ${jurisdiction.name}'s TANF agency decides.`,
      rules: [publishedRule],
    };
  }

  const monthlyEarningsCents = Math.round(input.wagesCents / MONTHS_PER_YEAR);
  const facts = {
    jurisdiction_code: code, pennsylvania_county: county, tanf_budget_group_size: group.length,
    tanf_monthly_gross_earned_income: monthlyEarningsCents, tanf_monthly_unearned_income: 0,
  };
  const newApplicant = value('tanf.screen.income-under-limit', { ...facts, tanf_received_in_last_4_months: false }) === true;
  const recent = value('tanf.screen.income-under-limit', { ...facts, tanf_received_in_last_4_months: true }) === true;
  const maximumGrantCents = value('tanf.screen.maximum-grant', { ...facts, tanf_received_in_last_4_months: false });
  const standardCents = value('tanf.standard-of-need.pa', facts);
  const unasked = group.filter((member) => !isTaxUnitAdult(member) && !member.claimedByFiler);
  const incomeNotKnown = [
    unasked.length > 0 ? `The family includes ${unasked.map((member) => member.label).join(' and ')}, whose income this screen does not ask.` : '',
    input.otherIncome === true ? `${OTHER_INCOME_NOT_ADDED} TANF counts child support, Social Security and other income too.` : '',
  ].filter(Boolean).join(' ') || null;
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
