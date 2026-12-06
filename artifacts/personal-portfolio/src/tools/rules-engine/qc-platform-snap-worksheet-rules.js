// The tax credits and SNAP screening asks qc_platform's calc() for the FNS-380 worksheet, which reads only rules in
// snap.json (41 of them, for the 48 States and DC). Importing just that file, with the jurisdiction tree, keeps the
// other 23 rule files out of the screening page's download. tests/rules-engine-checks.test.mjs checks that this rule
// set gives the same answer as the full one (qc-platform-rules.js) for every rule the screening reads.
import snap from './qc-platform/settings/rules/snap.json' with { type: 'json' };
import jurisdictionFile from './qc-platform/reference_data/jurisdictions.json' with { type: 'json' };
import { RuleSet } from './qc-platform/server/rules/ruleset.ts';
import { JurisdictionTree } from './qc-platform/server/rules/jurisdictions.ts';

export function loadSnapWorksheetRuleSet() {
  // Same checks as readRuleFiles() and readJurisdictionFile() in qc_platform, without reading from disk.
  if (!Array.isArray(snap.rules)) throw new Error('snap.json: expected a "rules" array');
  if (!Array.isArray(jurisdictionFile.jurisdictions)) throw new Error('Expected a "jurisdictions" array');
  return new RuleSet(snap.rules, new JurisdictionTree(jurisdictionFile.jurisdictions));
}
