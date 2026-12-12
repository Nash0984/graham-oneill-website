// The site's own file beside the rules: it builds the rule book the screening reads from rules.json's list (loaded by
// rule-files.js, from the rules API or the bundled copy) and the rules repository's engine, rule-engine/rule-book.js,
// which scripts/rules-loading/copy-benefit-and-tax-rules.mjs copies byte for byte. The engine reads only active rule
// versions. The SNAP worksheet, Medicaid and CHIP, and WIC and LIHEAP screens build their own books from RuleBook and
// the lists rule-files.js loads.
import { RULES, RULES_LOADED, RULES_SOURCE } from './rule-files.js';
import RELEASE from './release.json' with { type: 'json' };
import { RuleBook, RuleError } from './rule-engine/rule-book.js';

export { RuleBook, RuleError, RULES_LOADED, RULES_SOURCE };
export const RULE_BOOK = new RuleBook(RULES);
export const RULES_RELEASE = { repository: RELEASE.repository, commit: RELEASE.commit };
