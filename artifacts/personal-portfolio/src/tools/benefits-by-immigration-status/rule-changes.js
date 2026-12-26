// What changed in the rule behind an answer, and where that change stands today: in force, proposed, paused by a court,
// struck down by a court, or a Justice Department opinion. The list lives in rule-changes.json. This file picks the changes that touch
// one program and status and puts each one's day into words. It holds no answers and returns none: an answer comes only
// from the rules in force on the day (rules-release.js), so a proposed or paused rule can be shown but never applied.
import { writtenDay } from './answer-in-words.js';

/** The kinds a change can have, each with the words for where it stands on a day. */
const STANDS = {
  'in-force': (change, today) => (change.date <= today ? `In force since ${writtenDay(change.date)}` : `Starts ${writtenDay(change.date)}`),
  proposed: (change) => `Proposed ${writtenDay(change.date)}, not in force`,
  paused: (change) => `Paused by a court ${writtenDay(change.date)}`,
  'struck-down': (change) => `Struck down by a court ${writtenDay(change.date)}`,
  opinion: (change) => `Justice Department opinion, ${writtenDay(change.date)}`,
};
export const CHANGE_KINDS = Object.keys(STANDS);

/** Where a change stands on a day, in words. */
export const whereItStands = (change, today) => STANDS[change.kind](change, today);

/** When the public can comment on a proposed rule, or nothing for any other change. */
export const commentsLine = (change, today) => (change.commentsClose ? `Comments ${change.commentsClose < today ? 'closed' : 'close'} ${writtenDay(change.commentsClose)}.` : null);

/** The changes that touch a program and, when one is given, a status, in the order the list gives them. */
export const changesFor = (changes, programId, statusId) => changes.filter((change) => (
  change.program === programId && (change.statuses === 'all' || (statusId !== undefined && change.statuses.includes(statusId)))
));

/**
 * The one change an answer shows beside its words; the rest wait under its "Why?". A change the words already date, such as
 * "Yes for 2026, ends in 2027", is not said twice. Beside a no, only a change in force shows: it is why the answer is no, while a
 * proposed or paused rule would leave the no as it is.
 */
export function changeBesideAnswer(changes, { group, words }, today) {
  const year = (change) => change.date.slice(0, 4);
  return changes.find((change) => !change.underWhy
    && !(change.date > today && words.includes(year(change)))
    && (group !== 'no' || change.kind === 'in-force'));
}
