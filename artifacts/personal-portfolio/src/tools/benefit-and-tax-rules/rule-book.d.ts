// Types for rule-book.js, so the site's pages type-check against the copied shared rules and engine.
import type { RuleBook } from './rule-engine/rule-book.js';

export { RuleBook, RuleError } from './rule-engine/rule-book.js';
export type { Facts, RuleExplanation, RuleSource, RuleValue } from './rule-engine/rule-book.js';
export const RULE_BOOK: RuleBook;
export const RULES_RELEASE: { repository: string; commit: string };
export const RULES_LOADED: boolean;
export const RULES_SOURCE: 'rules API' | 'bundled copy' | null;
