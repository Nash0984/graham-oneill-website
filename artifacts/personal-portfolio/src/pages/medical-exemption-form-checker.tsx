import '@/styles/uswds-tools.scss';
import './medical-exemption-form-checker.css';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { SourceLink, ToolAbout, ToolBar, ToolFacts, ToolWalkthrough } from '@/components/tool-parts';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import {
  AUDIENCES,
  CHECKED_ON,
  CHECKS,
  GLOSSARY,
  LETTER,
  MODEL_FORM,
  NEED_FORM,
  OFFLINE_FILE,
  PROGRAMS,
  PROGRAM_QUESTION,
  SOURCES,
  STATUS_LABELS,
  VERDICTS,
  buildLetter,
  checksFor,
  countVerdicts,
  evaluate,
  longDate,
  medicaidCitation,
  needCitation,
  needMatches,
  ruleCitation,
  laterRulingCitation,
  rulingCitation,
  type Check,
  type Finding,
  type Program,
  type SourceKey,
  type Verdict,
} from '@/tools/medical-exemption-form-checker/form-checker.ts';
import { rulesForCheck } from '@/tools/medical-exemption-form-checker/shared-rules.ts';
import type { Proposal } from '@/tools/medical-exemption-form-checker/form-reading.ts';
import { ProposalNote, ReadFormScreen, type Proposals } from './medical-exemption-form-checker-read-form';

// The checker is a GOV.UK question flow: a start screen, one question per screen, the answer, and the model form.
// Each screen has its own address (?step=), so the browser's Back button works. A question screen shows the
// question, its answers and Continue; the rule behind it opens from "What the rule says" under the question.
const TOOL_NAME = 'Medical Exemption Form Checker';
const SITE_TITLE = `${TOOL_NAME} | Graham O'Neill`;
const OFFLINE_URL = `${import.meta.env.BASE_URL}${OFFLINE_FILE}`;
const REVIEW = 'review';
const MODEL = 'model-form';
const START = '';
// The first question picks the program, so the questions that follow are the ones that program's rule has.
const PROGRAM_STEP = 'program';
// Two more ways in, apart from the checks: a list of ways to skip the form, and a short letter to print.
const NEED = 'need';
const LETTER_STEP = 'letter';
// After the program, an optional screen reads the form from a file or photo and picks a first answer to each question.
const READ_STEP = 'read-form';
const ALL_STEPS = [PROGRAM_STEP, READ_STEP, ...CHECKS.map((check) => check.id), REVIEW, MODEL, NEED, LETTER_STEP];
const AUDIENCE_STEPS: Record<string, string> = { check: PROGRAM_STEP, [MODEL]: MODEL, [NEED]: NEED, [LETTER_STEP]: LETTER_STEP };
// Answers describe the wording of a form, not a person. They stay in this browser tab so a reload keeps them,
// and they clear when the tab closes. Nothing is sent.
const STORE = 'medical-exemption-form-checker';
const STATUS_MEANINGS: Record<Verdict, string> = {
  follows: 'The form asks what the rule asks.',
  'asks-more': 'The form asks for something the rule does not.',
  'leaves-out': 'The form leaves out a kind of signer, or a way to qualify, that the rule allows.',
  mixed: 'Part of it matches the rule, and part goes further.',
  unsure: 'You were not sure what the form says. Look at that part again.',
};

type Answers = Record<string, string[]>;
const DATE_DIGITS = 2;
const twoDigits = (value: number) => String(value).padStart(DATE_DIGITS, '0');
const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
};

const stepHref = (step: string) => (step === START ? '?' : `?step=${step}`);
const readStep = () => {
  const step = new URLSearchParams(window.location.search).get('step') ?? START;
  return ALL_STEPS.includes(step) ? step : START;
};
const readAnswers = (): Answers => {
  try {
    return JSON.parse(window.sessionStorage.getItem(STORE) ?? '{}') as Answers;
  } catch {
    return {};
  }
};
const keepAnswers = (answers: Answers) => {
  try {
    window.sessionStorage.setItem(STORE, JSON.stringify(answers));
  } catch {
    // A private window can refuse storage. The checker still works; it forgets the answers on reload.
  }
};

/** "a", "a and b", "a, b and c". */
const listOf = (items: string[]) => (items.length <= 1 ? items.join('') : items.length === 2 ? `${items[0]} and ${items[1]}` : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`);
/** "1 asks" or "2 ask": the count with its verb. */
const agree = (count: number, verb: string, plural: string) => `${count} ${count === 1 ? verb : plural}`;

/**
 * The answer: how many parts miss the rule (or need a second look) as the lead figure, the count behind it in
 * short sentences, and what to do next.
 */
function headline(findings: (Finding | null)[], total: number): { figure: string; words: string; breakdown: string; next: string } {
  const counts = countVerdicts(findings);
  const misses = counts['asks-more'] + counts['leaves-out'] + counts.mixed;
  const open = counts.unsure + findings.filter((finding) => finding === null).length;
  const missing = [
    counts['asks-more'] > 0 ? `${agree(counts['asks-more'], 'asks', 'ask')} for more` : '',
    counts['leaves-out'] > 0 ? `${agree(counts['leaves-out'], 'leaves', 'leave')} something out` : '',
    counts.mixed > 0 ? `${agree(counts.mixed, 'partly follows', 'partly follow')}` : '',
  ].filter(Boolean);
  const breakdown = [
    missing.length > 0 ? `${listOf(missing)}.` : '',
    counts.follows > 0 ? `${counts.follows === total ? `All ${total}` : counts.follows} ${counts.follows === 1 ? 'follows' : 'follow'} the rule.` : '',
    open > 0 ? `${agree(open, 'needs', 'need')} a second look.` : '',
  ].filter(Boolean).join(' ');
  if (misses > 0) {
    return {
      figure: `${misses} of ${total}`,
      words: misses === 1 ? 'parts of this form doesn\'t fully match the federal rule' : 'parts of this form don\'t fully match the federal rule',
      breakdown,
      next: 'This is the federal minimum for each part. A State or agency may ask for more. Ask what the agency needs, and whether it takes the model form.',
    };
  }
  if (open > 0) return { figure: `${open} of ${total}`, words: open === 1 ? 'parts of this form needs a second look' : 'parts of this form need a second look', breakdown, next: 'Look at the form again, then change your answer below.' };
  return { figure: `${total} of ${total}`, words: 'parts of this form match the federal rule', breakdown, next: 'The form asks only what the rule asks.' };
}

function StatusLabel({ verdict }: { verdict: Verdict }) {
  return <span className={`checker-status checker-status-${verdict}`}>{STATUS_LABELS[verdict]}</span>;
}

/** The USWDS step indicator: a segment per question, "Step 2 of 6" under the bar. */
function StepIndicator({ step, checks }: { step: string; checks: Check[] }) {
  const questions = [PROGRAM_QUESTION, ...checks];
  const current = questions.findIndex((entry) => entry.id === step);
  return (
    <div className="usa-step-indicator checker-steps" aria-label="progress">
      <ol className="usa-step-indicator__segments">
        {questions.map((entry, index) => {
          let kind = '';
          let words = ' (not done)';
          if (index < current) [kind, words] = [' usa-step-indicator__segment--complete', ' (done)'];
          if (index === current) [kind, words] = [' usa-step-indicator__segment--current', ''];
          return (
            <li key={entry.id} className={`usa-step-indicator__segment${kind}`} aria-current={index === current ? 'step' : undefined}>
              <span className="usa-step-indicator__segment-label checker-steps-name">
                {entry.name}
                <span className="sr-only">{words}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="usa-step-indicator__header">
        <p className="usa-step-indicator__heading">
          <span className="usa-step-indicator__heading-counter">Step {current + 1} of {questions.length}</span>
        </p>
      </div>
    </div>
  );
}

function BackLink({ to, onBack }: { to: string; onBack: () => void }) {
  return (
    <a className="checker-back" href={stepHref(to)} onClick={(event) => { event.preventDefault(); onBack(); }} data-testid="link-back">
      Back
    </a>
  );
}

/** The shared rule record, or records, behind a check, with the date the version in force took effect. */
function SharedRuleLine({ check }: { check: Check }) {
  const records = rulesForCheck(check.id, todayIso());
  if (records.length === 0) return null;
  const named = records.map(({ rule, version }) => `${rule.title}${version ? `, in force since ${longDate(version.effective.from)}` : ''}`);
  return <p className="checker-rule-record" data-testid={`text-shared-rule-${check.id}`}>Rule record this check uses: {named.join('; ')}.</p>;
}

/** A closed tip beside the part it explains: the rule in plain words, in its own words, and its source. */
function RuleTip({ check }: { check: Check }) {
  if (!check.rule) return null;
  const medicaid = medicaidCitation(check);
  const ruling = rulingCitation(check);
  const later = laterRulingCitation(check);
  return (
    <details className="checker-tip">
      <summary>What the rule says<span className="sr-only"> about {check.name.toLowerCase()}</span></summary>
      <div className="checker-tip-panel">
        <p>{check.plain}</p>
        <p className="checker-quote">From the {PROGRAMS[check.programs[0]].name} rule: {check.rule}</p>
        <p className="checker-cite"><SourceLink source={ruleCitation(check)} /></p>
        <SharedRuleLine check={check} />
        {check.ruling && ruling ? (
          <>
            <p>{check.ruling.text}</p>
            <p className="checker-cite"><SourceLink source={ruling} /></p>
            {later ? <p className="checker-cite"><SourceLink source={later} /></p> : null}
          </>
        ) : null}
        {check.medicaid && medicaid ? (
          <>
            <p>{check.medicaid.plain}</p>
            <p className="checker-quote">From the Medicaid rule: {check.medicaid.rule}</p>
            <p className="checker-cite"><SourceLink source={medicaid} /></p>
          </>
        ) : null}
      </div>
    </details>
  );
}

/** One line a program: how many of its parts differ from the federal rule, for a form checked against both. */
function programLines(checks: Check[], findings: (Finding | null)[]): string[] {
  return (['snap', 'medicaid'] as Program[]).flatMap((program) => {
    const list = checks.map((entry, index) => (entry.programs.includes(program) ? findings[index] : undefined)).filter((entry) => entry !== undefined);
    if (list.length === 0) return [];
    const counts = countVerdicts(list);
    const misses = counts['asks-more'] + counts['leaves-out'] + counts.mixed;
    const open = counts.unsure + list.filter((finding) => finding === null).length;
    const name = PROGRAMS[program].name;
    if (misses > 0) return [`${name}: ${misses} of ${list.length} parts don't fully match the federal rule.`];
    if (open > 0) return [`${name}: ${open} of ${list.length} parts need a second look.`];
    return [`${name}: all ${list.length} parts match the federal rule.`];
  });
}

function Question({ check, picked, proposal, error, headingRef, onPick, onContinue }: {
  check: Check;
  picked: string[];
  proposal?: Proposal;
  error: string | null;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onPick: (picked: string[]) => void;
  onContinue: () => void;
}) {
  const id = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const firstInput = `${id}-${check.ask.answers[0].id}`;
  const isBox = check.ask.type === 'checkbox';
  useEffect(() => { if (error) summaryRef.current?.focus(); }, [error]);
  const toggle = (answerId: string, exclusive: boolean) => {
    if (!isBox) { onPick([answerId]); return; }
    if (picked.includes(answerId)) { onPick(picked.filter((value) => value !== answerId)); return; }
    const exclusives = check.ask.answers.filter((answer) => answer.exclusive).map((answer) => answer.id);
    onPick(exclusive ? [answerId] : [...picked.filter((value) => !exclusives.includes(value)), answerId]);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); onContinue(); };
  const firstExclusive = check.ask.answers.findIndex((answer) => answer.exclusive);

  return (
    <>
      {error && (
        <div className="usa-alert usa-alert--error checker-error-summary" role="alert" tabIndex={-1} ref={summaryRef} aria-labelledby={`${id}-problem`} data-testid="error-summary">
          <div className="usa-alert__body">
          <h2 id={`${id}-problem`} className="usa-alert__heading">There is a problem</h2>
          <ul className="usa-list usa-list--unstyled">
            <li>
              <a className="usa-link" href={`#${firstInput}`} onClick={(event) => { event.preventDefault(); document.getElementById(firstInput)?.focus(); }}>{error}</a>
            </li>
          </ul>
          </div>
        </div>
      )}
      <form onSubmit={submit} noValidate>
        <fieldset className={`usa-fieldset checker-fieldset${error ? ' has-error' : ''}`} aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}>
          <legend className="usa-legend checker-legend">
            <h1 ref={headingRef} tabIndex={-1} data-testid="text-question">{check.ask.question}</h1>
          </legend>
          <p className="usa-hint checker-hint" id={`${id}-hint`}>{check.ask.hint}</p>
          <ProposalNote check={check} proposal={proposal} />
          <RuleTip check={check} />
          {error && <p className="usa-error-message checker-error-message" id={`${id}-error`}><span className="sr-only">Error: </span>{error}</p>}
          <div className="checker-options">
            {check.ask.answers.map((answer, index) => (
              <div key={answer.id} className="checker-option-wrap">
                {index === firstExclusive && index > 0 && <p className="checker-or">or</p>}
                <div className={isBox ? 'usa-checkbox' : 'usa-radio'}>
                  <input
                    className={isBox ? 'usa-checkbox__input usa-checkbox__input--tile' : 'usa-radio__input usa-radio__input--tile'}
                    id={`${id}-${answer.id}`}
                    type={isBox ? 'checkbox' : 'radio'}
                    name={check.id}
                    value={answer.id}
                    checked={picked.includes(answer.id)}
                    onChange={() => { toggle(answer.id, Boolean(answer.exclusive)); }}
                    data-testid={`answer-${check.id}-${answer.id}`}
                  />
                  <label className={isBox ? 'usa-checkbox__label' : 'usa-radio__label'} htmlFor={`${id}-${answer.id}`}>{answer.label}</label>
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="usa-button checker-primary" data-testid="button-continue">Continue</button>
      </form>
    </>
  );
}

export default function MedicalExemptionFormChecker() {
  const [step, setStep] = useState(readStep);
  const [answers, setAnswers] = useState<Answers>(readAnswers);
  const [error, setError] = useState<string | null>(null);
  const [backToReview, setBackToReview] = useState(false);
  const [entering, setEntering] = useState(false);
  // What the form reader picked for each question. It stays in memory for this visit and is never stored, since a
  // filled-in form can hold health details; an answer counts only once the person confirms it with Continue.
  const [proposals, setProposals] = useState<Proposals>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const [letter, setLetter] = useState({ name: '', programs: ['snap'] as Program[], groups: [] as number[], duration: '', note: '', signer: '', title: '', phone: '', date: '' });
  const setLetterField = (change: Partial<typeof letter>) => { setLetter((current) => ({ ...current, ...change })); };
  const letterId = useId();
  const ids = { person: useId(), caseNumber: useId(), condition: useId(), otherSigner: useId(), signerName: useId(), signerTitle: useId(), signerPhone: useId(), signerDate: useId() };

  const program = (answers[PROGRAM_STEP] ?? [])[0] ?? '';
  const checks = checksFor(program);
  const flow = [PROGRAM_STEP, READ_STEP, ...checks.map((entry) => entry.id), REVIEW];
  const check = step === PROGRAM_STEP ? PROGRAM_QUESTION : CHECKS.find((entry) => entry.id === step);
  const findings = checks.map((entry) => evaluate(entry, answers[entry.id] ?? []));
  const answer = headline(findings, checks.length);
  let screenTitle: string | null = null;
  if (check) screenTitle = check.ask.question;
  else if (step === REVIEW) screenTitle = `${answer.figure} ${answer.words}`;
  else if (step === MODEL) screenTitle = 'A model form that follows the rules';
  else if (step === NEED) screenTitle = NEED_FORM.title;
  else if (step === LETTER_STEP) screenTitle = LETTER.title;

  // Answers to a question the form reader looked at come from the person's own form, so they stay in memory
  // only, like the picks: a reload forgets them. Answers typed by hand are kept for the tab, as before.
  useEffect(() => {
    keepAnswers(Object.fromEntries(Object.entries(answers).filter(([checkId]) => !(checkId in proposals))));
  }, [answers, proposals]);

  useEffect(() => {
    const onPop = () => { moved.current = true; setEntering(true); setError(null); setStep(readStep()); };
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); };
  }, []);

  useEffect(() => {
    document.title = screenTitle ? `${error ? 'Error: ' : ''}${screenTitle} | ${SITE_TITLE}` : SITE_TITLE;
  }, [screenTitle, error]);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [step]);

  // The review prints with every rule open, so the worker sees the rule beside each part on paper.
  useEffect(() => {
    if (step !== REVIEW) return undefined;
    const opened: HTMLDetailsElement[] = [];
    const open = () => {
      document.querySelectorAll<HTMLDetailsElement>('.checker-review details:not([open])').forEach((details) => { details.setAttribute('open', ''); opened.push(details); });
    };
    const close = () => { opened.splice(0).forEach((details) => { details.removeAttribute('open'); }); };
    window.addEventListener('beforeprint', open);
    window.addEventListener('afterprint', close);
    return () => { window.removeEventListener('beforeprint', open); window.removeEventListener('afterprint', close); };
  }, [step]);

  const go = (next: string) => {
    if (next === step) return;
    window.history.pushState({ formChecker: true }, '', `${window.location.pathname}${stepHref(next)}`);
    moved.current = true;
    setEntering(true);
    setError(null);
    setStep(next);
  };
  const goBack = (fallback: string) => {
    if ((window.history.state as { formChecker?: boolean } | null)?.formChecker) window.history.back();
    else go(fallback);
  };

  // Links in the tool bar, the common questions and the screens point at ?step= addresses. Following one keeps
  // the answers instead of loading the page again. Every link stays a real link for the keyboard. The listener
  // sits on the document so it runs after React's own click handlers, which handle Back and Change themselves.
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement).closest('a');
      const href = anchor?.getAttribute('href');
      if (event.defaultPrevented || !anchor || !pageRef.current?.contains(anchor) || !href?.startsWith('?') || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const next = new URLSearchParams(href.slice(1)).get('step') ?? START;
      if (next === PROGRAM_STEP && readStep() !== PROGRAM_STEP) { setAnswers({}); setProposals({}); setBackToReview(false); }
      go(next);
    };
    document.addEventListener('click', follow);
    return () => { document.removeEventListener('click', follow); };
  });

  const pickedFor = (entry: Check) => answers[entry.id] ?? proposals[entry.id]?.answers ?? [];
  const onContinue = () => {
    if (!check) return;
    const picked = pickedFor(check);
    if (!evaluate(check, picked)) {
      setError(check.id === PROGRAM_STEP ? 'Select the rule to check the form against' : check.ask.type === 'checkbox' ? 'Select each kind of signer the form names, or select Not sure' : 'Select the answer that matches the form, or select Not sure');
      return;
    }
    setAnswers((current) => ({ ...current, [check.id]: picked }));
    const next = backToReview ? REVIEW : flow[flow.indexOf(check.id) + 1];
    if (next === REVIEW) setBackToReview(false);
    go(next);
  };
  const firstCheck = flow[flow.indexOf(READ_STEP) + 1];
  const change = (checkId: string) => { setBackToReview(true); go(checkId); };
  const previous = flow.indexOf(step) > 0 ? flow[flow.indexOf(step) - 1] : START;
  const screenClass = `checker-screen${entering ? ' is-entering' : ''}`;

  let screen: ReactNode;
  if (check) {
    screen = (
      <div className={screenClass} key={check.id}>
        <BackLink to={previous} onBack={() => { goBack(previous); }} />
        <StepIndicator step={step} checks={checks} />
        <Question
          check={check}
          picked={pickedFor(check)}
          proposal={proposals[check.id]}
          error={error}
          headingRef={headingRef}
          onPick={(picked) => { setError(null); setAnswers((current) => ({ ...current, [check.id]: picked })); }}
          onContinue={onContinue}
        />
      </div>
    );
  } else if (step === READ_STEP) {
    screen = (
      <div className={screenClass} key={READ_STEP}>
        <BackLink to={PROGRAM_STEP} onBack={() => { goBack(PROGRAM_STEP); }} />
        <ReadFormScreen
          checks={checks}
          headingRef={headingRef}
          onRead={(found) => {
            // A new read replaces earlier answers, so each pick is shown for the person to confirm again.
            setAnswers((current) => ({ [PROGRAM_STEP]: current[PROGRAM_STEP] ?? [] }));
            setProposals(found);
            go(firstCheck);
          }}
          onSkip={() => { setProposals({}); go(firstCheck); }}
        />
      </div>
    );
  } else if (step === REVIEW) {
    screen = (
      <div className={`${screenClass} checker-review-screen`} key={REVIEW}>
        <BackLink to={previous} onBack={() => { goBack(previous); }} />
        <h1 ref={headingRef} tabIndex={-1} className="checker-answer" data-testid="text-answer">
          <span className="checker-figure">{answer.figure}</span> <span className="checker-figure-words">{answer.words}</span>
        </h1>
        <p className="checker-summary" data-testid="text-review-summary">{answer.breakdown}</p>
        {program === 'snap' || program === 'medicaid' ? null : programLines(checks, findings).map((line) => <p key={line} className="checker-summary">{line}</p>)}
        <p className="checker-next">{answer.next}</p>
        <p className="checker-actions no-print">
          <button type="button" className="usa-button checker-primary" onClick={() => { window.print(); }} data-testid="button-print-review">Print the review</button>
          <a href={stepHref(MODEL)} data-testid="link-model-form">Get the model form</a>
          <a href={stepHref(PROGRAM_STEP)} data-testid="link-check-again">Check another form</a>
        </p>
        <h2 className="checker-review-title">Part by part</h2>
        <dl className="checker-review">
          {checks.map((entry, index) => {
            const finding = findings[index];
            const shownPrograms = entry.programs.filter((id) => program === 'both' || id === program);
            return (
              <div key={entry.id} className="checker-review-row" data-testid={`row-review-${entry.id}`}>
                <dt>{entry.name}<span className="checker-program-tags"> ({shownPrograms.map((id) => PROGRAMS[id].name).join(' and ')})</span></dt>
                <dd>
                  {finding ? <StatusLabel verdict={finding.verdict} /> : <span className="checker-status checker-status-unsure">Not answered</span>}
                  <p>{finding ? finding.finding : 'You have not answered this question yet.'}</p>
                  <div className="checker-row-links">
                    <a className="checker-change no-print" href={stepHref(entry.id)} onClick={(event) => { event.preventDefault(); change(entry.id); }}>
                      {finding ? 'Change' : 'Answer'}<span className="sr-only"> {entry.name.toLowerCase()}</span>
                    </a>
                    <RuleTip check={entry} />
                  </div>
                </dd>
              </div>
            );
          })}
        </dl>
        <details className="checker-tip no-print">
          <summary>What the labels mean</summary>
          <ul className="checker-tip-panel checker-key">
            {VERDICTS.map((verdict) => <li key={verdict}><StatusLabel verdict={verdict} /> {STATUS_MEANINGS[verdict]}</li>)}
          </ul>
        </details>
        <p className="checker-private no-print">Nothing you type is sent. Your answers clear when you close this tab.</p>
      </div>
    );
  } else if (step === NEED) {
    const ticked = answers[NEED] ?? [];
    const matches = needMatches(ticked);
    screen = (
      <div className={`${screenClass} need-step`} key={NEED}>
        <BackLink to={START} onBack={() => { goBack(START); }} />
        <h1 ref={headingRef} tabIndex={-1}>{NEED_FORM.title}</h1>
        <p className="checker-intro">{NEED_FORM.intro}</p>
        {/* The answer comes first and updates as boxes are ticked, so it is never below a long list. */}
        <div className="need-result" role="status" aria-live="polite" data-testid="need-result">
          <p>{matches.length > 0 ? NEED_FORM.some : NEED_FORM.none}</p>
          {matches.length > 0 ? (
            <ul>
              {matches.map((item) => (
                <li key={item.id}>
                  {item.note} (
                  {item.cites.map((cite, index) => <span key={cite.detail + cite.source}>{index > 0 ? ', ' : ''}<SourceLink source={needCitation(cite)} /></span>)}
                  )
                </li>
              ))}
            </ul>
          ) : null}
          <p>{NEED_FORM.ask}</p>
        </div>
        <fieldset className="usa-fieldset need-list">
          <legend className="sr-only">Ways to skip a medical form</legend>
          {NEED_FORM.items.map((item) => (
            <div key={item.id} className="usa-checkbox need-item">
              <input
                className="usa-checkbox__input usa-checkbox__input--tile"
                id={`need-${item.id}`}
                type="checkbox"
                data-testid={`need-${item.id}`}
                checked={ticked.includes(item.id)}
                onChange={(event) => { setAnswers((current) => ({ ...current, [NEED]: event.target.checked ? [...(current[NEED] ?? []), item.id] : (current[NEED] ?? []).filter((value) => value !== item.id) })); }}
              />
              <label className="usa-checkbox__label" htmlFor={`need-${item.id}`}>{item.label} <span className="need-programs">({item.programs.map((program) => PROGRAMS[program].name).join(' and ')})</span></label>
            </div>
          ))}
        </fieldset>
        <p className="checker-actions no-print">
          <a className="usa-button checker-primary" href={stepHref(PROGRAM_STEP)}>Check a form</a>
          <a href={stepHref(LETTER_STEP)}>Make a short letter</a>
          <a href={stepHref(MODEL)}>Get the model form</a>
        </p>
      </div>
    );
  } else if (step === LETTER_STEP) {
    const lines = buildLetter({ name: letter.name, programs: letter.programs, groups: letter.groups, duration: letter.duration, note: letter.note });
    const toggleProgram = (program: Program, on: boolean) => { setLetterField({ programs: on ? [...letter.programs, program] : letter.programs.filter((value) => value !== program) }); };
    screen = (
      <div className={`${screenClass} letter-step`} key={LETTER_STEP}>
        <BackLink to={START} onBack={() => { goBack(START); }} />
        <h1 ref={headingRef} tabIndex={-1}>{LETTER.title}</h1>
        <p className="checker-intro">{LETTER.intro}</p>
        <form className="letter-form model-form no-print" aria-label="Fill in the letter" onSubmit={(event) => { event.preventDefault(); }}>
          <div className="model-form-field"><label className="usa-label" htmlFor={`${letterId}-name`}>Person's name</label><input className="usa-input" id={`${letterId}-name`} autoComplete="off" value={letter.name} onChange={(event) => { setLetterField({ name: event.target.value }); }} /></div>
          <fieldset>
            <legend>Which rule is the letter for?</legend>
            <div className="model-form-choices">
              <label><input type="checkbox" data-testid="letter-program-snap" checked={letter.programs.includes('snap')} onChange={(event) => { toggleProgram('snap', event.target.checked); }} /> SNAP</label>
              <label><input type="checkbox" data-testid="letter-program-medicaid" checked={letter.programs.includes('medicaid')} onChange={(event) => { toggleProgram('medicaid', event.target.checked); }} /> Medicaid</label>
            </div>
          </fieldset>
          {letter.programs.includes('medicaid') ? (
            <fieldset>
              <legend>Which Medicaid group is the person in? Tick each one that applies.</legend>
              <div className="model-form-list">
                {MODEL_FORM.frailCategories.map((label, index) => (
                  <label key={label}><input type="checkbox" checked={letter.groups.includes(index)} onChange={(event) => { setLetterField({ groups: event.target.checked ? [...letter.groups, index] : letter.groups.filter((value) => value !== index) }); }} /> {label}</label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <fieldset>
            <legend>How long is this expected to last?</legend>
            <div className="model-form-choices">
              {MODEL_FORM.durations.map((label) => <label key={label}><input type="radio" name="letter-duration" checked={letter.duration === label} onChange={() => { setLetterField({ duration: label }); }} /> {label}</label>)}
            </div>
          </fieldset>
          <div className="model-form-field">
            <label className="usa-label" htmlFor={`${letterId}-note`}>Condition or limits (optional)</label>
            <span className="usa-hint model-form-hint" id={`${letterId}-note-hint`}>{MODEL_FORM.conditionHint}</span>
            <textarea className="usa-textarea" id={`${letterId}-note`} rows={2} aria-describedby={`${letterId}-note-hint`} value={letter.note} onChange={(event) => { setLetterField({ note: event.target.value }); }} />
          </div>
          <div className="model-form-pair">
            <div className="model-form-field"><label className="usa-label" htmlFor={`${letterId}-signer`}>Your name</label><input className="usa-input" id={`${letterId}-signer`} autoComplete="off" value={letter.signer} onChange={(event) => { setLetterField({ signer: event.target.value }); }} /></div>
            <div className="model-form-field"><label className="usa-label" htmlFor={`${letterId}-title`}>Your title</label><input className="usa-input" id={`${letterId}-title`} autoComplete="off" value={letter.title} onChange={(event) => { setLetterField({ title: event.target.value }); }} /></div>
          </div>
          <div className="model-form-pair">
            <div className="model-form-field"><label className="usa-label" htmlFor={`${letterId}-phone`}>Phone</label><input className="usa-input" id={`${letterId}-phone`} autoComplete="off" value={letter.phone} onChange={(event) => { setLetterField({ phone: event.target.value }); }} /></div>
            <div className="model-form-field"><label className="usa-label" htmlFor={`${letterId}-date`}>Date</label><input className="usa-input" id={`${letterId}-date`} autoComplete="off" value={letter.date} onChange={(event) => { setLetterField({ date: event.target.value }); }} /></div>
          </div>
        </form>
        <article className="letter" aria-label="The letter" data-testid="letter">
          {lines.map((line) => <p key={line}>{line}</p>)}
          <p className="letter-sign">
            Signature: ______________________<br />
            {letter.signer || '______________________'}<br />
            {letter.title || '______________________'}<br />
            {letter.phone || '______________________'}<br />
            Date: {letter.date || '____________'}
          </p>
        </article>
        <p className="checker-actions no-print">
          <button type="button" className="usa-button checker-primary" onClick={() => { window.print(); }} data-testid="button-print-letter">Print the letter</button>
          <a href={stepHref(NEED)}>Do I need a form?</a>
          <a href={stepHref(MODEL)}>Get the model form</a>
        </p>
      </div>
    );
  } else if (step === MODEL) {
    screen = (
      <div className={`${screenClass} model-form-step`} key={MODEL}>
        <BackLink to={START} onBack={() => { goBack(START); }} />
        <h1 ref={headingRef} tabIndex={-1}>A model form that follows the rules</h1>
        <p className="checker-intro">Agencies decide which forms they take, so ask the worker first. Fill it in here or print it blank.</p>
        <form className="model-form" aria-labelledby="model-form-title" onSubmit={(event) => { event.preventDefault(); }}>
          <h2 id="model-form-title">{MODEL_FORM.title}</h2>
          <p className="model-form-note">{MODEL_FORM.note}</p>
          <div className="model-form-pair">
            <div className="model-form-field"><label className="usa-label" htmlFor={ids.person}>Person's name</label><input className="usa-input" id={ids.person} autoComplete="off" /></div>
            <div className="model-form-field"><label className="usa-label" htmlFor={ids.caseNumber}>Case number, if known</label><input className="usa-input" id={ids.caseNumber} autoComplete="off" /></div>
          </div>
          <fieldset>
            <legend>{MODEL_FORM.question}</legend>
            <div className="model-form-choices">
              <label><input type="radio" name="answer" value="yes" /> Yes</label>
              <label><input type="radio" name="answer" value="no" /> No</label>
            </div>
          </fieldset>
          <fieldset>
            <legend>If yes, for how long?</legend>
            <div className="model-form-choices">
              {MODEL_FORM.durations.map((label) => <label key={label}><input type="radio" name="how-long" value={label} /> {label}</label>)}
            </div>
          </fieldset>
          <div className="model-form-field">
            <label className="usa-label" htmlFor={ids.condition}>Condition or limits (optional)</label>
            <span className="usa-hint model-form-hint" id={`${ids.condition}-hint`}>{MODEL_FORM.conditionHint}</span>
            <textarea className="usa-textarea" id={ids.condition} rows={2} aria-describedby={`${ids.condition}-hint`} />
          </div>
          <fieldset>
            <legend>Medicaid (optional). {MODEL_FORM.frailQuestion}</legend>
            <div className="model-form-list">
              {MODEL_FORM.frailCategories.map((label) => <label key={label}><input type="checkbox" name="medicaid" /> {label}</label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Who is signing? Pick one.</legend>
            <div className="model-form-choices">
              {MODEL_FORM.signers.map((label) => <label key={label}><input type="radio" name="signer" value={label} /> {label}</label>)}
            </div>
            <div className="model-form-field">
              <label className="usa-label" htmlFor={ids.otherSigner}>Other medical staff the agency accepts</label>
              <input className="usa-input" id={ids.otherSigner} autoComplete="off" />
            </div>
          </fieldset>
          <div className="model-form-pair">
            <div className="model-form-field"><label className="usa-label" htmlFor={ids.signerName}>Name</label><input className="usa-input" id={ids.signerName} autoComplete="off" /></div>
            <div className="model-form-field"><label className="usa-label" htmlFor={ids.signerTitle}>Title and organization</label><input className="usa-input" id={ids.signerTitle} autoComplete="off" /></div>
            <div className="model-form-field"><label className="usa-label" htmlFor={ids.signerPhone}>Phone</label><input className="usa-input" id={ids.signerPhone} autoComplete="off" /></div>
            <div className="model-form-field"><label className="usa-label" htmlFor={ids.signerDate}>Date</label><input className="usa-input" id={ids.signerDate} autoComplete="off" /></div>
          </div>
          <p className="model-form-signature">Signature <span aria-hidden="true" /></p>
          <p className="model-form-footer">{MODEL_FORM.otherWays} Based on {SOURCES.rule.label}(c)(2) and (l).</p>
          <p className="model-form-actions no-print">
            <button type="button" className="usa-button checker-primary" onClick={() => { window.print(); }} data-testid="button-print-form">Print the form</button>
            <button type="reset" className="usa-button usa-button--unstyled checker-text-button" data-testid="button-clear-form">Clear the form</button>
          </p>
        </form>
        <details className="checker-tip no-print">
          <summary>Why each part of the form is there</summary>
          <div className="checker-tip-panel">
            <table className="tool-table">
              <caption className="sr-only">The reason and source for each part of the form</caption>
              <thead>
                <tr><th scope="col">Part</th><th scope="col">Why</th><th scope="col">Source</th></tr>
              </thead>
              <tbody>
                {MODEL_FORM.why.map((item) => (
                  <tr key={item.field}>
                    <td data-label="Part">{item.field}</td>
                    <td data-label="Why">{item.reason}</td>
                    <td data-label="Source">
                      {'source' in item
                        ? <SourceLink source={{ ...SOURCES[item.source as SourceKey], detail: 'detail' in item ? String(item.detail) : null }} />
                        : 'Not in the rule'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>What a form should leave off:</p>
            <ul>
              {MODEL_FORM.leaveOff.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </details>
      </div>
    );
  } else {
    screen = (
      <div className="checker-start">
        <header className="page-head">
          <p className="eyebrow"><Link href="/tools">Tools</Link></p>
          <h1 ref={headingRef} tabIndex={-1}>{TOOL_NAME}</h1>
          <p className="lede">See the least the federal work rules for the Supplemental Nutrition Assistance Program (SNAP) and Medicaid ask for a medical exemption, and check a form against it one part at a time. Your State or county runs the program and may ask for more.</p>
        </header>
        <p className="checker-start-actions">
          <a className="usa-button checker-primary" href={stepHref(PROGRAM_STEP)} data-testid="button-start">Check a form</a>
          <a href={stepHref(NEED)}>Do I need a form?</a>
          <a href={stepHref(LETTER_STEP)}>Make a short letter</a>
          <a href={stepHref(MODEL)}>Get a blank model form</a>
        </p>
        <p className="checker-private">You can have it read the form from a file or photo. Nothing you type or upload is sent.</p>
        <p className="checker-byline">Built from the rules' own text, read on their official pages on {longDate(CHECKED_ON)}.</p>
        <section className="checker-questions" aria-labelledby="questions-title">
          <h2 id="questions-title">Common questions</h2>
          {AUDIENCES.map((audience) => (
            <details key={audience.id} className="checker-tip checker-question" data-testid={`card-audience-${audience.id}`}>
              <summary>{audience.who}</summary>
              <div className="checker-tip-panel">
                <p>{audience.answer}</p>
                <p><a href={stepHref(AUDIENCE_STEPS[audience.target])}>{audience.link}</a></p>
              </div>
            </details>
          ))}
        </section>
      </div>
    );
  }

  const onQuestion = Boolean(check);
  return (
    <div className="form-checker tool-page uswds-tool" data-screen={check ? 'question' : step || 'start'} ref={pageRef}>
      <ToolBar
        name={TOOL_NAME}
        links={onQuestion ? [{ href: '/tools', label: 'All tools' }] : [
          { href: stepHref(PROGRAM_STEP), label: 'Check a form' },
          { href: stepHref(NEED), label: 'Need a form?' },
          { href: stepHref(LETTER_STEP), label: 'Letter' },
          { href: stepHref(MODEL), label: 'Model form' },
          { href: '#tool-about-title', label: 'How it works' },
          { href: '/tools', label: 'All tools' },
        ]}
      />
      {screen}
      {!onQuestion && (
        <ToolAbout>
          <ToolWalkthrough video={TOOL_VIDEOS['medical-exemption-form-checker']} name={TOOL_NAME} />
          <ToolFacts
            facts={[
              { term: 'Checked against', detail: <><SourceLink source={{ label: `${SOURCES.rule.label}(c)(2) and (l)`, url: SOURCES.rule.url, checkedOn: null }} />, <SourceLink source={{ label: `${SOURCES.frailRule.label}`, url: SOURCES.frailRule.url, checkedOn: null }} /> and <SourceLink source={{ label: `${SOURCES.medicaidVerify.label}`, url: SOURCES.medicaidVerify.url, checkedOn: null }} />, on {longDate(CHECKED_ON)}, as changed by <SourceLink source={{ ...SOURCES.frailRuling, checkedOn: null }} /></> },
              { term: 'Covers', detail: 'The federal rules for people who are unfit for work (SNAP) or medically frail (Medicaid)' },
              { term: 'Leaves out', detail: 'State and agency rules that add to the federal rules' },
              { term: 'No internet', detail: <a href={OFFLINE_URL} download data-testid="link-offline-copy">Save the checker as one file</a> },
            ]}
          />
          <h3>Why I built it</h3>
          <p>
            Some agency forms ask for more than the federal rules, such as a required diagnosis or a shorter list of
            people who can sign. This lets anyone holding a form see where, with the rules' own words.
            H.R. 1 changed the work rules for SNAP and Medicaid. This shows the least the federal rules require, so anyone
            working to cut paperwork can start from the same bar.
          </p>
          <h3>Use it with clients</h3>
          <ul>
            <li>Ask the worker first. SNAP needs no statement when it is clear the person cannot work, and for Medicaid the State checks its own records first.</li>
            <li>Check the form the person was given, then print the review to show where it asks for more than the rule.</li>
            <li>Have the checker read the form from a PDF or a phone photo. It picks a first answer to each question and shows the line it read, and you confirm each one. Use a blank form when you have one.</li>
            <li>Print the model form for a doctor, nurse, social worker or anyone else the rule lists to fill in. It covers SNAP and Medicaid. The agency decides which forms it takes.</li>
            <li>At an outreach table with no internet, use the <a href={OFFLINE_URL} download>one-file copy</a>. It holds every question, the rule's words and the model form.</li>
          </ul>
          <h3>For agency staff who write the form</h3>
          <p>
            Answer the questions for your own form. The review shows each part with the rules' own words one click away,
            and prints them beside each part. The model form shows one way to ask only what the rules ask, with the
            reason and source for each part under "Why each part of the form is there."
          </p>
          <h3>How the results are worked out</h3>
          <ul>
            <li>Each answer gives one result under that part of the rule. For SNAP, a form that names all 7 kinds of signer the rule lists follows it, and one that drops any of them leaves something out. The rule lets an agency add signers.</li>
            <li>
              For Medicaid, a form that asks whether the person is in one of the five groups follows the rule. A form that
              also asks whether the condition limits meeting the work rule asks for more. A federal court set that test
              aside on October 29, 2026 (<SourceLink source={{ ...SOURCES.frailRuling, label: `${SOURCES.frailRuling.label}, Doc. 147` }} />). On December 28,
              2026, a second court also vacated the 12-month claims look-back, the 5-year substance use recovery cutoff and
              the limit on signed statements (<SourceLink source={SOURCES.taylorRuling} />). The rule says a State keeps a
              list of conditions and a way to ask when one is missing.
            </li>
            <li>The rules were read on their official pages on {longDate(CHECKED_ON)}. They are the federal rules, the least any form can ask for. States and some counties run SNAP and Medicaid. They can ask for more. Check with the agency that gave you the form.</li>
            <li>
              A 2025 federal law changed the exceptions to SNAP's 3-month time limit. People whose health keeps them from
              working are still on the list. Homeless people, veterans and former foster youth are not (<SourceLink source={SOURCES.timeLimit} />).
            </li>
            <li>
              Medicaid's work rule started January 1, 2027, or earlier in States that chose to start sooner. CMS can give a State
              more time, up to December 31, 2028, if the State shows a good faith effort to start it
              (<SourceLink source={{ ...SOURCES.goodFaith, label: `${SOURCES.goodFaith.label}(c)` }} />). With CMS's approval, a State can also hold off on denying or ending
              Medicaid under the rule for applications and renewals that start through June 30, 2027. It still has to
              check who meets the rule (<SourceLink source={SOURCES.holdHarmless} />). People who are medically frail are left out of
              it (<SourceLink source={SOURCES.frailCategories} />).
            </li>
            <li>Your answers stay in this browser tab, so a reload keeps them. They clear when you close the tab. Nothing you type is sent.</li>
            <li>
              A form you have it read stays in this browser too. PDF text is read with pdf.js, and a photo or scanned
              page with Tesseract, both running here and loaded from this site. The checker's text reader looks for the
              words each part of the rule is about, such as the signers the SNAP rule lists, and picks an answer only
              when it finds them. A part it finds nothing for is left for you to answer. What it read is not stored.
            </li>
            <li>Tests check that every link goes to an official page and that the model form prints on one Letter page.</li>
          </ul>
          <details>
            <summary>Words used on this page</summary>
            <dl className="checker-terms">
              {GLOSSARY.map((entry) => (
                <div key={entry.term}>
                  <dt>{entry.term}</dt>
                  <dd>
                    {entry.meaning}
                    {entry.source ? <> (<SourceLink source={SOURCES[entry.source as SourceKey]} />)</> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </ToolAbout>
      )}
    </div>
  );
}
