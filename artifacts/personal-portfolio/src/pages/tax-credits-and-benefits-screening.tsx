import './tax-credits-and-benefits-screening.css';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { LinesTable, SourceLink, ToolAbout, ToolBar, ToolFacts, money, peopleIn } from '@/components/tool-parts';
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY, SAMPLE_HOUSEHOLD, WAGE_CHOICES } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import {
  FILING_STATUSES,
  LINKS,
  checkHousehold,
  payCurve,
  snapScreen,
  taxReturn,
  type FilingStatus,
  type Household,
  type PayPoint,
} from '@/tools/tax-credits-and-benefits-screening/run-screening.js';

const TOOL_NAME = 'Tax credits and SNAP screening';
const CENTS_PER_DOLLAR = 100;
const FULL_WIDTH = 100;
const MAXIMUM_WAGES_CENTS = 10_000_000;
const MOST_CHILDREN = 5;
const CHILD_COUNTS = Array.from({ length: MOST_CHILDREN + 1 }, (_, count) => count);
const FREE_TAX_HELP = { label: 'Free tax return preparation for qualifying taxpayers', url: 'https://www.irs.gov/individuals/free-tax-return-preparation-for-qualifying-taxpayers' };

const percentOf = (part: number, whole: number) => `${whole > 0 ? Math.max(0, Math.min(FULL_WIDTH, (part / whole) * FULL_WIDTH)) : 0}%`;
const CHILDREN_WORDS: Record<number, string> = { 0: 'no children', 1: '1 child' };
const childrenText = (count: number) => CHILDREN_WORDS[count] ?? `${count} children`;

/** The months after the refund arrives, as "Mar 2027" labels. */
function monthsFrom(yearMonth: string, count: number) {
  const [year, month] = yearMonth.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => new Date(Date.UTC(year, month - 1 + index, 1)))
    .map((date) => date.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }));
}

// The screener's screens, in order. Each question screen asks one thing; the step indicator counts the four
// questions and the check of the answers. The screen is kept in the address (?step=pay), so the browser's Back
// button walks back through the screens.
type Question = 'children' | 'filing' | 'pay' | 'costs' | 'check';
type Screen = 'start' | Question | 'results';
const QUESTIONS: { id: Question; label: string; title: string }[] = [
  { id: 'children', label: 'Children', title: 'How many children under 17 live with them?' },
  { id: 'filing', label: 'Filing status', title: `How will they file their ${SAMPLE_FAMILY.taxYear} return?` },
  { id: 'pay', label: 'Pay', title: `What did they earn from W-2 jobs in ${SAMPLE_FAMILY.taxYear}?` },
  { id: 'costs', label: 'Rent and child care', title: 'What do they pay each month?' },
  { id: 'check', label: 'Check answers', title: 'Check the answers' },
];
const SCREENS: Screen[] = ['start', ...QUESTIONS.map((question) => question.id), 'results'];

type AmountKey = 'wagesCents' | 'withheldCents' | 'rentCents' | 'childCareCents';
type FieldKey = 'children' | 'filingStatus' | AmountKey;
type Errors = Partial<Record<FieldKey, string>>;
type Texts = Record<AmountKey, string>;
interface Answers { children: number | null; filingStatus: FilingStatus | null; texts: Texts }

const AMOUNT_FIELDS: Record<AmountKey, { label: string; summary: string; hint: string; maximumCents: number; testId: string }> = {
  wagesCents: { label: 'Wages', summary: 'W-2 wages', hint: 'Box 1', maximumCents: MAXIMUM_WAGES_CENTS, testId: 'input-wages' },
  withheldCents: { label: 'Federal tax withheld', summary: 'Federal tax withheld', hint: 'Box 2', maximumCents: MAXIMUM_WAGES_CENTS, testId: 'input-withheld' },
  rentCents: { label: 'Rent', summary: 'Rent a month', hint: 'With utilities included', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, testId: 'input-rent' },
  childCareCents: { label: 'Child care', summary: 'Child care a month', hint: 'Paid so the parent can work. Enter 0 if none.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, testId: 'input-child-care' },
};
const FIELDS_ON: Partial<Record<Question, FieldKey[]>> = {
  children: ['children'],
  filing: ['filingStatus'],
  pay: ['wagesCents', 'withheldCents'],
  costs: ['rentCents', 'childCareCents'],
};
const BLANK: Answers = { children: null, filingStatus: null, texts: { wagesCents: '', withheldCents: '', rentCents: '', childCareCents: '' } };

const answersFor = (household: Household): Answers => ({
  children: household.children,
  filingStatus: household.filingStatus,
  texts: {
    wagesCents: String(household.wagesCents / CENTS_PER_DOLLAR),
    withheldCents: String(household.withheldCents / CENTS_PER_DOLLAR),
    rentCents: String(household.rentCents / CENTS_PER_DOLLAR),
    childCareCents: String(household.childCareCents / CENTS_PER_DOLLAR),
  },
});

// Dollar signs, commas and spaces a visitor may type: "$1,200" becomes "1200"; letters such as "abc" stay.
const AMOUNT_DECORATION = /[$,\s]/g;
// One to seven digits and nothing else: "39000" matches; "39000.50", "-5" and "abc" do not.
const WHOLE_DOLLARS = /^\d{1,7}$/;

/** Whole dollars from $0 to the maximum, as cents, or null. */
function readAmount(text: string, maximumCents: number) {
  const digits = text.replace(AMOUNT_DECORATION, '');
  const cents = WHOLE_DOLLARS.test(digits) ? Number(digits) * CENTS_PER_DOLLAR : null;
  return cents !== null && cents <= maximumCents ? cents : null;
}

/** The problems on one question screen, each with the message the screen shows. */
function problemsOn(question: Question, answers: Answers): Errors {
  const errors: Errors = {};
  if (question === 'children' && answers.children === null) errors.children = 'Select how many children under 17 live with them.';
  if (question === 'filing' && answers.filingStatus === null) errors.filingStatus = 'Select how they will file.';
  (FIELDS_ON[question] ?? [])
    .filter((field): field is AmountKey => field in AMOUNT_FIELDS)
    .filter((field) => readAmount(answers.texts[field], AMOUNT_FIELDS[field].maximumCents) === null)
    .forEach((field) => { errors[field] = `Enter whole dollars from $0 to ${money(AMOUNT_FIELDS[field].maximumCents)}.`; });
  if (question === 'pay' && !errors.wagesCents && !errors.withheldCents) {
    const wages = readAmount(answers.texts.wagesCents, MAXIMUM_WAGES_CENTS) ?? 0;
    if ((readAmount(answers.texts.withheldCents, MAXIMUM_WAGES_CENTS) ?? 0) > wages) errors.withheldCents = 'Tax withheld cannot be more than the wages.';
  }
  return errors;
}

/** The first question still unanswered, or null when every answer reads. */
const firstGap = (answers: Answers) => QUESTIONS.find(({ id }) => id !== 'check' && Object.keys(problemsOn(id, answers)).length > 0)?.id ?? null;

function householdFrom(answers: Answers): Household | null {
  if (firstGap(answers) !== null || answers.children === null || answers.filingStatus === null) return null;
  const amount = (field: AmountKey) => readAmount(answers.texts[field], AMOUNT_FIELDS[field].maximumCents) ?? 0;
  const household = {
    filingStatus: answers.filingStatus,
    children: answers.children,
    wagesCents: amount('wagesCents'),
    withheldCents: amount('withheldCents'),
    rentCents: amount('rentCents'),
    childCareCents: amount('childCareCents'),
  };
  checkHousehold(household);
  return household;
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

/** The step 2 picture: tax credits and a year of SNAP at every level of pay, for this household. */
const CHART_WIDTH = 640;
const CHART_HEIGHT = 280;
const CHART_SIDE = 16;
const CHART_EDGE = 44;
const CHART = { width: CHART_WIDTH, height: CHART_HEIGHT, left: CHART_SIDE, right: CHART_SIDE, top: CHART_EDGE, bottom: CHART_EDGE };
/** Axis labels: the first sits at the start, the last at the end, the rest centred on their tick. */
const anchorFor = (index: number, count: number) => {
  if (index === 0) return 'start';
  return index === count - 1 ? 'end' : 'middle';
};
const AXIS_STEP_CENTS = 2_500_000;
const TICK_LIFT = 8;
const DOT_RADIUS = 7;
const CENTS_PER_THOUSAND = 100_000;
type Band = { key: 'eitcCents' | 'refundableChildCreditCents' | 'snapYearCents'; label: string; className: string };
const BANDS: Band[] = [
  { key: 'eitcCents', label: 'Earned Income Tax Credit', className: 'screener-band-eitc' },
  { key: 'refundableChildCreditCents', label: 'Child Tax Credit paid as a refund', className: 'screener-band-ctc' },
  { key: 'snapYearCents', label: 'SNAP for a year', className: 'screener-band-snap' },
];

function PayChart({ points, wagesCents, children }: { points: PayPoint[]; wagesCents: number; children: ReactNode }) {
  const topWages = points.at(-1)?.wagesCents ?? 1;
  const topTotal = Math.max(...points.map((point) => point.totalCents), 1);
  const x = (cents: number) => CHART.left + (Math.min(cents, topWages) / topWages) * (CHART.width - CHART.left - CHART.right);
  const y = (cents: number) => CHART.top + (1 - cents / topTotal) * (CHART.height - CHART.top - CHART.bottom);
  const base = y(0);
  const ticks = Array.from({ length: Math.floor(topWages / AXIS_STEP_CENTS) + 1 }, (_, index) => index * AXIS_STEP_CENTS);
  let below = points.map(() => 0);
  const areas = BANDS.map((band) => {
    const above = points.map((point, index) => below[index] + point[band.key]);
    const top = points.map((point, index) => `${x(point.wagesCents)},${y(above[index])}`);
    const bottom = points.map((point, index) => `${x(point.wagesCents)},${y(below[index])}`).reverse();
    below = above;
    return { band, path: [...top, ...bottom].join(' ') };
  });
  const atPay = points.reduce((best, point) => (Math.abs(point.wagesCents - wagesCents) < Math.abs(best.wagesCents - wagesCents) ? point : best), points[0]);
  return (
    <svg className="screener-curve" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-labelledby="pay-chart-title">
      <title id="pay-chart-title">{children}</title>
      <line className="screener-curve-grid" x1={x(0)} x2={x(topWages)} y1={y(topTotal)} y2={y(topTotal)} />
      <text className="screener-curve-tick" x={x(topWages)} y={y(topTotal) - TICK_LIFT} textAnchor="end">{`Top: ${money(topTotal)} a year`}</text>
      {areas.map(({ band, path }) => <polygon key={band.key} className={band.className} points={path} />)}
      <line className="screener-curve-axis" x1={x(0)} x2={x(topWages)} y1={base} y2={base} />
      {ticks.map((tick, index) => (
        <text key={tick} className="screener-curve-tick" x={x(tick)} y={CHART.height - TICK_LIFT} textAnchor={anchorFor(index, ticks.length)}>
          {tick === 0 ? '$0' : `$${tick / CENTS_PER_THOUSAND}k`}
        </text>
      ))}
      <line className="screener-curve-marker" x1={x(wagesCents)} x2={x(wagesCents)} y1={CHART.top - DOT_RADIUS} y2={base} />
      <circle className="screener-curve-dot" cx={x(wagesCents)} cy={y(atPay.totalCents)} r={DOT_RADIUS} />
    </svg>
  );
}

const STEP_STATES: Record<number, { name: string; spoken: string }> = {
  [-1]: { name: 'done', spoken: ', done' },
  0: { name: 'current', spoken: '' },
  1: { name: 'next', spoken: ', not done yet' },
};

/** Progress through the questions, after the USWDS step indicator: one segment a screen, with "Step 2 of 5". */
function StepIndicator({ current }: { current: Question }) {
  const index = QUESTIONS.findIndex((question) => question.id === current);
  return (
    <div className="screener-steps" aria-label="Progress">
      <ol>
        {QUESTIONS.map((question, order) => {
          const state = STEP_STATES[Math.sign(order - index)];
          return (
            <li key={question.id} className={`screener-step-${state.name}`} aria-current={state.name === 'current' ? 'step' : undefined}>
              {question.label}
              <span className="sr-only">{state.spoken}</span>
            </li>
          );
        })}
      </ol>
      <p className="screener-steps-count">Step {index + 1} of {QUESTIONS.length}</p>
    </div>
  );
}

/** The GOV.UK error summary: every problem on the screen, each linked to its field. */
function ErrorSummary({ errors, fieldIds, summaryRef }: { errors: Errors; fieldIds: Partial<Record<FieldKey, string>>; summaryRef: RefObject<HTMLDivElement | null> }) {
  const entries = Object.entries(errors) as [FieldKey, string][];
  if (entries.length === 0) return null;
  return (
    <div className="screener-error-summary" role="alert" tabIndex={-1} ref={summaryRef} aria-labelledby="screener-error-title">
      <h2 id="screener-error-title">There is a problem</h2>
      <ul>
        {entries.map(([field, message]) => (
          <li key={field}>
            <a
              href={`#${fieldIds[field] ?? ''}`}
              onClick={(event) => { event.preventDefault(); document.getElementById(fieldIds[field] ?? '')?.focus(); }}
            >
              {field in AMOUNT_FIELDS ? `${AMOUNT_FIELDS[field as AmountKey].label}: ` : ''}{message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="screener-error-message"><span className="sr-only">Error: </span>{message}</p>;
}

/** One question answered by radios, the question as the fieldset's legend. */
function Radios<T extends string | number>({ title, headingRef, hint, name, options, value, error, onChange, testId, inline = false, firstId }: {
  title: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  hint?: ReactNode;
  name: string;
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
  value: T | null;
  error?: string;
  onChange: (value: T) => void;
  testId: string;
  inline?: boolean;
  firstId: string;
}) {
  const id = useId();
  const described = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`screener-group${error ? ' screener-group-error' : ''}`}>
      <fieldset aria-describedby={described}>
        <legend><h2 className="screener-question" ref={headingRef} tabIndex={-1}>{title}</h2></legend>
        {hint && <p id={`${id}-hint`} className="screener-hint">{hint}</p>}
        <FieldError id={`${id}-error`} message={error} />
        <div className={`screener-radios${inline ? ' screener-radios-inline' : ''}`}>
          {options.map((option, index) => {
            const optionId = index === 0 ? firstId : `${id}-${option.value}`;
            return (
              <div className="screener-radio" key={option.value}>
                <input
                  type="radio"
                  id={optionId}
                  name={name}
                  checked={value === option.value}
                  disabled={option.disabled}
                  aria-describedby={option.hint ? `${optionId}-hint` : undefined}
                  onChange={() => { onChange(option.value); }}
                  data-testid={`${testId}-${option.value}`}
                />
                <label htmlFor={optionId}>{option.label}</label>
                {option.hint && <p id={`${optionId}-hint`} className="screener-hint screener-radio-hint">{option.hint}</p>}
              </div>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/** A dollar amount the visitor types. The field keeps whatever was typed, so an error shows next to it. */
function MoneyField({ id, field, text, error, onChange }: { id: string; field: AmountKey; text: string; error?: string; onChange: (text: string) => void }) {
  const { label, hint, testId } = AMOUNT_FIELDS[field];
  return (
    <div className={`screener-group${error ? ' screener-group-error' : ''}`}>
      <label className="screener-label" htmlFor={id}>{label}</label>
      <p id={`${id}-hint`} className="screener-hint">{hint}</p>
      <FieldError id={`${id}-error`} message={error} />
      <div className="screener-money">
        <span aria-hidden="true">$</span>
        <input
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

/** The Back link: to the screen before, or back to the check of the answers when the visitor came to change one. */
function backFrom(question: Question, change: boolean): Screen {
  if (change && question !== 'check') return 'check';
  return SCREENS[SCREENS.indexOf(question) - 1];
}

/** The tool bar links to the parts of the start and results screens. Question screens show only the tool's name. */
const TOOL_BAR_LINKS: Partial<Record<Screen, { href: string; label: string }[]>> = {
  start: [{ href: '#before-you-start', label: 'Before you start' }, { href: '#sample-family', label: 'The sample family' }, { href: '#tool-about-title', label: 'How it works' }],
  results: [{ href: '#screener-result', label: 'Result' }, { href: '#snap-check', label: 'SNAP check' }, { href: '#next-steps', label: 'What happens next' }, { href: '#tool-about-title', label: 'How it works' }],
};

export default function TaxCreditsAndBenefitsScreening() {
  const sample = SAMPLE_HOUSEHOLD as Household;
  const idBase = useId();
  const fieldIds: Record<FieldKey, string> = {
    children: `${idBase}-children`,
    filingStatus: `${idBase}-filing`,
    wagesCents: `${idBase}-wages`,
    withheldCents: `${idBase}-withheld`,
    rentCents: `${idBase}-rent`,
    childCareCents: `${idBase}-child-care`,
  };
  const [answers, setAnswers] = useState<Answers>(BLANK);
  const [results, setResults] = useState<Household | null>(null);
  const [place, setPlace] = useState<Place>(readPlace);
  const [errors, setErrors] = useState<Errors>({});
  const [errorRound, setErrorRound] = useState(0);
  const [statusCleared, setStatusCleared] = useState(false);
  const [consent, setConsent] = useState<'yes' | 'no' | null>(null);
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
    moveFocus.current = focus;
  };

  // The browser's Back and Forward buttons move between screens.
  useEffect(() => {
    const onPop = () => { setPlace(readPlace()); setErrors({}); moveFocus.current = true; };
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

  // Each new screen starts at the top with focus on its heading, so a screen reader reads the question first.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [screen, place.change]);

  useEffect(() => {
    if (errorRound > 0) summaryRef.current?.focus();
  }, [errorRound]);

  // The browser tab names the screen, after the GOV.UK page title pattern.
  const hasErrors = Object.keys(errors).length > 0;
  useEffect(() => {
    baseTitle.current ??= document.title;
    const name = question?.title ?? (screen === 'results' ? 'Results' : null);
    document.title = name ? `${hasErrors ? 'Error: ' : ''}${name} – ${baseTitle.current}` : baseTitle.current;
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
    if (from === 'children') setStatusCleared(false);
    // Head of household needs a child, so a change to no children sends the visitor back to pick another status.
    if (from === 'children' && answers.children === 0 && answers.filingStatus === 'head_of_household') {
      setAnswers((current) => ({ ...current, filingStatus: null }));
      setStatusCleared(true);
      go({ screen: 'filing', change: place.change });
      return;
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
  const toolBarLinks = TOOL_BAR_LINKS[screen] ?? [];

  return (
    <div className="tool-page screener">
      <ToolBar name={TOOL_NAME} links={toolBarLinks} />
      {screen === 'start' ? (
        <header className="page-head">
          <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
          <h1>{TOOL_NAME}</h1>
          <p className="lede">
            Answer four questions to see what a family may get back at tax time, and whether to check for SNAP.
          </p>
          <ToolFacts
            facts={[
              { term: 'Rules', detail: `Federal tax year ${SAMPLE_FAMILY.taxYear}. SNAP for the 48 States and DC, ${SAMPLE_FAMILY.filedMonthName}.` },
              { term: 'Covers', detail: 'W-2 wages up to $100,000 and children under 17' },
              { term: 'Leaves out', detail: 'The child care credit, State taxes and State utility allowances' },
              { term: 'Your entries', detail: 'Stay in this browser' },
            ]}
          />
        </header>
      ) : (
        <header className="screener-head">
          <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
          <h1 className="screener-title">{TOOL_NAME}</h1>
        </header>
      )}

      <div id="screener">
        {screen === 'start' && (
          <StartScreen headingRef={headingRef} onStart={() => { go({ screen: 'children', change: false }); }} onSample={showSample} />
        )}

        {question && (
          <div className="screener-question-screen">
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
            <ErrorSummary errors={errors} fieldIds={fieldIds} summaryRef={summaryRef} />
            <form noValidate onSubmit={(event) => { continueFrom(event, question.id); }}>
              {question.id === 'children' && (
                <Radios<number>
                  title={question.title}
                  headingRef={headingRef}
                  hint={`Children who will be under 17 at the end of ${SAMPLE_FAMILY.taxYear}. This tool covers up to 5.`}
                  name="children"
                  options={CHILD_COUNTS.map((count) => ({ value: count, label: String(count) }))}
                  value={answers.children}
                  error={errors.children}
                  onChange={(children) => { setAnswers((current) => ({ ...current, children })); }}
                  testId="button-children"
                  inline
                  firstId={fieldIds.children}
                />
              )}
              {question.id === 'filing' && (
                <Radios<FilingStatus>
                  title={question.title}
                  headingRef={headingRef}
                  hint={statusCleared ? 'Head of household needs a child, and the answers now say no children. Pick another way to file.' : undefined}
                  name="filing-status"
                  options={FILING_STATUSES.map((entry) => ({
                    value: entry.id,
                    label: entry.label,
                    disabled: entry.needsChild && answers.children === 0,
                    hint: entry.needsChild && answers.children === 0 ? 'Needs at least one child.' : undefined,
                  }))}
                  value={answers.filingStatus}
                  error={errors.filingStatus}
                  onChange={(filingStatus) => { setAnswers((current) => ({ ...current, filingStatus })); }}
                  testId="button-filing-status"
                  firstId={fieldIds.filingStatus}
                />
              )}
              {(question.id === 'pay' || question.id === 'costs') && (
                <fieldset className="screener-fieldset">
                  <legend><h2 className="screener-question" ref={headingRef} tabIndex={-1}>{question.title}</h2></legend>
                  <p className="screener-hint">
                    {question.id === 'pay' ? 'Add up the W-2 forms from every job. Whole dollars.' : 'Whole dollars a month.'}
                  </p>
                  {(FIELDS_ON[question.id] as AmountKey[]).map((field) => (
                    <MoneyField key={field} id={fieldIds[field]} field={field} text={answers.texts[field]} error={errors[field]} onChange={(text) => { setText(field, text); }} />
                  ))}
                </fieldset>
              )}
              {question.id === 'check' && (
                <CheckAnswers
                  headingRef={headingRef}
                  answers={answers}
                  onChange={(target) => { go({ screen: target, change: true }); }}
                />
              )}
              <button type="submit" className="button screener-continue">{question.id === 'check' ? 'See the results' : 'Continue'}</button>
            </form>
          </div>
        )}

        {screen === 'results' && results && (
          <Results
            household={results}
            headingRef={headingRef}
            isSample={(['filingStatus', 'children', 'withheldCents', 'rentCents', 'childCareCents'] as const).every((key) => results[key] === sample[key])}
            consent={consent}
            onConsent={setConsent}
            onSample={showSample}
            onChangeAnswers={() => { go({ screen: 'check', change: false }); }}
            onStartAgain={startAgain}
          />
        )}
      </div>

      {(screen === 'start' || screen === 'results') && (
        <ToolAbout>
          <h3>Use it with clients</h3>
          <ul>
            <li>Have the W-2s and the monthly rent at hand. Box 1 is wages and Box 2 is tax withheld.</li>
            <li>The results ask before they use anything from the return for SNAP, the way a tax site must. Saying no changes nothing about the return.</li>
            <li>Every figure is an estimate. The IRS decides the refund and the SNAP agency decides SNAP.</li>
          </ul>
          <h3>Why I built it and how it is checked</h3>
          <p>
            At Campaign for Working Families I trained staff to prepare returns and enroll people in benefits in the
            same visit, and I built the consent steps. This tool walks that visit with the rules behind each figure.
          </p>
          <ul>
            <li>The return follows Rev. Proc. 2025-32 and the Form 1040 tables for tax year {SAMPLE_FAMILY.taxYear}. Each line links to its source under “See how each amount was worked out.”</li>
            <li>The SNAP screen runs the same calculation code as my SNAP quality control review platform, copied without changes.</li>
            <li>Tests check the page’s figures against answers worked by hand for 11 households.</li>
            <li>The family is fictional. Nothing you type is saved or sent.</li>
          </ul>
        </ToolAbout>
      )}
    </div>
  );
}

function SampleChoices({ current, onSample, labelId }: { current: number | null; onSample: (cents: number) => void; labelId: string }) {
  return (
    <div className="screener-samples" role="group" aria-labelledby={labelId}>
      {WAGE_CHOICES.map((choice) => (
        <button
          key={choice.cents}
          type="button"
          className={`button ${current === choice.cents ? '' : 'secondary'}`}
          aria-pressed={current === null ? undefined : current === choice.cents}
          onClick={() => { onSample(choice.cents); }}
          data-testid={`button-wages-${choice.cents}`}
        >
          {choice.label}
          <span className="screener-sample-note">{choice.note}</span>
        </button>
      ))}
    </div>
  );
}

function StartScreen({ headingRef, onStart, onSample }: { headingRef: RefObject<HTMLHeadingElement | null>; onStart: () => void; onSample: (cents: number) => void }) {
  return (
    <>
      <section className="screener-start" aria-labelledby="before-you-start">
        <h2 id="before-you-start" ref={headingRef} tabIndex={-1}>Before you start</h2>
        <p>Have these at hand:</p>
        <ul>
          <li>the W-2 forms for {SAMPLE_FAMILY.taxYear}, from every job</li>
          <li>the rent a month, with utilities included</li>
          <li>what child care costs a month, if they pay for it</li>
        </ul>
        <p>It takes about 3 minutes. Nothing you enter is saved or sent.</p>
        <button type="button" className="button screener-start-button" onClick={onStart}>
          Start
          <svg className="screener-start-arrow" aria-hidden="true" focusable="false" viewBox="0 0 33 40" width="17" height="19"><path fill="currentColor" d="M0 0h13l20 20-20 20H0l20-20z" /></svg>
        </button>
      </section>
      <section className="screener-start" aria-labelledby="sample-family">
        <h2 id="sample-family">Or see the sample family</h2>
        <p id="sample-family-text">
          A parent and two children, {SAMPLE_FAMILY.childAges}, who pay {money(SAMPLE_HOUSEHOLD.rentCents)} a month in
          rent. Pick their wages to go straight to the results.
        </p>
        <SampleChoices current={null} onSample={onSample} labelId="sample-family-text" />
      </section>
    </>
  );
}

function CheckAnswers({ headingRef, answers, onChange }: { headingRef: RefObject<HTMLHeadingElement | null>; answers: Answers; onChange: (screen: Question) => void }) {
  const status = FILING_STATUSES.find((entry) => entry.id === answers.filingStatus);
  const amount = (field: AmountKey) => money(readAmount(answers.texts[field], AMOUNT_FIELDS[field].maximumCents) ?? 0);
  const rows: { key: string; value: string; screen: Question }[] = [
    { key: 'Children under 17', value: String(answers.children ?? ''), screen: 'children' },
    { key: 'How they file', value: status?.label ?? '', screen: 'filing' },
    ...(['wagesCents', 'withheldCents', 'rentCents', 'childCareCents'] as AmountKey[]).map((field) => ({
      key: AMOUNT_FIELDS[field].summary,
      value: amount(field),
      screen: (field === 'wagesCents' || field === 'withheldCents' ? 'pay' : 'costs') as Question,
    })),
  ];
  return (
    <>
      <h2 className="screener-question" ref={headingRef} tabIndex={-1}>Check the answers</h2>
      <dl className="screener-summary">
        {rows.map((row) => (
          <div key={row.key}>
            <dt>{row.key}</dt>
            <dd>{row.value}</dd>
            <dd>
              <a
                href={addressOf({ screen: row.screen, change: true })}
                onClick={(event) => { event.preventDefault(); onChange(row.screen); }}
              >
                Change<span className="sr-only"> {row.key.toLowerCase()}</span>
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

type Consent = 'yes' | 'no' | null;

/** The SNAP line in the answer column: the estimate after a yes, or why there is none. */
function snapLine(consent: Consent, eligible: boolean, benefitCents: number) {
  if (consent === 'yes') return eligible ? money(benefitCents) : 'Over the limit';
  return 'Not checked';
}

function snapNextStep(consent: Consent, eligible: boolean) {
  if (consent !== 'yes') return 'They can apply for SNAP at any time with the SNAP agency where they live. The agency decides.';
  return eligible
    ? 'With their yes, the tax site refers them to the SNAP agency where they live. The agency decides.'
    : 'This screen does not refer them for SNAP. They can still apply with the SNAP agency where they live, and the agency decides.';
}

function Results({ household, headingRef, isSample, consent, onConsent, onSample, onChangeAnswers, onStartAgain }: {
  household: Household;
  headingRef: RefObject<HTMLHeadingElement | null>;
  isSample: boolean;
  consent: 'yes' | 'no' | null;
  onConsent: (answer: 'yes' | 'no') => void;
  onSample: (cents: number) => void;
  onChangeAnswers: () => void;
  onStartAgain: () => void;
}) {
  const tax = useMemo(() => taxReturn(household), [household]);
  const snap = useMemo(() => snapScreen(household), [household]);
  // The curve depends on who is in the household and what they pay, not on this year's wages.
  const shapeKey = JSON.stringify([household.filingStatus, household.children, household.rentCents, household.childCareCents]);
  const points = useMemo(() => {
    const [filingStatus, children, rentCents, childCareCents] = JSON.parse(shapeKey) as [FilingStatus, number, number, number];
    return payCurve({ filingStatus, children, rentCents, childCareCents, wagesCents: 0, withheldCents: 0 });
  }, [shapeKey]);
  const months = monthsFrom(SAMPLE_FAMILY.refundMonth, LINKS.refundNotCountedMonths);
  const status = FILING_STATUSES.find((entry) => entry.id === household.filingStatus);
  const lastWithSnap = points.filter((point) => point.snapYearCents > 0).at(-1);
  const owes = tax.refundCents < 0;
  const partsTotal = tax.eitcCents + tax.refundableChildCreditCents + tax.withheldCents;

  return (
    <div className="tool-workspace screener-results">
      <aside className="tool-answer screener-answer" aria-labelledby="screener-result">
        <h2 id="screener-result" ref={headingRef} tabIndex={-1}>
          {owes ? 'They may owe' : 'They may get back'}
          <span className="tool-answer-figure" aria-live="polite" data-testid="text-screen-refund">{money(Math.abs(tax.refundCents))}</span>
        </h2>
        <p className="tool-answer-who">
          {isSample ? 'The sample family: ' : ''}{status?.label}, {childrenText(household.children)}, {money(household.wagesCents)} in wages.
        </p>
        <dl className="tool-answer-lines">
          <div><dt>Earned Income Tax Credit</dt><dd>{money(tax.eitcCents)}</dd></div>
          <div><dt>Child Tax Credit as a refund</dt><dd>{money(tax.refundableChildCreditCents)}</dd></div>
          <div><dt>Tax withheld</dt><dd>{money(tax.withheldCents)}</dd></div>
          {tax.taxOwedCents > 0 && <div><dt>Income tax left</dt><dd>{money(tax.taxOwedCents)}</dd></div>}
          <div>
            <dt>SNAP a month</dt>
            <dd>{consent === null ? <a href="#snap-check">Not checked yet</a> : snapLine(consent, snap.eligible, snap.benefitCents)}</dd>
          </div>
        </dl>
        <p className="tool-answer-note">An estimate, not a tax return.</p>
      </aside>

      <div className="screener-results-body">
        {isSample && (
          <section aria-labelledby="sample-wages">
            <h2 id="sample-wages">The sample family at other wages</h2>
            <SampleChoices current={household.wagesCents} onSample={onSample} labelId="sample-wages" />
          </section>
        )}

        <section aria-labelledby="refund-parts">
          <h2 id="refund-parts">What the refund is made of</h2>
          <div className="screener-stack" aria-hidden="true">
            <div className="screener-stack-part screener-band-eitc" style={{ width: percentOf(tax.eitcCents, partsTotal) }} />
            <div className="screener-stack-part screener-band-ctc" style={{ width: percentOf(tax.refundableChildCreditCents, partsTotal) }} />
            <div className="screener-stack-part screener-band-withheld" style={{ width: percentOf(tax.withheldCents, partsTotal) }} />
          </div>
          <ul className="screener-key">
            <li><span className="screener-swatch screener-band-eitc" aria-hidden="true" />Earned Income Tax Credit: {money(tax.eitcCents)}</li>
            <li><span className="screener-swatch screener-band-ctc" aria-hidden="true" />Child Tax Credit paid as a refund: {money(tax.refundableChildCreditCents)}</li>
            <li><span className="screener-swatch screener-band-withheld" aria-hidden="true" />Tax withheld from pay: {money(tax.withheldCents)}</li>
          </ul>
          {tax.taxCents > 0 && (
            <p className="screener-note">
              {tax.childCreditUsedCents > 0 ? `The Child Tax Credit first covers ${money(tax.childCreditUsedCents)} of the ${money(tax.taxCents)} income tax. ` : ''}
              {tax.taxOwedCents > 0 ? `${money(tax.taxOwedCents)} of tax is left, and it comes out of the refund.` : 'No tax is left to pay.'}
            </p>
          )}
          <details className="tool-trace">
            <summary>See how each amount was worked out</summary>
            <LinesTable caption="Lines of the family’s federal return" lines={tax.lines} />
          </details>
        </section>

        <section aria-labelledby="pay-levels">
          <h2 id="pay-levels">What they get at each level of pay</h2>
          <p>
            The Earned Income Tax Credit rises with pay, levels off, then falls. Part of the Child Tax Credit is paid
            even when the family owes no tax. SNAP falls as pay rises and stops at the gross income limit.
          </p>
          <figure className="screener-figure">
            <PayChart points={points} wagesCents={household.wagesCents}>
              {`Tax credits and a year of SNAP from $0 to ${money(points.at(-1)?.wagesCents ?? 0)} of pay. ${lastWithSnap ? `SNAP stops after about ${money(lastWithSnap.wagesCents)}.` : 'No SNAP at any of these levels.'} At ${money(household.wagesCents)} the credits are ${money(tax.eitcCents + tax.refundableChildCreditCents)} and SNAP is ${money(snap.benefitCents)} a month.`}
            </PayChart>
            <figcaption>
              <ul className="screener-key">
                {BANDS.map((band) => <li key={band.key}><span className={`screener-swatch ${band.className}`} aria-hidden="true" />{band.label}</li>)}
              </ul>
              <p className="screener-note">
                The line marks {money(household.wagesCents)} in wages. Each point runs the same rules as the return above.
                {lastWithSnap ? ` SNAP stops after about ${money(lastWithSnap.wagesCents)} a year for ${peopleIn(snap.householdSize)}.` : ''}
              </p>
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="refund-and-benefits">
          <h2 id="refund-and-benefits">Your refund does not count against benefits</h2>
          <p>
            Federal law bars any federal or federally funded program from counting a tax refund as income, or as
            savings for 12 months.
          </p>
          {owes ? (
            <p>This household owes {money(Math.abs(tax.refundCents))}, so no refund arrives.</p>
          ) : (
            <>
              <p id="months-caption" className="screener-strong">
                The {money(tax.refundCents)} refund arrives in {months[0]}. It is not counted through {months.at(-1)}.
              </p>
              <ol className="screener-months" aria-labelledby="months-caption">
                {months.map((month) => <li key={month}>{month}</li>)}
              </ol>
            </>
          )}
          <p className="screener-source">Source: <SourceLink source={LINKS.refundNotCounted} />.</p>
        </section>

        <section aria-labelledby="snap-check">
          <h2 id="snap-check">Check for SNAP</h2>
          <p>
            A tax site asks before it uses anything from the return for a benefits screen. Saying no never changes or
            delays their tax help.
          </p>
          <p className="screener-strong" id="consent-question">May we use your pay and household from this return to check for SNAP?</p>
          <div className="screener-consent-buttons" role="group" aria-labelledby="consent-question">
            <button type="button" className={`button ${consent === 'yes' ? '' : 'secondary'}`} aria-pressed={consent === 'yes'} onClick={() => { onConsent('yes'); }} data-testid="button-consent-yes">
              Yes, check for SNAP
            </button>
            <button type="button" className={`button ${consent === 'no' ? '' : 'secondary'}`} aria-pressed={consent === 'no'} onClick={() => { onConsent('no'); }} data-testid="button-consent-no">
              No, thanks
            </button>
          </div>
          <p className="screener-source">Source: <SourceLink source={LINKS.consentToShare} />.</p>
          <div aria-live="polite">
            {consent === 'no' && <p className="screener-strong">No screen is run. The return is filed the same way, on the same day.</p>}
            {consent === 'yes' && (
              <div className="screener-snap">
                <p className="screener-strong">
                  Estimated SNAP a month for {peopleIn(snap.householdSize)}, on {money(snap.monthlyPayCents)} of monthly pay
                </p>
                {snap.eligible ? (
                  <>
                    <div className="screener-bar">
                      <div className="screener-bar-label">Estimate</div>
                      <div className="screener-bar-track" aria-hidden="true">
                        <div className="screener-bar-fill" style={{ width: percentOf(snap.benefitCents, snap.maximumBenefitCents) }} />
                      </div>
                      <div className="screener-bar-value" data-testid="text-snap-estimate">{money(snap.benefitCents)}</div>
                    </div>
                    <p className="screener-note">The bar runs up to the {money(snap.maximumBenefitCents)} maximum for {peopleIn(snap.householdSize)}.</p>
                  </>
                ) : (
                  <p data-testid="text-snap-estimate">
                    {snap.grossFail
                      ? `${money(snap.monthlyPayCents)} a month is over the ${money(snap.grossLimitCents)} gross income limit for ${peopleIn(snap.householdSize)}, so the screen does not refer the family for SNAP.`
                      : `Net income is over the ${money(snap.netLimitCents)} limit for ${peopleIn(snap.householdSize)}, so the screen does not refer the family for SNAP.`}
                  </p>
                )}
                <details className="tool-trace">
                  <summary>See the SNAP worksheet, line by line</summary>
                  <LinesTable caption="Lines of the SNAP screen" lines={snap.lines} />
                </details>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="next-steps">
          <h2 id="next-steps">What happens next</h2>
          <ul className="screener-next">
            <li>
              They can file for free at a tax site run by IRS-certified volunteers. See the IRS page{' '}
              <a href={FREE_TAX_HELP.url}>{FREE_TAX_HELP.label}</a>.
            </li>
            <li>The IRS decides the refund when it processes the return. This estimate expects it in {months[0]}.</li>
            <li>{snapNextStep(consent, snap.eligible)}</li>
          </ul>
          <div className="screener-actions">
            <button type="button" className="button secondary" onClick={onChangeAnswers}>Change answers</button>
            <button type="button" className="screener-link-button" onClick={onStartAgain}>Start again</button>
          </div>
        </section>
      </div>
    </div>
  );
}
