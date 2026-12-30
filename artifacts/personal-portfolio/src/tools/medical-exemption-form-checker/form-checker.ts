// The SNAP medical exemption form checker. form-checks.json holds the federal rule's text for each check
// (7 CFR 273.24(c)(2) and (l)), read on its official page on the date in `checkedOn`, and for each check a
// question about the form in front of the visitor, with the result each answer gives under that check's rule.
// The site page and the offline file both draw from this module.
import DATA from './form-checks.json' with { type: 'json' };

export type Status = 'follows' | 'asks-more' | 'leaves-out' | 'mixed';
/** A result, or `unsure` when the visitor could not tell what the form says. */
export type Verdict = Status | 'unsure';
export type SourceKey = keyof typeof DATA.sources;
/** A link to a source; `checkedOn` is the day its page was last read, from its own `checkedOn` in form-checks.json or the file's. */
export interface Link { label: string; url: string; checkedOn?: string | null }
export interface Answer {
  id: string;
  label: string;
  /** The result this answer gives. Signer boxes have none: the boxes ticked together give the result. */
  status?: Verdict;
  finding?: string;
  /** A signer the rule names. Leaving one unticked leaves it off the form. */
  required?: boolean;
  /** Ticking it clears the other boxes, as GOV.UK's "or" checkbox does. */
  exclusive?: boolean;
}
export interface Ask { question: string; hint: string; type: 'radio' | 'checkbox'; answers: Answer[] }
export type Program = 'snap' | 'medicaid';
/** A court ruling that changed the rule's text, with the order it comes from. */
export interface Ruling { text: string; source: SourceKey; detail: string; later?: SourceKey }
/** What the same part says for Medicaid, when a check serves both programs. */
export interface MedicaidRule { paragraph: string; source: SourceKey; rule: string; plain: string }
export interface Check {
  id: string;
  name: string;
  paragraph: string;
  rule: string;
  plain: string;
  ask: Ask;
  /** The programs whose rules this part checks. */
  programs: Program[];
  /** The source the rule text comes from. SNAP's rule when left out. */
  source?: SourceKey;
  medicaid?: MedicaidRule;
  /** A court ruling that set aside part of the rule's text. */
  ruling?: Ruling;
}
export interface Audience { id: string; who: string; answer: string; link: string; target: string }
export interface Term { term: string; meaning: string; source?: string }
export interface Finding { verdict: Verdict; finding: string }

export const STATUSES: Status[] = ['follows', 'asks-more', 'leaves-out', 'mixed'];
export const VERDICTS: Verdict[] = [...STATUSES, 'unsure'];
export const STATUS_LABELS = DATA.statuses as Record<Verdict, string>;
export const CHECKS = DATA.checks as unknown as Check[];
/** The first question: which program's rule to check against. It is not a check of the form. */
export const PROGRAM_QUESTION = DATA.programQuestion as unknown as Check;
export const PROGRAMS = DATA.programs as Record<Program, { name: string }>;
export type ProgramChoice = Program | 'both';
/** The checks for the program picked. With no choice yet, a visitor who came by a link gets every check. */
export const checksFor = (choice: string): Check[] => CHECKS.filter((check) => choice !== 'snap' && choice !== 'medicaid' ? true : check.programs.includes(choice));
export const SOURCES = Object.fromEntries(
  Object.entries(DATA.sources).map(([key, source]) => [key, { checkedOn: DATA.checkedOn, ...source }]),
) as Record<SourceKey, Link>;
export const MODEL_FORM = DATA.modelForm;
export const AUDIENCES: Audience[] = DATA.audiences;
export const GLOSSARY: Term[] = DATA.glossary;
export const CHECKED_ON = DATA.checkedOn;
export const OFFLINE_FILE = 'downloads/medical-exemption-form-checker.html';

/** November 30, 2026, from 2026-11-30. */
export const longDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The rule's link with the paragraph a check relies on, as "7 CFR 273.24(c)(2)(iii)". */
export const ruleCitation = (check: Check): Link => {
  const source = SOURCES[check.source ?? 'rule'];
  return { ...source, label: `${source.label}${check.paragraph}` };
};
/** The court order's link for a check whose rule a court changed, as "Commonwealth of Massachusetts v. Oz ... , Doc. 147". */
export const rulingCitation = (check: Check): Link | null => {
  if (!check.ruling) return null;
  const source = SOURCES[check.ruling.source];
  return { ...source, label: `${source.label}, ${check.ruling.detail}` };
};
/** A second court's order on the same part of the rule, when there is one. */
export const laterRulingCitation = (check: Check): Link | null => (check.ruling?.later ? SOURCES[check.ruling.later] : null);
/** The Medicaid rule's link with its paragraph, for a check that serves both programs. */
export const medicaidCitation = (check: Check): Link | null => {
  if (!check.medicaid) return null;
  const source = SOURCES[check.medicaid.source];
  return { ...source, label: `${source.label}${check.medicaid.paragraph}` };
};

/** "a", "a and b", "a, b and c". */
/** Joins a list with a comma before the last "and" when there are three or more, so no two items read as one. */
const listOf = (items: string[]) => (items.length <= 1 ? items.join('') : items.length === 2 ? `${items[0]} and ${items[1]}` : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`);

/**
 * The result for one check from the answers picked. A radio answer carries its own result. For who can sign,
 * the form follows the rule when it names every signer the rule lists, and leaves something out when it drops
 * any of them; others it adds are allowed, since the rule lets an agency add signers.
 */
export function evaluate(check: Check, picked: string[]): Finding | null {
  const chosen = check.ask.answers.filter((answer) => picked.includes(answer.id));
  if (chosen.length === 0) return null;
  const single = chosen.find((answer) => answer.status !== undefined);
  if (single?.status && single.finding) return { verdict: single.status, finding: single.finding };
  const required = check.ask.answers.filter((answer) => answer.required);
  const missing = required.filter((answer) => !picked.includes(answer.id)).map((answer) => answer.label.toLowerCase());
  const adds = chosen.some((answer) => !answer.required) ? ' It adds others, which the rule allows.' : '';
  if (missing.length === 0) return { verdict: 'follows', finding: `The form names all ${required.length} kinds of signer the rule lists.${adds}` };
  return { verdict: 'leaves-out', finding: `The form leaves off ${listOf(missing)}.${adds}` };
}

/** How many checks landed on each result. */
export function countVerdicts(findings: (Finding | null)[]): Record<Verdict, number> {
  const counts: Record<Verdict, number> = { follows: 0, 'asks-more': 0, 'leaves-out': 0, mixed: 0, unsure: 0 };
  findings.forEach((finding) => { if (finding) counts[finding.verdict] += 1; });
  return counts;
}

/** One sentence on where the form parts from the rule, in the words of the result labels, then any parts left to check. */
export function summarize(findings: (Finding | null)[]): string {
  const counts = countVerdicts(findings);
  const parts = [
    counts['asks-more'] > 0 ? `asks for more than the rule on ${counts['asks-more']}` : '',
    counts['leaves-out'] > 0 ? `leaves something out on ${counts['leaves-out']}` : '',
    counts.mixed > 0 ? `partly follows the rule on ${counts.mixed}` : '',
  ].filter(Boolean);
  const total = findings.length;
  const open = counts.unsure + findings.filter((finding) => finding === null).length;
  let main = `Out of ${total} checks, your form ${listOf(parts)}.`;
  if (parts.length === 0) main = counts.follows === total ? `Your form follows the rule on all ${total} checks.` : `Your form follows the rule on ${counts.follows} of ${total} checks.`;
  if (open === 0) return main;
  return `${main} Check ${open === 1 ? '1 part' : `${open} parts`} on the form again.`;
}

/** A question needs at least a real answer and Not sure. */
const MINIMUM_ANSWERS = 2;

/** The parts of the data that checkData reads. Tests pass a changed copy to show that each gap is caught. */
export interface CheckedData { sources: typeof SOURCES; checks: Check[]; modelForm: typeof MODEL_FORM; glossary: Term[] }

/** Throws when the data has a gap: a check with no question, an answer with no result, or a link that is not https. */
export function checkData({ sources, checks, modelForm, glossary }: CheckedData = { sources: SOURCES, checks: CHECKS, modelForm: MODEL_FORM, glossary: GLOSSARY }) {
  const problems = [
    ...Object.values(sources).filter((source) => !source.url.startsWith('https://')).map((source) => `Not an https link: ${source.url}`),
    ...checks.filter((check) => !check.ask.question || check.ask.answers.length < MINIMUM_ANSWERS).map((check) => `${check.id} has no question`),
    ...checks.flatMap((check) => check.ask.answers
      .filter((answer) => (answer.status === undefined ? check.ask.type === 'radio' : !VERDICTS.includes(answer.status) || !answer.finding))
      .map((answer) => `${check.id}: ${answer.id} has no result`)),
    ...checks.filter((check) => !check.ask.answers.some((answer) => answer.status === 'unsure')).map((check) => `${check.id} has no Not sure answer`),
    ...checks.filter((check) => check.ruling && !(check.ruling.source in sources)).map((check) => `Unknown ruling source for ${check.id}`),
    ...modelForm.why.filter((item) => 'source' in item && !(String(item.source) in sources)).map((item) => `Unknown source for ${item.field}`),
    ...glossary.filter((item) => item.source !== undefined && !(item.source in sources)).map((item) => `Unknown source for ${item.term}`),
  ];
  if (problems.length > 0) throw new RangeError(problems.join('; '));
  return true;
}

export interface NeedCite { source: SourceKey; detail: string }
export interface NeedItem { id: string; programs: Program[]; label: string; note: string; cites: NeedCite[] }
export const NEED_FORM = DATA.needForm as unknown as { title: string; intro: string; none: string; some: string; ask: string; items: NeedItem[] };
/** The ways to skip a form that match the boxes ticked, in the order the data lists them. */
export const needMatches = (ticked: string[]): NeedItem[] => NEED_FORM.items.filter((item) => ticked.includes(item.id));
/** An item's link and paragraph, such as "7 CFR 273.24(c)(2)(i)". */
export const needCitation = (cite: NeedCite): Link => ({ ...SOURCES[cite.source], label: `${SOURCES[cite.source].label}${cite.detail}` });

export const LETTER = DATA.letter;
export interface LetterInput {
  name: string;
  programs: Program[];
  /** Index numbers into MODEL_FORM.frailCategories. */
  groups: number[];
  duration: string;
  note: string;
}
/** "a", "a or b", "a, b or c". */
const orList = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`);
/** The statements of the letter, one paragraph each, from the programs and answers given. Nothing is invented. */
export function buildLetter(input: LetterInput): string[] {
  const name = input.name.trim() || LETTER.blankName;
  const lines: string[] = [LETTER.greeting];
  if (input.programs.includes('snap')) lines.push(LETTER.snap.replace('{name}', name));
  if (input.programs.includes('medicaid')) {
    const groups = input.groups.map((index) => MODEL_FORM.frailCategories[index]).filter(Boolean);
    const where = groups.length > 0 ? `one of these groups: ${orList(groups.map((group) => (group.charAt(0).toLowerCase() + group.slice(1))))}` : 'one of the five groups in the Medicaid rule';
    lines.push(LETTER.medicaid.replace('{name}', name).replace('{groups}', where));
  }
  if (input.duration && input.duration !== 'Not sure') lines.push(LETTER.duration.replace('{duration}', input.duration.charAt(0).toLowerCase() + input.duration.slice(1)));
  if (input.note.trim()) lines.push(LETTER.note.replace('{note}', input.note.trim()));
  lines.push(LETTER.closing);
  return lines;
}
