// Loads every qc_platform rule file by import, in file-name order, as qc_platform's rules/load.ts reads
// settings/rules/*.json from disk, and builds the same RuleSet with the delivered jurisdiction tree. The site runs
// the same engine: snap.json holds the FNS-380 worksheet and the QC variance rules, snap-qc-liability.json the
// benefit cost-share tiers, and the other files the rest of qc_platform's programs and jurisdictions.
import educationCredits from './qc-platform/settings/rules/education-credits.json' with { type: 'json' };
import federalEitc from './qc-platform/settings/rules/federal-eitc.json' with { type: 'json' };
import medicaidChipRenewal from './qc-platform/settings/rules/medicaid-chip-renewal.json' with { type: 'json' };
import snapEligibility from './qc-platform/settings/rules/snap-eligibility.json' with { type: 'json' };
import snapMailIntake from './qc-platform/settings/rules/snap-mail-intake.json' with { type: 'json' };
import snapProcedure from './qc-platform/settings/rules/snap-procedure.json' with { type: 'json' };
import snapQcLiability from './qc-platform/settings/rules/snap-qc-liability.json' with { type: 'json' };
import snapQcProcedure from './qc-platform/settings/rules/snap-qc-procedure.json' with { type: 'json' };
import snapQcSampling from './qc-platform/settings/rules/snap-qc-sampling.json' with { type: 'json' };
import snapStateBbce from './qc-platform/settings/rules/snap-state-bbce.json' with { type: 'json' };
import snapStateOptions from './qc-platform/settings/rules/snap-state-options.json' with { type: 'json' };
import snapStateRegsCa from './qc-platform/settings/rules/snap-state-regs-ca.json' with { type: 'json' };
import snapStateRegsDe from './qc-platform/settings/rules/snap-state-regs-de.json' with { type: 'json' };
import snapStateRegsIl from './qc-platform/settings/rules/snap-state-regs-il.json' with { type: 'json' };
import snapStateRegsMd from './qc-platform/settings/rules/snap-state-regs-md.json' with { type: 'json' };
import snapStateRegsMe from './qc-platform/settings/rules/snap-state-regs-me.json' with { type: 'json' };
import snapStateRegsNj from './qc-platform/settings/rules/snap-state-regs-nj.json' with { type: 'json' };
import snapStateRegsNy from './qc-platform/settings/rules/snap-state-regs-ny.json' with { type: 'json' };
import snapStateRegsPa from './qc-platform/settings/rules/snap-state-regs-pa.json' with { type: 'json' };
import snapStateRegsVa from './qc-platform/settings/rules/snap-state-regs-va.json' with { type: 'json' };
import snapStateSamplingKs from './qc-platform/settings/rules/snap-state-sampling-ks.json' with { type: 'json' };
import snapStateUtility from './qc-platform/settings/rules/snap-state-utility.json' with { type: 'json' };
import snap from './qc-platform/settings/rules/snap.json' with { type: 'json' };
import stateIncomePolicy from './qc-platform/settings/rules/state-income-policy.json' with { type: 'json' };
import jurisdictionFile from './qc-platform/reference_data/jurisdictions.json' with { type: 'json' };
import { RuleSet } from './qc-platform/server/rules/ruleset.ts';
import { JurisdictionTree } from './qc-platform/server/rules/jurisdictions.ts';

/** The rule files copied from qc_platform, by file name, in the order readRuleFiles() reads them. */
export const QC_RULE_FILES = {
  'education-credits.json': educationCredits,
  'federal-eitc.json': federalEitc,
  'medicaid-chip-renewal.json': medicaidChipRenewal,
  'snap-eligibility.json': snapEligibility,
  'snap-mail-intake.json': snapMailIntake,
  'snap-procedure.json': snapProcedure,
  'snap-qc-liability.json': snapQcLiability,
  'snap-qc-procedure.json': snapQcProcedure,
  'snap-qc-sampling.json': snapQcSampling,
  'snap-state-bbce.json': snapStateBbce,
  'snap-state-options.json': snapStateOptions,
  'snap-state-regs-ca.json': snapStateRegsCa,
  'snap-state-regs-de.json': snapStateRegsDe,
  'snap-state-regs-il.json': snapStateRegsIl,
  'snap-state-regs-md.json': snapStateRegsMd,
  'snap-state-regs-me.json': snapStateRegsMe,
  'snap-state-regs-nj.json': snapStateRegsNj,
  'snap-state-regs-ny.json': snapStateRegsNy,
  'snap-state-regs-pa.json': snapStateRegsPa,
  'snap-state-regs-va.json': snapStateRegsVa,
  'snap-state-sampling-ks.json': snapStateSamplingKs,
  'snap-state-utility.json': snapStateUtility,
  'snap.json': snap,
  'state-income-policy.json': stateIncomePolicy,
};

/** Every rule record copied from qc_platform, in file order. */
export const QC_RULE_RECORDS = Object.entries(QC_RULE_FILES).flatMap(([file, data]) => {
  // Same check as readRuleFiles() in rules/store.ts.
  if (!Array.isArray(data.rules)) throw new Error(`${file}: expected a "rules" array`);
  return data.rules;
});

export function loadQcRuleSet() {
  // Same check as readJurisdictionFile() in rules/jurisdictions.ts, without reading from disk.
  if (!Array.isArray(jurisdictionFile.jurisdictions)) throw new Error('Expected a "jurisdictions" array');
  return new RuleSet(QC_RULE_RECORDS, new JurisdictionTree(jurisdictionFile.jurisdictions));
}
