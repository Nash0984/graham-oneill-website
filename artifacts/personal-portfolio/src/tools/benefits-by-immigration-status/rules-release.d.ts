// Types for rules-release.js.
export interface Basis { label: string; url: string; quote?: string; read?: string }
export interface FederalAnswer { answer: string; basis: Basis[] }
export interface PlaceRuleAnswer { id: string; program: string; statuses: string[]; answer: string; sources: Basis[] }
export interface RuleVersion { effective: { from: string; to?: string }; status: string; legal_basis?: unknown[]; logic: { hitPolicy: string; cases: { priority: number; when: { op: string; args: [{ fact: string }, string] }; then: string; legal_basis?: { citation: string; url: string; quote?: string; role?: string; retrieved_at?: string }[] }[] } }
export interface ImmigrationRuleRecord { id: string; title: string; statement: string; jurisdiction: string; program: string; versions: RuleVersion[] }
export const RULES_SOURCE: 'rules API' | 'bundled copy' | null;
export const RULES_LOADED: boolean;
export const IMMIGRATION_RULES: ImmigrationRuleRecord[];
export const RELEASE_COMMIT: string;
export function versionOn(record: ImmigrationRuleRecord, date: string): RuleVersion | undefined;
export function withHeldRules(released: ImmigrationRuleRecord[], held: ImmigrationRuleRecord[]): ImmigrationRuleRecord[];
export interface NextAnswer { date: string; answer: string }
export function nextAnswerIn(record: ImmigrationRuleRecord, statusId: string, date: string): NextAnswer | undefined;
export function nextAnswerOn(programId: string, statusId: string, date: string, placeRuleId?: string): NextAnswer | undefined;
export function tablesOn(date: string, records?: ImmigrationRuleRecord[]): { federal: Map<string, FederalAnswer>; places: Map<string, PlaceRuleAnswer[]> };
export function placeRulesOn<Text extends { id: string; answer?: string }>(placeId: string, texts: readonly Text[], date: string): { rule: PlaceRuleAnswer; text: Text }[];
export function federalAnswerOn(programId: string, statusId: string, date: string): FederalAnswer | undefined;
export function opensAfterTheWait(federalAnswer: string | undefined, placeRule?: { answer: string; opensAfterWait?: boolean }): boolean;
