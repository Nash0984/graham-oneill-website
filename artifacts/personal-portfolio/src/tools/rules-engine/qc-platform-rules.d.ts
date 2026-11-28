// Types for qc-platform-rules.js, so the site type-checks without compiling the copied qc_platform code.
export const QC_RULE_RECORDS: { id: string; value: unknown; effective?: { from?: string }; source?: { citation?: string } }[];
export function loadQcRuleSet(): unknown;
