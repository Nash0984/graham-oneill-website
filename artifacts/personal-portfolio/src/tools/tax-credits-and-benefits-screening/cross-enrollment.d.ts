// Types for cross-enrollment.js.
import type { HouseholdEvaluation } from './household.js';
import type { ScreeningIncome } from './households-by-program.js';

export type CrossEnrollmentId = 'snap' | 'medicaidAndChip' | 'wic' | 'liheap' | 'schoolMeals' | 'summerEbt' | 'tanf';
export type CrossEnrollmentOutcome = 'likely' | 'not_likely' | 'cant_tell' | 'not_consented' | 'needs_place' | 'not_held';
export interface LinkSource { label: string; url: string; detail: string }
export interface CrossEnrollmentRow {
  id: CrossEnrollmentId;
  program: string;
  outcome: CrossEnrollmentOutcome;
  /** The result in a few words. */
  answer: string;
  /** What the family or the agency does next. */
  nextStep: string;
  /** Where another program's result opens this one, or null. */
  opensFrom: string | null;
  /** What the family's plan says to do, where it differs from the program's usual step. */
  plan?: string;
}
export interface CrossEnrollment {
  rows: CrossEnrollmentRow[];
  checked: number;
  /** Programs the consent to use names, whether or not their check could run. */
  consented: number;
  likely: number;
  cantTell: number;
  links: { id: CrossEnrollmentId; program: string; words: string; source: LinkSource }[];
}
export const PROGRAMS: { id: CrossEnrollmentId; program: string }[];
export const LINK_SOURCES: Record<'schoolMeals' | 'summerEbt' | 'wic' | 'liheap', LinkSource>;
export function crossEnrollment(visit: {
  input: ScreeningIncome | null;
  who: HouseholdEvaluation | null;
  jurisdiction: string;
  county: string;
  uses: Record<string, boolean> | null;
  /** noncitizen: a member has an ITIN or a Social Security number not valid for work, so SNAP may leave them out (7 CFR 273.4, 273.11(c)). */
  /** notLikely: why SNAP is not likely and what to do next, or null when it is likely. */
  snap: { likely: boolean; notLikely: { answer: string; nextStep: string } | null; benefitCents: number; otherIncome: boolean; expeditedDays: number | null; memberKeys: string[]; noncitizen?: boolean };
  referralAgency: string | null;
}): CrossEnrollment;
/** Whether the family fills out no application, because another program's result enrolls them. */
export function needsNoApplication(row: Pick<CrossEnrollmentRow, 'nextStep'>): boolean;
/** What the family's plan tells the family to do for a program. */
export function planStep(row: Pick<CrossEnrollmentRow, 'id' | 'nextStep' | 'plan'>): string;
export function summaryLead(summary: { checked: number; consented: number; likely: number; cantTell: number }, total?: number): string;
