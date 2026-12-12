// Reads a form's text and proposes an answer for each check, with the lines it came from. It runs in the browser
// on text that read-form-file.ts takes from the person's own file, and it sends nothing. A proposal is only a
// starting point: the person confirms or changes every answer, and a word not found proposes nothing, so a missing
// word is never read as no. The signer words come from the shared rule's own list of signers.
import TERMS from './form-reading-terms.json' with { type: 'json' };
import { SIGNERS } from './shared-rules.ts';

export interface QuotedLine { number: number; text: string }
export interface Proposal {
  checkId: string;
  /** The answer ids proposed, in the order the question lists them. Empty when nothing was found. */
  answers: string[];
  lines: QuotedLine[];
}
interface TermRule { answer: string; all: string[]; none?: string[]; scope?: string }

/** Lines longer than this are cut when quoted, so a long paragraph does not fill the screen. */
const QUOTE_LENGTH = 200;
const MAX_LINES = 3;

// Builds a pattern from form-reading-terms.json. Words match in any case: the diagnosis pattern matches
// "Diagnosis (required)" and rejects "Date of birth".
// Try it: https://regex101.com/?regex=%28%3F%3C%21%5BA-Za-z%5D%29%28%3F%3Adiagnos%5Cw%2A%29%28%3F%21%5BA-Za-z%5D%29&testString=Diagnosis%20%28required%29%0ADate%20of%20birth&flavor=javascript&flags=i
const words = (pattern: string) => new RegExp(pattern, 'i');
// Short forms such as RN or NP match only in capitals, so "np" inside a word or a lower-case "do" does not count.
// "Signed by an RN" matches; "do not sign" does not.
// Try it: https://regex101.com/?regex=%28%3F%3C%21%5BA-Za-z%5D%29%28%3F%3ARN%7CLPN%29%28%3F%21%5BA-Za-z%5D%29&testString=Signed%20by%20an%20RN%0Ado%20not%20sign&flavor=javascript
const capitals = (pattern: string) => new RegExp(pattern);

const SIGNER_TERMS = Object.entries(TERMS.signers).map(([signer, entry]) => ({
  signer,
  answer: entry.answer,
  patterns: [...entry.words.map(words), ...entry.abbreviations.map(capitals)],
}));
const CHECK_TERMS = Object.fromEntries(
  Object.entries(TERMS.checks as Record<string, TermRule[]>).map(([checkId, rules]) => [
    checkId,
    rules.map((rule) => ({ answer: rule.answer, all: rule.all.map(words), none: (rule.none ?? []).map(words), wholeText: rule.scope === 'text' })),
  ]),
);

/** Every signer in the shared rule has words to look for, or the form reader would miss it. */
export const signersWithoutWords = () => SIGNERS.filter((signer) => !SIGNER_TERMS.some((entry) => entry.signer === signer));

// A line break, as text from a PDF or a scan has them. "Name\r\nDate" splits into two lines.
// Try it: https://regex101.com/?regex=%5Cr%3F%5Cn&testString=Name%0D%0ADate&flavor=javascript
const LINE_BREAK = /\r?\n/;
// Runs of spaces and tabs inside a line, which a scan leaves between words: "Name:   John" becomes "Name: John".
// Try it: https://regex101.com/?regex=%5B%20%5Ct%5D%2B&testString=Name%3A%20%20%20John&flavor=javascript&flags=g
const SPACES = /[ \t]+/g;

/** The form's lines, numbered from 1, with blank lines left out and spaces tidied. */
export function formLines(text: string): QuotedLine[] {
  return text.split(LINE_BREAK)
    .map((line, index) => ({ number: index + 1, text: line.replace(SPACES, ' ').trim() }))
    .filter((line) => line.text.length > 0);
}

const quote = (line: QuotedLine): QuotedLine => ({ number: line.number, text: line.text.length > QUOTE_LENGTH ? `${line.text.slice(0, QUOTE_LENGTH)}...` : line.text });

function proposeSigners(lines: QuotedLine[], answerOrder: string[]): Proposal {
  const found = SIGNER_TERMS.map((entry) => ({ entry, lines: lines.filter((line) => entry.patterns.some((rx) => rx.test(line.text))) }))
    .filter((hit) => hit.lines.length > 0);
  const answers = answerOrder.filter((id) => found.some((hit) => hit.entry.answer === id));
  const quoted = [...new Map(found.flatMap((hit) => hit.lines).map((line) => [line.number, line])).values()].sort((a, b) => a.number - b.number);
  return { checkId: 'signers', answers, lines: quoted.slice(0, MAX_LINES).map(quote) };
}

function proposeByRules(checkId: string, lines: QuotedLine[]): Proposal {
  const rules = CHECK_TERMS[checkId] ?? [];
  const lineMatch = (rule: (typeof rules)[number]) => lines.filter((line) => rule.all.every((rx) => rx.test(line.text)) && !rule.none.some((rx) => rx.test(line.text)));
  const textMatch = (rule: (typeof rules)[number]) => {
    const hits = rule.all.map((rx) => lines.find((line) => rx.test(line.text)));
    return hits.every(Boolean) ? [...new Set(hits as QuotedLine[])] : [];
  };
  const hit = rules.map((rule) => ({ answer: rule.answer, lines: rule.wholeText ? textMatch(rule) : lineMatch(rule) })).find((entry) => entry.lines.length > 0);
  return { checkId, answers: hit ? [hit.answer] : [], lines: (hit?.lines ?? []).slice(0, MAX_LINES).map(quote) };
}

/** When the frailty part asks about the groups or job tasks and names no list of conditions, the form uses no list. */
function noListAnswer(frailty: Proposal | undefined, route: Proposal): Proposal {
  if (route.answers.length || !frailty || frailty.answers.length === 0 || frailty.answers.includes('list')) return route;
  return { checkId: route.checkId, answers: ['no-list'], lines: frailty.lines };
}

/**
 * A proposal for each check the person is answering, from the form's text. `checks` gives each check's id and its
 * answers in order, as the questions list them.
 */
export function proposeAnswers(text: string, checks: { id: string; answerIds: string[] }[]): Proposal[] {
  const lines = formLines(text);
  const proposals = checks.map((check) => (check.id === 'signers' ? proposeSigners(lines, check.answerIds) : proposeByRules(check.id, lines)));
  const frailty = proposals.find((proposal) => proposal.checkId === 'frailty');
  return proposals.map((proposal) => (proposal.checkId === 'request-route' ? noListAnswer(frailty, proposal) : proposal));
}
