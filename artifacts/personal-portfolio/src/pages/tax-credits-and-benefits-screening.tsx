import '@/styles/uswds-tools.scss';
import './tax-credits-and-benefits-screening.css';
import { Suspense, lazy, useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { ToolAbout, ToolBar, ToolFacts, money, ToolWalkthrough } from '@/components/tool-parts';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY, SAMPLE_HOUSEHOLD } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import type { FilingStatus, Household } from '@/tools/tax-credits-and-benefits-screening/run-screening.js';
import {
  BLANK_HOUSEHOLD, HouseholdScreen, SAMPLE_HOUSEHOLD_ANSWERS, evaluationFrom, householdInput, householdProblems, householdSummary,
  type HouseholdAnswers,
} from './tax-credits-and-benefits-screening-household';
import { LIMITS } from './tax-credits-and-benefits-screening-questions.js';
import type { Consent } from './tax-credits-and-benefits-screening-results';

// The results screen carries the tax return, the copied SNAP rules engine and the pay chart. It loads in the
// background once the start screen is up, so the questions open fast and the answer is ready when they end.
const loadResults = () => import('./tax-credits-and-benefits-screening-results');
const Results = lazy(loadResults);

const TOOL_NAME = 'Tax credits and SNAP screening';
const CENTS_PER_DOLLAR = 100;
const MAXIMUM_WAGES_CENTS = LIMITS.maximumWagesCents;

/** What each way of filing means, in the words a caseworker uses at the desk. */
const FILING_NAMES: Record<FilingStatus, string> = {
  single: 'Single',
  head_of_household: 'Head of household',
  married_filing_jointly: 'Married filing jointly',
};

// The screener's screens, in order. Each question screen asks one thing; the step indicator counts the four
// questions and the check of the answers. The screen is kept in the address (?step=pay), so the browser's Back
// button walks back through the screens.
type Question = 'household' | 'filing' | 'pay' | 'costs' | 'check';
type Screen = 'start' | Question | 'results';
const QUESTIONS: { id: Question; label: string; title: string }[] = [
  { id: 'household', label: 'Household', title: 'Who is in the household?' },
  { id: 'filing', label: 'Filing', title: `How will they file their ${SAMPLE_FAMILY.taxYear} taxes?` },
  { id: 'pay', label: 'Pay', title: `How much did they earn from jobs in ${SAMPLE_FAMILY.taxYear}?` },
  { id: 'costs', label: 'Costs', title: 'What do they pay each month?' },
  { id: 'check', label: 'Check', title: 'Check the answers' },
];
const SCREENS: Screen[] = ['start', ...QUESTIONS.map((question) => question.id), 'results'];

type AmountKey = 'wagesCents' | 'withheldCents' | 'rentCents' | 'childCareCents';
type Errors = Partial<Record<string, string>>;
type Texts = Record<AmountKey, string>;
interface Answers { household: HouseholdAnswers; filingStatus: FilingStatus | null; texts: Texts }

/** The typed amounts. A blank optional amount counts as $0, so "none" needs no typing. */
const AMOUNT_FIELDS: Record<AmountKey, { label: string; summary: string; hint: string; maximumCents: number; optional: boolean; testId: string }> = {
  wagesCents: { label: 'Wages', summary: 'Wages from jobs', hint: 'Box 1 of the W-2. Add up all their W-2s.', maximumCents: MAXIMUM_WAGES_CENTS, optional: false, testId: 'input-wages' },
  withheldCents: { label: 'Federal tax taken out', summary: 'Federal tax taken out', hint: 'Box 2 of the W-2. Leave blank if none.', maximumCents: MAXIMUM_WAGES_CENTS, optional: true, testId: 'input-withheld' },
  rentCents: { label: 'Rent', summary: 'Rent a month', hint: 'Include any utilities they pay.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, optional: false, testId: 'input-rent' },
  childCareCents: { label: 'Child care', summary: 'Child care a month', hint: 'Care that lets them work. Leave blank if none.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, optional: true, testId: 'input-child-care' },
};
const FIELDS_ON: Partial<Record<Question, AmountKey[]>> = {
  pay: ['wagesCents', 'withheldCents'],
  costs: ['rentCents', 'childCareCents'],
};
const BLANK: Answers = { household: BLANK_HOUSEHOLD, filingStatus: null, texts: { wagesCents: '', withheldCents: '', rentCents: '', childCareCents: '' } };

const answersFor = (household: Household): Answers => ({
  household: SAMPLE_HOUSEHOLD_ANSWERS,
  filingStatus: household.filingStatus,
  texts: {
    wagesCents: String(household.wagesCents / CENTS_PER_DOLLAR),
    withheldCents: String(household.withheldCents / CENTS_PER_DOLLAR),
    rentCents: String(household.rentCents / CENTS_PER_DOLLAR),
    childCareCents: String(household.childCareCents / CENTS_PER_DOLLAR),
  },
});

// Dollar signs, commas and spaces a visitor may type: "$1,200" becomes "1200"; letters such as "abc" stay.
// Try it: https://regex101.com/?regex=%5B%24%2C%5Cs%5D&flags=g&testString=%241%2C200
const AMOUNT_DECORATION = /[$,\s]/g;
// One to seven digits and nothing else: "39000" matches; "39000.50", "-5" and "abc" do not.
// Try it: https://regex101.com/?regex=%5E%5Cd%7B1%2C7%7D%24&flags=gm&testString=39000%0A39000.50%0A-5%0Aabc
const WHOLE_DOLLARS = /^\d{1,7}$/;

/** Whole dollars from $0 to the maximum, as cents, or null. A blank optional field reads as $0. */
function readAmount(field: AmountKey, text: string) {
  const { maximumCents, optional } = AMOUNT_FIELDS[field];
  const digits = text.replace(AMOUNT_DECORATION, '');
  if (digits === '' && optional) return 0;
  const cents = WHOLE_DOLLARS.test(digits) ? Number(digits) * CENTS_PER_DOLLAR : null;
  return cents !== null && cents <= maximumCents ? cents : null;
}

/** The problems on one question screen, each with the message the screen shows. */
function problemsOn(question: Question, answers: Answers): Errors {
  const errors: Errors = {};
  if (question === 'household') Object.assign(errors, householdProblems(answers.household));
  if (question === 'filing') {
    const open = evaluationFrom(answers.household)?.filingStatuses.find((entry) => entry.id === answers.filingStatus);
    if (answers.filingStatus === null || !open?.allowed) errors.filingStatus = 'Select how they will file.';
  }
  (FIELDS_ON[question] ?? [])
    .filter((field) => readAmount(field, answers.texts[field]) === null)
    .forEach((field) => { errors[field] = `Enter whole dollars from $0 to ${money(AMOUNT_FIELDS[field].maximumCents)}.`; });
  if (question === 'pay' && !errors.wagesCents && !errors.withheldCents) {
    if ((readAmount('withheldCents', answers.texts.withheldCents) ?? 0) > (readAmount('wagesCents', answers.texts.wagesCents) ?? 0)) {
      errors.withheldCents = 'Tax taken out cannot be more than the wages.';
    }
  }
  return errors;
}

/** The first question still unanswered, or null when every answer reads. */
const firstGap = (answers: Answers) => QUESTIONS.find(({ id }) => id !== 'check' && Object.keys(problemsOn(id, answers)).length > 0)?.id ?? null;

function householdFrom(answers: Answers): Household | null {
  const evaluation = evaluationFrom(answers.household);
  if (firstGap(answers) !== null || evaluation === null || answers.filingStatus === null) return null;
  const amount = (field: AmountKey) => readAmount(field, answers.texts[field]) ?? 0;
  return {
    filingStatus: answers.filingStatus,
    // The children in the home count toward SNAP household size. The credits use the counts the rules worked out.
    children: evaluation.householdChildren,
    eicChildren: evaluation.eicChildren,
    ctcChildren: evaluation.ctcChildren,
    otherDependents: evaluation.otherDependents,
    earnedCreditOpen: evaluation.earnedCreditOpen,
    wagesCents: amount('wagesCents'),
    withheldCents: amount('withheldCents'),
    rentCents: amount('rentCents'),
    childCareCents: amount('childCareCents'),
  };
}

/** The screen the answers allow: a screen is shown only once the screens before it are answered. */
function allowed(screen: Screen, answers: Answers, results: Household | null): Screen {
  if (screen === 'start') return 'start';
  if (screen === 'results') return results ? 'results' : allowed('check', answers, null);
  const gap = firstGap(answers);
  if (gap === null) return screen;
  const order = QUESTIONS.findIndex((question) => question.id === screen);
  const gapOrder = QUESTIONS.findIndex((question) => question.id === gap);
  return order <= gapOrder ? screen : gap;
}

interface Place { screen: Screen; change: boolean }
function readPlace(): Place {
  const params = new URLSearchParams(window.location.search);
  const step = params.get('step') as Screen | null;
  return { screen: step && SCREENS.includes(step) ? step : 'start', change: params.get('change') === '1' };
}
function addressOf({ screen, change }: Place) {
  if (screen === 'start') return window.location.pathname;
  return `${window.location.pathname}?step=${screen}${change ? '&change=1' : ''}`;
}

const SAVED_KEY = 'tax-credits-and-benefits-screening';
interface Saved { answers: Answers; results: Household | null; consent: Consent }

/** The answers kept in this browser tab, or null when there are none or the browser blocks storage. */
function saved(): Saved | null {
  try {
    const text = window.sessionStorage.getItem(SAVED_KEY);
    return text ? (JSON.parse(text) as Saved) : null;
  } catch {
    return null;
  }
}

function save(state: Saved) {
  try {
    window.sessionStorage.setItem(SAVED_KEY, JSON.stringify(state));
  } catch {
    // Storage is blocked: the answers last until the page is closed or reloaded.
  }
}

/** A "Why?" tip: a short link-styled summary beside the thing it explains, closed until the visitor opens it. */
export function Tip({ summary, children, onOpen, testId }: { summary: string; children: ReactNode; onOpen?: () => void; testId?: string }) {
  return (
    <details className="screener-tip" data-testid={testId} onToggle={(event) => { if (event.currentTarget.open) onOpen?.(); }}>
      <summary>{summary}</summary>
      <div className="screener-tip-panel">{children}</div>
    </details>
  );
}

const STEP_STATES = ['done', 'current', 'next'];

/** Progress through the questions, after the USWDS step indicator: "Step 2 of 5" over one thin segmented bar. */
function StepIndicator({ current }: { current: Question }) {
  const index = QUESTIONS.findIndex((question) => question.id === current);
  return (
    <div className="usa-step-indicator screener-steps" aria-label="Progress">
      <ol className="usa-step-indicator__segments">
        {QUESTIONS.map((question, order) => {
          const state = STEP_STATES[Math.sign(order - index) + 1];
          const kind = { done: ' usa-step-indicator__segment--complete', current: ' usa-step-indicator__segment--current', next: '' }[state];
          return (
            <li key={question.id} className={`usa-step-indicator__segment${kind}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="usa-step-indicator__segment-label screener-step-label">
                {question.label}
                <span className="sr-only">{state === 'done' ? ', done' : state === 'next' ? ', not done yet' : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="usa-step-indicator__header">
        <p className="usa-step-indicator__heading">
          <span className="usa-step-indicator__heading-counter">Step {index + 1} of {QUESTIONS.length}</span>
        </p>
      </div>
    </div>
  );
}

/** The GOV.UK error summary: every problem on the screen, each linked to its field. */
function ErrorSummary({ errors, fieldId, summaryRef }: { errors: Errors; fieldId: (field: string) => string; summaryRef: RefObject<HTMLDivElement | null> }) {
  const entries = Object.entries(errors).filter((entry): entry is [string, string] => entry[1] !== undefined);
  if (entries.length === 0) return null;
  return (
    <div className="usa-alert usa-alert--error screener-error-summary" role="alert" tabIndex={-1} ref={summaryRef} aria-labelledby="screener-error-title">
      <div className="usa-alert__body">
      <h2 id="screener-error-title" className="usa-alert__heading">There is a problem</h2>
      <ul className="usa-list usa-list--unstyled">
        {entries.map(([field, message]) => (
          <li key={field}>
            <a className="usa-link" href={`#${fieldId(field)}`} onClick={(event) => { event.preventDefault(); document.getElementById(fieldId(field))?.focus(); }}>
              {field in AMOUNT_FIELDS ? `${AMOUNT_FIELDS[field as AmountKey].label}: ` : ''}{message}
            </a>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{message}</p>;
}

/** The question heading: the page's h1, which takes focus when the screen opens. */
function QuestionHeading({ headingRef, children }: { headingRef: RefObject<HTMLHeadingElement | null>; children: string }) {
  return <h1 className="screener-question" ref={headingRef} tabIndex={-1}>{children}</h1>;
}

/** One question answered by radios, the question as the fieldset's legend. */
function Radios<T extends string | number>({ title, headingRef, hint, name, options, value, error, onChange, testId, firstId, tip }: {
  title: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  hint?: string;
  name: string;
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
  value: T | null;
  error?: string;
  onChange: (value: T) => void;
  testId: string;
  firstId: string;
  tip?: ReactNode;
}) {
  const id = useId();
  const described = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`screener-group${error ? ' screener-group-error' : ''}`}>
      <fieldset className="usa-fieldset" aria-describedby={described}>
        <legend className="usa-legend"><QuestionHeading headingRef={headingRef}>{title}</QuestionHeading></legend>
        {hint && <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>}
        <FieldError id={`${id}-error`} message={error} />
        <div className="screener-radios">
          {options.map((option, index) => {
            const optionId = index === 0 ? firstId : `${id}-${option.value}`;
            return (
              <div className="usa-radio screener-radio" key={option.value}>
                <input
                  className="usa-radio__input usa-radio__input--tile"
                  type="radio"
                  id={optionId}
                  name={name}
                  checked={value === option.value}
                  disabled={option.disabled}
                  aria-describedby={option.hint ? `${optionId}-hint` : undefined}
                  onChange={() => { onChange(option.value); }}
                  data-testid={`${testId}-${option.value}`}
                />
                <label className="usa-radio__label" htmlFor={optionId}>
                  {option.label}
                  {option.hint && <span id={`${optionId}-hint`} className="usa-checkbox__label-description screener-radio-hint">{option.hint}</span>}
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>
      {tip}
    </div>
  );
}

/** A dollar amount the visitor types. The field keeps whatever was typed, so an error shows next to it. */
function MoneyField({ id, field, text, error, onChange }: { id: string; field: AmountKey; text: string; error?: string; onChange: (text: string) => void }) {
  const { label, hint, testId } = AMOUNT_FIELDS[field];
  return (
    <div className={`screener-field${error ? ' screener-group-error' : ''}`}>
      <label className="usa-label screener-label" htmlFor={id}>{label}</label>
      <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>
      <FieldError id={`${id}-error`} message={error} />
      <div className="screener-money">
        <span aria-hidden="true">$</span>
        <input
          className="usa-input"
          id={id}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          aria-invalid={error ? true : undefined}
          value={text}
          onChange={(event) => { onChange(event.target.value); }}
          data-testid={testId}
        />
      </div>
    </div>
  );
}

/** The tip beside each money question. */
const MONEY_TIPS: Partial<Record<Question, { summary: string; text: string }>> = {
  pay: {
    summary: 'Where do I find these?',
    text: 'Each job sends a W-2 form in January. Box 1 is wages. Box 2 is federal income tax taken out. This tool covers wages up to $100,000.',
  },
  costs: {
    summary: 'Why do we ask?',
    text: 'Rent and child care change only the SNAP estimate. SNAP takes part of them off income before it works out the amount. They do not change the tax refund.',
  },
};

/** The Back link: to the screen before, or back to the check of the answers when the visitor came to change one. */
function backFrom(question: Question, change: boolean): Screen {
  if (change && question !== 'check') return 'check';
  return SCREENS[SCREENS.indexOf(question) - 1];
}

export default function TaxCreditsAndBenefitsScreening() {
  const sample = SAMPLE_HOUSEHOLD as Household;
  const idBase = useId();
  const fieldId = (key: string) => `${idBase}-${key}`;
  const [answers, setAnswers] = useState<Answers>(() => saved()?.answers ?? BLANK);
  const [results, setResults] = useState<Household | null>(() => saved()?.results ?? null);
  const [place, setPlace] = useState<Place>(readPlace);
  const [errors, setErrors] = useState<Errors>({});
  const [errorRound, setErrorRound] = useState(0);
  const [statusCleared, setStatusCleared] = useState(false);
  const [consent, setConsent] = useState<Consent>(() => saved()?.consent ?? null);
  // The fade between screens runs on a step change only, never on the first paint.
  const [moved, setMoved] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const summaryRef = useRef<HTMLDivElement | null>(null);
  const moveFocus = useRef(false);
  const baseTitle = useRef<string | null>(null);

  const screen = allowed(place.screen, answers, results);
  const question = QUESTIONS.find((entry) => entry.id === screen);

  const go = (next: Place, { replace = false, focus = true } = {}) => {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', addressOf(next));
    setPlace(next);
    setErrors({});
    setMoved(true);
    moveFocus.current = focus;
  };

  // A reload keeps the answers: they stay in this browser tab, and Start again clears them.
  useEffect(() => { save({ answers, results, consent }); }, [answers, results, consent]);

  // Each new screen starts at the top with focus on its heading, so a screen reader reads the question first. The
  // results screen loads on its own, so it calls this again once its heading is there.
  const focusHeading = useCallback(() => {
    if (!moveFocus.current || !headingRef.current) return;
    moveFocus.current = false;
    window.scrollTo({ top: 0 });
    headingRef.current.focus({ preventScroll: true });
  }, []);

  // Fetch the results screen once the page has loaded and the browser is idle, while the visitor reads the first
  // screen, so the first question never waits for it.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1));
    const prefetch = () => { idle(() => { void loadResults(); }); };
    if (document.readyState === 'complete') prefetch();
    else window.addEventListener('load', prefetch, { once: true });
    return () => { window.removeEventListener('load', prefetch); };
  }, []);

  // The browser's Back and Forward buttons move between screens.
  useEffect(() => {
    const onPop = () => { setPlace(readPlace()); setErrors({}); setMoved(true); moveFocus.current = true; };
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); };
  }, []);

  // An address for a screen not yet reached, such as a reloaded question, shows the first open question instead.
  useEffect(() => {
    if (screen !== place.screen) {
      window.history.replaceState(null, '', addressOf({ screen, change: false }));
      setPlace({ screen, change: false });
    }
  }, [screen, place.screen]);

  useEffect(() => { focusHeading(); }, [screen, place.change, focusHeading]);

  useEffect(() => {
    if (errorRound > 0) summaryRef.current?.focus();
  }, [errorRound]);

  // The browser tab names the screen, after the GOV.UK page title pattern.
  const hasErrors = Object.keys(errors).length > 0;
  useEffect(() => {
    baseTitle.current ??= document.title;
    const name = question?.title ?? (screen === 'results' ? 'Results' : null);
    document.title = name ? `${hasErrors ? 'Error: ' : ''}${name} | ${baseTitle.current}` : baseTitle.current;
  }, [question, screen, hasErrors]);

  const setText = (field: AmountKey, text: string) => { setAnswers((current) => ({ ...current, texts: { ...current.texts, [field]: text } })); };

  const continueFrom = (event: FormEvent, from: Question) => {
    event.preventDefault();
    const problems = problemsOn(from, answers);
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      setErrorRound((round) => round + 1);
      return;
    }
    if (from === 'household') setStatusCleared(false);
    // A change to the household can close the way they chose to file, so the visitor picks again.
    if (from === 'household' && answers.filingStatus !== null) {
      const open = evaluationFrom(answers.household)?.filingStatuses.find((entry) => entry.id === answers.filingStatus);
      if (!open?.allowed) {
        setAnswers((current) => ({ ...current, filingStatus: null }));
        setStatusCleared(true);
        go({ screen: 'filing', change: place.change });
        return;
      }
    }
    if (from === 'check') {
      setResults(householdFrom(answers));
      go({ screen: 'results', change: false });
      return;
    }
    const next = place.change ? 'check' : QUESTIONS[QUESTIONS.findIndex((entry) => entry.id === from) + 1].id;
    go({ screen: next, change: false });
  };

  const showSample = (wagesCents: number) => {
    const household = { ...sample, wagesCents };
    setAnswers(answersFor(household));
    setResults(household);
    go({ screen: 'results', change: false }, { replace: screen === 'results', focus: screen !== 'results' });
  };

  const startAgain = () => {
    setAnswers(BLANK);
    setResults(null);
    setConsent(null);
    setStatusCleared(false);
    go({ screen: 'start', change: false });
  };

  const backTo = question ? backFrom(question.id, place.change) : null;

  return (
    <div className="tool-page screener uswds-tool">
      <ToolBar name={TOOL_NAME} links={[]} />

      <div id="screener" key={screen} className={`screener-screen${moved ? ' screener-screen-moved' : ''}`}>
        {screen === 'start' && (
          <StartScreen headingRef={headingRef} onStart={() => { go({ screen: 'household', change: false }); }} onSample={() => { showSample(sample.wagesCents); }} />
        )}

        {question && (
          <div className="screener-step">
            {backTo && (
              <a
                className="screener-back"
                href={addressOf({ screen: backTo, change: false })}
                onClick={(event) => { event.preventDefault(); go({ screen: backTo, change: false }); }}
              >
                Back
              </a>
            )}
            <StepIndicator current={question.id} />
            <ErrorSummary errors={errors} fieldId={fieldId} summaryRef={summaryRef} />
            <form noValidate onSubmit={(event) => { continueFrom(event, question.id); }}>
              {question.id === 'household' && (
                <HouseholdScreen
                  heading={<QuestionHeading headingRef={headingRef}>{question.title}</QuestionHeading>}
                  answers={answers.household}
                  errors={errors}
                  fieldId={fieldId}
                  onChange={(household) => { setAnswers((current) => ({ ...current, household })); }}
                />
              )}
              {question.id === 'filing' && (
                <Radios<FilingStatus>
                  title={question.title}
                  headingRef={headingRef}
                  hint={statusCleared ? 'The household changed, so pick how they will file again.' : undefined}
                  name="filing-status"
                  options={(evaluationFrom(answers.household)?.filingStatuses ?? []).map((entry) => ({
                    value: entry.id,
                    label: FILING_NAMES[entry.id],
                    disabled: !entry.allowed,
                    hint: entry.reason,
                  }))}
                  value={answers.filingStatus}
                  error={errors.filingStatus}
                  onChange={(filingStatus) => { setAnswers((current) => ({ ...current, filingStatus })); }}
                  testId="button-filing-status"
                  firstId={fieldId('filingStatus')}
                  tip={(
                    <Tip summary="Not sure which?">
                      <p>
                        A parent who is not married and pays most of the cost of the home usually gets a bigger refund as
                        head of household. The tax site checks this with them.
                      </p>
                    </Tip>
                  )}
                />
              )}
              {(question.id === 'pay' || question.id === 'costs') && (
                <div className="screener-group">
                  <fieldset className="usa-fieldset">
                    <legend className="usa-legend"><QuestionHeading headingRef={headingRef}>{question.title}</QuestionHeading></legend>
                    <p className="usa-hint screener-hint">Whole dollars{question.id === 'costs' ? ' a month' : ''}.</p>
                    {(FIELDS_ON[question.id] ?? []).map((field) => (
                      <MoneyField key={field} id={fieldId(field)} field={field} text={answers.texts[field]} error={errors[field]} onChange={(text) => { setText(field, text); }} />
                    ))}
                  </fieldset>
                  <Tip summary={MONEY_TIPS[question.id]?.summary ?? ''}><p>{MONEY_TIPS[question.id]?.text}</p></Tip>
                </div>
              )}
              {question.id === 'check' && (
                <CheckAnswers headingRef={headingRef} answers={answers} onChange={(target) => { go({ screen: target, change: true }); }} />
              )}
              <button
                type="submit"
                className="usa-button screener-primary screener-continue"
                // The second click of a double click lands on the next screen's button. It is ignored, so it cannot
                // send that screen empty, as the GOV.UK button's double-click guard does.
                onClick={(event) => { if (event.detail > 1) event.preventDefault(); }}
              >{question.id === 'check' ? 'See the results' : 'Continue'}</button>
            </form>
          </div>
        )}

        {screen === 'results' && results && (
          <Suspense fallback={<p className="screener-loading" role="status">Working out the result...</p>}>
            <Results
              household={results}
              who={evaluationFrom(answers.household)}
              roster={householdInput(answers.household)}
              jurisdiction={answers.household.jurisdiction ?? ''}
              headingRef={headingRef}
              isSample={(['filingStatus', 'children', 'withheldCents', 'rentCents', 'childCareCents'] as const).every((key) => results[key] === sample[key])}
              consent={consent}
              onConsent={setConsent}
              onSample={showSample}
              onShown={focusHeading}
              onChangeAnswers={() => { go({ screen: 'check', change: false }); }}
              onStartAgain={startAgain}
            />
          </Suspense>
        )}
      </div>

      {(screen === 'start' || screen === 'results') && (
        <ToolAbout>
          <ToolWalkthrough video={TOOL_VIDEOS['tax-credits-and-benefits-screening']} />
          <ToolFacts
            facts={[
              { term: 'Rules', detail: `Federal tax year ${SAMPLE_FAMILY.taxYear}. SNAP for the 48 States and DC, ${SAMPLE_FAMILY.filedMonthName}. Medicaid and CHIP income limits for the 50 States and DC, with the 2026 poverty guidelines.` },
              { term: 'Covers', detail: 'W-2 wages up to $100,000, the filer, a spouse and up to 5 other people' },
              { term: 'Leaves out', detail: 'The child care credit, qualifying relatives, other income, income taxes other than federal, SNAP standard utility allowances, and Medicaid for people 65 or older' },
              { term: 'Your entries', detail: 'Stay in this browser tab' },
            ]}
          />
          <h3>Use it with clients</h3>
          <ul>
            <li>Have the W-2s and the monthly rent at hand. Box 1 is wages and Box 2 is federal tax taken out.</li>
            <li>The results ask before they use anything from the return for SNAP, Medicaid or CHIP, the way a tax site must. Saying no changes nothing about the return.</li>
            <li>Every figure is an estimate. The IRS decides the refund, and the State agency decides SNAP, Medicaid and CHIP.</li>
          </ul>
          <h3>Why I built it and how it is checked</h3>
          <p>
            At Campaign for Working Families I trained staff to prepare returns and enroll people in benefits in the
            same visit, and built the consent steps. This tool walks that visit with the rules behind each figure.
          </p>
          <ul>
            <li>The return follows Rev. Proc. 2025-32 and the Form 1040 tables for tax year {SAMPLE_FAMILY.taxYear}. Each line links to its source under "How is this worked out?"</li>
            <li>The SNAP screen runs the same calculation code as my SNAP quality control review platform, copied without changes.</li>
            <li>Who is in each SNAP and Medicaid household, and each Medicaid and CHIP income test, come from the shared rules, with the law behind each one.</li>
            <li>Tests check the page's figures against answers worked by hand for 11 households.</li>
            <li>The family is fictional. Nothing you type is sent. It stays in this browser tab until the tab is closed.</li>
          </ul>
        </ToolAbout>
      )}
    </div>
  );
}

function StartScreen({ headingRef, onStart, onSample }: { headingRef: RefObject<HTMLHeadingElement | null>; onStart: () => void; onSample: () => void }) {
  return (
    <div className="screener-start">
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1 ref={headingRef} tabIndex={-1}>{TOOL_NAME}</h1>
        <p className="lede">See what a family may get back at tax time, who counts for each credit, and whether they may get Supplemental Nutrition Assistance Program (SNAP) benefits, Medicaid or the Children's Health Insurance Program (CHIP).</p>
      </header>
      <p>5 questions. Have their W-2s, rent and each person's age at hand.</p>
      <p className="screener-start-actions">
        <button type="button" className="usa-button screener-primary" onClick={onStart}>Run the screening</button>
        <button type="button" className="usa-button usa-button--unstyled screener-link-button" onClick={onSample} data-testid="button-wages-2220000">See an example family</button>
      </p>
      <p className="screener-private">Nothing you type is sent.</p>
      <p className="screener-byline">
        Built from the same-visit tax and benefits help I trained staff to give at Campaign for Working Families.
      </p>
    </div>
  );
}

function CheckAnswers({ headingRef, answers, onChange }: { headingRef: RefObject<HTMLHeadingElement | null>; answers: Answers; onChange: (screen: Question) => void }) {
  const rows: { key: string; value: string; screen: Question }[] = [
    ...householdSummary(answers.household).map((row) => ({ ...row, screen: 'household' as Question })),
    { key: 'How they file', value: answers.filingStatus ? FILING_NAMES[answers.filingStatus] : '', screen: 'filing' },
    ...(['wagesCents', 'withheldCents', 'rentCents', 'childCareCents'] as AmountKey[]).map((field) => ({
      key: AMOUNT_FIELDS[field].summary,
      value: money(readAmount(field, answers.texts[field]) ?? 0),
      screen: (field === 'wagesCents' || field === 'withheldCents' ? 'pay' : 'costs') as Question,
    })),
  ];
  return (
    <>
      <QuestionHeading headingRef={headingRef}>Check the answers</QuestionHeading>
      <dl className="screener-summary">
        {rows.map((row) => (
          <div key={row.key}>
            <dt>{row.key}</dt>
            <dd>{row.value}</dd>
            <dd>
              <a className="usa-link" href={addressOf({ screen: row.screen, change: true })} onClick={(event) => { event.preventDefault(); onChange(row.screen); }}>
                Change<span className="sr-only"> {row.key.toLowerCase()}</span>
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
