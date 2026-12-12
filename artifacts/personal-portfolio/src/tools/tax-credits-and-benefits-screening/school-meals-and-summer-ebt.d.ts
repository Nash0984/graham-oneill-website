// Types for school-meals-and-summer-ebt.js.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';
import type { HouseholdEvaluation } from './household.js';
import type { ScreeningIncome } from './households-by-program.js';
import type { Line } from './run-screening.js';

export type MealsResult = 'free' | 'reduced-price' | 'not-income-eligible' | 'cant_tell';
export type DirectCertification = 'required' | 'allowed' | 'none';
export interface ChildMeals { key: string; label: string; age: number; result: MealsResult; reason: string; certification: DirectCertification }
export interface SchoolMeals {
  jurisdiction: { code: string; name: string };
  familySize: number;
  family: string[];
  /** Null when someone in the home has income the intake does not ask. */
  monthlyIncomeCents: number | null;
  incomeNotKnown: string | null;
  people: ChildMeals[];
  lines: Line[];
  rules: RuleExplanation[];
}
export type SummerEbtResult = 'eligible' | 'not_likely' | 'cant_tell';
export interface ChildSummerEbt { key: string; label: string; age: number; result: SummerEbtResult; reason: string; streamlined: boolean; howEnrolled: string }
export interface SummerEbt {
  jurisdiction: { code: string; name: string };
  /** The summer the eligibility rules cover. */
  summer: number;
  familySize: number;
  family: string[];
  incomeNotKnown: string | null;
  people: ChildSummerEbt[];
  /** The last published benefit per child for the whole summer; low and high differ only in Alaska's three areas. */
  benefit: { year: number; lowCents: number; highCents: number };
  takesPart: RuleExplanation;
  lines: Line[];
  rules: RuleExplanation[];
}
/** The SNAP check's result, when the taxpayer consented to it: who is in a SNAP household it found likely. Null when not consented. */
export interface KnownSnap { snapKeys: string[] | null }
export const SUMMER_BENEFIT_YEAR: number;
export const SUMMER_EBT_SUMMER: number;
export function schoolMeals(input: ScreeningIncome, evaluation: HouseholdEvaluation, jurisdictionCode: string, known: KnownSnap): SchoolMeals;
export function summerEbt(input: ScreeningIncome, evaluation: HouseholdEvaluation, jurisdictionCode: string, known: KnownSnap): SummerEbt;
