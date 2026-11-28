// Loads the copied qc_platform rule files by import, as qc_platform's rules/load.ts loads them from
// settings/rules, and builds the same RuleSet with the delivered jurisdiction tree. snap.json holds the
// FNS-380 worksheet and the QC variance rules; snap-qc-liability.json holds the benefit cost-share tiers.
import snap from './qc-platform/settings/rules/snap.json' with { type: 'json' };
import liability from './qc-platform/settings/rules/snap-qc-liability.json' with { type: 'json' };
import jurisdictionFile from './qc-platform/reference_data/jurisdictions.json' with { type: 'json' };
import { RuleSet } from './qc-platform/server/rules/ruleset.ts';
import { JurisdictionTree } from './qc-platform/server/rules/jurisdictions.ts';

/** The rule records copied from qc_platform, in file order. */
export const QC_RULE_RECORDS = [...snap.rules, ...liability.rules];

export function loadQcRuleSet() {
  // Same check as readJurisdictionFile() in rules/jurisdictions.ts, without reading from disk.
  if (!Array.isArray(jurisdictionFile.jurisdictions)) throw new Error('Expected a "jurisdictions" array');
  return new RuleSet(QC_RULE_RECORDS, new JurisdictionTree(jurisdictionFile.jurisdictions));
}
