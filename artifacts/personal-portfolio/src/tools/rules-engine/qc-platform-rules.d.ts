// Types for qc-platform-rules.js, so the site type-checks without compiling the copied qc_platform code.
type QcRuleRecord = { id: string; jurisdiction: string; value?: unknown; effective?: { from?: string }; source?: { citation?: string } };
export const QC_RULE_FILES: Record<string, { rules: QcRuleRecord[] }>;
export const QC_RULE_RECORDS: QcRuleRecord[];
export function loadQcRuleSet(): unknown;
