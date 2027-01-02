// Types for rule-book.js, for apps written in TypeScript.
export type RuleValue = number | boolean | string | unknown[] | Record<string, unknown>;
export type Facts = Record<string, number | boolean | string | unknown[] | Record<string, unknown>>;
export interface RuleSource { label: string; url: string; detail: string | null }
export interface RuleExplanation { id: string; title: string; statement: string | null; versionFrom: string; inForceFrom: string; status: string; sources: RuleSource[] }
export interface TraceSource { citation: string; url: string | null; role: string; quoteSha256: string | null }
export interface TraceEntry {
  id: string;
  title: string;
  jurisdiction: string | null;
  kind: string | null;
  entity: EntityType | null;
  unit: string | null;
  period: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  status: string;
  overridden: boolean;
  uprated?: { index: string; baseDate: string; baseIndex: number; targetIndex: number; roundingStep: number; roundingMode: string } | null;
  value: RuleValue;
  reads: Record<string, unknown>;
  matchedCase: { index: number; priority: number; legalBasis: TraceSource[] } | null;
  matchedCases?: Array<{ index: number; priority: number; legalBasis: TraceSource[] }>;
  sources: TraceSource[];
}
export interface FlipPointStep { delta: number; value: number; from: RuleValue; to: RuleValue }
export interface FlipPointResult { fact: string; start: number; base: RuleValue; up: FlipPointStep | null; down: FlipPointStep | null }
export function isIsoDate(value: unknown): value is string;
export function isTypedFact(raw: unknown): raw is { value: unknown; unit?: string; period?: string };
export type EntityType = 'person' | 'tax_unit' | 'snap_unit' | 'medicaid_household' | 'tanf_unit' | 'spm_unit' | 'household';
export const VALID_ENTITIES: readonly EntityType[];
export interface RosterMember {
  id?: string;
  age: number;
  relationship?: string;
  monthly_earned_income?: number;
  monthly_unearned_income?: number;
  gross_monthly_income?: number;
  annual_income?: number;
  annual_magi?: number;
  purchases_and_prepares_meals_together?: boolean;
  tax_filing_status?: string | null;
  claimed_as_dependent_by?: string | null;
  spouse_id?: string | null;
  parent_ids?: string[];
  is_disabled?: boolean;
  is_pregnant?: boolean;
  is_student?: boolean;
  /** Monthly Social Security benefit, in cents. Do not also put it in the unearned income fields. */
  social_security_monthly_benefit?: number;
  facts?: Facts;
}
export interface HouseholdRoster {
  members: RosterMember[];
  facts?: Facts;
}
export interface DerivedAssistanceUnit {
  id: string;
  entity: EntityType;
  headId: string;
  memberIds: string[];
  size: number;
  basis: { citation: string; reason: string };
  facts: Facts;
}
export interface DerivedUnitsResult {
  units: Record<EntityType, DerivedAssistanceUnit[]>;
  memberUnits: Record<string, Record<EntityType, string | null>>;
  sharedFacts: Facts;
  trace: Array<{ entity: EntityType; unitId: string; memberIds: string[]; citation: string; reason: string }>;
}
export class RosterError extends Error {
  code: string;
}
export function normalizeRoster(roster: HouseholdRoster): unknown;
export function deriveAssistanceUnits(roster: HouseholdRoster): DerivedUnitsResult;
export function factsForEntity(
  derived: DerivedUnitsResult,
  entity: EntityType,
  options?: { unitId?: string | null; memberId?: string | null; baseFacts?: Facts; book?: RuleBook | null; day?: string | null },
): { unit: DerivedAssistanceUnit; facts: Facts; socialSecurity: SocialSecurityFeed[] };
export function factsForMember(
  derived: DerivedUnitsResult,
  memberId: string,
): { memberId: string; facts: Facts };
export interface SocialSecurityFeed { rule: string; status: 'applied'; value: number | null; adds: string[] }
export const SOCIAL_SECURITY_INCOME_FEEDS: Readonly<Record<string, readonly { rule: string; adds: readonly string[] }[]>>;
export const SOCIAL_SECURITY_FEED_RULE_IDS: readonly string[];
export function applySocialSecurityIncome(book: RuleBook | null, entity: EntityType, facts: Facts, day: string | null): { facts: Facts; feeds: SocialSecurityFeed[] };
export type GeoLevel = 'zip' | 'municipality' | 'county_fips' | 'metro_area' | 'rating_area' | 'state';
export const DEFAULT_GEO_LEVELS: readonly ['zip', 'municipality', 'county_fips', 'metro_area', 'rating_area', 'state', 'US'];
export const PERIOD_PER_YEAR: Readonly<Record<'year' | 'month' | 'semimonth' | 'biweek' | 'week' | 'day', number>>;
export function resolveFactEntry(
  facts: Facts,
  factName: string,
  options?: { ruleId?: string | null },
): { found: boolean; key: string; raw: unknown };
export class RuleError extends Error {
  code?: string;
  missingFacts?: string[];
  ruleId?: string;
}
export class RuleBook {
  constructor(records: unknown[], options?: { includeDrafts?: boolean; overrides?: Record<string, unknown> | Map<string, unknown> | null });
  withOverrides(overrides: Record<string, unknown> | Map<string, unknown>): RuleBook;
  rule(id: string): unknown;
  versionOn(id: string, day: string): unknown;
  value(id: string, facts: Facts, day: string): RuleValue;
  evaluate(
    expr: unknown,
    env: {
      facts: Facts;
      day: string;
      stack: string[];
      trace?: TraceEntry[] | null;
      cache?: Map<string, RuleValue> | null;
      reads?: Record<string, unknown> | null;
      item?: unknown;
      rule?: unknown;
    },
  ): RuleValue | null | undefined;
  evaluateRoster(
    id: string,
    roster: HouseholdRoster,
    day: string,
    options?: { facts?: Facts; unitId?: string | null; memberId?: string | null; trace?: boolean },
  ): {
    value: RuleValue;
    entity: EntityType;
    unit: DerivedAssistanceUnit;
    derivedUnits: Record<EntityType, DerivedAssistanceUnit[]>;
    unitTrace: DerivedUnitsResult['trace'];
    trace?: TraceEntry[];
  };
  trace(id: string, facts: Facts, day: string): { value: RuleValue; trace: TraceEntry[] };
  missingFacts(id: string, facts: Facts, day: string): string[];
  flipPoint(id: string, facts: Facts, day: string, factKey: string, options?: { step?: number; limit?: number; min?: number }): FlipPointResult;
  checkGovernance(day: string): { ok: boolean; problems: string[] };
  explain(id: string, day: string): RuleExplanation;
  inForceFrom(id: string, day: string): string;
}
