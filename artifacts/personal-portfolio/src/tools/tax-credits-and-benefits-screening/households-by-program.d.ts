// Types for households-by-program.js, so the site's pages type-check against the SNAP household rule.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';
import type { HouseholdEvaluation, HouseholdInput } from './household.js';
import type { NewYorkArea, UtilityKind } from './run-screening.js';

export const BENEFIT_RULES_DAY: string;
export const OTHER_INCOME_NOT_ADDED: string;
export const SCHOOL_QUESTIONS_UNDER_AGE: number;
export const POSTPARTUM_PERIOD_FROM: string;
export const POSTPARTUM_PERIOD_FROM_WORDS: string;
/**
 * The roster with W-2 wages for the year and the answer to whether anyone in the household had income other than wages.
 * TANF alone reads the costs, which some jurisdictions' limits count, and where in New York.
 */
export type ScreeningIncome = HouseholdInput & { wagesCents: number; otherIncome: boolean } & Partial<TanfCosts>;
/** The costs a month and the place that a TANF limit can count. */
export interface TanfCosts { rentCents: number; childCareCents: number; utilityKind: UtilityKind; utilityCostsCents: number; newYorkArea: NewYorkArea | null }
export interface SnapHousehold { size: number; members: string[]; memberKeys: string[]; outside: string[]; rule: RuleExplanation }
/** Each person in the household, the filer first, with what the program rules read; `key` matches SnapHousehold.memberKeys. */
export function membersOf(input: HouseholdInput, evaluation: HouseholdEvaluation): { key: string; label: string; age: number }[];
export function snapHousehold(input: HouseholdInput, evaluation: HouseholdEvaluation): SnapHousehold;
/** A count of people out of those checked, as it reads in a sentence: "the one person", "both people", "all 3 people" or "2 of 3 people". */
export function someOf(likely: number, of: number, who: string): string;
export function someOfPeople(likely: number, of: number): string;
