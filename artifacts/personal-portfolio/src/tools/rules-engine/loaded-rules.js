// Loads the rule files built from Graham O'Neill's rules workbook, parameter register and rule sheets
// (loaded-rules/index.js, built by scripts/rules-loading/build_loaded_rules.py) and adds them to qc_platform's rule
// set, so the same engine resolves, lints and evaluates them. The records use qc_platform's rule record format, so
// the files could move into qc_platform's settings/rules folder unchanged. No page imports this module yet, so the
// loaded files are not in any page's download.
import { LOADED_RULE_FILES } from './loaded-rules/index.js';
import { QC_RULE_RECORDS } from './qc-platform-rules.js';
import jurisdictionFile from './qc-platform/reference_data/jurisdictions.json' with { type: 'json' };
import { RuleSet } from './qc-platform/server/rules/ruleset.ts';
import { JurisdictionTree } from './qc-platform/server/rules/jurisdictions.ts';

export { LOADED_RULE_FILES };

/** Every loaded rule record, in load order: TANF, LIHEAP, WIC, child care, Medicaid and CHIP first. */
export const LOADED_RULE_RECORDS = Object.entries(LOADED_RULE_FILES).flatMap(([file, data]) => {
  if (!Array.isArray(data.rules)) throw new Error(`${file}: expected a "rules" array`);
  return data.rules;
});

/** qc_platform's rules and the loaded rules in one rule set, with the delivered jurisdiction tree. */
export function loadRuleSetWithLoadedRules() {
  if (!Array.isArray(jurisdictionFile.jurisdictions)) throw new Error('Expected a "jurisdictions" array');
  return new RuleSet([...QC_RULE_RECORDS, ...LOADED_RULE_RECORDS], new JurisdictionTree(jurisdictionFile.jurisdictions));
}
