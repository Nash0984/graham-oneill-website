// Types for state-eitc.js.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';
import type { HouseholdEvaluation, HouseholdInput } from './household.js';

export interface StateEitc {
  jurisdiction: { code: string; name: string };
  /** False where the shared rules hold no tax year 2026 figure for the jurisdiction. */
  published: boolean;
  /** The credit in cents, or null when not published. */
  cents: number | null;
  /** The title of the jurisdiction's own rule, or null when not published. */
  title: string | null;
  rules: RuleExplanation[];
}
export function hasDependentUnderThree(input: HouseholdInput, evaluation: HouseholdEvaluation): boolean;
export function stateEitc(jurisdictionCode: string, federalEitcCents: number, eitcChildren: number, dependentUnderThree: boolean): StateEitc;
