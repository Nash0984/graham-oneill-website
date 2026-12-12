// The State earned income credit on the tax year 2026 State return, from the federal credit the return already worked.
// It is part of the tax return, not a benefit, so it needs no consent to use. Each figure comes from a rule copied from
// Nash0984/benefit-and-tax-rules, run by the copied engine: state-eitc.published (whether the rules hold a sourced
// figure for the jurisdiction) and state-eitc.credit-amount, which reads the jurisdiction's own rule,
// state-eitc.credit.<code>. The rules sit in state-eitc-rules.json, which loads only with this file.
// tests/tools-school-meals-summer-ebt-tanf-and-state-eitc.test.mjs checks it.
import STATE_EITC_RULES from '../benefit-and-tax-rules/state-eitc-rules.json' with { type: 'json' };
import { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import { withPlainCitations } from './citations.js';
import { membersOf } from './households-by-program.js';
import { JURISDICTIONS } from './jurisdictions.js';
import { SAMPLE_FAMILY } from './sample-family.js';

const BOOK = new RuleBook(STATE_EITC_RULES);
/** The rules cover tax year 2026, so they are read on its last day, as the federal return's are. */
const STATE_EITC_DAY = `${SAMPLE_FAMILY.taxYear}-12-31`;
/** Oregon's larger credit for a dependent under 3 at the end of the year (ORS 315.266(1)(b)). */
const YOUNG_DEPENDENT_UNDER_AGE = 3;

const explain = (id) => withPlainCitations(BOOK.explain(id, STATE_EITC_DAY));
/** A rule that reads every jurisdiction's own rule, shown without the 26 statutes those rules cite. */
const general = (id) => ({ ...explain(id), sources: [] });

/** Whether a dependent the return claims is under 3 on December 31: ages in the intake are on that day. */
export function hasDependentUnderThree(input, evaluation) {
  return membersOf(input, evaluation).some((member) => member.claimedByFiler && member.age < YOUNG_DEPENDENT_UNDER_AGE);
}

/**
 * The State earned income credit for the jurisdiction, given the federal credit and the number of qualifying
 * children on it. `published` is false where the rules hold no tax year 2026 figure: no State credit, or one figured
 * another way (its own schedule, an older federal base or a choice of two credits).
 */
export function stateEitc(jurisdictionCode, federalEitcCents, eitcChildren, dependentUnderThree) {
  const code = jurisdictionCode.toUpperCase();
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === code) ?? { code, name: code };
  const facts = { jurisdiction_code: code, federal_eitc: federalEitcCents, eitc_qualifying_children: eitcChildren, has_dependent_under_age_3: dependentUnderThree };
  const published = BOOK.value('state-eitc.published', facts, STATE_EITC_DAY) === true;
  if (!published) {
    return { jurisdiction, published, cents: null, title: null, rules: [general('state-eitc.published')] };
  }
  const own = explain(`state-eitc.credit.${code.toLowerCase()}`);
  return {
    jurisdiction, published, cents: BOOK.value('state-eitc.credit-amount', facts, STATE_EITC_DAY), title: own.title,
    rules: [general('state-eitc.published'), general('state-eitc.credit-amount'), own],
  };
}
