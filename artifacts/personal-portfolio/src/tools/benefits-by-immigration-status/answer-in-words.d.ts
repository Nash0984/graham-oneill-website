// Types for answer-in-words.js.
export type AnswerGroup = 'now' | 'after-the-wait' | 'depends' | 'not-settled' | 'no';
export interface AnswerWords { group: AnswerGroup; words: string; later: string | null; waitOver: boolean }
interface CrosswalkWords {
  answers: Record<string, { mark: string; word: string }>;
  statuses: { id: string }[];
  whoItDependsOn: { program: string; statuses: string[]; who: string }[];
}
export const ANSWER_GROUPS: AnswerGroup[];
export function writtenDay(day: string): string;
export function whoItDependsOn(crosswalk: CrosswalkWords, programId: string, statusId: string): string | undefined;
export function hasNoStatusTest(crosswalk: CrosswalkWords, programId: string, federalAnswer: (programId: string, statusId: string) => string | undefined): boolean;
export function answerInWords(input: {
  crosswalk: CrosswalkWords;
  programId: string;
  statusId: string;
  federal: string;
  place?: { answer: string; word: string; opensAfterWait?: boolean; onlyDuringTheWait?: boolean };
  startDay?: string;
  today: string;
}): AnswerWords;
