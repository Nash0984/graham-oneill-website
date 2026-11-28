// Loads the copied rule files the same way jawn_the_younger's src/mcp/server.js loadRules() does, but by
// import, so the browser and Node read the same bytes. Each file is checked before it is used.
import snapFy2026 from './jawn-the-younger/rules/snap-fy2026.json' with { type: 'json' };
import snapFy2027 from './jawn-the-younger/rules/snap-fy2027.json' with { type: 'json' };
import abawdBefore2025 from './jawn-the-younger/rules/abawd/abawd-pl118-5.json' with { type: 'json' };
import abawd from './jawn-the-younger/rules/abawd/abawd-pl119-21.json' with { type: 'json' };
import medicaid from './jawn-the-younger/rules/medicaid/medicaid-community-engagement-pl119-21.json' with { type: 'json' };
import deductionsFy2026 from './jawn-the-younger/rules/snap-jurisdiction-deductions/snap-jurisdiction-deductions-fy2026.json' with { type: 'json' };
import deductionsFy2027 from './jawn-the-younger/rules/snap-jurisdiction-deductions/snap-jurisdiction-deductions-fy2027.json' with { type: 'json' };
import { validateRuleSet } from './jawn-the-younger/src/calculation/snapRules.js';
import { validateJurisdictionDeductions } from './jawn-the-younger/src/calculation/snapJurisdictionDeductions.js';
import { checkAbawdRulePeriods, checkAbawdRules } from './jawn-the-younger/src/partners/abawdRules.js';
import { checkMedicaidCommunityEngagementRules } from './jawn-the-younger/src/calculation/checkMedicaidCommunityEngagement.js';

const checked = (label, problems, value) => {
  if (problems.length > 0) throw new Error(`${label} is invalid: ${problems.join('; ')}`);
  return value;
};

export function loadRuleContext() {
  const snapRuleSets = [snapFy2026, snapFy2027].map((set) => checked(`Rule file ${set.id}`, validateRuleSet(set), set));
  const snapJurisdictionDeductions = [deductionsFy2026, deductionsFy2027]
    .map((set) => checked(`Jurisdiction deduction file ${set.id}`, validateJurisdictionDeductions(set, snapRuleSets), set));
  return {
    clock: () => new Date(),
    snapRuleSets,
    snapJurisdictionDeductions,
    abawdRules: checkAbawdRules(abawd),
    abawdRulePeriods: checkAbawdRulePeriods([abawdBefore2025, abawd]),
    medicaidCommunityEngagementRules: checkMedicaidCommunityEngagementRules(medicaid),
  };
}
