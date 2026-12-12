// The site's own file beside the copied rules: it builds the rule book the screening reads from rules.json and the
// rules repository's engine, rule-engine/rule-book.js, which scripts/rules-loading/copy-benefit-and-tax-rules.mjs
// copies byte for byte. The engine reads only active rule versions. The SNAP worksheet, Medicaid and CHIP, and WIC and LIHEAP
// screens build their own books from RuleBook and the rule files they load.
import RULES from './rules.json' with { type: 'json' };
import RELEASE from './release.json' with { type: 'json' };
import { RuleBook, RuleError } from './rule-engine/rule-book.js';

export { RuleBook, RuleError };
export const RULE_BOOK = new RuleBook(RULES);
export const RULES_RELEASE = { repository: RELEASE.repository, commit: RELEASE.commit };
