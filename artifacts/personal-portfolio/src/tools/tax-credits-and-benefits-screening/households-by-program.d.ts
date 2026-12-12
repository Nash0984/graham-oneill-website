// Types for households-by-program.js, so the site's pages type-check against the SNAP household rule.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';
import type { HouseholdEvaluation, HouseholdInput } from './household.js';

export const BENEFIT_RULES_DAY: string;
export interface SnapHousehold { size: number; members: string[]; memberKeys: string[]; outside: string[]; rule: RuleExplanation }
export function snapHousehold(input: HouseholdInput, evaluation: HouseholdEvaluation): SnapHousehold;
