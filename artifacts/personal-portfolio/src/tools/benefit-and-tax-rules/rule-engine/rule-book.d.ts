// Types for rule-book.js, for apps written in TypeScript.
export type RuleValue = number | boolean | string | Record<string, number>;
export type Facts = Record<string, number | boolean | string>;
export interface RuleSource { label: string; url: string; detail: string | null }
export interface RuleExplanation { id: string; title: string; statement: string | null; versionFrom: string; inForceFrom: string; evidenceTier: number | null; sources: RuleSource[] }
export class RuleError extends Error {}
export class RuleBook {
  constructor(records: unknown[], options?: { includeDrafts?: boolean });
  rule(id: string): unknown;
  versionOn(id: string, day: string): unknown;
  value(id: string, facts: Facts, day: string): RuleValue;
  explain(id: string, day: string): RuleExplanation;
  inForceFrom(id: string, day: string): string;
}
