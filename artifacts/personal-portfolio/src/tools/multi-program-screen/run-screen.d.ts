// Types for run-screen.js, so the site's pages type-check without compiling the copied JAWN code.
import type { Source } from '../tax-credits-and-benefits-screening/run-screening.js';
export type AgeGroup = 'under60' | '60to64' | '65plus';
export type RuleSetId = 'federal' | 'pennsylvania';
export interface ScreenHousehold { householdSize: number; children: number; incomeCents: number; oldest: AgeGroup; ruleSet: RuleSetId }
export interface ProgramResult {
  id: 'snap' | 'medicaid' | 'chip' | 'liheap' | 'ssi';
  name: string;
  jawnName: string;
  availability: 'available' | 'unknown';
  confidence: 'likely' | 'borderline' | 'unknown';
  overLimit: boolean;
  estimatedMonthlyValue: number | null;
  limitPct: number | null;
  limitCents: number | null;
  jawnReason: string | null;
  unknownBecause: string | null;
  note: string | null;
  sources: { label: string; url: string }[];
}
export interface ScreenResult { ruleSetLabel: string; povertyCents: number; percentOfPoverty: number | null; totalAnnualValue: number | null; unknownPrograms: string[]; programs: ProgramResult[] }
export const AGE_GROUPS: { id: AgeGroup; label: string; age: number }[];
export const RULE_SETS: { id: RuleSetId; label: string }[];
export const POVERTY_SOURCE: Source | { label: string; url: string };
export const SAMPLE_HOUSEHOLD: ScreenHousehold;
export function povertyGuidelineCents(size: number): number;
export function checkHousehold(household: ScreenHousehold): void;
export function authorityFor(ruleSet: RuleSetId, oldest: AgeGroup, householdSize?: number): unknown;
export function multiProgramScreen(household: ScreenHousehold): ScreenResult;
