// Types for citations.js.
import type { RuleExplanation } from '../benefit-and-tax-rules/rule-book.js';

export function plainCitation(label: string): string;
export function citationReadDay(label: string): string | undefined;
export function withPlainCitations(explained: RuleExplanation): RuleExplanation;
