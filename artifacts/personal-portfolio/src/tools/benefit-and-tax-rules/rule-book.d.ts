// Types for rule-book.js, so the site's pages type-check against the copied shared rules and engine.
import type { RuleBook } from './run-rule.js';

export { RuleBook, RuleError } from './run-rule.js';
export type { Facts, RuleExplanation, RuleSource, RuleValue } from './run-rule.js';
export const RULE_BOOK: RuleBook;
export const RULES_RELEASE: { repository: string; commit: string };
