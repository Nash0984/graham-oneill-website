import './benefits-by-immigration-status.css';
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { SourceLink, ToolAbout, ToolBar, ToolFacts } from '@/components/tool-parts';
import CROSSWALK from '@/tools/benefits-by-immigration-status/crosswalk.json' with { type: 'json' };
import sampleDocuments from '@/tools/benefits-by-immigration-status/sample-documents.jpg';

type AnswerCode = keyof typeof CROSSWALK.answers;
type Program = (typeof CROSSWALK.programs)[number];
type Status = (typeof CROSSWALK.statuses)[number];

const PROGRAMS: Program[] = CROSSWALK.programs;
const STATUSES: Status[] = CROSSWALK.statuses;
const ANSWER_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'C', 'U'];
const KEY_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'U'];
const AS_OF = new Date(`${CROSSWALK.asOf}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const CHECKED = `Checked against each law, rule or court order on ${AS_OF}.`;
const M274 = 'https://www.uscis.gov/i-9-central/form-i-9-resources/handbook-for-employers-m-274/130-acceptable-documents-for-verifying-employment-authorization-and-identity/131-list-a-documents-that-establish-identity-and-employment-authorization';
const SAVE = 'https://www.uscis.gov/save/commonly-used-immigration-documents';
const CODES = 'https://www.ecfr.gov/current/title-8/chapter-I/subchapter-B/part-274a/subpart-B/section-274a.12';
const NEW_YORK_DESK_AID = 'https://otda.ny.gov/programs/publications/4579.pdf';
const QUALIFIED = 'https://www.law.cornell.edu/uscode/text/8/1641';
const FIVE_YEAR = 'https://www.law.cornell.edu/uscode/text/8/1613';
const HR1 = 'https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.htm';
const STEP_TITLE = 'status-step-title';

/** The three documents in USCIS's sample picture, the line on each that holds the code, and what the sample shows there. */
const DOCUMENTS = [
  {
    id: 'i551',
    name: 'Green card',
    form: 'Form I-551',
    line: 'Category',
    sample: 'IR1',
    question: 'What is the category code on the green card?',
    hint: 'For example IR1, CR6, RE6 or SQ6. Upper or lower case both work.',
  },
  {
    id: 'i766',
    name: 'Work permit',
    form: 'Form I-766',
    line: 'Category',
    sample: 'A02',
    question: 'What is the category code on the work permit?',
    hint: 'For example A05, C11 or C33. C11, c11 and c(11) all work.',
  },
  {
    id: 'i94',
    name: 'Arrival record',
    form: 'Form I-94',
    line: 'Class of Admission',
    sample: 'B1',
    question: 'What is the Class of Admission on the I-94?',
    hint: 'For example CFA/FSM, U1 or H1B. Upper or lower case both work.',
  },
] as const;
type Doc = (typeof DOCUMENTS)[number];
type DocId = Doc['id'];

/** Where the visitor is. Only the step's name goes in the address bar; the code and status stay in this tab's history. */
type View =
  | { step: 'document' }
  | { step: 'code'; doc: DocId }
  | { step: 'choose'; doc: DocId; code: string }
  | { step: 'list' }
  | { step: 'answers'; status?: string; program?: string; doc?: DocId | 'list'; code?: string };
type AnswersView = Extract<View, { step: 'answers' }>;
type StepLink = (to: View) => { href: string; onClick: (event: MouseEvent<HTMLAnchorElement>) => void };

const START: View = { step: 'document' };
const CARD_STEPS = ['Document', 'Code', 'Answers'];
const LIST_STEPS = ['Status or program', 'Answers'];

/** Letters and digits only, upper case, with one-digit work permit codes padded (c(8) and C8 both read as C08). */
function normalizeCode(typed: string) {
  // Drops every character that is not a capital letter or a digit: "C(11)" → "C11", "CFA/FSM" → "CFAFSM".
  // https://regex101.com/?regex=%5B%5EA-Z0-9%5D&flags=g&testString=C(11)%0ACFA%2FSM
  const plain = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  // A work permit letter and one digit: matches "C8" and "A5", rejects "C08" and "CU6".
  // https://regex101.com/?regex=%5E%5BAC%5D%5Cd%24&flags=m&testString=C8%0AA5%0AC08%0ACU6
  return /^[AC]\d$/.test(plain) ? `${plain[0]}0${plain[1]}` : plain;
}

/** Every status whose documents carry the typed code: an exact code, or a green card category letter pair and its digits. */
function statusesForCode(typed: string): Status[] {
  const wanted = normalizeCode(typed);
  if (!wanted) return [];
  return STATUSES.filter((status) => {
    const codes: readonly string[] = status.codes;
    const families: readonly string[] = status.codeFamilies;
    return (
      codes.some((known) => normalizeCode(known) === wanted) ||
      // The digits after a green card's letter pair: matches "6" and "11", rejects "" and "6A".
      // https://regex101.com/?regex=%5E%5Cd%7B1%2C2%7D%24&flags=m&testString=6%0A11%0A6A
      families.some((family) => wanted.startsWith(family) && /^\d{1,2}$/.test(wanted.slice(family.length)))
    );
  });
}

const answer = (code: string) => CROSSWALK.answers[code as AnswerCode];
const docById = (id: string | undefined) => DOCUMENTS.find((doc) => doc.id === id);
const statusById = (id: string | undefined) => STATUSES.find((status) => status.id === id);
const programIndexById = (id: string | undefined) => PROGRAMS.findIndex((program) => program.id === id);
const shown = (code: string) => code.trim().toUpperCase();
const addressFor = (view: View) => `${window.location.pathname}${view.step === 'document' ? '' : `?step=${view.step}`}`;

/** For each step, whether a saved view of it still names a document, status or program on this page. */
const STILL_VALID: Record<View['step'], (view: View) => boolean> = {
  document: () => true,
  list: () => true,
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

/** A reload keeps the step this tab was on. An address typed or shared with a step but no saved entry starts over. */
function initialView(): View {
  const step = new URLSearchParams(window.location.search).get('step');
  const saved = readView(window.history.state);
  return saved && saved.step === step ? saved : START;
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
          <SourceLink source={source} />
        </span>
      ))}
    </>
  );
}

/** One document cut out of USCIS's sample picture, which shows all three side by side. */
function DocumentPicture({ doc, alt = '', testId }: { doc: Doc; alt?: string; testId?: string }) {
  return (
    <span className={`status-picture status-picture-${doc.id}`}>
      <img src={sampleDocuments} width={1600} height={500} alt={alt} data-testid={testId} />
    </span>
  );
}

/** A step's place against the current one: its class and the words a screen reader hears after its name. */
const STEP_PLACE = {
  done: { className: 'is-done', words: ', done' },
  current: { className: 'is-current', words: '' },
  ahead: { className: undefined, words: ', not done yet' },
};

/** The USWDS step indicator: one segment per step, the current one marked, and the count in words. */
function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="status-steps">
      <ol>
        {steps.map((label, index) => {
          const place = STEP_PLACE[(index < current && 'done') || (index === current && 'current') || 'ahead'];
          return (
            <li key={label} className={place.className} aria-current={index === current ? 'step' : undefined}>
              {label}
              <span className="sr-only">{place.words}</span>
            </li>
          );
        })}
      </ol>
      <p>Step {current + 1} of {steps.length}</p>
    </div>
  );
}

/** The GOV.UK error summary: it names the problem and links to the field that has it. */
function ErrorSummary({ message, fieldId, summaryRef }: { message: string; fieldId: string; summaryRef: RefObject<HTMLDivElement | null> }) {
  const titleId = useId();
  return (
    <div className="status-error-summary" role="alert" aria-labelledby={titleId} tabIndex={-1} ref={summaryRef} data-testid="error-summary">
      <h2 id={titleId}>There is a problem</h2>
      <ul>
        <li>
          <a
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
  );
}

export default function BenefitsByImmigrationStatus() {
  const codeField = useId();
  const codeHint = useId();
  const codeError = useId();
  const statusPicker = useId();
  const programPicker = useId();
  const [view, setView] = useState<View>(initialView);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<null | { kind: 'empty' | 'none' | 'status' | 'program'; code?: string }>(null);
  const [statusChoice, setStatusChoice] = useState('');
  const [programChoice, setProgramChoice] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);
  const firstView = useRef(true);

  // Browser Back and Forward return to the step saved in history. A same-page link such as "How it works" adds an
  // entry with no saved step; that entry keeps the step on screen.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const saved = readView(event.state);
      if (saved) setView(saved);
      else if (!new URLSearchParams(window.location.search).get('step')) setView(START);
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

  const go = (next: View) => {
    window.history.pushState({ statusTool: next }, '', addressFor(next));
    setView(next);
    setProblem(null);
  };

  /** A link that is also a step: a plain click moves this tab to the step; a modified click opens the address. */
  const stepLink: StepLink = (next) => ({
    href: addressFor(next),
    onClick: (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      go(next);
    },
  });

  const startOver = () => {
    setTyped('');
    go(START);
  };

  const lookUp = (doc: DocId) => {
    const matches = statusesForCode(typed);
    if (typed.trim() === '') setProblem({ kind: 'empty' });
    else if (matches.length === 0) setProblem({ kind: 'none', code: shown(typed) });
    else if (matches.length === 1) go({ step: 'answers', status: matches[0].id, doc, code: shown(typed) });
    else go({ step: 'choose', doc, code: shown(typed) });
  };

  const backLink = (to: View) => <a className="status-back" {...stepLink(to)} data-testid="link-step-back">Back</a>;
  const pickedStatus = view.step === 'answers' ? view.status : undefined;
  const programIndex = view.step === 'answers' ? programIndexById(view.program) : -1;

  let step: ReactNode;
  if (view.step === 'document') {
    step = (
      <>
        <StepIndicator steps={CARD_STEPS} current={0} />
        <h2 id={STEP_TITLE} tabIndex={-1}>Which document does the person have?</h2>
        <p className="status-hint">Choose the card or paper in front of you. The next page shows where its code is.</p>
        <ul className="status-doc-choices">
          {DOCUMENTS.map((doc) => (
            <li key={doc.id}>
              <button
                type="button"
                className="status-doc-choice"
                onClick={() => {
                  setTyped('');
                  go({ step: 'code', doc: doc.id });
                }}
                data-testid={`button-document-${doc.id}`}
              >
                <DocumentPicture doc={doc} testId={`img-document-${doc.id}`} />
                <span className="status-doc-words">
                  <strong>{doc.name}</strong>
                  <span>{doc.form}. The code is under {doc.line}.</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="status-or">or</p>
        <button type="button" className="button secondary" onClick={() => go({ step: 'list' })} data-testid="button-document-list">
          No card, or I know the status
        </button>
        <p className="status-credit">
          The pictures are USCIS’s own samples from the <a href={M274}>Handbook for Employers (M-274), section 13.1</a>,
          with a made-up bearer and red boxes added. Codes come from the <a href={SAVE}>USCIS SAVE list</a>,{' '}
          <a href={CODES}>8 CFR 274a.12</a> and <a href={NEW_YORK_DESK_AID}>New York’s desk aid</a>.
        </p>
      </>
    );
  } else if (view.step === 'code') {
    const doc = docById(view.doc) ?? DOCUMENTS[0];
    const messages: Partial<Record<string, string>> = {
      empty: 'Type the code first. The picture shows where it is on the card.',
      none: `No status on this page uses the code “${problem?.code ?? ''}.” Check it against the picture, or choose the status from a list.`,
    };
    const message = (problem && messages[problem.kind]) || null;
    step = (
      <>
        {backLink(START)}
        <StepIndicator steps={CARD_STEPS} current={1} />
        {message && <ErrorSummary message={message} fieldId={codeField} summaryRef={summaryRef} />}
        <form
          className={message ? 'status-code-form has-error' : 'status-code-form'}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            lookUp(doc.id);
          }}
        >
          <h2 id={STEP_TITLE} tabIndex={-1} className="status-label-heading">
            <label htmlFor={codeField}>{doc.question}</label>
          </h2>
          <figure className="status-code-figure">
            <DocumentPicture
              doc={doc}
              alt={`USCIS sample ${doc.name.toLowerCase()}, ${doc.form}. The ${doc.line} line is boxed in red. On this sample it reads ${doc.sample}.`}
              testId="img-sample-documents"
            />
            <figcaption>
              Look for <strong>{doc.line}</strong>, boxed in red. On this USCIS sample it reads {doc.sample}. The sample
              is from the <a href={M274}>Handbook for Employers (M-274), section 13.1</a>.
            </figcaption>
          </figure>
          <p className="status-hint" id={codeHint}>{doc.hint}</p>
          {message && (
            <p className="status-error-message" id={codeError} data-testid="text-code-result">
              <span className="sr-only">Error: </span>
              {message}
              {problem?.kind === 'none' && (
                <>
                  {' '}
                  <a {...stepLink({ step: 'list' })}>Choose the status from a list</a>.
                </>
              )}
            </p>
          )}
          <div className="status-code-row">
            <input
              id={codeField}
              aria-describedby={message ? `${codeHint} ${codeError}` : codeHint}
              aria-invalid={message ? true : undefined}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              data-testid="input-code"
            />
            <button type="submit" className="button" data-testid="button-code-lookup">Look up</button>
          </div>
        </form>
      </>
    );
  } else if (view.step === 'choose') {
    const doc = docById(view.doc) ?? DOCUMENTS[0];
    const matches = statusesForCode(view.code);
    step = (
      <>
        {backLink({ step: 'code', doc: doc.id })}
        <StepIndicator steps={CARD_STEPS} current={1} />
        <h2 id={STEP_TITLE} tabIndex={-1}>“{view.code}” fits {matches.length} statuses</h2>
        <p className="status-hint" data-testid="text-code-result">Check the person’s other papers, then choose one.</p>
        <ul className="status-code-choices">
          {matches.map((status) => (
            <li key={status.id}>
              <button
                type="button"
                className="status-code-choice"
                onClick={() => go({ step: 'answers', status: status.id, doc: doc.id, code: view.code })}
                data-testid={`button-code-choice-${status.id}`}
              >
                <strong>{status.name}</strong>
                <span>Look for: {status.documents}</span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (view.step === 'list') {
    const pickers = {
      status: { id: statusPicker, value: statusChoice, set: setStatusChoice, label: 'Immigration status', empty: 'Choose a status', options: STATUSES },
      program: { id: programPicker, value: programChoice, set: setProgramChoice, label: 'Federal program', empty: 'Choose a program', options: PROGRAMS },
    };
    const wrongPicker = problem?.kind === 'status' || problem?.kind === 'program' ? pickers[problem.kind] : null;
    const message = wrongPicker?.empty ?? null;
    const picker = (kind: 'status' | 'program') => {
      const { id, value, set, label, empty, options } = pickers[kind];
      const wrong = problem?.kind === kind;
      return (
        <form
          className={wrong ? 'status-list-form has-error' : 'status-list-form'}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!value) setProblem({ kind });
            else go(kind === 'status' ? { step: 'answers', status: value, doc: 'list' } : { step: 'answers', program: value, doc: 'list' });
          }}
        >
          <label htmlFor={id}>{label}</label>
          {wrong && <p className="status-error-message" id={`${id}-error`}><span className="sr-only">Error: </span>{empty}</p>}
          <div className="status-code-row">
            <select
              id={id}
              value={value}
              aria-invalid={wrong || undefined}
              aria-describedby={wrong ? `${id}-error` : undefined}
              onChange={(event) => set(event.target.value)}
              data-testid={`select-${kind}`}
            >
              <option value="">{empty}</option>
              {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
            <button type="submit" className="button" data-testid={`button-show-${kind}`}>Show answers<span className="sr-only"> for this {kind}</span></button>
          </div>
        </form>
      );
    };
    step = (
      <>
        {backLink(START)}
        <StepIndicator steps={LIST_STEPS} current={0} />
        {message && wrongPicker && <ErrorSummary message={message} fieldId={wrongPicker.id} summaryRef={summaryRef} />}
        <h2 id={STEP_TITLE} tabIndex={-1}>Choose a status or a program</h2>
        <p className="status-hint">A status shows every program for that person. A program shows every status for that program.</p>
        {picker('status')}
        {picker('program')}
      </>
    );
  } else {
    step = <AnswerSheet view={view} backLink={backLink} stepLink={stepLink} startOver={startOver} />;
  }

  return (
    <div className={view.step === 'answers' ? 'tool-page status-page has-sheet' : 'tool-page status-page'}>
      <ToolBar
        name="Benefits by immigration status"
        links={[
          { href: `#${STEP_TITLE}`, label: 'Look up a card' },
          { href: '#status-grid-title', label: 'All statuses and programs' },
          { href: '#status-rules-title', label: 'What each program checks' },
          { href: '#tool-about-title', label: 'How it works' },
        ]}
      />
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Benefits by immigration status</h1>
        <p className="lede">
          A desk aid for the card in front of you. Pick the green card, work permit or I-94, type its code, and see
          which of 18 federal benefits that person can get since H.R. 1, with the law behind each answer.
        </p>
        <ToolFacts
          facts={[
            { term: 'Checked', detail: `Against each law, rule or court order on ${AS_OF}` },
            { term: 'Covers', detail: `${STATUSES.length} statuses and ${PROGRAMS.length} federal programs` },
            { term: 'Leaves out', detail: 'State rules for TANF and some health coverage' },
            { term: 'Your entries', detail: 'Stay in this browser tab' },
          ]}
        />
      </header>

      <section className={`status-flow status-flow-${view.step}`} aria-labelledby={STEP_TITLE}>
        {step}
      </section>

      <section className="status-all" aria-labelledby="status-grid-title">
        <h2 id="status-grid-title">All statuses and programs</h2>
        <ul className="status-key" aria-label="What each mark means">
          {KEY_ORDER.map((code) => (
            <li key={code}><Mark code={code} besideWords /> {code === 'U' ? 'Not settled or contested in court' : answer(code).word}</li>
          ))}
        </ul>
        <div className="status-grid-wrap" tabIndex={0} role="region" aria-labelledby="status-grid-caption">
          <table className="status-grid">
            <caption id="status-grid-caption">Federal benefits by immigration status, as of {AS_OF}. Select a status or a program to open its answer sheet above.</caption>
            <thead>
              <tr>
                <td />
                {CROSSWALK.groups.map((group) => (
                  <th key={group.name} scope="colgroup" colSpan={group.programs.length} className="status-group">{group.name}</th>
                ))}
              </tr>
              <tr>
                <th scope="col">Status and what to look for</th>
                {PROGRAMS.map((program, index) => (
                  <th key={program.id} scope="col" className={index === programIndex ? 'status-col is-picked' : 'status-col'}>
                    <button
                      type="button"
                      aria-pressed={index === programIndex}
                      onClick={() => go({ step: 'answers', program: program.id })}
                      data-testid={`button-program-${program.id}`}
                    >
                      {program.shortName}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STATUSES.map((status) => {
                const picked = pickedStatus === status.id;
                return (
                  <tr key={status.id} className={picked ? 'is-picked' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        aria-pressed={picked}
                        onClick={() => go({ step: 'answers', status: status.id })}
                        data-testid={`button-status-${status.id}`}
                      >
                        <strong>{status.name}</strong>
                        <span>{status.documents}</span>
                      </button>
                    </th>
                    {status.answers.map((code, index) => (
                      <td
                        key={PROGRAMS[index].id}
                        data-label={PROGRAMS[index].shortName}
                        className={index === programIndex ? 'is-picked' : undefined}
                        title={`${status.name}, ${PROGRAMS[index].name}: ${answer(code).word}`}
                      >
                        <Mark code={code} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="status-rules-section" aria-labelledby="status-rules-title">
        <h2 id="status-rules-title">What each program checks</h2>
        <ul className="status-rules">
          {PROGRAMS.map((program) => (
            <li key={program.id}>
              <strong>{program.name}.</strong> {program.rule} <Sources program={program} />.
            </li>
          ))}
        </ul>
      </section>

      <ToolAbout>
        <h3>Use it with clients</h3>
        <ul>
          <li>Ask to see the card. The code is on the front, under Category, or on the I-94 as the Class of Admission.</li>
          <li>The agency decides after it checks status in SAVE. A card’s date alone does not settle it.</li>
          <li>Where an answer reads “Some people or some places” or “Not settled,” send the person to the agency or a legal aid office.</li>
          <li>The Print button on an answer sheet prints that sheet alone. Printing from the first page prints the full table of statuses and programs, for an outreach table or a desk.</li>
          <li>The address bar shows only the step. The code and the status stay in this browser tab’s history and are not sent anywhere.</li>
        </ul>
        <h3>How the answers are checked</h3>
        <ul>
          <li>Each program’s answer comes from its statute, regulation, agency notice or court order, linked under “What each program checks.”</li>
          <li>Tests check that every source is a government page, the Cornell law library or a court record, and that every code a status lists appears on the page.</li>
          <li>When a rule changes, the answer changes only after the source is read again, with a new “checked” date.</li>
        </ul>
        <details>
          <summary>Words used on this page</summary>
          <dl>
            <dt>Green card holder (LPR)</dt>
            <dd>A lawful permanent resident. The category code on the green card shows how the person got it.</dd>
            <dt>Qualified alien</dt>
            <dd>The federal law’s name for the groups that can get most federal benefits, listed in <a href={QUALIFIED}>8 U.S.C. 1641</a>.</dd>
            <dt>Five-year wait</dt>
            <dd>Many green card holders must wait five years from the day they got that status, under <a href={FIVE_YEAR}>8 U.S.C. 1613</a>.</dd>
            <dt>SAVE</dt>
            <dd>The <a href={SAVE}>USCIS system</a> agencies use to check a person’s immigration status. A card’s date alone does not settle it.</dd>
            <dt>H.R. 1</dt>
            <dd>The law signed July 4, 2025, <a href={HR1}>Public Law 119-21</a>. It changed who can get SNAP, Medicaid, Medicare and some tax credits.</dd>
          </dl>
        </details>
      </ToolAbout>
    </div>
  );
}

/** The answer sheet, laid out like a desk aid printout: who it is about, what was checked, then each program's answer. */
function AnswerSheet({ view, backLink, stepLink, startOver }: {
  view: AnswersView;
  backLink: (to: View) => ReactNode;
  stepLink: StepLink;
  startOver: () => void;
}) {
  const doc = docById(view.doc);
  const fromList = view.doc === 'list';
  const code = view.code || '';
  // Back goes to the step that led here, in this order of checks.
  const backs: [boolean, View][] = [
    [Boolean(doc) && statusesForCode(code).length > 1, { step: 'choose', doc: doc?.id ?? 'i551', code }],
    [Boolean(doc), { step: 'code', doc: doc?.id ?? 'i551' }],
    [fromList, { step: 'list' }],
  ];
  const back = backs.find(([fits]) => fits)?.[1] || START;
  let steps: string[] | null = null;
  if (fromList) steps = LIST_STEPS;
  if (doc) steps = CARD_STEPS;
  const status = statusById(view.status);

  const actions = (
    <div className="status-sheet-actions">
      <button type="button" className="button" onClick={() => window.print()} data-testid="button-print-sheet">Print this sheet</button>
      <button type="button" className="button secondary" onClick={startOver} data-testid="button-another-card">Look up another card</button>
    </div>
  );
  const notes = (
    <>
      <p className="status-next">
        The agency makes the decision after it checks status in SAVE. Where an answer reads “Some people or some
        places,” “Not settled” or “Contested,” ask the agency or a legal aid office about this person.
      </p>
      <p className="tool-answer-note">
        General information on federal rules as of {AS_OF}, not legal advice or a benefits decision. Line 8 of
        Schedule 3-A is a proposed IRS rule, not a final one. State rules add to TANF and some health coverage.
      </p>
    </>
  );

  let sheet: ReactNode;
  if (status) {
    sheet = (
      <>
        <h2 id={STEP_TITLE} tabIndex={-1} data-testid="text-detail-title">{status.name}</h2>
        <p className="status-checked">{CHECKED}</p>
        <dl className="status-summary">
          {doc && (
            <div>
              <dt>Document</dt>
              <dd>{doc.name}, {doc.form}</dd>
              <dd className="status-change"><a {...stepLink(START)}>Change<span className="sr-only"> the document</span></a></dd>
            </div>
          )}
          {doc && code && (
            <div>
              <dt>Code entered</dt>
              <dd data-testid="text-code-entered">{code}</dd>
              <dd className="status-change"><a {...stepLink({ step: 'code', doc: doc.id })}>Change<span className="sr-only"> the code</span></a></dd>
            </div>
          )}
          <div>
            <dt>Look for</dt>
            <dd>{status.documents}</dd>
          </div>
        </dl>
        {actions}
        <table className="status-sheet-table">
          <caption className="sr-only">Federal benefits for {status.name}, by program</caption>
          <thead>
            <tr>
              <th scope="col">Program</th>
              <th scope="col">Answer</th>
              <th scope="col">The rule and its sources</th>
            </tr>
          </thead>
          {CROSSWALK.groups.map((group) => (
            <tbody key={group.name}>
              <tr className="status-sheet-group">
                <th scope="rowgroup" colSpan={3}>{group.name}</th>
              </tr>
              {group.programs.map((programId) => {
                const index = programIndexById(programId);
                const program = PROGRAMS[index];
                const mark = status.answers[index];
                return (
                  <tr key={programId} data-testid={`row-program-${programId}`}>
                    <th scope="row">{program.name}</th>
                    <td className="status-sheet-answer" data-testid="text-answer">
                      <Mark code={mark} besideWords /> {answer(mark).word}
                    </td>
                    <td className="status-sheet-rule">{program.rule} <Sources program={program} />.</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
        {notes}
      </>
    );
  } else {
    const index = Math.max(0, programIndexById(view.program));
    const program = PROGRAMS[index];
    const group = CROSSWALK.groups.find((entry) => entry.programs.includes(program.id));
    const rows = ANSWER_ORDER.flatMap((mark) => STATUSES.filter((entry) => entry.answers[index] === mark));
    sheet = (
      <>
        <h2 id={STEP_TITLE} tabIndex={-1} data-testid="text-detail-title">{program.name}</h2>
        <p className="status-checked">{CHECKED}</p>
        <dl className="status-summary">
          {group && (
            <div>
              <dt>Group</dt>
              <dd>{group.name}</dd>
            </div>
          )}
          <div>
            <dt>The rule</dt>
            <dd>{program.rule} <Sources program={program} />.</dd>
          </div>
        </dl>
        {actions}
        <table className="status-sheet-table">
          <caption className="sr-only">{program.name} for each immigration status</caption>
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">Answer</th>
              <th scope="col">What to look for</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => {
              const mark = entry.answers[index];
              return (
                <tr key={entry.id} data-testid={`row-status-${entry.id}`}>
                  <th scope="row">{entry.name}</th>
                  <td className="status-sheet-answer" data-testid="text-answer">
                    <Mark code={mark} besideWords /> {answer(mark).word}
                  </td>
                  <td className="status-sheet-rule">{entry.documents}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {notes}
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
