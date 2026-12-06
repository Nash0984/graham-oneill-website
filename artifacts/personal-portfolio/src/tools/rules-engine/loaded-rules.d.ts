// Types for loaded-rules.js, so the site type-checks without compiling the copied qc_platform code.
type LoadedRuleRecord = { id: string; jurisdiction: string; program: string; kind: string; value?: unknown; effective: { from: string; to?: string }; source: { citation: string; tier: number } };
export const LOADED_RULE_FILES: Record<string, { rules: LoadedRuleRecord[] }>;
export const LOADED_RULE_RECORDS: LoadedRuleRecord[];
export function loadRuleSetWithLoadedRules(): unknown;
