// The five-year wait as dates. 8 U.S.C. 1613(a) counts five years "beginning on the date of the alien's entry into the
// United States with a status within the meaning of the term 'qualified alien'". For a green card holder that is the
// card's Resident Since date, unless an earlier qualifying status, such as asylum or parole for a year, started the
// count sooner. So the day worked out here is the latest day the wait can end, and the page says "at the latest".
// Days are YYYY-MM-DD text, compared as text, so no time zone can move one.

/** The length of the wait, 8 U.S.C. 1613(a). */
export const WAIT_YEARS = 5;
/** The oldest year the date question takes: nobody living has held a status since before it. */
const FIRST_YEAR = 1900;
const TWO_DIGITS = 2;
const FOUR_DIGITS = 4;
const CENTURY = 100;
/** A green card prints the day it expires, up to 10 years ahead, beside Resident Since. */
const CARD_LASTS_YEARS = 10;

const iso = (year, month, day) => `${String(year).padStart(FOUR_DIGITS, '0')}-${String(month).padStart(TWO_DIGITS, '0')}-${String(day).padStart(TWO_DIGITS, '0')}`;

/** The first day after the wait: the same day five years on. A wait that starts on February 29 ends on March 1 of a year with no February 29. */
export function waitEndsOn(startDay) {
  const [year, month, day] = startDay.split('-').map(Number);
  const end = new Date(Date.UTC(year + WAIT_YEARS, month - 1, day));
  return iso(end.getUTCFullYear(), end.getUTCMonth() + 1, end.getUTCDate());
}

/** Whether the wait that started on a day is over by today. */
export const waitIsOver = (startDay, today) => waitEndsOn(startDay) <= today;

/**
 * A green card prints the year with two digits (10/25/20). Read it as the latest year that is not after this one. A year
 * within the next 10 is the card's expiry date typed by mistake, so it stays in the future and the date question refuses it.
 */
function fullYear(typed, today) {
  const year = Number(typed);
  if (typed.length !== TWO_DIGITS) return year;
  const thisYear = Number(today.slice(0, FOUR_DIGITS));
  const inThisCentury = thisYear - (thisYear % CENTURY) + year;
  return inThisCentury <= thisYear + CARD_LASTS_YEARS ? inThisCentury : inThisCentury - CENTURY;
}

/**
 * The day typed into the month, day and year fields: { day } when it is a real day up to today, { empty: true } when all
 * three are blank, or { error, field } with what to fix and the field to go to.
 */
export function readStartDay({ month, day, year }, today) {
  const typed = { month: month.trim(), day: day.trim(), year: year.trim() };
  const missing = ['month', 'day', 'year'].filter((field) => typed[field] === '');
  if (missing.length === 3) return { empty: true };
  if (missing.length > 0) return { error: `The date must include a ${missing.join(' and a ')}`, field: missing[0] };
  const digits = (text, lengths) => /^\d+$/u.test(text) && lengths.includes(text.length);
  if (!digits(typed.month, [1, 2]) || Number(typed.month) < 1 || Number(typed.month) > 12) return { error: 'The month must be a number from 1 to 12', field: 'month' };
  if (!digits(typed.year, [TWO_DIGITS, FOUR_DIGITS]) || fullYear(typed.year, today) < FIRST_YEAR) return { error: 'The year must have 2 or 4 numbers, such as 20 or 2020', field: 'year' };
  const fullDate = [fullYear(typed.year, today), Number(typed.month), Number(typed.day)];
  const lastDay = new Date(Date.UTC(fullDate[0], fullDate[1], 0)).getUTCDate();
  if (!digits(typed.day, [1, 2]) || fullDate[2] < 1 || fullDate[2] > lastDay) return { error: `The day must be a number from 1 to ${lastDay} for that month`, field: 'day' };
  const start = iso(...fullDate);
  if (start > today) return { error: 'The date must be today or in the past', field: 'year' };
  return { day: start };
}
