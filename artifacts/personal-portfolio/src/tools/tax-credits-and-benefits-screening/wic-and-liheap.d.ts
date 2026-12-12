// Types for wic-and-liheap.js, so the site's pages type-check against the WIC and LIHEAP rules.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';
import type { HouseholdEvaluation } from './household.js';
import type { ScreeningIncome } from './households-by-program.js';
import type { Line } from './run-screening.js';

export type WicCategory = 'pregnant' | 'breastfeeding' | 'postpartum' | 'infant' | 'child';
export type WicResult = 'wic' | 'not_likely' | 'cant_tell';
export interface PersonWic {
  key: string;
  label: string;
  age: number;
  category: WicCategory;
  categoryWords: string;
  familySize: number;
  guidelineCents: number;
  result: WicResult;
  reason: string;
  lines: Line[];
}
export interface Wic {
  jurisdiction: { code: string; name: string };
  familySize: number;
  family: string[];
  /** Null when someone in the home has income the intake does not ask. */
  monthlyIncomeCents: number | null;
  knownMonthlyIncomeCents: number;
  /** Why the family's income is not known, or null when wages are all of it. */
  incomeNotKnown: string | null;
  people: PersonWic[];
  rules: RuleExplanation[];
}
export type LiheapResult = 'within' | 'through_snap' | 'not_likely' | 'cant_tell';
export interface Liheap {
  jurisdiction: { code: string; name: string };
  householdSize: number;
  household: string[];
  yearlyIncomeCents: number | null;
  /** Why the household's income is not known, or null when wages are all of it. */
  incomeNotKnown: string | null;
  result: LiheapResult;
  reason: string;
  lines: Line[];
  rules: RuleExplanation[];
}
export function wic(input: ScreeningIncome, evaluation: HouseholdEvaluation, jurisdictionCode: string, known: { snapKeys: string[] | null; medicaidKeys: string[] | null }): Wic;
export function liheap(input: ScreeningIncome, evaluation: HouseholdEvaluation, jurisdictionCode: string, snapLikely: boolean | null): Liheap;
