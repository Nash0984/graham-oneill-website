// One program's answer for one person, in words: which of five groups it falls in and what to say beside its name.
// The answer code comes from the rules release (rules-release.js). The words come from crosswalk.json and
// jurisdiction-rules.json. The day the five-year wait started, when the visitor gives it, turns "after the five-year
// wait" into a date, or into a yes once that date has passed. This file adds no answer of its own.
import { opensAfterTheWait } from './rules-release.js';
import { waitEndsOn } from './five-year-wait.js';

/** The groups an answer page shows, in order: what to do now comes first. */
export const ANSWER_GROUPS = ['now', 'after-the-wait', 'depends', 'not-settled', 'no'];
const GROUP_OF = { Y: 'now', E: 'now', W: 'after-the-wait', S: 'depends', C: 'not-settled', U: 'not-settled', N: 'no' };

export const writtenDay = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Who a "depends" answer turns on, for a program and a status, or undefined where the page words name nobody. */
export const whoItDependsOn = (crosswalk, programId, statusId) => crosswalk.whoItDependsOn.find((entry) => entry.program === programId && entry.statuses.includes(statusId))?.who;

/** A program no immigration status closes: every status reads yes, so its yes says nothing about this person. */
export const hasNoStatusTest = (crosswalk, programId, federalAnswer) => crosswalk.statuses.every((status) => federalAnswer(programId, status.id) === 'Y');

/** Medicare counts years living in the United States, not years since a status began (42 CFR 406.20(b)(2)(ii)). */
const COUNTS_RESIDENCE = 'mcr';

/**
 * The answer in words.
 * @param federal   the federal answer code
 * @param place     the jurisdiction's own rule ({ answer, word, opensAfterWait, onlyDuringTheWait }), or undefined
 * @param startDay  the day the five-year wait started, or undefined when it is not known
 * @returns { group, words, later, waitOver } `later` is a second sentence, for an answer that changes when the wait ends;
 *   `waitOver` is true when the answer is a yes because the wait has ended, so the jurisdiction's own rule no longer decides it
 */
export function answerInWords({ crosswalk, programId, statusId, federal, place, startDay, today }) {
  const code = place?.answer ?? federal;
  const opens = opensAfterTheWait(federal, place);
  const endsOn = startDay ? waitEndsOn(startDay) : null;
  const residence = programId === COUNTS_RESIDENCE;
  // A jurisdiction that pays during the wait has nothing left to pay for once the federal program opens.
  const paidDuringTheWait = federal === 'W' && place?.answer === 'Y';
  if (endsOn && endsOn <= today && (opens || paidDuringTheWait)) {
    return { group: 'now', words: residence ? 'Yes, if they lived in the United States for all of the last five years' : 'Yes. The five-year wait is over', later: null, waitOver: true };
  }
  // California pays for parolees' food help only until their five years are up; SNAP itself stays closed to them.
  if (endsOn && endsOn <= today && place?.onlyDuringTheWait) {
    return { group: GROUP_OF[federal], words: 'No. The state paid for it only during the five-year wait', later: null, waitOver: false };
  }
  const fromDay = endsOn ? `From ${writtenDay(endsOn)} at the latest` : 'After the five-year wait';
  if (code === 'W') {
    return { group: GROUP_OF.W, words: endsOn && residence ? `From ${writtenDay(endsOn)}, if they live in the United States until then` : fromDay, later: null, waitOver: false };
  }
  const words = place?.word ?? (code === 'S' ? whoItDependsOn(crosswalk, programId, statusId) : undefined) ?? crosswalk.answers[code].word;
  const later = code === 'S' && opens ? `Everyone else with this status: ${fromDay.charAt(0).toLowerCase()}${fromDay.slice(1)}` : null;
  return { group: GROUP_OF[code], words, later, waitOver: false };
}
