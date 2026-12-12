// Types for run-rule.js, so the site's pages type-check against the copied shared rules.
export type RuleValue = number | boolean | string | Record<string, number>;
export type Facts = Record<string, number | boolean | string>;
export interface RuleSource { label: string; url: string; detail: string | null }
export interface RuleExplanation { id: string; title: string; statement: string | null; versionFrom: string; inForceFrom: string; evidenceTier: number | null; sources: RuleSource[] }
export class RuleError extends Error {}
export class RuleBook {
  constructor(records?: unknown[]);
  value(id: string, facts: Facts, day: string): RuleValue;
  explain(id: string, day: string): RuleExplanation;
  inForceFrom(id: string, day: string): string;
}
export const RULE_BOOK: RuleBook;
export const RULES_RELEASE: { repository: string; commit: string };
