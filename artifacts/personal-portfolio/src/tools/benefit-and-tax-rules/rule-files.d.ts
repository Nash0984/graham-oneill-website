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
