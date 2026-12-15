// Types for rule-book.js, for apps written in TypeScript.
export type RuleValue = number | boolean | string | unknown[] | Record<string, unknown>;
export type Facts = Record<string, number | boolean | string | unknown[] | Record<string, unknown>>;
export interface RuleSource { label: string; url: string; detail: string | null }
export interface RuleExplanation { id: string; title: string; statement: string | null; versionFrom: string; inForceFrom: string; evidenceTier: number | null; sources: RuleSource[] }
export interface TraceSource { citation: string; url: string | null; role: string; quoteSha256: string | null }
export interface TraceEntry {
  id: string;
  title: string;
  jurisdiction: string | null;
  kind: string | null;
  unit: string | null;
  period: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  status: string;
  overridden: boolean;
  value: RuleValue;
  reads: Record<string, unknown>;
  evidenceTier: number | null;
  matchedCase: { index: number; priority: number; legalBasis: TraceSource[] } | null;
  sources: TraceSource[];
}
export interface FlipPointStep { delta: number; value: number; from: RuleValue; to: RuleValue }
export interface FlipPointResult { fact: string; start: number; base: RuleValue; up: FlipPointStep | null; down: FlipPointStep | null }
export function isIsoDate(value: unknown): value is string;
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
  trace(id: string, facts: Facts, day: string): { value: RuleValue; trace: TraceEntry[] };
  missingFacts(id: string, facts: Facts, day: string): string[];
  flipPoint(id: string, facts: Facts, day: string, factKey: string, options?: { step?: number; limit?: number; min?: number }): FlipPointResult;
  checkGovernance(day: string): { ok: boolean; problems: string[] };
  explain(id: string, day: string): RuleExplanation;
  inForceFrom(id: string, day: string): string;
}
