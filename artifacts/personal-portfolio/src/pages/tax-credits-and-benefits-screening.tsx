import '@/styles/uswds-tools.scss';
import './tax-credits-and-benefits-screening.css';
import { Suspense, lazy, useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { FilingSeasonFacts, RefundRuleStatus } from '@/components/refund-rule-status';
import { ToolAbout, ToolBar, ToolFacts, money, ToolWalkthrough } from '@/components/tool-parts';
import { META } from '@/data/site';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY, SAMPLE_HOUSEHOLD } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import type { AlaskaArea, AlaskaUtilityRegion, FilingStatus, Household, NewYorkArea, UtilityKind } from '@/tools/tax-credits-and-benefits-screening/run-screening.js';
import { ALASKA, NEW_YORK, alaskaAreaWords, alaskaUtilityRegionWords, isUtilityKind, newYorkAreaWords, utilityKindWords } from '@/tools/tax-credits-and-benefits-screening/snap-answers.js';
import {
  BLANK_HOUSEHOLD, HouseholdScreen, MEDICAL_QUESTION_WORDS, INCOME_QUESTION_WORDS, asksPregnancy, SAMPLE_HOUSEHOLD_ANSWERS, SITE_QUESTION_WORDS, VolunteerPanel, evaluationFrom, householdInput, householdProblems,
  countyName, householdSummary, inTaxpayerWords, jurisdictionName, relationshipName, restoredHousehold, type HouseholdAnswers,
} from './tax-credits-and-benefits-screening-household';
import {
  BLANK_CONSENTS, ConsentSources, ConsentsScreen, SAMPLE_PARTIES, SAMPLE_PIN, USES, agencyFor, consentProblems, longDate, namesMissing, referralInEffect, restoredConsents,
  referralCovers, sampleConsents, signConsents, todayIso, useInEffect, type Consents, type ReferralField,
} from './tax-credits-and-benefits-screening-consents';
import { QualifiedAlienWords, StatusQuestion, statusAnswerWords } from './tax-credits-and-benefits-screening-status-question';
import { LIMITS } from './tax-credits-and-benefits-screening-questions.js';
import { asksStatus } from '@/tools/tax-credits-and-benefits-screening/household.js';
import { RULES_LOADED } from '@/tools/benefit-and-tax-rules/rule-files.js';

// The results screen carries the tax return, the shared SNAP rules, the copied SNAP rules engine that checks them and the pay chart. It loads in the
// background once the start screen is up, so the questions open fast and the answer is ready when they end.
const loadResults = () => import('./tax-credits-and-benefits-screening-results');
const Results = lazy(loadResults);
// The SNAP questions read the shared SNAP rules: who counts as elderly, the farmworker test's figures and whether the
// jurisdiction's utility allowance is known. They load in the background with the results screen.
const loadSnapQuestions = () => import('./tax-credits-and-benefits-screening-snap-questions');
const SnapIncomeQuestions = lazy(async () => ({ default: (await loadSnapQuestions()).SnapIncomeQuestions }));
const SnapCostQuestions = lazy(async () => ({ default: (await loadSnapQuestions()).SnapCostQuestions }));

/** The tool's name, kept once in the site's page list. */
const TOOL_NAME = META.taxCreditsAndBenefitsScreening.title;
const CENTS_PER_DOLLAR = 100;
const MAXIMUM_WAGES_CENTS = LIMITS.maximumWagesCents;
const TAX_YEAR = SAMPLE_FAMILY.taxYear;

/** What each filing status is called on the return. */
const FILING_NAMES: Record<FilingStatus, string> = {
  single: 'Single',
  head_of_household: 'Head of household',
  married_filing_jointly: 'Married filing jointly',
};

// The screens of one site visit, in the order of Form 13614-C: the household, the filing status a
// certified volunteer settles, income, expenses, the two consents and the quality review. The screen is kept in the
// address (?step=income), so the browser's Back button walks back through the visit.
type Question = 'household' | 'filing' | 'income' | 'expenses' | 'consents' | 'review';
type Screen = 'start' | Question | 'results';
const QUESTIONS: { id: Question; label: string; title: string }[] = [
  { id: 'household', label: 'Household', title: 'The taxpayer and the household' },
  { id: 'filing', label: 'Filing status', title: `Filing status for the ${TAX_YEAR} return` },
  { id: 'income', label: 'Income', title: `Income in ${TAX_YEAR}` },
  { id: 'expenses', label: 'Expenses', title: 'Expenses, cash and bank accounts' },
  { id: 'consents', label: 'Consents', title: 'Consents for the benefits checks' },
  { id: 'review', label: 'Quality review', title: 'Quality review' },
];
const SCREENS: Screen[] = ['start', ...QUESTIONS.map((question) => question.id), 'results'];
/** Step names an earlier version kept in the address, so an old link still opens its screen. */
const FORMER_STEPS: Record<string, Screen> = { pay: 'income', costs: 'expenses', check: 'review' };

export type AmountKey = 'wagesCents' | 'withheldCents' | 'rentCents' | 'childCareCents' | 'medicalCents' | 'utilityCostsCents' | 'liquidResourcesCents';
export type Errors = Partial<Record<string, string>>;
type Texts = Record<AmountKey, string>;
/**
 * otherIncome, disabilityBenefits and destituteFarmworker: the income step's yes or no answers, or null before they are
 * answered. utilityKind: the utilities the household pays apart from rent. newYorkArea: where in New York it lives, which New
 * York's utility allowance and TANF limit read. alaskaArea and alaskaUtilityRegion: where in Alaska, which Alaska's SNAP
 * amounts and utility allowance read. Each is null before it is answered.
 */
export interface Answers {
  household: HouseholdAnswers;
  filingStatus: FilingStatus | null;
  texts: Texts;
  otherIncome: boolean | null;
  disabilityBenefits: boolean | null;
  destituteFarmworker: boolean | null;
  utilityKind: UtilityKind | null;
  newYorkArea: NewYorkArea | null;
  alaskaArea: AlaskaArea | null;
  alaskaUtilityRegion: AlaskaUtilityRegion | null;
  consents: Consents;
}

/** The typed amounts. A blank optional amount counts as $0, so "none" needs no typing. */
const AMOUNT_FIELDS: Record<AmountKey, { label: string; summary: string; hint: string; maximumCents: number; optional: boolean; testId: string; siteQuestion?: boolean | string }> = {
  wagesCents: { label: 'Wages', summary: 'Wages from jobs', hint: 'Box 1 of Form W-2. Add up every W-2.', maximumCents: MAXIMUM_WAGES_CENTS, optional: false, testId: 'input-wages' },
  withheldCents: { label: 'Federal income tax withheld', summary: 'Federal income tax withheld', hint: 'Box 2 of Form W-2. Leave blank if none.', maximumCents: MAXIMUM_WAGES_CENTS, optional: true, testId: 'input-withheld' },
  childCareCents: { label: 'Child care', summary: 'Child care a month', hint: 'Care that lets the taxpayer work, a month. Leave blank if none.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, optional: true, testId: 'input-child-care' },
  rentCents: { label: 'Rent or mortgage', summary: 'Rent or mortgage a month', hint: 'Rent or the mortgage payment, a month, without utilities billed apart from it.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, optional: false, testId: 'input-rent', siteQuestion: true },
  medicalCents: { label: 'Medical costs', summary: 'Medical costs a month', hint: 'What the household pays itself a month for the care of these members: doctor and dentist bills, prescriptions, health insurance premiums and trips to care. Leave blank if none.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, optional: true, testId: 'input-medical', siteQuestion: MEDICAL_QUESTION_WORDS },
  utilityCostsCents: { label: 'Utilities the household pays', summary: 'Utilities a month', hint: 'What the household pays a month for these utilities. Leave blank if none.', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, optional: true, testId: 'input-utility-costs', siteQuestion: true },
  liquidResourcesCents: { label: 'Cash and bank accounts', summary: 'Cash and bank accounts', hint: 'Cash on hand plus money in checking and savings accounts today, for everyone in the household. Enter 0 if none.', maximumCents: MAXIMUM_WAGES_CENTS, optional: false, testId: 'input-cash-and-bank', siteQuestion: true },
};
const FIELDS_ON: Partial<Record<Question, AmountKey[]>> = {
  income: ['wagesCents', 'withheldCents'],
  expenses: ['childCareCents', 'rentCents', 'medicalCents', 'utilityCostsCents', 'liquidResourcesCents'],
};
const BLANK_TEXTS: Texts = { wagesCents: '', withheldCents: '', rentCents: '', childCareCents: '', medicalCents: '', utilityCostsCents: '', liquidResourcesCents: '' };
const BLANK: Answers = {
  household: BLANK_HOUSEHOLD, filingStatus: null, texts: BLANK_TEXTS, otherIncome: null, disabilityBenefits: null, destituteFarmworker: null,
  utilityKind: null, newYorkArea: null, alaskaArea: null, alaskaUtilityRegion: null, consents: BLANK_CONSENTS,
};

const answersFor = (household: Household, consents: Consents): Answers => ({
  household: SAMPLE_HOUSEHOLD_ANSWERS,
  filingStatus: household.filingStatus,
  texts: {
    wagesCents: String(household.wagesCents / CENTS_PER_DOLLAR),
    withheldCents: String(household.withheldCents / CENTS_PER_DOLLAR),
    rentCents: String(household.rentCents / CENTS_PER_DOLLAR),
    childCareCents: String(household.childCareCents / CENTS_PER_DOLLAR),
    medicalCents: household.medicalCents ? String(household.medicalCents / CENTS_PER_DOLLAR) : '',
    utilityCostsCents: household.utilityCostsCents ? String(household.utilityCostsCents / CENTS_PER_DOLLAR) : '',
    liquidResourcesCents: String((household.liquidResourcesCents ?? 0) / CENTS_PER_DOLLAR),
  },
  otherIncome: household.otherIncome === true,
  disabilityBenefits: household.disabilityBenefits === true,
  destituteFarmworker: household.destituteFarmworker === true,
  utilityKind: household.utilityKind ?? 'none',
  newYorkArea: household.newYorkArea ?? null,
  alaskaArea: household.alaskaArea ?? null,
  alaskaUtilityRegion: household.alaskaUtilityRegion ?? null,
  consents,
});

// Dollar signs, commas and spaces a visitor may type: "$1,200" becomes "1200"; letters such as "abc" stay.
// Try it: https://regex101.com/?regex=%5B%24%2C%5Cs%5D&flags=g&testString=%241%2C200
const AMOUNT_DECORATION = /[$,\s]/g;
// The dollars of an amount: one to seven digits and nothing else. "38500" matches; "-5" and "abc" do not.
// Try it: https://regex101.com/?regex=%5E%5Cd%7B1%2C7%7D%24&flags=gm&testString=38500%0A-5%0Aabc
const DOLLAR_DIGITS = /^\d{1,7}$/;
// The cents after the point: one or two digits. "75" and "5" match; "755" does not.
// Try it: https://regex101.com/?regex=%5E%5Cd%7B1%2C2%7D%24&flags=gm&testString=75%0A5%0A755
const CENT_DIGITS = /^\d{1,2}$/;
/** The IRS rounds to whole dollars on the return: under 50 cents is dropped, 50 cents or more goes up a dollar (Form 1040 instructions). */
const HALF_DOLLAR_CENTS = 50;

/** An amount from $0 to the maximum, rounded to whole dollars as the return rounds it, as cents, or null. A blank optional field reads as $0. */
export function readAmount(field: AmountKey, text: string) {
  const { maximumCents, optional } = AMOUNT_FIELDS[field];
  const digits = text.replace(AMOUNT_DECORATION, '');
  if (digits === '' && optional) return 0;
  // Dollars and cents, such as "38500.75": split at the point rather than one longer pattern, so each part is a plain digit check.
  const [whole, fraction = '', ...rest] = digits.split('.');
  if (rest.length > 0 || !DOLLAR_DIGITS.test(whole) || (digits.includes('.') && !CENT_DIGITS.test(fraction))) return null;
  const extraCents = Number(fraction.padEnd(2, '0'));
  const cents = (Number(whole) + (extraCents >= HALF_DOLLAR_CENTS ? 1 : 0)) * CENTS_PER_DOLLAR;
  return cents <= maximumCents ? cents : null;
}

/** Whether the intake names where the household lives, which a referral needs. */
const canRefer = (answers: Answers) => jurisdictionName(answers.household.jurisdiction) !== null;
/** What a consent to disclose signed now would cover: the agency and the kinds of information in the referral. */
const coversOf = (answers: Answers) => referralCovers(jurisdictionName(answers.household.jurisdiction), referralFieldsFrom(answers));

/** Whether the return can have the Earned Income Tax Credit or the Child Tax Credit, so Schedule 3-A's status question matters. */
function statusAsked(answers: Answers) {
  const evaluation = evaluationFrom(answers.household);
  return evaluation !== null && asksStatus(evaluation);
}

/** The problems on one question screen, each with the message the screen shows. */
function problemsOn(question: Question, answers: Answers): Errors {
  const errors: Errors = {};
  if (question === 'household') Object.assign(errors, householdProblems(answers.household));
  if (question === 'filing') {
    const open = evaluationFrom(answers.household)?.filingStatuses.find((entry) => entry.id === answers.filingStatus);
    if (answers.filingStatus === null || !open?.allowed) errors.filingStatus = 'Select the filing status that fits.';
    if (statusAsked(answers) && answers.household.statusAtFiling === null) errors.statusAtFiling = 'Select yes, no or not sure for the citizenship and status question.';
  }
  if (question === 'consents') Object.assign(errors, consentProblems(answers.consents, canRefer(answers)));
  (FIELDS_ON[question] ?? [])
    .filter((field) => readAmount(field, answers.texts[field]) === null)
    .forEach((field) => { errors[field] = `Enter an amount from $0 to ${money(AMOUNT_FIELDS[field].maximumCents)}, in dollars and cents, such as 1200.50.`; });
  if (question === 'income' && answers.otherIncome === null) errors.otherIncome = 'Select whether anyone in the household had income other than wages.';
  if (question === 'income' && answers.disabilityBenefits === null) errors.disabilityBenefits = 'Select whether anyone in the household gets disability benefits.';
  if (question === 'income' && answers.destituteFarmworker === null) errors.destituteFarmworker = 'Select whether the household is a destitute migrant or seasonal farmworker household.';
  if (question === 'expenses' && answers.household.jurisdiction === NEW_YORK && answers.newYorkArea === null) errors.newYorkArea = 'Select where in New York the household lives.';
  if (question === 'expenses' && answers.household.jurisdiction === ALASKA && answers.alaskaArea === null) errors.alaskaArea = 'Select the SNAP area of Alaska the household lives in.';
  if (question === 'expenses' && answers.utilityKind === null) errors.utilityKind = 'Select the utilities the household pays apart from rent or mortgage.';
  if (question === 'expenses' && answers.household.jurisdiction === ALASKA && answers.utilityKind !== null && answers.utilityKind !== 'none' && answers.alaskaUtilityRegion === null) {
    errors.alaskaUtilityRegion = 'Select the utility region of Alaska the household lives in.';
  }
  if (question === 'income' && !errors.wagesCents && !errors.withheldCents) {
    if ((readAmount('withheldCents', answers.texts.withheldCents) ?? 0) > (readAmount('wagesCents', answers.texts.wagesCents) ?? 0)) {
      errors.withheldCents = 'Tax withheld cannot be more than the wages.';
    }
  }
  return errors;
}

/** The first screen still unanswered, or null when every answer reads. */
const firstGap = (answers: Answers) => QUESTIONS.find(({ id }) => id !== 'review' && Object.keys(problemsOn(id, answers)).length > 0)?.id ?? null;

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
    // Null when the return can have neither credit the question is about.
    statusAtFiling: householdInput(answers.household)?.statusAtFiling ?? null,
    wagesCents: amount('wagesCents'),
    withheldCents: amount('withheldCents'),
    rentCents: amount('rentCents'),
    childCareCents: amount('childCareCents'),
    otherIncome: answers.otherIncome === true,
    jurisdiction: answers.household.jurisdiction ?? '',
    disabilityBenefits: answers.disabilityBenefits === true,
    destituteFarmworker: answers.destituteFarmworker === true,
    medicalCents: amount('medicalCents'),
    utilityKind: answers.utilityKind ?? 'none',
    // Where in New York or Alaska matters only there; another jurisdiction keeps none.
    newYorkArea: answers.household.jurisdiction === NEW_YORK ? answers.newYorkArea : null,
    alaskaArea: answers.household.jurisdiction === ALASKA ? answers.alaskaArea : null,
    alaskaUtilityRegion: answers.household.jurisdiction === ALASKA && answers.utilityKind !== 'none' ? answers.alaskaUtilityRegion : null,
    utilityCostsCents: amount('utilityCostsCents'),
    liquidResourcesCents: amount('liquidResourcesCents'),
  };
}

/**
 * The fields a referral would carry, with what the intake says for each. Only what SNAP, Medicaid and CHIP need goes:
 * no identification numbers, no refund and no benefits estimate.
 */
function referralFieldsFrom(answers: Answers): ReferralField[] {
  const { household } = answers;
  const pregnant = (yes: boolean | undefined) => (yes ? ', pregnant' : '');
  const amount = (field: AmountKey) => money(readAmount(field, answers.texts[field]) ?? 0);
  return [
    { field: 'Taxpayer name', value: answers.consents.parties.taxpayer.trim() || 'Not filled in yet' },
    { field: 'State where the household lives', value: jurisdictionName(household.jurisdiction) ?? '' },
    ...(countyName(household) ? [{ field: 'County', value: countyName(household) ?? '' }] : []),
    { field: 'Taxpayer', value: `Age ${household.filerAge}${pregnant(household.filerPregnant)}` },
    ...(household.maritalStatus === 'married' ? [{ field: 'Spouse', value: `Age ${household.spouseAge}${pregnant(household.spousePregnant)}` }] : []),
    ...household.people.map((person, index) => ({
      field: `Person ${index + 1}`,
      value: `${relationshipName(person.relationship)}, age ${person.age}, ${person.monthsInHome} months in the home${pregnant(asksPregnancy(person) && person.pregnant)}${person.buysFoodTogether === false ? ', buys food apart' : ''}`,
    })),
    { field: 'Filing status', value: answers.filingStatus ? FILING_NAMES[answers.filingStatus] : '' },
    { field: `W-2 wages for ${TAX_YEAR}`, value: amount('wagesCents') },
    { field: 'Child care a month', value: amount('childCareCents') },
    { field: 'Rent or mortgage a month', value: amount('rentCents') },
    { field: 'Utilities paid apart from rent', value: utilityKindWords(answers.utilityKind) },
    { field: 'Gets disability benefits', value: OTHER_INCOME_WORDS[String(answers.disabilityBenefits)] },
    ...(readAmount('medicalCents', answers.texts.medicalCents) ? [{ field: 'Medical costs a month', value: amount('medicalCents') }] : []),
  ];
}

/** The screen the answers allow: a screen is shown only once the screens before it are answered. */
function allowed(screen: Screen, answers: Answers, results: Household | null): Screen {
  if (screen === 'start') return 'start';
  if (screen === 'results') return results ? 'results' : allowed('review', answers, null);
  const gap = firstGap(answers);
  if (gap === null) return screen;
  const order = QUESTIONS.findIndex((question) => question.id === screen);
  const gapOrder = QUESTIONS.findIndex((question) => question.id === gap);
  return order <= gapOrder ? screen : gap;
}

interface Place { screen: Screen; change: boolean }
function readPlace(): Place {
  const params = new URLSearchParams(window.location.search);
  const step = params.get('step') ?? '';
  const screen = FORMER_STEPS[step] ?? (SCREENS.includes(step as Screen) ? (step as Screen) : 'start');
  return { screen, change: params.get('change') === '1' };
}
function addressOf({ screen, change }: Place) {
  if (screen === 'start') return window.location.pathname;
  return `${window.location.pathname}?step=${screen}${change ? '&change=1' : ''}`;
}

const SAVED_KEY = 'tax-credits-and-benefits-screening';
interface Saved { answers: Answers; results: Household | null }

/**
 * The answers kept in this browser tab, or null when there are none or the browser blocks storage. A save from an
 * earlier version, before the consents screen, opens with blank consents: its old yes or no was never signed.
 */
function saved(): Saved | null {
  try {
    const text = window.sessionStorage.getItem(SAVED_KEY);
    if (!text) return null;
    const raw = JSON.parse(text) as { answers?: Partial<Answers>; results?: Household | null } | null;
    const answers = raw?.answers ?? {};
    return {
      answers: {
        household: restoredHousehold(answers.household),
        filingStatus: answers.filingStatus ?? null,
        texts: { ...BLANK.texts, ...answers.texts },
        otherIncome: typeof answers.otherIncome === 'boolean' ? answers.otherIncome : null,
        disabilityBenefits: typeof answers.disabilityBenefits === 'boolean' ? answers.disabilityBenefits : null,
        destituteFarmworker: typeof answers.destituteFarmworker === 'boolean' ? answers.destituteFarmworker : null,
        utilityKind: isUtilityKind(answers.utilityKind) ? answers.utilityKind : null,
        newYorkArea: answers.newYorkArea ?? null,
        alaskaArea: answers.alaskaArea ?? null,
        alaskaUtilityRegion: answers.alaskaUtilityRegion ?? null,
        consents: restoredConsents(answers.consents),
      },
      // Results saved before the intake asked about other income, the SNAP questions, the status question or where in Alaska, or for another place, are worked out again once those are answered.
      results: typeof raw?.results?.otherIncome === 'boolean' && raw.results.liquidResourcesCents !== undefined && raw.results.statusAtFiling !== undefined
        && raw.results.jurisdiction === (answers.household?.jurisdiction ?? '') && !(raw.results.jurisdiction === ALASKA && !raw.results.alaskaArea) ? raw.results : null,
    };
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

function clearSaved() {
  try {
    window.sessionStorage.removeItem(SAVED_KEY);
  } catch {
    // Storage is blocked: nothing was saved.
  }
}

/**
 * A "Why?" tip: a short link-styled summary beside the thing it explains, closed until the visitor opens it. The panel
 * carries the hidden attribute while closed, so a screen reader's reading order never reaches its tables before the
 * visitor opens it.
 */
export function Tip({ summary, children, onOpen, testId }: { summary: string; children: ReactNode; onOpen?: () => void; testId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="screener-tip" data-testid={testId} onToggle={(event) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) onOpen?.(); }}>
      <summary>{summary}</summary>
      <div className="screener-tip-panel" hidden={!open}>{children}</div>
    </details>
  );
}

const STEP_STATES = ['done', 'current', 'next'];

/** Progress through the visit, after the USWDS step indicator: "Step 2 of 6" over one thin segmented bar. */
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

export function FieldError({ id, message }: { id: string; message?: string }) {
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
                  onChange={() => { onChange(option.value); }}
                  data-testid={`${testId}-${option.value}`}
                />
                <label className="usa-radio__label" htmlFor={optionId}>
                  {option.label}
                  {option.hint && <span className="usa-checkbox__label-description screener-radio-hint">{option.hint}</span>}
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

/** A dollar amount the volunteer types. The field keeps whatever was typed, so an error shows next to it. A question
 * the site adds for the benefits checks carries its tag. */
export function MoneyField({ id, field, text, error, onChange }: { id: string; field: AmountKey; text: string; error?: string; onChange: (text: string) => void }) {
  const { label, hint, testId, siteQuestion } = AMOUNT_FIELDS[field];
  return (
    <div className={`screener-field${error ? ' screener-group-error' : ''}`}>
      <label className="usa-label screener-label" htmlFor={id}>{label}</label>
      <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}{siteQuestion ? ` ${typeof siteQuestion === 'string' ? siteQuestion : SITE_QUESTION_WORDS}` : ''}</p>
      <FieldError id={`${id}-error`} message={error} />
      <div className="screener-money">
        <span aria-hidden="true">$</span>
        <input
          className="usa-input"
          id={id}
          inputMode="decimal"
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

/** The quality review's words for a yes or no answer, by its value. */
const OTHER_INCOME_WORDS: Record<string, string> = { true: 'Yes, someone in the household', false: 'No', null: '' };
const YES_NO_WORDS: Record<string, string> = { true: 'Yes', false: 'No', null: '' };

/**
 * A yes or no question the site adds to the intake, such as the other income question. The intake asks only
 * whether there is any: the screen does not add other income up, and each result says where it leaves the answer unknown.
 */
export function YesNoQuestion({ id, legend, hint, value, error, onChange, testId, formWords = SITE_QUESTION_WORDS }: {
  id: string; legend: string; hint: ReactNode; value: boolean | null; error?: string; onChange: (value: boolean) => void; testId: string;
  /** What Form 13614-C asks of this question, when it asks a narrower form of it. */
  formWords?: string;
}) {
  const described = [`${id}-hint`, error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <div className={`screener-field screener-other-income${error ? ' screener-group-error' : ''}`}>
      <fieldset className="usa-fieldset" aria-describedby={described}>
        <legend className="usa-legend screener-label">{legend}</legend>
        <p id={`${id}-hint`} className="usa-hint screener-hint">{hint} {formWords}</p>
        <FieldError id={`${id}-error`} message={error} />
        <div className="screener-radios">
          {([true, false] as const).map((option) => {
            const optionId = option ? id : `${id}-no`;
            return (
              <div className="usa-radio screener-radio" key={String(option)}>
                <input
                  className="usa-radio__input usa-radio__input--tile" type="radio" id={optionId} name={testId}
                  checked={value === option} onChange={() => { onChange(option); }} data-testid={`button-${testId}-${option ? 'yes' : 'no'}`}
                />
                <label className="usa-radio__label" htmlFor={optionId}>{option ? 'Yes' : 'No'}</label>
              </div>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/** The tip beside each money question. */
const MONEY_TIPS: Partial<Record<Question, { summary: string; body: ReactNode }>> = {
  income: {
    summary: 'Where on the W-2?',
    body: (
      <>
        <p>
          Each employer sends a Form W-2 by the end of January. Box 1 is wages and box 2 is federal income tax withheld.
          Add up every W-2. This screen covers wages up to $100,000.
        </p>
        <p>
          Page 2 of Form 13614-C lists other kinds of income, such as unemployment, Social Security and self-employment.
          This site also asks about anyone else in the household and about child support, which the benefits checks count.
          The screen does not add that income up: where it could change an answer, the results say they cannot tell.
        </p>
      </>
    ),
  },
  expenses: {
    summary: 'Why ask about rent, utilities and bank accounts?',
    body: (
      <>
        <p>
          Form 13614-C asks about child care but not rent. This site adds rent, utilities, medical costs, and cash and
          bank accounts for the benefits checks, as a partner site may add questions without changing the form. They change
          the SNAP answers, and TANF where its limit counts rent, heat or child care. They never change the return. Cash and bank accounts tell whether the household may get SNAP within
          days of applying, and whether it is under the asset limit where its SNAP agency has one.
        </p>
        <p>
          SNAP deducts shelter costs over half of the household's income. Most agencies count utilities with a standard
          allowance, set each October, in place of the bills, and the kind of utilities a household pays picks the
          allowance. Medical costs count only for a member who is elderly or gets disability benefits.
        </p>
        <p>
          Sources: <a href="https://www.irs.gov/pub/irs-pdf/p5838.pdf" target="_blank" rel="noreferrer">Publication 5838<span className="sr-only"> (opens in a new tab)</span></a>;{' '}
          <a href="https://www.ecfr.gov/current/title-7/section-273.9#p-273.9(d)(6)(iii)" target="_blank" rel="noreferrer">7 CFR 273.9(d)(6)(iii)<span className="sr-only"> (opens in a new tab)</span></a>;{' '}
          <a href="https://www.ecfr.gov/current/title-7/section-273.2#p-273.2(i)(1)" target="_blank" rel="noreferrer">7 CFR 273.2(i)(1)<span className="sr-only"> (opens in a new tab)</span></a>.
        </p>
      </>
    ),
  },
};

/** The Back link: to the screen before, or back to the quality review when the volunteer came to change an answer. */
function backFrom(question: Question, change: boolean): Screen {
  if (change && question !== 'review') return 'review';
  return SCREENS[SCREENS.indexOf(question) - 1];
}

export default function TaxCreditsAndBenefitsScreening() {
  const sample = SAMPLE_HOUSEHOLD as Household;
  const idBase = useId();
  const fieldId = (key: string) => `${idBase}-${key}`;
  const [restored] = useState(saved);
  const [answers, setAnswers] = useState<Answers>(restored?.answers ?? BLANK);
  const [results, setResults] = useState<Household | null>(restored?.results ?? null);
  const [place, setPlace] = useState<Place>(readPlace);
  const [errors, setErrors] = useState<Errors>({});
  const [errorRound, setErrorRound] = useState(0);
  const [statusCleared, setStatusCleared] = useState(false);
  const [today] = useState(todayIso);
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
  useEffect(() => {
    if (answers === BLANK && results === null) clearSaved();
    else save({ answers, results });
  }, [answers, results]);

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
    const prefetch = () => { idle(() => { void loadResults(); void loadSnapQuestions(); }); };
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

  // An address for a screen not yet reached, such as a reloaded question, shows the first open screen instead. An
  // old step name in the address is rewritten to its new one.
  useEffect(() => {
    const step = new URLSearchParams(window.location.search).get('step');
    if (screen !== place.screen || (step !== null && step in FORMER_STEPS)) {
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

  // Results worked from the old answers are cleared, so the browser's Back button cannot show one place's figures beside another's.
  const changeAnswers = useCallback((change: (current: Answers) => Answers) => {
    setResults(null);
    setAnswers(change);
  }, []);
  const setText = (field: AmountKey, text: string) => { changeAnswers((current) => ({ ...current, texts: { ...current.texts, [field]: text } })); };

  const continueFrom = (event: FormEvent, from: Question) => {
    event.preventDefault();
    const problems = problemsOn(from, answers);
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      setErrorRound((round) => round + 1);
      return;
    }
    if (from === 'household') setStatusCleared(false);
    // A change to the household can close the filing status chosen, so the volunteer picks again.
    if (from === 'household' && answers.filingStatus !== null) {
      const open = evaluationFrom(answers.household)?.filingStatuses.find((entry) => entry.id === answers.filingStatus);
      if (!open?.allowed) {
        setAnswers((current) => ({ ...current, filingStatus: null }));
        setStatusCleared(true);
        go({ screen: 'filing', change: place.change });
        return;
      }
    }
    // A signed form takes today's date; a form left blank is the taxpayer's no.
    if (from === 'consents') {
      setAnswers((current) => ({ ...current, consents: signConsents(current.consents, today, canRefer(current), coversOf(current)) }));
    }
    if (from === 'review') {
      setResults(householdFrom(answers));
      go({ screen: 'results', change: false });
      return;
    }
    const next = place.change ? 'review' : QUESTIONS[QUESTIONS.findIndex((entry) => entry.id === from) + 1].id;
    go({ screen: next, change: false });
  };

  /** The sample family at a level of pay. Its consents are kept as they are, or set when the visitor asks. */
  const showSample = (wagesCents: number, consents: Consents = answers.consents) => {
    const household = { ...sample, wagesCents };
    setAnswers(answersFor(household, consents));
    setResults(household);
    go({ screen: 'results', change: false }, { replace: screen === 'results', focus: screen !== 'results' });
  };

  const startAgain = () => {
    clearSaved();
    setAnswers(BLANK);
    setResults(null);
    setStatusCleared(false);
    go({ screen: 'start', change: false });
  };

  const backTo = question ? backFrom(question.id, place.change) : null;
  const where = jurisdictionName(answers.household.jurisdiction);
  const referralFields = referralFieldsFrom(answers);

  // Neither the rules API nor the bundled copy loaded: say so before the first question, and run nothing.
  if (!RULES_LOADED) {
    return (
      <div className="tool-page screener uswds-tool">
        <ToolBar name={TOOL_NAME} links={[]} />
        <div className="usa-alert usa-alert--error" role="alert">
          <div className="usa-alert__body">
            <h1 className="usa-alert__heading">The rules could not load</h1>
            <p className="usa-alert__text">The tax and benefit rules this screening runs did not load, so it cannot start. Nothing you typed was sent anywhere. Reload the page in a minute to try again.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tool-page screener uswds-tool">
      <ToolBar
        name={TOOL_NAME}
        links={screen === 'start' || screen === 'results' ? [{ href: '#refund-rule-status', label: 'Refund rule' }, { href: '#tool-about-title', label: 'How it works' }, { href: '/tools', label: 'All tools' }] : [{ href: '/tools', label: 'All tools' }]}
      />

      <div id="screener" key={screen} className={`screener-screen${question ? ' screener-screen-intake' : ' screener-screen-wide'}${moved ? ' screener-screen-moved' : ''}`}>
        {screen === 'start' && (
          <StartScreen
            headingRef={headingRef}
            onStart={() => { go({ screen: 'household', change: false }); }}
            onSample={(withConsents) => { showSample(sample.wagesCents, withConsents ? sampleConsents(today, coversOf(answersFor(sample, { ...BLANK_CONSENTS, parties: SAMPLE_PARTIES }))) : BLANK_CONSENTS); }}
          />
        )}

        {question && (
          <div className="screener-intake">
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
                  onChange={(household) => { changeAnswers((current) => ({ ...current, household })); }}
                />
              )}
              {question.id === 'filing' && (
                <>
                <VolunteerPanel id={fieldId('filing-panel')}>
                  <Radios<FilingStatus>
                    title={question.title}
                    headingRef={headingRef}
                    hint={statusCleared ? 'The household changed, so choose the filing status again.' : 'Statuses the household rules out are shown but cannot be chosen.'}
                    name="filing-status"
                    options={(evaluationFrom(answers.household)?.filingStatuses ?? []).map((entry) => ({
                      value: entry.id,
                      label: FILING_NAMES[entry.id],
                      disabled: !entry.allowed,
                      hint: inTaxpayerWords(entry.reason),
                    }))}
                    value={answers.filingStatus}
                    error={errors.filingStatus}
                    onChange={(filingStatus) => { changeAnswers((current) => ({ ...current, filingStatus })); }}
                    testId="button-filing-status"
                    firstId={fieldId('filingStatus')}
                    tip={(
                      <Tip summary="Which status fits?">
                        <p>
                          The filing status decision tree in Publication 4012 asks the same questions. A taxpayer who is
                          not married, paid more than half the cost of the home and had a qualifying child there for
                          more than half the year can file as head of household, which usually means a bigger refund.
                        </p>
                        <p>
                          A married taxpayer may be able to as well, if the spouse lived apart for the last 6 months of the
                          year or was a nonresident alien. This screen does not work that out, and the decision tree does.
                        </p>
                        <p>Source: <a href="https://www.irs.gov/pub/irs-pdf/p4012.pdf" target="_blank" rel="noreferrer">Publication 4012<span className="sr-only"> (opens in a new tab)</span></a>.</p>
                      </Tip>
                    )}
                  />
                </VolunteerPanel>
                {statusAsked(answers) && (
                  <StatusQuestion
                    id={fieldId('statusAtFiling')} joint={answers.household.maritalStatus === 'married'} value={answers.household.statusAtFiling} error={errors.statusAtFiling}
                    onChange={(statusAtFiling) => {
                      changeAnswers((current) => ({ ...current, household: { ...current.household, statusAtFiling } }));
                    }}
                    tip={(
                      <>
                        <Tip summary="Who is a qualified alien?" testId="tip-qualified-alien"><QualifiedAlienWords /></Tip>
                        <Tip summary="Where does this rule stand?" testId="tip-refund-rule-status"><RefundRuleStatus /></Tip>
                      </>
                    )}
                  />
                )}
                </>
              )}
              {(question.id === 'income' || question.id === 'expenses') && (
                <div className="screener-group">
                  <fieldset className="usa-fieldset">
                    <legend className="usa-legend"><QuestionHeading headingRef={headingRef}>{question.title}</QuestionHeading></legend>
                    <p className="usa-hint screener-hint">{question.id === 'income' ? `Amounts for all of ${TAX_YEAR}. You may enter dollars and cents; cents round to whole dollars, as on the return.` : 'Amounts a month, and the cash and bank accounts the household has today. You may enter dollars and cents; cents round to whole dollars.'}</p>
                    {(question.id === 'income' ? FIELDS_ON.income ?? [] : ['childCareCents', 'rentCents'] as AmountKey[]).map((field) => (
                      <MoneyField key={field} id={fieldId(field)} field={field} text={answers.texts[field]} error={errors[field]} onChange={(text) => { setText(field, text); }} />
                    ))}
                    {question.id === 'income' && (
                      <>
                        <YesNoQuestion
                          id={fieldId('otherIncome')} testId="other-income" value={answers.otherIncome} error={errors.otherIncome}
                          legend={`Did anyone in the household have income other than wages in ${TAX_YEAR}?`}
                          hint="For example Social Security, SSI, unemployment, child support, self-employment, a pension or disability payments."
                          formWords={INCOME_QUESTION_WORDS}
                          onChange={(otherIncome) => { changeAnswers((current) => ({ ...current, otherIncome })); }}
                        />
                        <Suspense fallback={<p className="screener-loading" role="status">Loading the SNAP questions...</p>}>
                          <SnapIncomeQuestions answers={answers} errors={errors} fieldId={fieldId} onChange={(change) => { changeAnswers((current) => ({ ...current, ...change })); }} />
                        </Suspense>
                      </>
                    )}
                    {question.id === 'expenses' && (
                      <>
                        <Suspense fallback={<p className="screener-loading" role="status">Loading the SNAP questions...</p>}>
                          <SnapCostQuestions
                            answers={answers} errors={errors} fieldId={fieldId}
                            onChange={(change) => { changeAnswers((current) => ({ ...current, ...change })); }}
                            onText={setText}
                          />
                        </Suspense>
                        <MoneyField
                          id={fieldId('liquidResourcesCents')} field="liquidResourcesCents" text={answers.texts.liquidResourcesCents} error={errors.liquidResourcesCents}
                          onChange={(text) => { setText('liquidResourcesCents', text); }}
                        />
                      </>
                    )}
                  </fieldset>
                  <Tip summary={MONEY_TIPS[question.id]?.summary ?? ''}>{MONEY_TIPS[question.id]?.body}</Tip>
                </div>
              )}
              {question.id === 'consents' && (
                <ConsentsScreen
                  heading={<QuestionHeading headingRef={headingRef}>{question.title}</QuestionHeading>}
                  consents={answers.consents}
                  errors={errors}
                  fieldId={fieldId}
                  onChange={(consents) => { setAnswers((current) => ({ ...current, consents })); }}
                  place={where}
                  referralFields={referralFields}
                  today={today}
                  tip={(
                    <Tip summary="Why two forms, and why no box starts checked?" testId="tip-consent">
                      <p>
                        Federal rules let a tax site use or disclose return information for anything beyond the return
                        only with the taxpayer's signed consent. Using it and disclosing it take separate forms. Each use
                        is chosen on its own, no box is checked ahead of time, and the taxpayer types their own PIN. A
                        site cannot make the return depend on a yes.
                      </p>
                      <ConsentSources />
                    </Tip>
                  )}
                />
              )}
              {question.id === 'review' && (
                <QualityReview headingRef={headingRef} answers={answers} onChange={(target) => { go({ screen: target, change: true }); }} />
              )}
              <button
                type="submit"
                className="usa-button screener-primary screener-continue"
                // The second click of a double click lands on the next screen's button. It is ignored, so it cannot
                // send that screen empty, as the GOV.UK button's double-click guard does.
                onClick={(event) => { if (event.detail > 1) event.preventDefault(); }}
              >{question.id === 'review' ? 'See the results' : 'Continue'}</button>
            </form>
          </div>
          <VisitSummary answers={answers} onStartAgain={startAgain} />
          </div>
        )}

        {screen === 'results' && results && (
          <Suspense fallback={<p className="screener-loading" role="status">Working out the result...</p>}>
            <Results
              household={results}
              who={evaluationFrom(answers.household)}
              roster={householdInput(answers.household)}
              jurisdiction={answers.household.jurisdiction ?? ''}
              county={answers.household.jurisdiction === 'PA' ? answers.household.pennsylvaniaCounty ?? '' : ''}
              headingRef={headingRef}
              isSample={(['filingStatus', 'statusAtFiling', 'children', 'withheldCents', 'rentCents', 'childCareCents', 'otherIncome', 'jurisdiction', 'disabilityBenefits', 'destituteFarmworker', 'utilityKind', 'liquidResourcesCents'] as const)
                .every((key) => results[key] === sample[key]) && !results.medicalCents && !results.utilityCostsCents}
              consentToUse={useInEffect(answers.consents)}
              referral={referralInEffect(answers.consents, where !== null, coversOf(answers))}
              staleConsents={{
                use: answers.consents.use.signedOn !== '' && useInEffect(answers.consents) === null,
                disclose: answers.consents.disclose.signedOn !== '' && referralInEffect(answers.consents, where !== null, coversOf(answers)) === null,
                namesMissing: namesMissing(answers.consents),
              }}
              agency={where === null ? null : agencyFor(where)}
              referralFields={referralFields}
              onSample={(cents) => { showSample(cents); }}
              onShown={focusHeading}
              onChangeAnswers={() => { go({ screen: 'review', change: false }); }}
              onChangeConsents={() => { go({ screen: 'consents', change: true }); }}
              onStartAgain={startAgain}
            />
          </Suspense>
        )}
      </div>

      {(screen === 'start' || screen === 'results') && (
        <>
          <RefundRuleStatus />
          <FilingSeasonFacts />
        </>
      )}
      {(screen === 'start' || screen === 'results') && (
        <ToolAbout>
          <ToolWalkthrough video={TOOL_VIDEOS['tax-credits-and-benefits-screening']} name={TOOL_NAME} />
          <ToolFacts
            facts={[
              { term: 'Rules', detail: `Federal tax year ${TAX_YEAR}. SNAP for the 50 States and DC, ${SAMPLE_FAMILY.filedMonthName}, with Alaska's and Hawaii's own figures, the income and asset limits each jurisdiction's SNAP agency uses, each jurisdiction's standard utility allowance where the shared rules hold it, and the 7-day expedited service tests. Medicaid and CHIP income limits for the 50 States and DC, with the 2026 poverty guidelines. WIC and school meals income guidelines for July 2026 to June 2027, and Summer EBT for summer 2027 with the summer 2026 amount. Federal LIHEAP limits for fiscal year 2027. TANF income limits for the 50 States and DC, by county in Pennsylvania, and the largest TANF grant in each jurisdiction where the shared rules hold it. State earned income credits for tax year 2026 in the 26 jurisdictions the shared rules hold.` },
              { term: 'Covers', detail: 'W-2 wages up to $100,000, the taxpayer, a spouse and up to 5 other people' },
              { term: 'Consents', detail: 'A consent to use for each benefits check and a consent to disclose for a referral, each signed with a PIN the taxpayer types' },
              { term: 'Leaves out', detail: 'The extra deductions for people 65 or older or blind, the deductions for tips and overtime, married filing separately, the child care credit, qualifying relatives, the amount of income other than wages, State income taxes other than the earned income credit, SNAP utility allowances the shared rules do not hold, SNAP work and student rules, vehicles and other property a SNAP asset limit can count, a SNAP member\'s immigration status, Medicaid for people 65 or older, the Medicaid work rule, the other rules of the plans DC, Minnesota, New York and Oregon run for adults over the Medicaid limit, the WIC nutrition risk check, LIHEAP limits a jurisdiction sets below the federal maximum, whether a State takes part in Summer EBT, TANF deductions from earnings in 27 jurisdictions, and TANF resources, child care costs, work rules and time limits' },
              { term: 'Your entries', detail: 'Stay in this browser tab. The tool loads program rules online, but sends no answers or referral.' },
            ]}
          />
          <h3>Use it at a tax site</h3>
          <ul>
            <li>Ask the taxpayer to bring every Form W-2, the Social Security cards or ITIN letters for everyone on the return, and picture ID. Ask for the monthly rent or mortgage, utilities, child care and medical costs too, and how much cash and money in bank accounts the household has today.</li>
            <li>Read each consent with the taxpayer. Each benefits check is its own choice, no box starts checked, and the taxpayer types their own PIN. Saying no changes nothing about the return.</li>
            <li>Every figure is an estimate. The IRS and the State tax agency decide the refunds, the school district decides school meals, and the agency that runs each program decides SNAP, Medicaid, CHIP, WIC, LIHEAP, Summer EBT and TANF.</li>
          </ul>
          <h3>Why I built it and how it is checked</h3>
          <p>
            At Campaign for Working Families I trained staff to prepare returns and enroll people in benefits in the
            same visit, and built the consent steps. This tool takes a family through that visit, with the rule
            behind each figure and the consent behind each benefits check.
          </p>
          <ul>
            <li>The return follows Rev. Proc. 2025-32 and the Form 1040 tables for tax year {TAX_YEAR}. Each line links to its source under "How is this worked out?"</li>
            <li>The consent forms copy the mandatory statements in <a href="https://www.irs.gov/pub/irs-drop/rp-13-14.pdf">Rev. Proc. 2013-14</a> word for word.</li>
            <li>Each figure names its rule in plain words and links the law behind it. The shared rule ids and the day each version took effect sit under "Rule details" for a reviewer; a version stored with a stand-in start day shows none.</li>
            <li>SNAP uses the gross income limit where the household lives. 42 of the 50 States and DC let a household qualify through a benefit paid for with TANF money (7 CFR 273.2(j)(2)), and 40 of them set a limit above the federal 130 percent of poverty, up to 200 percent. In Alabama, Arkansas and Georgia the higher limit is only for households with older or disabled members. Those limits, and the asset limits, come from the shared rules, which hold what the SNAP agencies print, read December 26, 2026, and the check links the page. Some agencies also keep the federal limit on income after costs, and the check applies it there.</li>
            <li>Every other SNAP line comes from the shared rules: the medical deduction for a member 60 or older or with disability benefits, the jurisdiction's standard utility allowance, and the three tests for SNAP within 7 days. The same screen also runs the calculation code of my SNAP quality control review platform, copied without changes, as a second check, and the page says whether the two agree. For Alaska and Hawaii the second check uses figures read apart, from USDA's memorandum.</li>
            <li>Who is in each SNAP and Medicaid household, each Medicaid and CHIP income test, each WIC group and income test, the federal LIHEAP limits, each child's school meals and Summer EBT result, the TANF income tests and largest grants, and the State earned income credit come from the shared rules, run by the rules repository's own engine, with the law behind each one.</li>
            <li>Where the intake does not know a fact a rule reads, such as income other than wages or whether a child is of compulsory school age or a family lives in subsidized housing, the screen runs the rule both ways and says "can't tell" when the answers differ.</li>
            <li>A household member with only an ITIN, or a Social Security number not valid for work, may be an ineligible non-citizen. SNAP then leaves that member out and counts part of their income (7 CFR 273.4 and 273.11(c)), which the shared rules do not hold in a form the screen can run, so the SNAP check says "can't tell". On a joint return the same number closes the Earned Income Tax Credit, and the results say why (26 U.S.C. 32(c)(1)(E) and 32(m)).</li>
            <li>From tax year {TAX_YEAR}, the refunded portion of the Earned Income Tax Credit and the Child Tax Credit is a federal public benefit under <a href="https://www.federalregister.gov/documents/2026/12/23/2026-26208/application-of-the-personal-responsibility-and-work-opportunity-reconciliation-act-of-1996-to-the">T.D. 10064 (91 FR 85190-85212)</a>, published December 23, 2026. The filing status screen asks the question on Schedule 3-A: whether the taxpayer, or one spouse on a joint return, will be a U.S. citizen, a U.S. national or a qualified alien (8 U.S.C. 1641) on the day the return is filed. On a no, the credits still pay off tax owed and the refund leaves out the rest. When the taxpayer is not sure or prefers not to say, the results show the refund both ways. The rule also covers the American Opportunity Tax Credit and the Adoption Tax Credit, which this screen does not work out. The refunded portion comes from the shared rules, and the tests check it against the rule's own examples and against the IRS tables.</li>
            <li>The results put every program side by side and name where one result opens another, with the law. Each link holds once the family gets the first program: with SNAP, a child gets free school meals with no application (42 U.S.C. 1758(b)(4)); with SNAP or a school meals certification, a child is enrolled in Summer EBT (7 CFR 292.2); SNAP or Medicaid meets WIC's income test (7 CFR 246.7(d)(2)(vi)); and SNAP meets the federal LIHEAP limits (42 U.S.C. 8624(b)(2)(A)).</li>
            <li>A program counts another program's result only when the taxpayer consented to that check too.</li>
            <li>Tests check the page's figures against answers worked by hand for 16 households.</li>
            <li>The filled-in intake describes no real family. Nothing you type is sent. It stays in this browser tab until the tab is closed.</li>
          </ul>
        </ToolAbout>
      )}
    </div>
  );
}

/** The site's other tools, in the order of the Tools page, each with the one job it does. */
const OTHER_TOOLS = [
  { id: 'tool-benefit-cliff-explorer', name: META.benefitCliffExplorer.title, does: 'runs a quick hourly raise or extra-shift check against SNAP, federal credits, state EITC and payroll tax without a full tax intake.' },
  { id: 'tool-immigration-status', name: META.benefitsByImmigrationStatus.title, does: 'shows which of 19 federal programs a person can get from the code on their green card, I-94 or work permit.' },
  { id: 'tool-form-checker', name: META.medicalExemptionFormChecker.title, does: 'shows whether a person needs a SNAP or Medicaid medical exemption form, and whether a form asks for more than the federal rules.' },
  { id: 'tool-denial-cure-hearing', name: META.denialCureAndHearing.title, does: 'calculates SNAP and Medicaid aid-paid-pending, reopening and fair hearing deadlines and builds a printable request.' },
  { id: 'tool-plain-language-glossary', name: META.plainLanguagePublicBenefitsGlossary.title, does: 'gives plain words and rules for 267 terms, checks notices and texts, decodes received letters, prints IRS checklists, and includes a Spanish mode.' },
  { id: 'tool-medicaid-timeline', name: '2027 Medicaid Rule Timeline Checker', does: 'shows when 2027 Medicaid checks start, when coverage can end and how renewals change.' },
  { id: 'tool-pathway-planner', name: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner', does: 'checks which handoffs between tax and benefits offices federal privacy rules allow, and tracks 2027 deadlines.' },
  { id: 'tool-policy-navigator', name: 'Tax and Benefits Policy Navigator', does: 'quotes tax and benefit rules across 40 programs and 61 jurisdictions in their sources\' exact words.' },
  { id: 'tool-tax-roundtable', name: 'Free Tax Prep Roundtable', does: 'gives VITA and TCE volunteers IRS-cited guides, tax numbers, notice and reject checklists, desk calculators, and a grounded tax law assistant.' },
  { id: 'tool-vita-tax-preparation', name: 'VITA Tax Preparation Practice Site', does: 'walks a practice tax return across taxpayer, spouse, preparer, quality reviewer, and site coordinator roles through Form 8879 signing and Pennsylvania PA-40 drafts.' },
  { id: 'tool-partner-change-reporting', name: 'Community Partner Reporting System', does: 'takes one application for six benefit programs, and checks whether an organization\'s report of a person\'s SNAP or Medicaid work hours or exemption can count.' },
  { id: 'tool-program-cases', name: 'Benefits Program Case System', does: 'follows one program case from the facts a resident files to a staff decision, with each figure tied to its source.' },
  { id: 'tool-qc-review', name: 'Benefits Quality Control System', does: 'keeps a SNAP quality control review in one place, from the case record to supervisor clearance.' },
];

function StartScreen({ headingRef, onStart, onSample }: { headingRef: RefObject<HTMLHeadingElement | null>; onStart: () => void; onSample: (withConsents: boolean) => void }) {
  return (
    <div className="screener-start screener-layout">
      <div className="screener-layout-top">
        <header className="page-head">
          <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
          <h1 ref={headingRef} tabIndex={-1}>{TOOL_NAME}</h1>
          <p className="lede">
            This tool shows how one free tax-site visit can connect tax preparation with selected benefit checks. It
            estimates tax credits and a refund, then reuses the same answers to check public benefits. Results show
            possible next steps and where one program may help with another. That connected approach is called
            cross-enrollment.
          </p>
          <p>
            Checks can include SNAP food benefits; Medicaid and CHIP health coverage; WIC nutrition support; help with
            energy bills (LIHEAP); free or reduced-price school meals; Summer EBT; and TANF cash assistance.
          </p>
        </header>
        <p className="screener-start-actions">
          <button type="button" className="usa-button screener-primary" onClick={onStart}>Start the intake</button>
        </p>
        <p className="usa-hint screener-hint">6 steps: household, filing status, income, expenses, consents and quality review. Built for a tax-site volunteer sitting with a family, or you can try it yourself with your own numbers or the sample household. Nothing you type is sent.</p>
        <h2 className="screener-start-title">What the taxpayer brings</h2>
        <ul className="usa-list screener-bring">
          <li>Every Form W-2 from {TAX_YEAR}</li>
          <li>Social Security cards or ITIN letters for everyone on the return</li>
          <li>Picture ID</li>
          <li>The monthly rent, utilities, child care and medical costs, and what is in cash and bank accounts, for the benefits checks</li>
        </ul>
        <h2 className="screener-start-title">How one visit connects tax and benefits</h2>
        <ol className="usa-list screener-bring" data-testid="list-one-visit">
          <li>The intake follows Form 13614-C (the IRS intake form for free tax sites) and adds a few site questions needed for benefit checks.</li>
          <li>An IRS-certified volunteer settles filing status and prepares the return in the tax site's software.</li>
          <li>The taxpayer chooses which benefit checks may use their tax answers (consent to use). Separately, they choose whether the site may share listed details in a referral to a named agency (consent to disclose). Saying no to either does not affect tax preparation.</li>
          <li>A second volunteer reviews the answers and forms. Results put the estimated refund and selected benefit checks side by side: what the family may qualify for, what to do next and how one program may help with another.</li>
        </ol>
      </div>
      <aside className="screener-layout-aside screener-sample" aria-labelledby="screener-sample-title">
        <h2 id="screener-sample-title" className="screener-start-title">Or open a filled-in intake</h2>
        <p>A single parent, a U.S. citizen, in Philadelphia County, Pennsylvania, with two children, Maya, 4, and Leo, 7, and $22,200 in wages. Leo goes to a school that serves school meals.</p>
        <p className="screener-sample-outcome" data-testid="text-sample-outcome">
          With both consents signed: about $10,271 back from the federal return, about $539 a month in SNAP, and 5 more
          programs the family may qualify for.
        </p>
        <p>
          <button type="button" className="usa-button usa-button--outline screener-secondary screener-sample-button" onClick={() => { onSample(true); }} data-testid="button-sample-signed">Open it with both consents signed</button>
        </p>
        <p className="usa-hint screener-hint">Signed with the PIN {SAMPLE_PIN}, so every benefits check and the referral show. At a real visit the taxpayer chooses each consent and types their own PIN.</p>
        <p>
          <button type="button" className="usa-button usa-button--unstyled screener-inline-button" onClick={() => { onSample(false); }} data-testid="button-sample-unsigned">Open it with no consents signed</button>
        </p>
      </aside>
      <div className="screener-layout-bottom">
        <section className="screener-others" aria-labelledby="screener-others-title">
          <h2 id="screener-others-title" className="screener-start-title">How it differs from my other tools</h2>
          <p>
            This tool follows one tax-site visit: the intake, tax return, selected benefits checks and next steps, all
            from one set of answers. It also shows where one program may help with another. My other tools do different jobs:
          </p>
          <ul className="usa-list" data-testid="list-screener-others">
            {OTHER_TOOLS.map((tool) => (
              <li key={tool.id}><Link href={`/tools#${tool.id}`}>{tool.name}</Link> {tool.does}</li>
            ))}
          </ul>
        </section>
        <p className="screener-private">Your answers stay in this browser tab. The tool loads program rules online but sends no answers. It can prepare a referral with only the details the taxpayer chose to disclose; this website does not send the referral. The taxpayer or tax site gives it to the named agency, which decides eligibility.</p>
        <p className="screener-byline">
          Built from the same-visit tax and benefits help I trained staff to give at Campaign for Working Families and the{' '}
          <Link href="/work#case-tax-and-benefits">Tax and benefits at one table</Link> program I led in Maryland.
        </p>
      </div>
    </div>
  );
}

/**
 * The visit so far, beside the questions on wide screens: where the household lives, who is on the intake, the filing
 * status, wages and the consents, each as answered so far. It is a reading aid; the quality review is where answers change.
 */
function VisitSummary({ answers, onStartAgain }: { answers: Answers; onStartAgain: () => void }) {
  const { household } = answers;
  const people = household.maritalStatus === null ? null : 1 + (household.maritalStatus === 'married' ? 1 : 0) + household.people.length;
  const wages = readAmount('wagesCents', answers.texts.wagesCents);
  const use = useInEffect(answers.consents);
  const signedCount = use ? USES.filter((entry) => use.uses[entry.id]).length : 0;
  const rows = [
    { key: 'Lives in', value: jurisdictionName(household.jurisdiction) ?? 'Not given yet' },
    { key: 'People on the intake', value: people === null ? 'Not answered yet' : String(people) },
    { key: 'Filing status', value: answers.filingStatus ? FILING_NAMES[answers.filingStatus] : 'Not chosen yet' },
    { key: `W-2 wages for ${TAX_YEAR}`, value: answers.texts.wagesCents.trim() && wages !== null ? money(wages) : 'Not entered yet' },
    { key: 'Benefits checks', value: use ? `${signedCount} ${signedCount === 1 ? 'program' : 'programs'} signed for` : 'No consent signed yet' },
  ];
  return (
    <aside className="screener-aside" aria-labelledby="screener-aside-title" data-testid="visit-summary">
      <h2 id="screener-aside-title" className="screener-aside-title">This visit so far</h2>
      <dl className="screener-aside-rows">
        {rows.map((row) => <div key={row.key}><dt>{row.key}</dt><dd>{row.value}</dd></div>)}
      </dl>
      <p className="screener-aside-note">Answers stay in this browser tab. Nothing typed here is sent.</p>
      <p className="screener-aside-note">
        <button type="button" className="usa-button usa-button--unstyled" onClick={onStartAgain} data-testid="button-visit-start-again">
          Start again
        </button>
      </p>
    </aside>
  );
}

/** Names as one phrase: "A", "A and B", "A, B and C". */
function listWords(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The quality review: every intake answer and both consents, each with a link to change it. */
function QualityReview({ headingRef, answers, onChange }: { headingRef: RefObject<HTMLHeadingElement | null>; answers: Answers; onChange: (screen: Question) => void }) {
  const use = useInEffect(answers.consents);
  const where = jurisdictionName(answers.household.jurisdiction);
  const referral = referralInEffect(answers.consents, where !== null, coversOf(answers));
  const usesSigned = use ? listWords(USES.filter((entry) => use.uses[entry.id]).map((entry) => entry.name)) : '';
  const rows: { key: string; value: string; screen: Question }[] = [
    ...householdSummary(answers.household).map((row) => ({ ...row, screen: 'household' as Question })),
    { key: 'Filing status', value: answers.filingStatus ? FILING_NAMES[answers.filingStatus] : '', screen: 'filing' },
    ...(statusAsked(answers) ? [{ key: 'U.S. citizen, national or qualified alien at filing', value: statusAnswerWords(answers.household.statusAtFiling), screen: 'filing' as Question }] : []),
    ...(['wagesCents', 'withheldCents'] as AmountKey[]).map((field) => ({ key: AMOUNT_FIELDS[field].summary, value: money(readAmount(field, answers.texts[field]) ?? 0), screen: 'income' as Question })),
    { key: 'Income other than wages', value: OTHER_INCOME_WORDS[String(answers.otherIncome)], screen: 'income' },
    { key: 'Disability benefits', value: OTHER_INCOME_WORDS[String(answers.disabilityBenefits)], screen: 'income' },
    { key: 'Destitute migrant or seasonal farmworker household', value: YES_NO_WORDS[String(answers.destituteFarmworker)], screen: 'income' },
    ...(['childCareCents', 'rentCents'] as AmountKey[]).map((field) => ({ key: AMOUNT_FIELDS[field].summary, value: money(readAmount(field, answers.texts[field]) ?? 0), screen: 'expenses' as Question })),
    // Medical costs and utility costs show only when the screen asked for them and they were given.
    ...(answers.texts.medicalCents.trim() === '' ? [] : [{ key: AMOUNT_FIELDS.medicalCents.summary, value: money(readAmount('medicalCents', answers.texts.medicalCents) ?? 0), screen: 'expenses' as Question }]),
    { key: 'Utilities paid apart from rent', value: utilityKindWords(answers.utilityKind), screen: 'expenses' },
    ...(answers.household.jurisdiction === ALASKA && answers.alaskaArea ? [{ key: 'SNAP area of Alaska', value: alaskaAreaWords(answers.alaskaArea), screen: 'expenses' as Question }] : []),
    ...(answers.household.jurisdiction === ALASKA && answers.utilityKind !== 'none' && answers.alaskaUtilityRegion ? [{ key: 'Utility region of Alaska', value: alaskaUtilityRegionWords(answers.alaskaUtilityRegion), screen: 'expenses' as Question }] : []),
    ...(answers.household.jurisdiction === NEW_YORK && answers.newYorkArea ? [{ key: 'Where in New York', value: newYorkAreaWords(answers.newYorkArea), screen: 'expenses' as Question }] : []),
    ...(answers.texts.utilityCostsCents.trim() === '' ? [] : [{ key: AMOUNT_FIELDS.utilityCostsCents.summary, value: money(readAmount('utilityCostsCents', answers.texts.utilityCostsCents) ?? 0), screen: 'expenses' as Question }]),
    { key: AMOUNT_FIELDS.liquidResourcesCents.summary, value: money(readAmount('liquidResourcesCents', answers.texts.liquidResourcesCents) ?? 0), screen: 'expenses' },
    { key: 'Consent to use', value: use ? `Signed ${longDate(use.signedOn)} for ${usesSigned}` : answers.consents.use.signedOn ? (namesMissing(answers.consents) ? 'Signed without the taxpayer\'s or the tax site\'s name. Type them and the taxpayer signs again before any benefits check' : 'The consent to use changed after signing: its checked uses or the names on it. The taxpayer signs again before any benefits check') : 'Not signed, so no benefits checks', screen: 'consents' },
    { key: 'Consent to disclose', value: referral && where ? `Signed ${longDate(referral.signedOn)} for a referral to ${agencyFor(where)}` : answers.consents.disclose.signedOn ? (namesMissing(answers.consents) ? 'Signed without the taxpayer\'s or the tax site\'s name. Type them and the taxpayer signs again before any referral' : 'The agency, the information in the referral or the names on the form changed after signing. The taxpayer signs again before any referral') : 'Not signed, so no referral', screen: 'consents' },
  ];
  return (
    <>
      <QuestionHeading headingRef={headingRef}>Quality review</QuestionHeading>
      <p className="screener-intro">Go over each answer and both consents with the taxpayer. Change anything that is wrong, then see the results.</p>
      <dl className="screener-summary">
        {rows.map((row) => (
          <div key={row.key}>
            <dt>{row.key}</dt>
            <dd>{row.value}</dd>
            <dd>
              <a className="usa-link" href={addressOf({ screen: row.screen, change: true })} onClick={(event) => { event.preventDefault(); onChange(row.screen); }}>
                Change<span className="sr-only"> {row.key.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase())}</span>
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
