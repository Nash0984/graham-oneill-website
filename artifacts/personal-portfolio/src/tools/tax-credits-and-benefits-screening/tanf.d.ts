// Types for tanf.js.
import type { RuleExplanation, RuleSource } from '../benefit-and-tax-rules/rule-book.js';
import type { HouseholdEvaluation } from './household.js';
import type { ScreeningIncome } from './households-by-program.js';
import type { Line } from './run-screening.js';

export type TanfResult = 'may_be_eligible' | 'only_if_recent' | 'not_likely' | 'cant_tell' | 'no_minor_child' | 'needs_county' | 'not_held';
export interface Tanf {
  jurisdiction: { code: string; name: string };
  /** The Pennsylvania county's name, or null when not given. */
  county: string | null;
  familySize: number;
  family: string[];
  result: TanfResult;
  reason: string;
  /** The largest monthly grant for the family's size and county, or null when the screen has no figure. */
  maximumGrantCents: number | null;
  /** True where the shared rule takes the agency's deductions off earnings itself; the page then says so. */
  deductionsWorked?: boolean;
  lines: Line[];
  rules: RuleExplanation[];
}
export const MINOR_CHILD_SOURCE: RuleSource;
export function tanf(input: ScreeningIncome, evaluation: HouseholdEvaluation, jurisdictionCode: string, county: string): Tanf;
/** The most the agency takes off this family's pay for child care, by the ages of the children. No cap is Infinity. */
export function mostForChildCare(code: string, ages: number[]): number;
