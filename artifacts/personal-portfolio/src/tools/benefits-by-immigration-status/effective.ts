/** An answer that changes on a day the law sets, so the page needs no edit on that day. */
export interface EffectiveAnswer {
  /** The first day (YYYY-MM-DD) the answer holds. */
  from: string;
  program: string;
  statuses: string[];
  answer: string;
}

/**
 * The answer for a status and program on a day: the newest change that has begun by that day, or else the answer in the
 * table. ISO days compare as text.
 */
export function answerOn(base: string, statusId: string, programId: string, today: string, changes: readonly EffectiveAnswer[]): string {
  const begun = changes
    .filter((change) => change.program === programId && change.statuses.includes(statusId) && change.from <= today)
    .sort((a, b) => a.from.localeCompare(b.from));
  return begun.at(-1)?.answer ?? base;
}
