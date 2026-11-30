// The SNAP medical exemption form checker. form-checks.json holds the federal rule's text for each check
// (7 CFR 273.24(c)(2) and (l)), what each agency form says on that point and the result, all read on their
// official pages on the date in `checkedOn`. The site page and the offline file both draw from this module.
import DATA from './form-checks.json' with { type: 'json' };

export type Status = 'follows' | 'asks-more' | 'leaves-out' | 'mixed';
export type SourceKey = keyof typeof DATA.sources;
export interface Link { label: string; url: string }
export interface Check { id: string; name: string; paragraph: string; rule: string; plain: string }
export interface Audience { id: string; who: string; answer: string; link: string; target: string }
export interface Term { term: string; meaning: string; source?: string }
export interface Result { status: Status; says: string }
export interface AgencyForm {
  id: string;
  agency: string;
  short: string;
  name: string;
  revised: string;
  url: string;
  also: Link[];
  results: Record<string, Result>;
}

export const STATUSES: Status[] = ['follows', 'asks-more', 'leaves-out', 'mixed'];
export const STATUS_LABELS = DATA.statuses as Record<Status, string>;
export const CHECKS: Check[] = DATA.checks;
export const FORMS = DATA.forms as AgencyForm[];
export const SOURCES: Record<SourceKey, Link> = DATA.sources;
export const MODEL_FORM = DATA.modelForm;
export const AUDIENCES: Audience[] = DATA.audiences;
export const GLOSSARY: Term[] = DATA.glossary;
export const CHECKED_ON = DATA.checkedOn;
export const OFFLINE_FILE = 'downloads/snap-medical-exemption-form-checker.html';

/** November 30, 2026, from 2026-11-30. */
export const longDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The rule's link with the paragraph a check relies on, as "7 CFR 273.24(c)(2)(iii)". */
export const ruleCitation = (check: Check): Link => ({ label: `${SOURCES.rule.label}${check.paragraph}`, url: SOURCES.rule.url });

/** How many checks of a form landed on each result. */
export function countResults(form: AgencyForm): Record<Status, number> {
  return CHECKS.reduce(
    (counts, check) => ({ ...counts, [form.results[check.id].status]: counts[form.results[check.id].status] + 1 }),
    { follows: 0, 'asks-more': 0, 'leaves-out': 0, mixed: 0 } as Record<Status, number>,
  );
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const checksIn = (count: number) => `${NUMBER_WORDS[count] ?? count} ${count === 1 ? 'check' : 'checks'}`;

/** One sentence on where a form parts from the rule, for its heading and the offline summary. */
export function summarize(form: AgencyForm): string {
  const counts = countResults(form);
  const parts = [
    counts['asks-more'] > 0 ? `asks for more than the rule on ${checksIn(counts['asks-more'])}` : '',
    counts['leaves-out'] > 0 ? `leaves out part of the rule on ${checksIn(counts['leaves-out'])}` : '',
    counts.mixed > 0 ? `partly follows it on ${checksIn(counts.mixed)}` : '',
  ].filter(Boolean);
  if (parts.length === 0) return `This form follows the rule on all ${checksIn(CHECKS.length)}.`;
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
  return `This form ${joined}.`;
}

/** The forms that put a given check on the form itself, by short name. */
export const formsWhere = (checkId: string, status: Status) => FORMS.filter((form) => form.results[checkId].status === status).map((form) => form.short);

/** Throws when the data has a gap: a check a form leaves blank, an unknown result, or a link that is not https. */
export function checkData() {
  const urls = [...Object.values(SOURCES).map((source) => source.url), ...FORMS.flatMap((form) => [form.url, ...form.also.map((link) => link.url)])];
  const problems = [
    ...urls.filter((url) => !url.startsWith('https://')).map((url) => `Not an https link: ${url}`),
    ...FORMS.flatMap((form) => CHECKS
      .filter((check) => {
        const result = form.results[check.id];
        return !result || !STATUSES.includes(result.status) || result.says.trim() === '';
      })
      .map((check) => `${form.id} has no result for ${check.id}`)),
    ...FORMS.filter((form) => Object.keys(form.results).length !== CHECKS.length).map((form) => `${form.id} has a result for a check that does not exist`),
    ...[...MODEL_FORM.why, ...GLOSSARY].filter((item) => item.source !== undefined && !(item.source in SOURCES)).map((item) => `Unknown source ${item.source}`),
  ];
  if (problems.length > 0) throw new RangeError(problems.join('; '));
  return true;
}
