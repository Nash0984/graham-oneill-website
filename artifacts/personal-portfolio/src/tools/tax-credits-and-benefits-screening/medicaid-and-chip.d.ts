// Types for medicaid-and-chip.js, so the site's pages type-check against the Medicaid and CHIP rules.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';
import type { BasicHealthProgram } from './basic-health-programs.js';
import type { PregnancyProgram } from './pregnancy-programs.js';
import type { HouseholdEvaluation } from './household.js';
import type { ScreeningIncome } from './households-by-program.js';

export { JURISDICTIONS } from './jurisdictions.js';
export const STANDARDS_IDS: string[];
export interface GroupTest {
  program: 'medicaid' | 'chip';
  id: string;
  /** The id of the coverage group rule that says the person fits the group. */
  rule: string;
  label: string;
  standard: number;
  /** False when the person may fit the group: it turns on a fact the screen does not ask, such as coverage while pregnant. */
  fitsKnown: boolean;
  disregard: number;
  limitMonthlyCents: number;
  pass: boolean;
}
export type CoverageResult = 'medicaid' | 'chip' | 'not_likely' | 'cant_tell';
export interface PersonCoverage {
  key: string;
  label: string;
  age: number;
  familySize: number;
  household: string[];
  monthlyIncomeCents: number | null;
  guidelineCents: number;
  groups: GroupTest[];
  result: CoverageResult;
  reason: string;
  /** The Basic Health Program that may cover an adult over the Medicaid limit, or null. */
  otherProgram: BasicHealthProgram | null;
  /** The CHIP program that covers a pregnancy over the Medicaid limit, when this answer rests on it, or null. */
  pregnancyProgram: PregnancyProgram | null;
  /** The agency's page behind a "can't tell" on a CHIP program that covers only some children, or null. */
  source: { label: string; url: string; detail: null } | null;
}
export interface MedicaidAndChip {
  jurisdiction: { code: string; name: string };
  asOf: string;
  /** A limit the agency has raised since `asOf`, or null. */
  newerLimit: { words: string; source: { label: string; url: string; detail: null } } | null;
  people: PersonCoverage[];
  rules: RuleExplanation[];
}
export function medicaidAndChip(input: ScreeningIncome, evaluation: HouseholdEvaluation, jurisdictionCode: string): MedicaidAndChip;
/** Standards an agency has raised since the shared record was made, by jurisdiction. */
export const NEWER_STANDARDS: Record<string, { standards: Record<string, number>; words: string; source: { label: string; url: string; detail: null } }>;
