// Types for rule-files.js: the seven rule lists, as the browser reads them.
export type BrowserRule = { id: string; title: string; statement?: string; jurisdiction: string; program: string; kind: string; unit: string; period: string; versions: unknown[] };
export const RULES_SOURCE: 'rules API' | 'bundled copy' | null;
export const RULES_LOADED: boolean;
export const RULES: BrowserRule[];
export const SNAP_WORKSHEET_RULES: BrowserRule[];
export const MEDICAID_AND_CHIP_RULES: BrowserRule[];
export const WIC_AND_LIHEAP_RULES: BrowserRule[];
export const SCHOOL_MEALS_AND_SUMMER_EBT_RULES: BrowserRule[];
export const TANF_RULES: BrowserRule[];
export const STATE_EITC_RULES: BrowserRule[];
export type RuleFiles = Record<'rules' | 'snapWorksheet' | 'medicaidAndChip' | 'wicAndLiheap' | 'schoolMealsAndSummerEbt' | 'tanf' | 'stateEitc', BrowserRule[]>;
export function rulesFromApi(release: Record<string, unknown>, fetchRules?: typeof fetch): Promise<RuleFiles>;
export function loadRuleFiles(options: { release: Record<string, unknown>; inBrowser: boolean; fetchRules?: typeof fetch; bundled: () => Promise<RuleFiles> }): Promise<{ files: RuleFiles; source: 'rules API' | 'bundled copy' | null }>;
