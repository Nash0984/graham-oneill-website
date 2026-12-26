// Types for snap-rules.js, so the site's pages type-check against the copied SNAP rules.
import type { RuleBook } from '../benefit-and-tax-rules/rule-book.js';
import type { AlaskaArea, AlaskaUtilityRegion, LineRule, NewYorkArea, Source, UtilityKind } from './run-screening.js';

export const SNAP_RULES_DAY: string;
export const SNAP_RULE_BOOK: RuleBook;
export { ALASKA, ALASKA_AREAS, ALASKA_UTILITY_REGIONS, NEW_YORK, NEW_YORK_AREAS, UTILITY_KINDS, isUtilityKind } from './snap-answers.js';
export function snapPlace(input: { jurisdiction?: string; alaskaArea?: AlaskaArea | null }): Record<string, string | null>;
export function snapBenefitArea(jurisdiction: string): string;
export function farmworkerNewSource(): { incomeCents: number; days: number };
export function elderlyAge(): number;
export function elderlyOrDisabled(input: { memberAges?: number[]; disabilityBenefits?: boolean }): { elderlyOrDisabled: boolean; elderly: number; disabilityBenefits: boolean; age: number; everyMember: boolean | null; everyAdult: boolean | null };
export function utilityAllowance(input: { jurisdiction?: string; newYorkArea?: NewYorkArea | '' | null; alaskaUtilityRegion?: AlaskaUtilityRegion | '' | null; kind?: UtilityKind; size: number }): { kind: UtilityKind; published: boolean; allowanceCents: number; facts: Record<string, string | number | boolean> | null };
export function medicalDeduction(input: { jurisdiction?: string; elderlyOrDisabled: boolean; medicalCents: number }): { deductionCents: number; standard: boolean; thresholdCents: number; worksheetMedicalCents: number };
export function shownRule(id: string, facts?: Record<string, string | number | boolean>, keep?: (source: Source) => boolean): { rule: LineRule; sources: Source[] };
