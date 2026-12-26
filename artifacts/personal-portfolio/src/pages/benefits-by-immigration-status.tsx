import '@/styles/uswds-tools.scss';
import './benefits-by-immigration-status.css';
import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { RefundRuleStatus, TwoStatusChecks } from '@/components/refund-rule-status';
import { SourceLink, ToolAbout, ToolBar, ToolFacts, ToolWalkthrough } from '@/components/tool-parts';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import CROSSWALK from '@/tools/benefits-by-immigration-status/crosswalk.json' with { type: 'json' };
import JURISDICTION_RULES from '@/tools/benefits-by-immigration-status/jurisdiction-rules.json' with { type: 'json' };
import { federalAnswerOn, opensAfterTheWait, tablesOn, RULES_LOADED, RELEASE_COMMIT, type Basis } from '@/tools/benefits-by-immigration-status/rules-release.js';
import sampleGreenCard from '@/tools/benefits-by-immigration-status/sample-green-card.webp';
import sampleI94 from '@/tools/benefits-by-immigration-status/sample-i94.webp';
import sampleWorkPermit from '@/tools/benefits-by-immigration-status/sample-work-permit.webp';

type AnswerCode = keyof typeof CROSSWALK.answers;
type Program = (typeof CROSSWALK.programs)[number];
type Status = (typeof CROSSWALK.statuses)[number];

/** A source a jurisdiction's rule rests on, with its exact words and the day they were read. */
type QuotedSource = { label: string; url: string; quote?: string; read?: string; archivedCopy?: boolean };
type PlaceRule = { program: string; statuses: string[]; answer: string; word: string; rule: string; opensAfterWait?: boolean; sources: QuotedSource[] };
/** A jurisdiction rule's page words and the quotes this page holds for its sources; the statuses, the answer and the law come from the rules release. */
type PlaceText = { id: string; word: string; rule: string; opensAfterWait?: boolean; sources: QuotedSource[] };
type Unconfirmed = { program: string; statuses: string[]; reason: string };
type SameAsFederal = { program: string; reason: string; sources: QuotedSource[] };
type Place =
  | { id: string; name: string; agency: string; rules: PlaceText[]; notConfirmed: Unconfirmed[]; matchesFederal?: SameAsFederal[] }
  | { id: string; name: string; follows: string };
type RuleBook = Place & { rules: PlaceText[] };
/** What a jurisdiction says for one status and one program: its own answer, or that its rule could not be confirmed. */
type PlaceAnswer =
  | { kind: 'rule'; where: string; rule: PlaceRule }
  | { kind: 'unconfirmed'; where: string; reason: string }
  | { kind: 'same'; where: string; same: SameAsFederal };

const RULES = JURISDICTION_RULES as { asOf: string; federalOptions: QuotedSource[]; leftOut: { name: string; reason: string }[]; jurisdictions: Place[] };
const PLACES: Place[] = RULES.jurisdictions;
const PROGRAMS: Program[] = CROSSWALK.programs;
const STATUSES: Status[] = CROSSWALK.statuses;
const ANSWER_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'C', 'U'];
const KEY_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'U'];
const writtenDay = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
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
/** The most programs an answer names in its "No to" line before it gives a count instead. */
const NAMED_NOES = 3;
/** Program names that keep their capital letter inside a sentence. */
const PROPER_FIRST_WORDS = new Set(['Medicaid', 'Medicare', 'Head', 'Child', 'Earned', 'Emergency']);
/** A short program name as it reads mid-sentence: "refugee aid", but "Medicaid" and "SNAP" stay. */
function inSentence(name: string): string {
  const first = name.split(' ')[0];
  return /^[A-Z][a-z]+$/u.test(first) && !PROPER_FIRST_WORDS.has(first) ? name[0].toLowerCase() + name.slice(1) : name;
}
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
    hint: 'For example, IR1 or CR6. The Resident Since date, boxed too, is when the person became a permanent resident; the five-year wait often counts from it.',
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
  return shown.some((source) => source.quote) ? shown : [...shown, ...held.filter((source) => !shown.some((item) => item.url === source.url))];
}
/** A jurisdiction's rules on a day: each page entry joined to its rule in the release by rule id. A rule with no version in force that day is left out. */
function rulesOf(book: RuleBook, date: string): PlaceRule[] {
  const live = new Map((tablesOn(date).places.get(book.id) ?? []).map((rule) => [rule.id, rule]));
  return book.rules.flatMap((text) => {
    const rule = live.get(text.id);
    return rule ? [{ program: rule.program, statuses: rule.statuses, answer: rule.answer, word: text.word, rule: text.rule, opensAfterWait: text.opensAfterWait, sources: withQuotes(rule.sources, text.sources) }] : [];
  });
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
  if (rule) return { kind: 'rule', where: book.name, rule };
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

/** Whether the program opens to this status once the five-year wait is over, where the person lives. */
function opensLater(status: Status, index: number, placeId: string) {
  const local = placeId ? placeAnswer(placeId, PROGRAMS[index].id, status.id) : null;
  return opensAfterTheWait(federalAnswerOn(PROGRAMS[index].id, status.id, today())?.answer, local?.kind === 'rule' ? local.rule : undefined);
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

/** The programs a jurisdiction can change, named the way the answer rows name them. */
const STATE_COUNT = PLACES.filter((place) => !('follows' in place)).length;
const PLACE_PROGRAMS = spoken(['mcd', 'snap', 'tanf'].map((id) => PROGRAMS[programIndexById(id)].name));

/** "Where do they live?": a select under the answer's title. Federal rules come first; a change redraws the answer. */
function PlacePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const id = useId();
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
        <option value="">Federal rules only</option>
        {PLACES.map((place) => (
          <option key={place.id} value={place.id}>
            {place.name}
          </option>
        ))}
      </select>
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
  const [view, setView] = useState<View>(initialView);
  const [place, setPlace] = useState(() => savedPlace(window.history.state));
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<null | {
    kind: 'document' | 'empty' | 'none' | 'choose' | 'status' | 'program';
    code?: string;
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
      }
      else if (!step) setView(START);
      else if (open) setView({ step: open });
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

  const go = (next: View) => {
    window.history.pushState({ statusTool: next, place }, '', addressFor(next));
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
    window.history.replaceState({ ...(window.history.state ?? {}), statusTool: view, place: id }, '');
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
            See which of {PROGRAMS.length} federal programs a person can get, from the code on their green card, work permit or I-94. Then pick where they live to see that jurisdiction's own rules.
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
    if (problem?.kind === 'none') message = `No status on this page uses the code "${problem.code ?? ''}". Check it against the picture. If it is right, choose a status from the list instead. For a visit, study or work visa such as H4 or L1, choose Visa holder. For a parole code such as PAR, DT or UHP, choose a parolee status.`;
    step = (
      <>
        {backLink(PAPERS)}
        <StepIndicator steps={CARD_STEPS} current={1} />
        {message && <ErrorSummary message={message} fieldId={codeField} summaryRef={summaryRef} />}
        <form
          className={message ? 'status-question has-error' : 'status-question'}
          noValidate
          onSubmit={submit(() => {
            const matches = choicesForCode(typed, doc.id);
            if (typed.trim() === '') setProblem({ kind: 'empty' });
            else if (matches.length === 0) setProblem({ kind: 'none', code: shown(typed) });
            else if (matches.length === 1)
              go({
                step: 'answers',
                status: matches[0].id,
                doc: doc.id,
                code: shown(typed),
              });
            else {
              setCodeChoice('');
              go({ step: 'choose', doc: doc.id, code: shown(typed) });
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
    step = <AnswerSheet view={view} backLink={backLink} stepLink={stepLink} startOver={startOver} place={place} choosePlace={choosePlace} />;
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
          <li>Where an answer reads "Some people or some places" or "Not settled," send the person to the agency or a legal aid office.</li>
          <li>
            Pick where the person lives on the answer. A row the jurisdiction changes says so, and its "Why?" quotes the jurisdiction's
            own law or agency notice.
          </li>
          <li>"Print this answer" prints the answer with every rule and source. The full table prints from its own page.</li>
          <li>
            The address bar shows only the step. The code and the status stay in this browser tab's history and are not sent anywhere.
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
          <li>When a rule changes, the answer changes only after the source is read again, with a new "checked" date.</li>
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
        The agency makes the decision after it checks status in SAVE. Where an answer reads "Some people or some places," "Not settled" or
        "Contested," ask the agency or a legal aid office about this person.
      </p>
      <p>
        General information on federal rules as of {AS_OF}, not legal advice or a benefits decision.
        The tax credit refunds row explains the final IRS rule.
        Where the person lives can change {PLACE_PROGRAMS}; pick it on the answer.
      </p>
    </Tip>
  );
}

/** One row of an answer: a name, its answer, and a tip that opens the rule or the papers under the row. */
function AnswerRow({
  testId,
  name,
  mark,
  tipLabel,
  local = null,
  children,
}: {
  testId: string;
  name: string;
  mark: string;
  tipLabel: string;
  local?: PlaceAnswer | null;
  children: ReactNode;
}) {
  const tip = useTip();
  const word = local?.kind === 'rule' ? local.rule.word : answer(mark).word;
  return (
    <li className={local && local.kind !== 'same' ? 'status-row has-place' : 'status-row'} data-testid={testId}>
      <span className="status-row-name">{name}</span>
      <span className="status-row-answer">
        <span data-testid="text-answer">
          <Mark code={mark} besideWords /> {word}
        </span>
        {placeMarker(local)}
      </span>
      {tip.button(tipLabel, `for ${name}`)}
      {tip.panel(children, 'status-row-panel')}
    </li>
  );
}

/** The answer: the one thing the person most needs first, the next step, then each program or status with its tip. */
function AnswerSheet({
  view,
  backLink,
  stepLink,
  startOver,
  place,
  choosePlace,
}: {
  view: AnswersView;
  backLink: (to: View) => ReactNode;
  stepLink: StepLink;
  startOver: () => void;
  place: string;
  choosePlace: (id: string) => void;
}) {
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
  const where = placeById(place)?.name;
  const picker = <PlacePicker value={place} onChange={choosePlace} />;

  const actions = (
    <div className="status-actions">
      <button type="button" className="usa-button status-primary" onClick={() => window.print()} data-testid="button-print-sheet">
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
  const next = <p className="status-next">This page checks immigration status only. Next, the agency checks their status in SAVE, then income and its other rules, and decides.</p>;

  let sheet: ReactNode;
  if (status) {
    const pick = (codes: string[]) => PROGRAMS.filter((_, index) => codes.includes(codeFor(status, index, place)));
    const yes = pick(['Y', 'E']).length;
    const no = pick(['N']).map((program) => inSentence(program.shortName));
    const opening = PROGRAMS.filter((_, index) => opensLater(status, index, place));
    const wait = opening.length;
    // A program that covers some people during the wait and everyone after it is named once, in the line about the wait.
    const soonerForSome = opening.filter((program) => pick(['S']).includes(program)).map((program) => inSentence(program.shortName));
    const depends = pick(['S', 'U', 'C']).filter((program) => !opening.includes(program)).map((program) => inSentence(program.shortName));
    let noLine = '';
    if (no.length > NAMED_NOES) noLine = `No to ${no.length}, including ${spoken(no.slice(0, NAMED_NOES))}.`;
    else if (no.length > 0) noLine = `No to ${spoken(no)}.`;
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
        <p className="status-lead" data-testid="text-lead" aria-live="polite">
          <span className="status-figure">
            {yes} of {PROGRAMS.length}
          </span>
          <span>{where ? `programs they can get now in ${where}` : 'federal programs they can get now'}</span>
        </p>
        <ul className="status-lead-lines">
          {noLine && <li>{noLine}</li>}
          {wait > 0 && (
            <li>
              {wait} more {wait === 1 ? 'opens' : 'open'} after the five-year wait: {spoken(opening.map((program) => inSentence(program.shortName)))}. If the
              wait is over, count {wait === 1 ? 'it' : 'them'} too.
              {soonerForSome.length > 0 && ` Some people can get ${spoken(soonerForSome)} sooner.`}
            </li>
          )}
          {depends.length > 0 && (
            <li>
              {depends.length} {wait > 0 && soonerForSome.length > 0 ? 'more ' : ''}{depends.length === 1 ? 'depends' : 'depend'} on the person or the place
              {depends.length <= NAMED_NOES ? `: ${spoken(depends)}` : ''}.
            </li>
          )}
        </ul>
        {next}
        {actions}
        {CROSSWALK.groups.map((group) => {
          const headingId = `status-group-${group.programs[0]}`;
          return (
            <section key={group.name} className="status-group" aria-labelledby={headingId}>
              <h2 id={headingId}>{group.name}</h2>
              <ul className="status-rows">
                {group.programs.map((programId) => {
                  const index = programIndexById(programId);
                  const program = PROGRAMS[index];
                  const local = place ? placeAnswer(place, programId, status.id) : null;
                  return (
                    <AnswerRow
                      key={programId}
                      testId={`row-program-${programId}`}
                      name={program.name}
                      mark={codeFor(status, index, place)}
                      tipLabel="Why?"
                      local={local}
                    >
                      <p>{local ? `Federal rule: ${program.rule}` : program.rule}</p>
                      <p className="status-sources">
                        Sources: <Sources program={program} />.
                      </p>
                      {local?.kind !== 'rule' && <FederalBasis programId={programId} statusId={status.id} />}
                      {local && <PlaceNote local={local} />}
                    </AnswerRow>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <HowSure status={status} />
      </>
    );
  } else {
    const index = Math.max(0, programIndexById(view.program));
    const program = PROGRAMS[index];
    const at = (entry: Status) => codeFor(entry, index, place);
    const rows = ANSWER_ORDER.flatMap((mark) => STATUSES.filter((entry) => at(entry) === mark));
    const count = (codes: string[]) => STATUSES.filter((entry) => codes.includes(at(entry))).length;
    const opening = STATUSES.filter((entry) => opensLater(entry, index, place));
    const wait = opening.length;
    const soonerForSome = opening.filter((entry) => at(entry) === 'S').length;
    const some = STATUSES.filter((entry) => ['S', 'U', 'C'].includes(at(entry)) && !opening.includes(entry)).length;
    sheet = (
      <>
        <h1 id={STEP_TITLE} tabIndex={-1} data-testid="text-detail-title">
          {program.name}
        </h1>
        {picker}
        <p className="status-lead" data-testid="text-lead" aria-live="polite">
          <span className="status-figure">
            {count(['Y', 'E'])} of {STATUSES.length}
          </span>
          <span>{where ? `immigration statuses can get it now in ${where}` : 'immigration statuses can get it now'}</span>
        </p>
        <ul className="status-lead-lines">
          {wait > 0 && <li>{wait} more can after the five-year wait.{soonerForSome > 0 ? ` Some people with ${soonerForSome === wait ? (wait === 1 ? 'that status' : 'those statuses') : `${soonerForSome} of those statuses`} can get it sooner.` : ''}</li>}
          {some > 0 && (
            <li>
              {some} {soonerForSome > 0 ? 'more ' : ''}{some === 1 ? 'depends' : 'depend'} on the person or the place.
            </li>
          )}
        </ul>
        {next}
        <Tip label="What is the rule?" testId="button-rule">
          <p>{program.rule}</p>
          <p className="status-sources">
            Sources: <Sources program={program} />.
          </p>
        </Tip>
        {actions}
        <h2 className="status-rows-title">Each status</h2>
        <ul className="status-rows">
          {rows.map((entry) => {
            const local = place ? placeAnswer(place, program.id, entry.id) : null;
            return (
              <AnswerRow
                key={entry.id}
                testId={`row-status-${entry.id}`}
                name={entry.name}
                mark={at(entry)}
                tipLabel={local && local.kind !== 'same' ? 'Why?' : 'Papers'}
                local={local}
              >
                <p>Look for: {entry.documents}.</p>
                {local?.kind !== 'rule' && <FederalBasis programId={program.id} statusId={entry.id} />}
                {local && <PlaceNote local={local} />}
              </AnswerRow>
            );
          })}
        </ul>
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
                  const word = local?.kind === 'rule' ? local.rule.word : answer(code).word;
                  return (
                    <td
                      key={PROGRAMS[index].id}
                      data-label={PROGRAMS[index].shortName}
                      className={local?.kind === 'rule' ? 'is-place' : undefined}
                      title={`${status.name}, ${PROGRAMS[index].name}: ${word}${local?.kind === 'rule' ? ` (changed by ${local.where})` : ''}`}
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
