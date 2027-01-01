import '@/styles/uswds-tools.scss';
import './benefits-by-immigration-status.css';
import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { RefundRuleStatus, TwoStatusChecks } from '@/components/refund-rule-status';
import { SourceLink, ToolAbout, ToolBar, ToolFacts, ToolWalkthrough } from '@/components/tool-parts';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import CROSSWALK from '@/tools/benefits-by-immigration-status/crosswalk.json' with { type: 'json' };
import JURISDICTION_RULES from '@/tools/benefits-by-immigration-status/jurisdiction-rules.json' with { type: 'json' };
import RULE_CHANGES from '@/tools/benefits-by-immigration-status/rule-changes.json' with { type: 'json' };
import WHERE_TO_APPLY from '@/tools/benefits-by-immigration-status/where-to-apply.json' with { type: 'json' };
import { changeBesideAnswer, changesFor, commentsLine, whereItStands, type RuleChange } from '@/tools/benefits-by-immigration-status/rule-changes.js';
import { federalAnswerOn, nextAnswerOn, placeRulesOn, RULES_LOADED, RELEASE_COMMIT, type Basis } from '@/tools/benefits-by-immigration-status/rules-release.js';
import { answerInWords, hasNoStatusTest, writtenDay, ANSWER_GROUPS, type AnswerGroup, type AnswerWords } from '@/tools/benefits-by-immigration-status/answer-in-words.js';
import { readStartDay, waitEndsOn, waitIsOver, type TypedDay } from '@/tools/benefits-by-immigration-status/five-year-wait.js';
import sampleGreenCard from '@/tools/benefits-by-immigration-status/sample-green-card.webp';
import sampleI94 from '@/tools/benefits-by-immigration-status/sample-i94.webp';
import sampleWorkPermit from '@/tools/benefits-by-immigration-status/sample-work-permit.webp';

type AnswerCode = keyof typeof CROSSWALK.answers;
type Program = (typeof CROSSWALK.programs)[number];
type Status = (typeof CROSSWALK.statuses)[number];

/** A source a jurisdiction's rule rests on, with its exact words and the day they were read. */
type QuotedSource = { label: string; url: string; quote?: string; read?: string; archivedCopy?: boolean; notInRelease?: boolean };
type PlaceRule = { id: string; program: string; statuses: string[]; answer: string; word: string; rule: string; opensAfterWait?: boolean; onlyDuringTheWait?: boolean; sources: QuotedSource[] };
/** A jurisdiction rule's page words and the quotes this page holds for its sources; the statuses, the answer and the law come from the rules release. */
type PlaceText = { id: string; answer?: string; word: string; rule: string; opensAfterWait?: boolean; onlyDuringTheWait?: boolean; sources: QuotedSource[] };
type Unconfirmed = { program: string; statuses: string[]; reason: string };
type SameAsFederal = { program: string; reason: string; sources: QuotedSource[] };
type Place =
  /** `onlyRead` names what the release answers for a jurisdiction where it does not answer all three programs. */
  | { id: string; name: string; agency: string; onlyRead?: string; rules: PlaceText[]; notConfirmed: Unconfirmed[]; matchesFederal?: SameAsFederal[] }
  | { id: string; name: string; follows: string };
type RuleBook = Place & { rules: PlaceText[] };
/** What a jurisdiction says for one status and one program: its own answer, or that its rule could not be confirmed. */
type PlaceAnswer =
  /** `onlyRead` is true where the release answers only one thing for the jurisdiction. */
  | { kind: 'rule'; where: string; rule: PlaceRule; onlyRead: boolean }
  | { kind: 'unconfirmed'; where: string; reason: string }
  | { kind: 'same'; where: string; same: SameAsFederal };

const RULES = JURISDICTION_RULES as { asOf: string; federalOptions: QuotedSource[]; leftOut: { name: string; reason: string }[]; jurisdictions: Place[] };
const PLACES: Place[] = RULES.jurisdictions;
const CHANGES = RULE_CHANGES.changes as RuleChange[];
type Link = { label: string; url: string };
const APPLY: Record<string, Link> = WHERE_TO_APPLY.programs;
/** The one application a jurisdiction uses for several programs, by jurisdiction id. */
const APPLY_IN: Record<string, { name: string; url: string; programs: string[] } | undefined> = WHERE_TO_APPLY.places;
const PROGRAMS: Program[] = CROSSWALK.programs;
const STATUSES: Status[] = CROSSWALK.statuses;
const KEY_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'U'];
const AS_OF = writtenDay(CROSSWALK.asOf);
/** The state and city rules have their own day and their own gap. */
const PLACES_AS_OF = writtenDay(RULES.asOf);
const PLACES_NOTE = `State and city rules are as of ${PLACES_AS_OF}. Pennsylvania's list of its newest operations memos could not be read, so a memo issued after November 1, 2026 may be missing.`;
const M274 =
  'https://www.uscis.gov/i-9-central/form-i-9-resources/handbook-for-employers-m-274/130-acceptable-documents-for-verifying-employment-authorization-and-identity/131-list-a-documents-that-establish-identity-and-employment-authorization';
const SAVE = 'https://www.uscis.gov/save/current-user-agencies/commonly-used-immigration-documents';
const CODES = 'https://www.ecfr.gov/current/title-8/chapter-I/subchapter-B/part-274a/subpart-B/section-274a.12';
const NEW_YORK_DESK_AID = 'https://otda.ny.gov/programs/publications/4579.pdf';
const QUALIFIED = 'https://www.law.cornell.edu/uscode/text/8/1641';
const FIVE_YEAR = 'https://www.law.cornell.edu/uscode/text/8/1613';
const HR1 = 'https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.htm';
const STEP_TITLE = 'status-step-title';
/** Longer than any code a card carries (CFA/FSM is 7), so a paste cannot fill the screen. */
const CODE_MAX_LENGTH = 20;
const TOOL_NAME = 'Benefits by Immigration Status';

/** The three documents in USCIS's sample picture, the line on each that holds the code, and what the sample shows there. */
const DOCUMENTS = [
  {
    id: 'i551',
    name: 'Green card',
    form: 'Form I-551',
    line: 'Category',
    sample: 'IR1',
    picture: sampleGreenCard,
    size: [720, 457],
    question: 'What code is under Category on the green card?',
    hint: 'For example, IR1 or CR6.',
  },
  {
    id: 'i766',
    name: 'Work permit',
    form: 'Form I-766',
    line: 'Category',
    sample: 'A02',
    picture: sampleWorkPermit,
    size: [698, 441],
    question: 'What code is under Category on the work permit?',
    hint: 'For example, A05 or C11.',
  },
  {
    id: 'i94',
    name: 'I-94 arrival record',
    form: 'Form I-94',
    line: 'Class of Admission',
    sample: 'B1',
    picture: sampleI94,
    size: [657, 383],
    question: 'What is the Class of Admission on the I-94?',
    hint: 'For example, RE1 for a refugee, AS1 for an asylee, U1, T1 or CFA/FSM.',
  },
] as const;
type Doc = (typeof DOCUMENTS)[number];
type DocId = Doc['id'];

/** Where the visitor is. Only the step's name goes in the address bar; the code and status stay in this tab's history. */
type View =
  | { step: 'start' }
  | { step: 'document' }
  | { step: 'code'; doc: DocId }
  | { step: 'choose'; doc: DocId; code: string }
  /** The list of statuses. `from` marks a visitor who came from the papers question, so Back returns there. */
  | { step: 'list'; from?: 'document' }
  | { step: 'program' }
  | { step: 'table' }
  | {
      step: 'answers';
      status?: string;
      program?: string;
      doc?: DocId | 'list' | 'program' | 'table';
      code?: string;
    };
type AnswersView = Extract<View, { step: 'answers' }>;
type OpenStep = 'document' | 'list' | 'program' | 'table';
type StepLink = (to: View) => {
  href: string;
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
};

/**
 * The three programs people most often apply for together, and the ones a five-year wait or a jurisdiction's own rules
 * change most. The answer leads with them, in words.
 */
const LEAD_PROGRAMS = [
  { id: 'snap', need: 'Food' },
  { id: 'mcd', need: 'Health' },
  { id: 'tanf', need: 'Cash' },
] as const;

/** Each group of an answer: its heading for a person's programs and for a program's statuses. */
const GROUP_TITLES: Record<AnswerGroup, { programs: string; statuses: string }> = {
  now: { programs: 'Can get now', statuses: 'Can get it now' },
  'after-the-wait': { programs: 'After the five-year wait', statuses: 'After the five-year wait' },
  depends: { programs: 'Depends on the person or the place', statuses: 'Depends on the person or the place' },
  'not-settled': { programs: 'Not settled in law', statuses: 'Not settled in law' },
  no: { programs: 'Cannot get', statuses: 'Cannot get it' },
};

const START: View = { step: 'start' };
const PAPERS: View = { step: 'document' };
const CARD_STEPS = ['Papers', 'Code', 'Answer'];
const STATUS_STEPS = ['Status', 'Answer'];
const PROGRAM_STEPS = ['Program', 'Answer'];
/** Steps that need nothing saved, so a shared or typed address can open them. */
const OPEN_STEPS: readonly OpenStep[] = ['document', 'list', 'program', 'table'];
const openStep = (step: string | null) => OPEN_STEPS.find((name) => name === step);

/** Letters and digits only, upper case, with one-digit work permit codes padded (c(8) and C8 both read as C08). */
function normalizeCode(typed: string) {
  // Drops every character that is not a capital letter or a digit: "C(11)" becomes "C11" and "CFA/FSM" becomes "CFAFSM".
  // https://regex101.com/?regex=%5B%5EA-Z0-9%5D&flags=g&testString=C(11)%0ACFA%2FSM
  const plain = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  // A work permit letter and one digit: matches "C8" and "A5", rejects "C08" and "CU6".
  // https://regex101.com/?regex=%5E%5BAC%5D%5Cd%24&flags=m&testString=C8%0AA5%0AC08%0ACU6
  return /^[AC]\d$/.test(plain) ? `${plain[0]}0${plain[1]}` : plain;
}

/** A work permit category: A or C and two digits, as the card prints it. Matches "A05" and "C11", rejects "CFAFSM" and "U1". */
// https://regex101.com/?regex=%5E%5BAC%5D%5Cd%5Cd%24&flags=m&testString=A05%0AC11%0ACFAFSM%0AU1
const WORK_PERMIT_CODE = /^[AC]\d\d$/;
/** Which card a status code belongs on: green card codes are letter families, work permit codes are A or C and two digits, the rest are I-94 classes. */
const codeIsOn = (code: string): Exclude<DocId, 'i551'> => (WORK_PERMIT_CODE.test(normalizeCode(code)) ? 'i766' : 'i94');
/** The statuses a green card holder can have, offered when a green card's code is not on this page's list. */
const GREEN_CARD_STATUSES = STATUSES.filter((status) => status.codeFamilies.length > 0);

/** Every status whose card carries the typed code. Only codes printed on that kind of card count, so an F1 student visa never reads as a green card. */
function statusesWithCode(typed: string, docId: DocId): Status[] {
  const wanted = normalizeCode(typed);
  if (!wanted) return [];
  return STATUSES.filter((status) => {
    if (docId === 'i551') {
      const families: readonly string[] = status.codeFamilies;
      // The digits after a green card's letter pair: matches "6" and "11", rejects "" and "6A".
      // https://regex101.com/?regex=%5E%5Cd%7B1%2C2%7D%24&flags=m&testString=6%0A11%0A6A
      return families.some((family) => wanted.startsWith(family) && /^\d{1,2}$/.test(wanted.slice(family.length)));
    }
    const codes: readonly string[] = status.codes;
    return codes.some((known) => codeIsOn(known) === docId && normalizeCode(known) === wanted);
  });
}

/** An I-94 class typed without its number, such as "RE" or "AS", for the classes that carry one (RE1 to RE5, AS1 to AS3). */
// The letters of a class with its digits after them: "RE" fits "RE1" and "RE5", not "B1" or "REX".
// https://regex101.com/?regex=%5E%5BA-Z%5D%2B%24&flags=m&testString=RE%0AAS%0ARE1
const CLASS_LETTERS = /^[A-Z]+$/;
function statusesForClassLetters(typed: string, docId: DocId): Status[] {
  const wanted = normalizeCode(typed);
  if (docId !== 'i94' || !CLASS_LETTERS.test(wanted)) return [];
  return STATUSES.filter((status) => (status.codes as readonly string[]).some((known) => {
    const plain = normalizeCode(known);
    return codeIsOn(known) === 'i94' && plain.startsWith(wanted) && /^\d+$/.test(plain.slice(wanted.length));
  }));
}

/** The statuses for a typed code: an exact match, or for an I-94 class typed without its number, every class it starts. */
function statusesForCode(typed: string, docId: DocId): Status[] {
  const exact = statusesWithCode(typed, docId);
  return exact.length > 0 ? exact : statusesForClassLetters(typed, docId);
}

/** The statuses to choose from after a code: the matches, or every green card status when a green card's code is not listed. */
function choicesForCode(code: string, docId: DocId): Status[] {
  const matches = statusesForCode(code, docId);
  return matches.length === 0 && docId === 'i551' ? GREEN_CARD_STATUSES : matches;
}

const answer = (code: string) => CROSSWALK.answers[code as AnswerCode];
/** Today as the rules read it: answers come from the version of each rule in force on this day in the visitor's local time zone. */
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
/** A source as the page shows it: the release's link and quote, with this page's own label and, where the release has no quote, its quote for the same link. */
function withQuotes(basis: Basis[], held: QuotedSource[]): QuotedSource[] {
  const shown = basis.map((item) => {
    const own = held.find((source) => source.url === item.url);
    return { label: own?.label ?? item.label, url: item.url, quote: item.quote ?? own?.quote, read: item.read ?? own?.read, archivedCopy: own?.archivedCopy };
  });
  // The release can cite a source by another address than the one this page holds. With no quote among the release's, the page's own sources show too.
  if (shown.some((source) => source.quote)) return [...shown, ...held.filter((source) => source.notInRelease)];
  return [...shown, ...held.filter((source) => !shown.some((item) => item.url === source.url))];
}
/** A jurisdiction's rules on a day, with the page's words for each. */
function rulesOf(book: RuleBook, date: string): PlaceRule[] {
  return placeRulesOn(book.id, book.rules, date).map(({ rule, text }) => (
    { id: rule.id, program: rule.program, statuses: rule.statuses, answer: rule.answer, word: text.word, rule: text.rule, opensAfterWait: text.opensAfterWait, onlyDuringTheWait: text.onlyDuringTheWait, sources: withQuotes(rule.sources, text.sources) }
  ));
}
const placeById = (id: string | undefined) => PLACES.find((place) => place.id === id);
/** The jurisdiction whose rules apply: a city that follows its state's rules reads them from there. */
function ruleBook(id: string | undefined): RuleBook | undefined {
  const place = placeById(id);
  if (!place) return undefined;
  if ('follows' in place) return ruleBook(place.follows);
  return place;
}

/** The jurisdiction's own answer for this status and program, or null where federal law alone decides. */
function placeAnswer(placeId: string, programId: string, statusId: string): PlaceAnswer | null {
  const book = ruleBook(placeId);
  if (!book || !('agency' in book)) return null;
  const rule = rulesOf(book, today()).find((entry) => entry.program === programId && entry.statuses.includes(statusId));
  // Texas TANF for parolees: the jurisdiction's own source says what the federal rule says.
  const asFederal = rule?.answer === 'W' && federalAnswerOn(programId, statusId, today())?.answer === 'W';
  if (rule && asFederal) return { kind: 'same', where: book.name, same: { program: programId, reason: rule.rule, sources: rule.sources } };
  if (rule) return { kind: 'rule', where: book.name, rule, onlyRead: 'onlyRead' in book };
  const open = book.notConfirmed.find((entry) => entry.program === programId && entry.statuses.includes(statusId));
  if (open) return { kind: 'unconfirmed', where: book.name, reason: open.reason };
  // A program the jurisdiction's own law or manual says it runs on the federal rule: no change, but the tip says so.
  const same = book.matchesFederal?.find((entry) => entry.program === programId);
  return same ? { kind: 'same', where: book.name, same } : null;
}

/** The answer mark that shows for a status and program where the person lives: the jurisdiction's, or else federal. */
function codeFor(status: Status, index: number, placeId: string) {
  const local = placeId ? placeAnswer(placeId, PROGRAMS[index].id, status.id) : null;
  if (local?.kind === 'rule') return local.rule.answer;
  return federalAnswerOn(PROGRAMS[index].id, status.id, today())?.answer ?? 'U';
}

/** The answer for a status and program in words, for a person whose five-year wait started on a day, when that is known. */
function wordsFor(status: Status, program: Program, placeId: string, startDay = ''): AnswerWords {
  const local = placeId ? placeAnswer(placeId, program.id, status.id) : null;
  return answerInWords({
    crosswalk: CROSSWALK,
    programId: program.id,
    statusId: status.id,
    federal: federalAnswerOn(program.id, status.id, today())?.answer ?? 'U',
    place: local?.kind === 'rule' ? local.rule : undefined,
    startDay: startDay || undefined,
    today: today(),
  });
}

/** "No wait for people who...": the people a program's five-year wait leaves out, or nothing where the page names none. */
const noWaitLine = (program: Program) => ('noWaitForPeopleWho' in program ? `No wait for people who ${program.noWaitForPeopleWho}.` : null);

/**
 * What a state can ask for on top of the federal wait, shown unless this page holds that place's own rule for the person. Where the
 * release says only who has no wait, it does not say what the place asks of everyone else afterward, so the note stays.
 */
const stateNote = (program: Program, local: PlaceAnswer | null, answered: AnswerWords) =>
  'statesCanAskMore' in program && (!local || (local.kind === 'rule' && local.onlyRead && local.rule.opensAfterWait)) && (answered.waitOver || answered.group === 'after-the-wait' || answered.later) ? program.statesCanAskMore : null;

/** The changes to the rule behind an answer. H.R. 1 and the other federal changes stop deciding it where the jurisdiction has its own rule for the person. */
function changesBehind(programId: string, statusId: string, local: PlaceAnswer | null, startDay = '') {
  // California pays for some people only during the five-year wait, so once it ends the federal rule decides again.
  const endedWithTheWait = local?.kind === 'rule' && local.rule.onlyDuringTheWait === true && startDay !== '' && waitIsOver(startDay, today());
  return local?.kind === 'rule' && !endedWithTheWait ? [] : changesFor(CHANGES, programId, statusId);
}

/** Where a person applies for a program: the jurisdiction's own application where the page knows it, or else the program's official page. */
function applyLink(program: Program, placeId: string): Link {
  const own = APPLY_IN[placeId];
  return own?.programs.includes(program.id) ? { label: `Apply for ${program.name} at ${own.name}`, url: own.url } : APPLY[program.id];
}

/** A sentence with its full stop: most of the page's answer words are fragments that stand alone in a table cell. */
const sentence = (words: string) => (words.endsWith('.') ? words : `${words}.`);

/**
 * What to ask for to date a status's five-year wait, or null where the status has no wait or no paper on this page dates
 * it. `wait` names the wait: refugees and others with a green card wait only for Medicare.
 */
function startQuestion(status: Status): { legend: string; hint: string; wait: string; onlyMedicare: boolean } | null {
  const waiting = PROGRAMS.filter((program) => federalAnswerOn(program.id, status.id, today())?.answer === 'W');
  if (waiting.length === 0) return null;
  const onlyMedicare = waiting.every((program) => program.id === 'mcr');
  const wait = onlyMedicare ? "Medicare's five-year wait" : 'The five-year wait';
  const shows = `It shows when ${onlyMedicare ? wait : 'the five-year wait'} ends.`;
  if (status.codeFamilies.length > 0) return { legend: 'What is the Resident Since date on the green card?', hint: `${shows} On the sample card it is 10/25/20.`, wait, onlyMedicare };
  if (status.id === 'par') return { legend: 'When did the parole begin?', hint: `${shows} Look for the date on the I-94.`, wait, onlyMedicare };
  return null;
}

/** A jurisdiction's source as the shared source line takes it: checked on the day it was read. */
const quotedSourceLink = (source: QuotedSource) => ({ label: source.label, url: source.url, checkedOn: source.read, archivedCopy: source.archivedCopy === true });

/** The law behind a federal answer: the quote and link the rules release holds for this status and program. */
function FederalBasis({ programId, statusId }: { programId: string; statusId: string }) {
  const basis = federalAnswerOn(programId, statusId, today())?.basis ?? [];
  return basis.length > 0 ? <QuotedSources sources={basis} /> : null;
}

/** The place a saved history entry names, if it is still on the list. */
function savedPlace(saved: unknown) {
  if (!saved || typeof saved !== 'object' || !('place' in saved)) return '';
  const id = (saved as { place: unknown }).place;
  return typeof id === 'string' && placeById(id) ? id : '';
}
const NO_DAY: TypedDay = { month: '', day: '', year: '' };
/** A saved start day back in the three fields, as a person would type it. */
function fieldsFor(startDay: string): TypedDay {
  if (!startDay) return NO_DAY;
  const [year, month, day] = startDay.split('-');
  return { month: String(Number(month)), day: String(Number(day)), year };
}
/** The day the five-year wait started that a saved history entry holds, if it is still a real day up to today. */
function savedStartDay(saved: unknown) {
  if (!saved || typeof saved !== 'object' || !('startDay' in saved)) return '';
  const day = (saved as { startDay: unknown }).startDay;
  // A day as YYYY-MM-DD: matches "2020-10-25", rejects "10/25/20".
  // https://regex101.com/?regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24&flags=m&testString=2020-10-25%0A10%2F25%2F20
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  return readStartDay(fieldsFor(day), today()).day === day ? day : '';
}
const docById = (id: string | undefined) => DOCUMENTS.find((doc) => doc.id === id);
const statusById = (id: string | undefined) => STATUSES.find((status) => status.id === id);
const programIndexById = (id: string | undefined) => PROGRAMS.findIndex((program) => program.id === id);
const shown = (code: string) => code.trim().toUpperCase();
const addressFor = (view: View) => `${window.location.pathname}${view.step === 'start' ? '' : `?step=${view.step}`}`;
const plainClick = (event: MouseEvent) => !(event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0);

/** "A, B and C": a list the way a person says it. */
function spoken(items: string[]) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** For each step, whether a saved view of it still names a document, status or program on this page. */
const STILL_VALID: Record<View['step'], (view: View) => boolean> = {
  start: () => true,
  document: () => true,
  list: () => true,
  program: () => true,
  table: () => true,
  code: (view) => 'doc' in view && Boolean(docById(view.doc)),
  choose: (view) => 'doc' in view && Boolean(docById(view.doc)),
  answers: (view) => view.step === 'answers' && (Boolean(statusById(view.status)) || programIndexById(view.program) >= 0),
};

/** A view saved in history, if this page wrote it and its document, status or program still exists. */
function readView(saved: unknown): View | null {
  if (!saved || typeof saved !== 'object' || !('statusTool' in saved)) return null;
  const view = (saved as { statusTool: View }).statusTool;
  const valid = Object.hasOwn(STILL_VALID, view?.step) && STILL_VALID[view.step](view);
  return valid ? view : null;
}

/** A reload keeps the step this tab was on. A shared address opens the papers, list, program and table steps; others start over. */
function initialView(): View {
  const step = new URLSearchParams(window.location.search).get('step');
  const saved = readView(window.history.state);
  if (saved && saved.step === step) return saved;
  const open = openStep(step);
  return open ? { step: open } : START;
}

/** The letter and tint for an answer. A mark beside the answer's words is hidden from screen readers, which read the words. */
function Mark({ code, besideWords = false }: { code: string; besideWords?: boolean }) {
  return (
    <span className={`status-mark status-mark-${code}`} aria-hidden={besideWords || undefined}>
      <span aria-hidden="true">{answer(code).mark}</span>
      {besideWords ? null : <span className="sr-only">{answer(code).word}</span>}
    </span>
  );
}

function Sources({ program }: { program: Program }) {
  return (
    <>
      {program.sources.map((source, position) => (
        <span key={source.url}>
          {position > 0 ? '; ' : ''}
          <SourceLink source={{ checkedOn: CROSSWALK.sourcesCheckedOn, ...source }} />
        </span>
      ))}
    </>
  );
}

/** One USCIS sample document in its own file, so only that card loads. Its red boxes and labels sit beside the card's text, never over it. */
function DocumentPicture({ doc, alt, testId }: { doc: Doc; alt: string; testId?: string }) {
  const [width, height] = doc.size;
  return <img className="status-picture" src={doc.picture} width={width} height={height} alt={alt} data-testid={testId} decoding="async" />;
}

/** The USWDS step indicator, cut to one thin bar: "Step 2 of 3" above, a segment per step, names on wide screens. */
function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="usa-step-indicator status-progress" aria-label="progress">
      <ol className="usa-step-indicator__segments">
        {steps.map((label, index) => {
          let kind = '';
          let words = ', not done yet';
          if (index < current) [kind, words] = [' usa-step-indicator__segment--complete', ', done'];
          if (index === current) [kind, words] = [' usa-step-indicator__segment--current', ''];
          return (
            <li key={label} className={`usa-step-indicator__segment${kind}`} aria-current={index === current ? 'step' : undefined}>
              <span className="usa-step-indicator__segment-label status-progress-name">
                {label}
                <span className="sr-only">{words}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="usa-step-indicator__header">
        <p className="usa-step-indicator__heading">
          <span className="usa-step-indicator__heading-counter">
            Step {current + 1} of {steps.length}
          </span>
        </p>
      </div>
    </div>
  );
}

/** The GOV.UK error summary: it names the problem and links to the field that has it. */
function ErrorSummary({
  message,
  fieldId,
  summaryRef,
}: {
  message: string;
  fieldId: string;
  summaryRef: RefObject<HTMLDivElement | null>;
}) {
  const titleId = useId();
  return (
    <div className="usa-alert usa-alert--error status-error-summary" role="alert" aria-labelledby={titleId} tabIndex={-1} ref={summaryRef} data-testid="error-summary">
      <div className="usa-alert__body">
        <h2 id={titleId} className="usa-alert__heading">There is a problem</h2>
        <ul className="usa-list usa-list--unstyled">
          <li>
            <a
              className="usa-link"
              href={`#${fieldId}`}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(fieldId)?.focus();
              }}
            >
              {message}
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}

/** The inline error above a field, read out with the field. */
function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p className="usa-error-message status-error-message" id={id} data-testid="text-code-result">
      <span className="sr-only">Error: </span>
      {message}
    </p>
  );
}

/**
 * A small tip beside the thing it explains: a button that opens its panel in place (the disclosure pattern). It is
 * closed until asked for. Every panel prints, so a printed answer keeps its rules and sources.
 */
function useTip() {
  const id = useId();
  const [open, setOpen] = useState(false);
  return {
    button: (label: string, about?: string, testId?: string) => (
      <button
        type="button"
        className="usa-button usa-button--unstyled status-tip-button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        data-testid={testId}
      >
        <span className="status-tip-icon" aria-hidden="true">
          i
        </span>
        {label}
        {about && <span className="sr-only"> {about}</span>}
      </button>
    ),
    // Closed panels stay in the page (display: none) so print can show every rule and source.
    panel: (children: ReactNode, className = '') => (
      <div id={id} className={['status-tip-panel', className, open ? '' : 'is-closed'].filter(Boolean).join(' ')}>
        {children}
      </div>
    ),
  };
}

function Tip({ label, about, testId, children }: { label: string; about?: string; testId?: string; children: ReactNode }) {
  const tip = useTip();
  return (
    <div className="status-tip">
      {tip.button(label, about, testId)}
      {tip.panel(children)}
    </div>
  );
}

/** Radio rows inside a fieldset whose legend is the question. */
function RadioRows({
  name,
  options,
  value,
  onChange,
  error,
  testIdPrefix,
  firstId,
}: {
  name: string;
  options: { id: string; label: string; hint?: string }[];
  value: string;
  onChange: (id: string) => void;
  error: boolean;
  testIdPrefix: string;
  firstId: string;
}) {
  return (
    <div className="status-options">
      {options.map((option, index) => {
        const id = index === 0 ? firstId : `${firstId}-${option.id}`;
        return (
          <div key={option.id} className="usa-radio">
            <input
              className="usa-radio__input usa-radio__input--tile"
              type="radio"
              id={id}
              name={name}
              value={option.id}
              checked={value === option.id}
              aria-invalid={error || undefined}
              onChange={() => onChange(option.id)}
              data-testid={`${testIdPrefix}-${option.id}`}
            />
            <label className="usa-radio__label" htmlFor={id}>
              <span>{option.label}</span>
              {option.hint && <span className="usa-checkbox__label-description status-option-hint">{option.hint}</span>}
            </label>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The USWDS memorable date: a question and three short fields. The fields take typing only, because a date copied from a
 * card is quicker to type than to pick from a calendar.
 */
function DayFields({
  id,
  legend,
  hint,
  value,
  onChange,
  problem,
}: {
  id: string;
  legend: string;
  hint: string;
  value: TypedDay;
  onChange: (next: TypedDay) => void;
  problem: { message: string; field: keyof TypedDay } | null;
}) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const fields = [
    { name: 'month', label: 'Month', length: 2 },
    { name: 'day', label: 'Day', length: 2 },
    { name: 'year', label: 'Year', length: 4 },
  ] as const;
  return (
    <div className={problem ? 'has-error' : undefined}>
      <fieldset className="status-day" aria-describedby={problem ? `${hintId} ${errorId}` : hintId}>
        <legend className="usa-label">{legend}</legend>
        <p className="status-day-hint" id={hintId}>
          {hint}
        </p>
        {problem && (
          <p className="usa-error-message status-error-message" id={errorId} role="alert" data-testid="text-day-error">
            <span className="sr-only">Error: </span>
            {problem.message}
          </p>
        )}
        <div className="status-day-fields">
          {fields.map((field) => (
            <div key={field.name}>
              <label htmlFor={`${id}-${field.name}`}>{field.label}</label>
              <input
                id={`${id}-${field.name}`}
                className={`usa-input status-day-${field.name}`}
                inputMode="numeric"
                autoComplete="off"
                maxLength={field.length}
                value={value[field.name]}
                aria-invalid={problem?.field === field.name || undefined}
                aria-describedby={problem?.field === field.name ? errorId : undefined}
                onChange={(event) => onChange({ ...value, [field.name]: event.target.value })}
                data-testid={`input-start-${field.name}`}
              />
            </div>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** The programs a jurisdiction can change, named the way the answer rows name them. */
const STATE_COUNT = PLACES.filter((place) => !('follows' in place)).length;
const PLACE_PROGRAMS = spoken(['mcd', 'snap', 'tanf'].map((id) => PROGRAMS[programIndexById(id)].name));

/** "Where do they live?": a select under the answer's title. Federal rules come first; a change redraws the answer. */
function PlacePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const id = useId();
  const place = placeById(value);
  const onlyRead = place && 'onlyRead' in place ? place.onlyRead : undefined;
  return (
    <div className="status-place">
      <label className="usa-label" htmlFor={id}>Where do they live?</label>
      <select
        id={id}
        className="usa-select status-input status-select status-place-select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        data-testid="select-place"
      >
        <option value="">Federal rules only (or a place not listed)</option>
        {PLACES.map((place) => (
          <option key={place.id} value={place.id}>
            {place.name}
          </option>
        ))}
      </select>
      {/* The status region is always on the page, so a screen reader reads the line when a choice fills it. */}
      <div role="status">
        {place && onlyRead && (
          <p className="usa-hint" data-testid="text-place-only-read">
            For {place.name}, this page has the jurisdiction's own answer on {onlyRead}. Its other answers are the federal ones.
          </p>
        )}
      </div>
      <Tip label="Why ask?" testId="button-place-why">
        <p>
          Federal law lets each jurisdiction add to {PLACE_PROGRAMS}: it may cover lawfully residing children and pregnant people
          early, cover qualified noncitizens or not, and pay for its own programs. This page shows federal rules only for the other programs.
        </p>
        <p>Philadelphia follows Pennsylvania's rules and New York City follows New York's for these programs.</p>
        {RULES.leftOut.map((place) => (
          <p key={place.name}>
            {place.name} is left out. {place.reason}
          </p>
        ))}
        <p className="status-sources">
          Federal law:{' '}
          {RULES.federalOptions.map((source, position) => (
            <span key={source.url}>
              {position > 0 ? '; ' : ''}
              <SourceLink source={quotedSourceLink(source)} />
            </span>
          ))}
          .
        </p>
      </Tip>
    </div>
  );
}

/** One source's exact words, its link and the day it was read. */
function QuotedSources({ sources }: { sources: QuotedSource[] }) {
  return (
    <>
      {sources.map((source, position) =>
        source.quote ? (
          <blockquote key={`${source.url}-${position}`} cite={source.url}>
            <p>"{source.quote}"</p>
            <p className="status-sources">
              <SourceLink source={quotedSourceLink(source)} />.
            </p>
          </blockquote>
        ) : (
          // A source with no words to quote is a plain line, so a screen reader does not announce a quotation around a link.
          <p key={`${source.url}-${position}`} className="status-sources">
            <SourceLink source={quotedSourceLink(source)} />.
          </p>
        ),
      )}
    </>
  );
}

/** The jurisdiction's part of a row's tip: its rule in plain words, then each source's exact words and the day read. */
function PlaceNote({ local }: { local: PlaceAnswer }) {
  if (local.kind === 'same') {
    return (
      <div className="status-place-note">
        <p>
          <strong>In {local.where}: same as the federal rule.</strong> {local.same.reason}
        </p>
        <QuotedSources sources={local.same.sources} />
      </div>
    );
  }
  if (local.kind === 'unconfirmed') {
    return (
      <div className="status-place-note">
        <p>
          <strong>In {local.where}: not confirmed.</strong> {local.reason} The federal answer shows until the rule is confirmed.
        </p>
      </div>
    );
  }
  return (
    <div className="status-place-note">
      <p>
        <strong>In {local.where}:</strong> {local.rule.rule}
      </p>
      <QuotedSources sources={local.rule.sources} />
    </div>
  );
}

/** The small line under a row's answer that says the jurisdiction changed it, or could not be confirmed. */
function placeMarker(local: PlaceAnswer | null) {
  if (!local || local.kind === 'same') return null;
  return (
    <span className={local.kind === 'rule' ? 'status-place-mark' : 'status-place-mark is-open'} data-testid="text-place-mark">
      {local.kind === 'rule' ? `Changes in ${local.where}` : `Not confirmed in ${local.where}`}
    </span>
  );
}

/** The page when the rules could not load at all: no answer is shown rather than a guess. */
function RulesMissing() {
  return (
    <div className="tool-answer status-sheet" role="alert" data-testid="text-rules-missing">
      <h1>The rules did not load</h1>
      <p>This tool reads its answers from the rules release {RELEASE_COMMIT.slice(0, 8)}. Neither the rules service nor the copy kept with this page loaded, so no answer is shown. Reload the page to try again.</p>
    </div>
  );
}

export default function BenefitsByImmigrationStatus() {
  return RULES_LOADED ? <StatusTool /> : <RulesMissing />;
}

function StatusTool() {
  const codeField = useId();
  const codeHint = useId();
  const codeError = useId();
  const docField = useId();
  const docError = useId();
  const chooseField = useId();
  const chooseError = useId();
  const statusPicker = useId();
  const programPicker = useId();
  const dayField = useId();
  const [view, setView] = useState<View>(initialView);
  const [place, setPlace] = useState(() => savedPlace(window.history.state));
  const [startDay, setStartDay] = useState(() => savedStartDay(window.history.state));
  const [typedDay, setTypedDay] = useState<TypedDay>(() => fieldsFor(savedStartDay(window.history.state)));
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<null | {
    kind: 'document' | 'empty' | 'none' | 'choose' | 'status' | 'program' | 'day';
    code?: string;
    day?: { message: string; field: keyof TypedDay };
  }>(null);
  const [docChoice, setDocChoice] = useState('');
  const [codeChoice, setCodeChoice] = useState('');
  const [statusChoice, setStatusChoice] = useState('');
  const [programChoice, setProgramChoice] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);
  const firstView = useRef(true);
  const baseTitle = useRef<string | null>(null);

  // Browser Back and Forward return to the step saved in history. A same-page link such as "How it works" adds an
  // entry with no saved step; that entry keeps the step on screen.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const saved = readView(event.state);
      const step = new URLSearchParams(window.location.search).get('step');
      const open = openStep(step);
      if (saved) {
        setView(saved);
        setPlace(savedPlace(event.state));
        setStartDay(savedStartDay(event.state));
        setTypedDay(fieldsFor(savedStartDay(event.state)));
      }
      else if (!step || open) {
        setView(open ? { step: open } : START);
        setStartDay('');
        setTypedDay(NO_DAY);
      }
      else return;
      setProblem(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Each new step moves focus to its heading, as GOV.UK question pages do. The first render leaves focus alone.
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    document.getElementById(STEP_TITLE)?.focus();
  }, [view]);

  useEffect(() => {
    if (problem) summaryRef.current?.focus();
  }, [problem]);

  // The browser tab names the question on screen, and starts with "Error:" while one shows (GOV.UK).
  useEffect(() => {
    baseTitle.current ??= document.title;
    const heading = view.step === 'start' ? '' : document.getElementById(STEP_TITLE)?.textContent?.trim();
    document.title = heading ? `${problem ? 'Error: ' : ''}${heading} | ${baseTitle.current}` : baseTitle.current;
  }, [view, problem]);

  // Puts the tab's own title back when the visitor leaves the tool.
  useEffect(
    () => () => {
      if (baseTitle.current) document.title = baseTitle.current;
    },
    [],
  );

  // The start day belongs to one person's card, so any step that starts a new lookup drops it.
  const go = (next: View, day = startDay) => {
    const kept = next.step === 'code' || next.step === 'choose' || next.step === 'answers' ? day : '';
    window.history.pushState({ statusTool: next, place, startDay: kept }, '', addressFor(next));
    setStartDay(kept);
    setTypedDay(fieldsFor(kept));
    window.scrollTo({ top: 0 });
    setView(next);
    setProblem(null);
  };

  /** A link that is also a step: a plain click moves this tab to the step; a modified click opens the address. */
  const stepLink: StepLink = (next) => ({
    href: addressFor(next),
    onClick: (event) => {
      if (!plainClick(event)) return;
      event.preventDefault();
      go(next);
    },
  });

  // The tool bar's "Every status and program" link is a plain address. Inside the page it moves the step instead.
  const onBarClick = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest('a');
    if (!link || !plainClick(event)) return;
    const url = new URL(link.href);
    const open = openStep(url.searchParams.get('step'));
    if (url.pathname !== window.location.pathname || !open || link.closest('.status-flow')) return;
    event.preventDefault();
    go({ step: open });
  };

  // The place stays with this tab's history entry, so Back, Forward and a reload keep it.
  const choosePlace = (id: string) => {
    setPlace(id);
    window.history.replaceState({ statusTool: view, place: id, startDay }, '');
  };

  // The start day stays with this tab's history entry too.
  const chooseStartDay = (day: string) => {
    setStartDay(day);
    setTypedDay(fieldsFor(day));
    window.history.replaceState({ statusTool: view, place, startDay: day }, '');
  };

  const startOver = () => {
    setTyped('');
    setDocChoice('');
    setCodeChoice('');
    go(PAPERS);
  };

  const submit = (handler: () => void) => (event: FormEvent) => {
    event.preventDefault();
    handler();
  };

  const backLink = (to: View) => (
    <a className="status-back" {...stepLink(to)} data-testid="link-step-back">
      Back
    </a>
  );
  const continueButton = (testId = 'button-continue', label = 'Continue') => (
    <button type="submit" className="usa-button status-primary" data-testid={testId}>
      {label}
    </button>
  );

  let step: ReactNode;
  if (view.step === 'start') {
    step = (
      <div className="status-start">
        <header className="page-head status-head">
          <p className="eyebrow">
            <Link href="/tools" data-testid="link-tool-back">
              Tools
            </Link>
          </p>
          <h1 id={STEP_TITLE} tabIndex={-1}>
            {TOOL_NAME}
          </h1>
          <p className="lede">
            See which federal programs a person can get now, which have to wait and which are closed, from the code on their green card, work permit or I-94. It covers {PROGRAMS.length} programs, and the rules where they live.
          </p>
        </header>
        <p>2 questions. Have the person's card or I-94 at hand.</p>
        <p className="status-start-actions">
          <a className="usa-button status-primary" {...stepLink(PAPERS)} data-testid="button-start">
            Look up a card
          </a>
          <a {...stepLink({ step: 'list' })} data-testid="link-start-list">
            Choose a status instead
          </a>
        </p>
        <p className="status-private">Nothing you type is sent.</p>
        <p className="status-byline">
          Each answer comes from its law, rule or court order, as of {AS_OF}.
        </p>
        <p className="status-byline" data-testid="text-rules-change">
          These rules are changing. A rule that starts on a later day changes the answer on that day. A proposed rule, or one a court has paused, is
          marked and changes no answer. <Link href="/tools/source-changes">See what changed in this tool</Link>
        </p>
        <section className="status-other-ways" aria-labelledby="status-other-ways-title">
          <h2 id="status-other-ways-title">Other ways to check</h2>
          <ul>
            <li>
              <a {...stepLink({ step: 'program' })} data-testid="link-start-program">
                Check one program for every status
              </a>
            </li>
            <li>
              <a {...stepLink({ step: 'table' })} data-testid="link-table">
                See every status and program in one table
              </a>
            </li>
          </ul>
        </section>
      </div>
    );
  } else if (view.step === 'document') {
    const message = problem?.kind === 'document' ? 'Select the papers the person has' : null;
    step = (
      <>
        {backLink(START)}
        <StepIndicator steps={CARD_STEPS} current={0} />
        {message && <ErrorSummary message={message} fieldId={docField} summaryRef={summaryRef} />}
        <form
          className={message ? 'status-question has-error' : 'status-question'}
          noValidate
          onSubmit={submit(() => {
            if (docChoice === 'none') go({ step: 'list', from: 'document' });
            else if (docById(docChoice)) go({ step: 'code', doc: docChoice as DocId });
            else setProblem({ kind: 'document' });
          })}
        >
          <fieldset aria-describedby={message ? docError : undefined}>
            <legend>
              <h1 id={STEP_TITLE} tabIndex={-1}>
                What papers does the person have?
              </h1>
            </legend>
            {message && <FieldError id={docError} message={message} />}
            <RadioRows
              name="papers"
              firstId={docField}
              options={[
                ...DOCUMENTS.map((doc) => ({
                  id: doc.id,
                  label: doc.name,
                  hint: doc.form,
                })),
                { id: 'none', label: 'None of these, or I know the status' },
              ]}
              value={docChoice}
              onChange={(id) => {
                setDocChoice(id);
                // The next step shows the card's picture, so fetch it as soon as a card is picked.
                const picked = docById(id);
                if (picked) new Image().src = picked.picture;
              }}
              error={Boolean(message)}
              testIdPrefix="radio-document"
            />
          </fieldset>
          {continueButton()}
        </form>
      </>
    );
  } else if (view.step === 'code') {
    const doc = docById(view.doc) ?? DOCUMENTS[0];
    let message: string | null = null;
    if (problem?.kind === 'empty') message = `Enter the code from the ${doc.name.toLowerCase()}`;
    const isGreenCard = doc.id === 'i551';
    const dayProblem = problem?.kind === 'day' ? (problem.day ?? null) : null;
    if (problem?.kind === 'none') message = `No status on this page uses the code "${problem.code ?? ''}". Check it against the picture. If it is right, choose a status from the list instead. For a visit, study or work visa such as H4 or L1, choose Visa holder. For a parole code such as PAR, DT or UHP, choose a parolee status.`;
    step = (
      <>
        {backLink(PAPERS)}
        <StepIndicator steps={CARD_STEPS} current={1} />
        {message && <ErrorSummary message={message} fieldId={codeField} summaryRef={summaryRef} />}
        {dayProblem && <ErrorSummary message={dayProblem.message} fieldId={`${dayField}-${dayProblem.field}`} summaryRef={summaryRef} />}
        <form
          className="status-question"
          noValidate
          onSubmit={submit(() => {
            const matches = choicesForCode(typed, doc.id);
            const keepDay = (day: string) => {
              // Browser Back to this step finds the date it was left with.
              window.history.replaceState({ statusTool: view, place, startDay: day }, '');
              return day;
            };
            const start = isGreenCard ? readStartDay(typedDay, today()) : { empty: true as const };
            if (typed.trim() === '') setProblem({ kind: 'empty' });
            else if (matches.length === 0) setProblem({ kind: 'none', code: shown(typed) });
            else if (start.error !== undefined) setProblem({ kind: 'day', day: { message: start.error, field: start.field } });
            else if (matches.length === 1) go({ step: 'answers', status: matches[0].id, doc: doc.id, code: shown(typed) }, keepDay(start.day ?? ''));
            else {
              setCodeChoice('');
              go({ step: 'choose', doc: doc.id, code: shown(typed) }, keepDay(start.day ?? ''));
            }
          })}
        >
          <h1 id={STEP_TITLE} tabIndex={-1} className="status-label-heading">
            <label htmlFor={codeField}>{doc.question}</label>
          </h1>
          <figure className="status-code-figure">
            <DocumentPicture
              doc={doc}
              alt={`USCIS sample ${doc.name.toLowerCase()}, ${doc.form}. The ${doc.line} line is boxed in red. On this sample it reads ${doc.sample}.${doc.id === 'i551' ? ' The Resident Since date, 10/25/20, is boxed too.' : ''}`}
              testId="img-sample-documents"
            />
            <figcaption>
              <Tip label="Where is this picture from?" testId="button-picture-source">
                <p>
                  USCIS's own sample from the <a href={M274}>Handbook for Employers (M-274), section 13.1</a>, with a made-up bearer. On it,{' '}
                  {doc.line} reads {doc.sample}. The red boxes and labels are added.
                </p>
                <p>
                  The codes come from the <a href={SAVE}>USCIS SAVE list</a>, <a href={CODES}>8 CFR 274a.12</a> and{' '}
                  <a href={NEW_YORK_DESK_AID}>New York's desk aid</a>.
                </p>
              </Tip>
            </figcaption>
          </figure>
          <p className="status-hint" id={codeHint}>
            {doc.hint}
          </p>
          <div className={message ? 'has-error' : undefined}>
            <div className="status-field">
              {message && <FieldError id={codeError} message={message} />}
              <input
                id={codeField}
                className="usa-input status-input status-code-input"
                aria-describedby={message ? `${codeHint} ${codeError}` : codeHint}
                aria-invalid={message ? true : undefined}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={CODE_MAX_LENGTH}
                data-testid="input-code"
              />
            </div>
          </div>
          {isGreenCard && (
            <DayFields
              id={dayField}
              legend="What is the Resident Since date? (optional)"
              hint="It is boxed on the picture too. With it, the answer says when the five-year wait ends."
              value={typedDay}
              onChange={setTypedDay}
              problem={dayProblem}
            />
          )}
          {continueButton('button-code-lookup', 'Show benefits')}
        </form>
        <p className="status-aside">
          <a {...stepLink({ step: 'list', from: 'document' })} data-testid="link-no-code">
            I can't find a code. Choose a status instead.
          </a>
        </p>
      </>
    );
  } else if (view.step === 'choose') {
    const doc = docById(view.doc) ?? DOCUMENTS[0];
    const matches = choicesForCode(view.code, doc.id);
    const listed = statusesForCode(view.code, doc.id).length > 0;
    const message = problem?.kind === 'choose' ? 'Select the status the person has' : null;
    const hintId = `${chooseField}-hint`;
    step = (
      <>
        {backLink({ step: 'code', doc: doc.id })}
        <StepIndicator steps={CARD_STEPS} current={1} />
        {message && <ErrorSummary message={message} fieldId={chooseField} summaryRef={summaryRef} />}
        <form
          className={message ? 'status-question has-error' : 'status-question'}
          noValidate
          onSubmit={submit(() => {
            if (statusById(codeChoice))
              go({
                step: 'answers',
                status: codeChoice,
                doc: doc.id,
                code: view.code,
              });
            else setProblem({ kind: 'choose' });
          })}
        >
          <fieldset aria-describedby={message ? `${hintId} ${chooseError}` : hintId}>
            <legend>
              <h1 id={STEP_TITLE} tabIndex={-1}>
                {listed
                  ? `${view.code} fits ${matches.length} statuses. Which one does the person have?`
                  : 'Which kind of green card holder is the person?'}
              </h1>
            </legend>
            <p className="status-hint" id={hintId} data-testid="text-code-choices">
              {listed
                ? 'Their other papers will show which.'
                : `${view.code} is not on this page's list of green card codes, but every green card holder has one of these statuses. If the person was never a refugee, asylee, Cuban or Haitian entrant, Amerasian, or Afghan or Iraqi special immigrant, choose "${GREEN_CARD_STATUSES[0].name}".`}
            </p>
            {message && <FieldError id={chooseError} message={message} />}
            <RadioRows
              name="status"
              firstId={chooseField}
              options={matches.map((status) => ({
                id: status.id,
                label: status.name,
                hint: `Look for: ${status.documents}`,
              }))}
              value={codeChoice}
              onChange={setCodeChoice}
              error={Boolean(message)}
              testIdPrefix="radio-code-choice"
            />
          </fieldset>
          {continueButton('button-continue', 'Show benefits')}
        </form>
      </>
    );
  } else if (view.step === 'list' || view.step === 'program') {
    const kind = view.step === 'list' ? 'status' : 'program';
    const picker =
      kind === 'status'
        ? {
            id: statusPicker,
            value: statusChoice,
            set: setStatusChoice,
            question: 'Which immigration status does the person have?',
            empty: 'Choose a status',
            error: 'Select a status',
            options: STATUSES,
            other: {
              step: 'program' as const,
              label: 'Check one program instead',
              testId: 'link-by-program',
            },
          }
        : {
            id: programPicker,
            value: programChoice,
            set: setProgramChoice,
            question: 'Which program do you want to check?',
            empty: 'Choose a program',
            error: 'Select a program',
            options: PROGRAMS,
            other: {
              step: 'list' as const,
              label: 'Check a status instead',
              testId: 'link-by-status',
            },
          };
    const message = problem?.kind === kind ? picker.error : null;
    const errorId = `${picker.id}-error`;
    step = (
      <>
        {backLink('from' in view && view.from === 'document' ? PAPERS : START)}
        <StepIndicator steps={kind === 'status' ? STATUS_STEPS : PROGRAM_STEPS} current={0} />
        {message && <ErrorSummary message={message} fieldId={picker.id} summaryRef={summaryRef} />}
        <form
          className={message ? 'status-question has-error' : 'status-question'}
          noValidate
          onSubmit={submit(() => {
            if (!picker.value) setProblem({ kind });
            else
              go(
                kind === 'status'
                  ? { step: 'answers', status: picker.value, doc: 'list' }
                  : { step: 'answers', program: picker.value, doc: 'program' },
              );
          })}
        >
          <h1 id={STEP_TITLE} tabIndex={-1} className="status-label-heading">
            <label htmlFor={picker.id}>{picker.question}</label>
          </h1>
          <div className="status-field">
            {message && <FieldError id={errorId} message={message} />}
            <select
              id={picker.id}
              className="usa-select status-input status-select"
              value={picker.value}
              aria-invalid={message ? true : undefined}
              aria-describedby={message ? errorId : undefined}
              onChange={(event) => picker.set(event.target.value)}
              data-testid={`select-${kind}`}
            >
              <option value="">{picker.empty}</option>
              {picker.options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </div>
          {continueButton(`button-show-${kind}`, kind === 'status' ? 'Show benefits' : 'Show statuses')}
        </form>
        <p className="status-aside">
          <a {...stepLink({ step: picker.other.step })} data-testid={picker.other.testId}>
            {picker.other.label}
          </a>
        </p>
      </>
    );
  } else if (view.step === 'table') {
    step = <AllStatuses backLink={backLink} stepLink={stepLink} place={place} choosePlace={choosePlace} />;
  } else {
    step = <AnswerSheet view={view} backLink={backLink} stepLink={stepLink} startOver={startOver} place={place} choosePlace={choosePlace} startDay={startDay} chooseStartDay={chooseStartDay} />;
  }

  return (
    <div className={`tool-page uswds-tool status-page status-at-${view.step}`} onClickCapture={onBarClick}>
      <ToolBar
        name={TOOL_NAME}
        links={[
          { href: `${window.location.pathname}?step=document`, label: 'Look up a card' },
          {
            href: `${window.location.pathname}?step=table`,
            label: 'Every status and program',
          },
          { href: '#tool-about-title', label: 'How it works' },
          { href: '/tools', label: 'All tools' },
        ]}
      />
      <section key={view.step} className={`status-flow status-flow-${view.step}`} aria-labelledby={STEP_TITLE}>
        {step}
      </section>

      {/* The question steps stay on their one question; the notes show with the start, the answers and the full table. */}
      {!['document', 'code', 'choose', 'list', 'program'].includes(view.step) && (
        <>
          <TwoStatusChecks />
          <RefundRuleStatus />
        </>
      )}

      <ToolAbout>

        <ToolWalkthrough video={TOOL_VIDEOS['benefits-by-immigration-status']} name={TOOL_NAME} />
        <ToolFacts
          facts={[
            {
              term: 'Checked',
              detail: `Federal answers against each law, rule or court order, as of ${AS_OF}. Each source shows the day it was read. ${PLACES_NOTE}`,
            },
            {
              term: 'Covers',
              detail: `${STATUSES.length} statuses and ${PROGRAMS.length} federal programs`,
            },
            {
              term: 'Where',
              detail: `Federal rules, or ${PLACES.length} jurisdictions, ${PLACES.length - STATE_COUNT} of them cities`,
            },
            { term: 'Your entries', detail: 'Stay in this browser tab' },
          ]}
        />
        <h3>Why I built it</h3>
        <p>
          Caseworkers, benefits navigators and volunteer tax preparers read these codes by hand. Since 2025, one card can mean a dozen
          different answers.
        </p>
        <h3>Use it with clients</h3>
        <ul>
          <li>For SNAP, Medicaid and other benefits, ask to see the card. The code is on the front, under Category, or on the I-94 as the Class of Admission.</li>
          <li>
            For a tax return, the taxpayer answers the status question on Schedule 3-A under penalty of perjury. The rule does not ask
            a volunteer to check immigration papers or decide the answer.
          </li>
          <li>The agency decides after it checks status in SAVE. A card's date alone does not settle it.</li>
          <li>
            Start with the food, health and cash lines at the top, then "What to do next." The groups below show what is open now, what opens
            after the five-year wait, and what turns on the person or the place, each with where to apply.
          </li>
          <li>
            Type the Resident Since date from a green card to turn "after the five-year wait" into a date. The wait can end sooner for a
            person who had asylum, parole or another qualifying status first.
          </li>
          <li>Where an answer is under "Not settled in law," send the person to the agency or a legal aid office.</li>
          <li>
            Pick where the person lives on the answer. A row the jurisdiction changes says so, and its "Why?" quotes the jurisdiction's
            own law or agency notice.
          </li>
          <li>"Print this answer" prints the answer with every rule and source. The full table prints from its own page.</li>
          <li>
            The address bar shows only the step. The code, the status and the date stay in this browser tab's history and are not sent anywhere.
          </li>
        </ul>
        <h3>How the answers are checked</h3>
        <ul>
          <li>
            Each program's answer comes from its statute, regulation, agency notice or court order, linked under each answer's "Why?".
          </li>
          <li>
            Tests check that every source is a government page, the Cornell law library or a court record, and that every code a status
            lists appears on the page.
          </li>
          <li>
            Each rule carries the day it starts, and the page reads the version in force on the day you look. Tests check that a rule with a later
            start date changes the answer on that day, and that a proposed or paused rule changes none.
          </li>
          <li>
            "What changed," under each "Why?", gives the changes since July 2025: the day, whether the change is in force, proposed, paused or
            struck down, and its source.
          </li>
          <li>
            Each jurisdiction answer quotes its statute, regulation or agency manual or notice, with the day it was read. A rule that
            could not be confirmed there says "Not confirmed" and keeps the federal answer.
          </li>
        </ul>
        <details>
          <summary>Words used on this page</summary>
          <dl>
            <dt>Green card holder (LPR)</dt>
            <dd>A lawful permanent resident. The category code on the green card shows how the person got it.</dd>
            <dt>Qualified alien</dt>
            <dd>
              The federal law's name for the groups that can get most federal benefits, listed in <a href={QUALIFIED}>8 U.S.C. 1641</a>.
            </dd>
            <dt>Five-year wait</dt>
            <dd>
              Many green card holders must wait five years from the day they got that status, under <a href={FIVE_YEAR}>8 U.S.C. 1613</a>. For
              Medicare, the five years count time living in the United States, and enough Social Security work credits end the wait.
            </dd>
            <dt>SAVE</dt>
            <dd>
              The <a href={SAVE}>USCIS system</a> agencies use to check a person's immigration status. A card's date alone does not settle
              it.
            </dd>
            <dt>H.R. 1</dt>
            <dd>
              The law signed July 4, 2025, <a href={HR1}>Public Law 119-21</a>. It changed who can get SNAP, Medicaid, Medicare and some tax
              credits.
            </dd>
            <dt>T.D. 10064</dt>
            <dd>
              The Treasury and IRS final rule published December 23, 2026 (
              <a href="https://www.federalregister.gov/documents/2026/12/23/2026-26208/application-of-the-personal-responsibility-and-work-opportunity-reconciliation-act-of-1996-to-the">
                91 FR 85190-85212
              </a>
              ). It takes effect February 22, 2027 and covers tax year 2026 returns. It limits the refunded part of the EITC, Child Tax
              Credit, American Opportunity Tax Credit and adoption credit to U.S. citizens, U.S. nationals and qualified aliens. On a
              joint return, one qualifying spouse is enough. Filers declare it on Schedule 3-A (Form 1040).
            </dd>
            <dt>PRUCOL</dt>
            <dd>
              Permanently residing under color of law. New York uses these words for people who are here with immigration officials'
              knowledge and are not being removed.
            </dd>
            <dt>COFA</dt>
            <dd>
              Compact of Free Association. It lets citizens of Micronesia, the Marshall Islands and Palau live and work in the United
              States.
            </dd>
          </dl>
        </details>
      </ToolAbout>
    </div>
  );
}

/** What every answer rests on: when it was checked, who decides, and what it is not. Closed until asked for. */
function HowSure({ status }: { status?: Status }) {
  return (
    <Tip label="How sure is this?" testId="button-how-sure">
      <p>Federal answers come from each law, rule or court order, as of {AS_OF}. Each source shows the day it was read. {PLACES_NOTE}</p>
      {status && <p>Papers that show this status: {status.documents}.</p>}
      <p>
        The agency decides after it checks status in SAVE (the federal immigration status system). Where an answer depends on the person or the place, or the law is not
        settled, ask the agency or a legal aid office about this person.
      </p>
      <p>
        General information on federal rules as of {AS_OF}, not legal advice or a benefits decision.
        The tax credit refunds row explains the final IRS rule.
        Where the person lives can change {PLACE_PROGRAMS}; pick it on the answer.
      </p>
    </Tip>
  );
}

/** A change to the rule behind an answer, in one line: where it stands, the day, and what it does. */
function ChangeLine({ change }: { change: RuleChange }) {
  return (
    <span className="status-row-note status-change" data-testid={`change-${change.id}`}>
      <strong>{whereItStands(change, today())}:</strong> {change.line}
    </span>
  );
}

/** "What changed": every change behind an answer with its sources, and the next day the rules on the books change it. */
function WhatChanged({ changes, next }: { changes: RuleChange[]; next?: { date: string; answer: string } }) {
  // A change with the same day already says it, with its source.
  const coming = next && !changes.some((change) => change.date === next.date) ? next : null;
  if (changes.length === 0 && !coming) return null;
  return (
    <div className="status-changes">
      <p><strong>What changed</strong></p>
      <ul>
        {coming && (
          <li>
            <strong>Starts {writtenDay(coming.date)}:</strong> this answer becomes "{answer(coming.answer).word}."
          </li>
        )}
        {changes.map((change) => (
          <li key={change.id}>
            <strong>{whereItStands(change, today())}:</strong> {[change.line, change.detail, commentsLine(change, today())].filter(Boolean).join(' ')}{' '}
            <span className="status-sources">
              {change.sources.map((source, position) => (
                <span key={source.url}>
                  {position > 0 ? '; ' : ''}
                  <SourceLink source={source} />
                </span>
              ))}
              .
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One row of an answer: a name, what to know about it, and a tip that opens the rule or the papers under the row. The
 * group's heading already says yes or no, so a plain yes or no is only read out, not drawn again on every row.
 */
function AnswerRow({
  testId,
  name,
  answered,
  note,
  change,
  apply,
  tipLabel,
  local = null,
  children,
}: {
  testId: string;
  name: string;
  answered: AnswerWords;
  note?: string | null;
  change?: RuleChange;
  apply?: Link;
  tipLabel: string;
  local?: PlaceAnswer | null;
  children: ReactNode;
}) {
  const tip = useTip();
  const plain = answered.words === CROSSWALK.answers.Y.word || answered.words === CROSSWALK.answers.N.word;
  const underItsHeading = plain || answered.words === GROUP_TITLES[answered.group].programs;
  return (
    <li className={local && local.kind !== 'same' ? 'status-row has-place' : 'status-row'} data-testid={testId}>
      <span className="status-row-name">
        <strong>{name}</strong>
        <span className={underItsHeading ? 'sr-only' : 'status-row-answer'} data-testid="text-answer">
          {' '}{plain ? answered.words : sentence(answered.words)}
        </span>
        {answered.later && <span className="status-row-note">{sentence(answered.later)}</span>}
        {note && <span className="status-row-note">{note}</span>}
        {change && <ChangeLine change={change} />}
        {!answered.waitOver && placeMarker(local)}
        {apply && <a className="status-apply" href={apply.url}>{apply.label}</a>}
      </span>
      {tip.button(tipLabel, `for ${name}`)}
      {tip.panel(children, 'status-row-panel')}
    </li>
  );
}

/** The rows of an answer under their group headings, in the order a caseworker acts on them. A group with no rows is left out. */
function AnswerGroups<Item>({
  items,
  answerFor,
  titles,
  intro,
  children,
}: {
  items: Item[];
  answerFor: (item: Item) => AnswerWords;
  titles: 'programs' | 'statuses';
  intro: (group: AnswerGroup) => string | null;
  children: (item: Item, answered: AnswerWords) => ReactNode;
}) {
  const answered = items.map((item) => ({ item, words: answerFor(item) }));
  return ANSWER_GROUPS.map((group) => {
    const rows = answered.filter((entry) => entry.words.group === group);
    if (rows.length === 0) return null;
    const headingId = `status-group-${group}`;
    const lead = intro(group);
    return (
      <section key={group} className={`status-group status-group-${group}`} aria-labelledby={headingId} data-testid={`group-${group}`}>
        <h2 id={headingId}>{GROUP_TITLES[group][titles]}</h2>
        {lead && <p className="status-group-intro">{lead}</p>}
        <ul className="status-rows">{rows.map((entry) => children(entry.item, entry.words))}</ul>
      </section>
    );
  });
}

/** When the five-year wait ends: the day once the visitor gives the start, and until then the question that asks for it. */
function WaitEnds({
  status,
  startDay,
  onChange,
  answerRef,
}: {
  status: Status;
  startDay: string;
  onChange: (day: string) => void;
  answerRef: RefObject<HTMLHeadingElement | null>;
}) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  const [value, setValue] = useState<TypedDay>(() => fieldsFor(startDay));
  const [problem, setProblem] = useState<{ message: string; field: keyof TypedDay } | null>(null);
  const question = startQuestion(status);
  const focusField = (field: keyof TypedDay) => document.getElementById(`${id}-${field}`)?.focus();
  // "Change" swaps the sentence for the fields, so focus follows to the first one.
  useEffect(() => {
    if (asking) document.getElementById(`${id}-month`)?.focus();
  }, [asking, id]);
  if (!question) return null;

  if (startDay && !asking) {
    const over = waitIsOver(startDay, today());
    const ends = writtenDay(waitEndsOn(startDay));
    return (
      <p className="status-wait" data-testid="text-wait-ends">
        <strong>{over ? `${question.wait} ended ${ends}.` : `${question.wait} ends ${ends}${question.onlyMedicare ? '' : ' at the latest'}.`}</strong> It started{' '}
        {writtenDay(startDay)}.{' '}
        {!over && !question.onlyMedicare && status.codeFamilies.length > 0 && 'It ends sooner for a person who had asylum, parole or another qualifying status before the green card. '}
        <button
          type="button"
          className="usa-button usa-button--unstyled status-wait-change"
          onClick={() => {
            setValue(fieldsFor(startDay));
            setAsking(true);
          }}
          data-testid="button-change-start-day"
        >
          Change<span className="sr-only"> the date the wait started</span>
        </button>
      </p>
    );
  }
  return (
    <form
      className="status-wait status-wait-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const read = readStartDay(value, today());
        if (read.empty) {
          setProblem({ message: 'Enter the date', field: 'month' });
          focusField('month');
        } else if (read.error !== undefined) {
          setProblem({ message: read.error, field: read.field });
          focusField(read.field);
        } else {
          setProblem(null);
          setAsking(false);
          onChange(read.day);
          answerRef.current?.focus();
        }
      }}
    >
      <DayFields id={id} legend={question.legend} hint={question.hint} value={value} onChange={setValue} problem={problem} />
      <button type="submit" className="usa-button usa-button--outline" data-testid="button-show-wait">
        Show when the wait ends
      </button>
    </form>
  );
}

/** The answer in words for food, health and cash help, the three things a person most often came to ask about. */
function LeadAnswers({ status, place, startDay, headingRef }: { status: Status; place: string; startDay: string; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const headingId = useId();
  const where = placeById(place)?.name;
  return (
    <section className="status-lead" aria-labelledby={headingId} data-testid="text-lead">
      <h2 id={headingId} tabIndex={-1} ref={headingRef}>
        Food, health and cash help {where ? `in ${where}` : 'under federal rules'}
      </h2>
      <dl aria-live="polite" aria-atomic="true">
        {LEAD_PROGRAMS.map(({ id, need }) => {
          const program = PROGRAMS[programIndexById(id)];
          const answered = wordsFor(status, program, place, startDay);
          const fromState = stateNote(program, place ? placeAnswer(place, id, status.id) : null, answered);
          let more = [answered.later && sentence(answered.later), fromState].filter(Boolean).join(' ') || null;
          if (answered.group === 'after-the-wait') more = [noWaitLine(program), fromState].filter(Boolean).join(' ');
          if (id === 'mcd' && answered.group === 'no') more = 'Emergency Medicaid is open to them';
          const change = changeBesideAnswer(changesBehind(id, status.id, place ? placeAnswer(place, id, status.id) : null, startDay), answered, today());
          return (
            <div key={id} data-testid={`lead-${id}`}>
              <dt>
                {need} <span>({program.name})</span>
              </dt>
              <dd>
                <strong>{sentence(answered.words)}</strong>
                {more && ` ${sentence(more)}`}
                {change && <ChangeLine change={change} />}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/** What to do next, in order, beside the answer: where to apply, what to bring, and when to look again. */
function NextSteps({ status, place, startDay }: { status: Status; place: string; startDay: string }) {
  const headingId = useId();
  const groupOf = (program: Program) => wordsFor(status, program, place, startDay).group;
  // A program can be open to some people now and to everyone in the status after the wait, such as Medicaid in Pennsylvania.
  const waiting = PROGRAMS.filter((program) => {
    const answered = wordsFor(status, program, place, startDay);
    return answered.group === 'after-the-wait' || answered.later !== null;
  }).map((program) => program.name);
  const own = APPLY_IN[place];
  const shared = own ? PROGRAMS.filter((program) => own.programs.includes(program.id) && ['now', 'depends'].includes(groupOf(program))).map((program) => program.name) : [];
  const charge = WHERE_TO_APPLY.publicCharge;
  return (
    <section className="status-steps" aria-labelledby={headingId} data-testid="text-next-steps">
      <h2 id={headingId}>What to do next</h2>
      <ol>
        {charge.statuses.includes(status.id) && (
          <li data-testid="step-public-charge">
            <strong>If they have asked or plan to ask for a green card, get legal advice first.</strong> Since September 18, 2026, using a benefit with an income limit can
            count against that request under a <a href={charge.source.url}>Homeland Security rule</a>. Some people are exempt.{' '}
            <a href={WHERE_TO_APPLY.legalAid.url}>{WHERE_TO_APPLY.legalAid.label}</a>
          </li>
        )}
        <li>
          <strong>Apply for what is open now.</strong>{' '}
          {own && shared.length > 0 && <>One application covers {spoken(shared)}: <a href={own.url}>{own.name}</a>. </>}
          {shared.length > 0 ? 'Each other program they can get now links to where to apply, below.' : 'Each program they can get now links to where to apply, below.'}
        </li>
        <li>
          {status.id === 'none' ? (
            <><strong>Programs open to everyone have no status to prove.</strong> The agency checks income and its other rules, and decides.</>
          ) : (
            <><strong>Bring the papers that show the status.</strong> The agency checks them in SAVE, then checks income and its other rules, and decides.</>
          )}
        </li>
        {waiting.length > 0 && (
          <li>
            <strong>{startDay ? `Look again on ${writtenDay(waitEndsOn(startDay))}` : 'Look again when the five-year wait ends'}</strong> for {spoken(waiting)}.
          </li>
        )}
      </ol>
      <p>This page checks immigration status only.</p>
    </section>
  );
}

/** Who checks what after this page. A program open to everyone has no status to check, and on a tax return the taxpayer answers. */
function whoDecides(program: Program, open: boolean) {
  if (open) return 'It has no status test. The agency checks income and its other rules, and decides.';
  if (['eitc', 'ctc', 'l8'].includes(program.id)) return 'On a tax return, the taxpayer answers for themselves, and the IRS decides.';
  return `The agency checks ${'goesBy' in program ? "the child's status" : 'status in SAVE'}, then income and its other rules, and decides.`;
}

/** Help with no status test in force, for a person most programs turn away as much as for anyone else. */
function OtherHelp() {
  const headingId = useId();
  const [centers, classes, shelter] = WHERE_TO_APPLY.otherHelp;
  return (
    <section className="status-group" aria-labelledby={headingId} data-testid="text-other-help">
      <h2 id={headingId}>Other help, whatever their status</h2>
      <p>
        No federal rule in force closes <a href={centers.url}>{centers.label}</a>, <a href={classes.url}>{classes.label}</a> or{' '}
        <a href={shelter.url}>{shelter.label}</a> to people because of immigration status. Federal agencies said in 2025 that status would count.
        A federal court struck those notices down on September 21, 2026, in <a href={WHERE_TO_APPLY.otherHelpSource.url}>New York v. DOJ</a>.
      </p>
    </section>
  );
}

/** The answer: food, health and cash first, when the wait ends, what to do next, then every program or status by what it means for the person. */
function AnswerSheet({
  view,
  backLink,
  stepLink,
  startOver,
  place,
  choosePlace,
  startDay,
  chooseStartDay,
}: {
  view: AnswersView;
  backLink: (to: View) => ReactNode;
  stepLink: StepLink;
  startOver: () => void;
  place: string;
  choosePlace: (id: string) => void;
  startDay: string;
  chooseStartDay: (day: string) => void;
}) {
  const leadHeading = useRef<HTMLHeadingElement>(null);
  const doc = docById(view.doc);
  const code = view.code || '';
  // Back goes to the step that led here, in this order of checks.
  const backs: [boolean, View][] = [
    [Boolean(doc) && statusesForCode(code, doc?.id ?? 'i551').length !== 1, { step: 'choose', doc: doc?.id ?? 'i551', code }],
    [Boolean(doc), { step: 'code', doc: doc?.id ?? 'i551' }],
    [view.doc === 'list', { step: 'list' }],
    [view.doc === 'program', { step: 'program' }],
    [view.doc === 'table', { step: 'table' }],
  ];
  const back = backs.find(([fits]) => fits)?.[1] || START;
  let steps: string[] | null = null;
  if (view.doc === 'list') steps = STATUS_STEPS;
  if (view.doc === 'program') steps = PROGRAM_STEPS;
  if (doc) steps = CARD_STEPS;
  const status = statusById(view.status);
  const picker = <PlacePicker value={place} onChange={choosePlace} />;

  const actions = (
    <div className="status-actions">
      <button type="button" className="usa-button usa-button--outline" onClick={() => window.print()} data-testid="button-print-sheet">
        Print this answer
      </button>
      <a
        className="status-text-action"
        href={addressFor(PAPERS)}
        onClick={(event) => {
          if (!plainClick(event)) return;
          event.preventDefault();
          startOver();
        }}
        data-testid="button-another-card"
      >
        Check another card
      </a>
    </div>
  );
  const notSettled = 'The law is unclear or contested. Ask the agency or a legal aid office about this person.';
  const openToAll = (programId: string) => hasNoStatusTest(CROSSWALK, programId, (id, statusId) => federalAnswerOn(id, statusId, today())?.answer);

  let sheet: ReactNode;
  if (status) {
    // Programs open to everyone say nothing about this person, so they follow the ones the status opened.
    const programs = [...PROGRAMS.filter((program) => !openToAll(program.id)), ...PROGRAMS.filter((program) => openToAll(program.id))];
    sheet = (
      <>
        <h1 id={STEP_TITLE} tabIndex={-1} data-testid="text-detail-title">
          {status.name}
        </h1>
        {doc && code && (() => {
          const docLabel = doc.name.startsWith('I-') ? doc.name : doc.name.toLowerCase();
          const listedCode = statusesForCode(code, doc.id).length > 0;
          return (
            <p className="status-from">
              {listedCode
                ? <>From the {docLabel} code <strong data-testid="text-code-entered">{code}</strong>.{' '}</>
                : <>Status chosen by hand ({docLabel} code <strong data-testid="text-code-entered">{code}</strong> is not on this page's list).{' '}</>}
              <a {...stepLink({ step: 'code', doc: doc.id })}>
                Change<span className="sr-only"> the code</span>
              </a>
            </p>
          );
        })()}
        {picker}
        <LeadAnswers status={status} place={place} startDay={startDay} headingRef={leadHeading} />
        <WaitEnds key={status.id} status={status} startDay={startDay} onChange={chooseStartDay} answerRef={leadHeading} />
        <NextSteps status={status} place={place} startDay={startDay} />
        {actions}
        <AnswerGroups
          items={programs}
          answerFor={(program) => wordsFor(status, program, place, startDay)}
          titles="programs"
          intro={(group) => (group === 'not-settled' ? notSettled : null)}
        >
          {(program, answered) => {
            const local = place ? placeAnswer(place, program.id, status.id) : null;
            let note: string | null = null;
            const fromState = stateNote(program, local, answered);
            const inLead = LEAD_PROGRAMS.some(({ id }) => id === program.id);
            const changes = changesBehind(program.id, status.id, local, startDay);
            // Food, health and cash say who has no wait and what changed at the top of the answer, so their rows do not say it again.
            if (inLead) note = null;
            else if ('goesBy' in program) note = [program.goesBy, answered.group === 'no' && 'A child who is a U.S. citizen can still get it.'].filter(Boolean).join(' ');
            else if (answered.group === 'after-the-wait' || fromState) note = [answered.waitOver ? null : noWaitLine(program), fromState].filter(Boolean).join(' ');
            else if ('yesLimit' in program && (answered.group === 'now' || answered.group === 'depends')) note = program.yesLimit ?? null;
            else if (openToAll(program.id)) note = 'Open to everyone, whatever their status.';
            return (
              <AnswerRow
                key={program.id}
                testId={`row-program-${program.id}`}
                name={program.name}
                answered={answered}
                note={note}
                change={inLead ? undefined : changeBesideAnswer(changes, answered, today())}
                apply={(answered.group === 'no' || answered.group === 'not-settled') && !('goesBy' in program) ? undefined : applyLink(program, place)}
                tipLabel="Why?"
                local={local}
              >
                <p>{local ? `Federal rule: ${program.rule}` : program.rule}</p>
                <WhatChanged changes={changes} next={nextAnswerOn(program.id, status.id, today(), local?.kind === 'rule' ? local.rule.id : undefined)} />
                <p className="status-sources">
                  Sources: <Sources program={program} />.
                </p>
                {local?.kind !== 'rule' && <FederalBasis programId={program.id} statusId={status.id} />}
                {local && <PlaceNote local={local} />}
              </AnswerRow>
            );
          }}
        </AnswerGroups>
        <OtherHelp />
        <HowSure status={status} />
      </>
    );
  } else {
    const program = PROGRAMS[Math.max(0, programIndexById(view.program))];
    // A change that touches every status is said once, under the program's name. One that touches some statuses is on their rows.
    const changes = changesFor(CHANGES, program.id);
    const forAll = changeBesideAnswer(changes, { group: 'now', words: '' }, today());
    const apply = applyLink(program, place);
    sheet = (
      <>
        <h1 id={STEP_TITLE} tabIndex={-1} data-testid="text-detail-title">
          {program.name}
        </h1>
        {picker}
        {openToAll(program.id) && <p className="status-lead-line">Open to everyone, whatever their status.</p>}
        {'goesBy' in program && <p className="status-lead-line">{program.goesBy}</p>}
        {forAll && <p className="status-program-change"><ChangeLine change={forAll} /></p>}
        <Tip label="What is the rule?" testId="button-rule">
          <p>{program.rule}</p>
          <WhatChanged changes={changes} />
          <p className="status-sources">
            Sources: <Sources program={program} />.
          </p>
        </Tip>
        <p className="status-next">
          <a href={apply.url}>{apply.label}</a>. This page checks immigration status only. {whoDecides(program, openToAll(program.id))}
        </p>
        {actions}
        <AnswerGroups
          items={STATUSES}
          answerFor={(entry) => wordsFor(entry, program, place)}
          titles="statuses"
          intro={(group) => {
            if (group === 'not-settled') return notSettled;
            return group === 'after-the-wait' ? noWaitLine(program) : null;
          }}
        >
          {(entry, answered) => {
            const local = place ? placeAnswer(place, program.id, entry.id) : null;
            const own = changesBehind(program.id, entry.id, local).filter((change) => change.statuses !== 'all');
            return (
              <AnswerRow
                key={entry.id}
                testId={`row-status-${entry.id}`}
                name={entry.name}
                answered={answered}
                change={changeBesideAnswer(own, answered, today())}
                tipLabel={local && local.kind !== 'same' ? 'Why?' : 'Papers'}
                local={local}
              >
                <p>Look for: {entry.documents}.</p>
                <WhatChanged changes={own} next={nextAnswerOn(program.id, entry.id, today(), local?.kind === 'rule' ? local.rule.id : undefined)} />
                {local?.kind !== 'rule' && <FederalBasis programId={program.id} statusId={entry.id} />}
                {local && <PlaceNote local={local} />}
              </AnswerRow>
            );
          }}
        </AnswerGroups>
        <HowSure />
      </>
    );
  }

  return (
    <>
      {backLink(back)}
      {steps && <StepIndicator steps={steps} current={steps.length - 1} />}
      <div className="tool-answer status-sheet" data-testid="panel-detail">
        {sheet}
      </div>
    </>
  );
}

/** Every status against every program, for a desk or an outreach table. Each name opens its answer. */
function AllStatuses({
  backLink,
  stepLink,
  place,
  choosePlace,
}: {
  backLink: (to: View) => ReactNode;
  stepLink: StepLink;
  place: string;
  choosePlace: (id: string) => void;
}) {
  const where = placeById(place)?.name;
  return (
    <>
      {backLink(START)}
      <h1 id={STEP_TITLE} tabIndex={-1}>
        Every status and program
      </h1>
      <p className="status-hint">Select a status or a program to see its answer and the rules behind it.</p>
      <PlacePicker value={place} onChange={choosePlace} />
      <div className="status-actions">
        <button type="button" className="usa-button status-primary" onClick={() => window.print()} data-testid="button-print-table">
          Print the table
        </button>
      </div>
      <ul className="status-key" aria-label="What each mark means">
        {KEY_ORDER.map((code) => (
          <li key={code}>
            <Mark code={code} besideWords /> {code === 'U' ? 'Not settled or contested in court' : answer(code).word}
          </li>
        ))}
        {where && (
          <li>
            <span className="status-key-place" aria-hidden="true" /> Changed by {where}
          </li>
        )}
      </ul>
      {/* On a narrow screen the table's column headings are hidden, so each program gets a link here. */}
      <ul className="status-program-links" aria-label="Open one program">
        {PROGRAMS.map((program) => (
          <li key={program.id}>
            <a {...stepLink({ step: 'answers', program: program.id, doc: 'table' })} data-testid={`link-program-${program.id}`}>{program.shortName}</a>
          </li>
        ))}
      </ul>
      <div className="status-grid-wrap" tabIndex={0} role="region" aria-labelledby="status-grid-caption">
        <table className="status-grid">
          <caption id="status-grid-caption">
            {where ? `Benefits by Immigration Status in ${where}` : 'Federal Benefits by Immigration Status'}, as of {where ? PLACES_AS_OF : AS_OF}
          </caption>
          <thead>
            <tr>
              <td />
              {CROSSWALK.groups.map((group) => (
                <th key={group.name} scope="colgroup" colSpan={group.programs.length} className="status-group-head">
                  {group.name}
                </th>
              ))}
            </tr>
            <tr>
              <th scope="col">Status and what to look for</th>
              {PROGRAMS.map((program) => (
                <th key={program.id} scope="col" className="status-col">
                  <a
                    {...stepLink({
                      step: 'answers',
                      program: program.id,
                      doc: 'table',
                    })}
                    data-testid={`button-program-${program.id}`}
                  >
                    {program.shortName}
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {STATUSES.map((status) => (
              <tr key={status.id}>
                <th scope="row">
                  <a
                    {...stepLink({
                      step: 'answers',
                      status: status.id,
                      doc: 'table',
                    })}
                    data-testid={`button-status-${status.id}`}
                  >
                    <strong>{status.name}</strong>
                    <span>{status.documents}</span>
                  </a>
                </th>
                {PROGRAMS.map((_, index) => {
                  const code = codeFor(status, index, place);
                  const local = place ? placeAnswer(place, PROGRAMS[index].id, status.id) : null;
                  const { words, later } = wordsFor(status, PROGRAMS[index], place);
                  return (
                    <td
                      key={PROGRAMS[index].id}
                      data-label={PROGRAMS[index].shortName}
                      className={local?.kind === 'rule' ? 'is-place' : undefined}
                      title={`${status.name}, ${PROGRAMS[index].name}: ${[words, later].filter(Boolean).join('. ')}${local?.kind === 'rule' ? ` (changed by ${local.where})` : ''}`}
                    >
                      <Mark code={code} />
                      {local?.kind === 'rule' && <span className="sr-only"> Changed by {local.where}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Tip label="What each program checks" testId="button-rules">
        <ul className="status-rules">
          {PROGRAMS.map((program) => (
            <li key={program.id}>
              <strong>{program.name}.</strong> {program.rule} <Sources program={program} />.
            </li>
          ))}
        </ul>
      </Tip>
    </>
  );
}
