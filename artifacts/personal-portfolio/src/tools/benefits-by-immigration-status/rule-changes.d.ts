// Types for rule-changes.js.
export type ChangeKind = 'in-force' | 'proposed' | 'paused' | 'struck-down' | 'opinion';
export interface RuleChange {
  id: string;
  program: string;
  statuses: 'all' | string[];
  kind: ChangeKind;
  date: string;
  commentsClose?: string;
  underWhy?: boolean;
  line: string;
  detail: string;
  sources: { label: string; url: string; checkedOn: string }[];
}
export const CHANGE_KINDS: ChangeKind[];
export function whereItStands(change: RuleChange, today: string): string;
export function changesFor(changes: RuleChange[], programId: string, statusId?: string): RuleChange[];
export function changeBesideAnswer(changes: RuleChange[], answered: { group: string; words: string }, today: string): RuleChange | undefined;
export function commentsLine(change: RuleChange, today: string): string | null;
