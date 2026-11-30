import './snap-medical-exemption-form-checker.css';
import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { SourceLink, ToolAbout, ToolBar, ToolFacts } from '@/components/tool-parts';
import {
  AUDIENCES,
  CHECKED_ON,
  CHECKS,
  GLOSSARY,
  MODEL_FORM,
  OFFLINE_FILE,
  SOURCES,
  STATUS_LABELS,
  VERDICTS,
  evaluate,
  longDate,
  ruleCitation,
  summarize,
  type Check,
  type SourceKey,
  type Verdict,
} from '@/tools/snap-medical-exemption-form-checker/form-checker.ts';

// The checker is a GOV.UK question flow: a start screen, one question per screen for each check, a review of the
// whole form and the model form. Each screen has its own address (?step=), so the browser's Back button works.
const TOOL_NAME = 'SNAP medical exemption form checker';
const SITE_TITLE = `${TOOL_NAME} | Graham O’Neill`;
const OFFLINE_URL = `${import.meta.env.BASE_URL}${OFFLINE_FILE}`;
const REVIEW = 'review';
const MODEL = 'model-form';
const START = '';
const FLOW = [...CHECKS.map((check) => check.id), REVIEW];
const SCREEN_TITLES: Record<string, string> = { [REVIEW]: 'Your form compared with the rule', [MODEL]: 'A model form that follows the rule' };
const STEP_LABELS: Record<string, string> = { ...Object.fromEntries(CHECKS.map((check) => [check.id, check.name])), [REVIEW]: 'Review' };
const AUDIENCE_STEPS: Record<string, string> = { check: CHECKS[0].id, [MODEL]: MODEL };
const STATUS_MEANINGS: Record<Verdict, string> = {
  follows: 'The form asks what the rule asks.',
  'asks-more': 'The form asks for something the rule does not.',
  'leaves-out': 'The form leaves out a kind of signer, or a way to qualify, that the rule allows.',
  mixed: 'Part of it matches the rule, and part goes further.',
  unsure: 'You were not sure what the form says. Look at that part again.',
};

type Answers = Record<string, string[]>;

const stepHref = (step: string) => (step === START ? '?' : `?step=${step}`);
const readStep = () => {
  const step = new URLSearchParams(window.location.search).get('step') ?? START;
  return [...FLOW, MODEL].includes(step) ? step : START;
};

function StatusLabel({ verdict }: { verdict: Verdict }) {
  return <span className={`checker-status checker-status-${verdict}`}>{STATUS_LABELS[verdict]}</span>;
}

/** The USWDS step indicator: one segment per check and the review, with the current step named in words. */
function StepIndicator({ step }: { step: string }) {
  const current = FLOW.indexOf(step);
  return (
    <div className="checker-steps">
      <ol className="checker-steps-segments" aria-label="Progress">
        {FLOW.map((id, index) => {
          let state = 'to-do';
          if (index < current) state = 'complete';
          if (index === current) state = 'current';
          return (
            <li key={id} className={`checker-steps-segment is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="checker-steps-label">
                {STEP_LABELS[id]}
                {state === 'complete' && <span className="sr-only"> (done)</span>}
                {state === 'to-do' && <span className="sr-only"> (not done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="checker-steps-count">
        Step {current + 1} of {FLOW.length}<span className="checker-steps-name">: {STEP_LABELS[step]}</span>
      </p>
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

/** The rule for one check: its plain words, its own words and the paragraph it comes from. */
function RuleWords({ check }: { check: Check }) {
  return (
    <>
      <p>{check.plain}</p>
      <p className="checker-quote">In the rule’s words: {check.rule}</p>
      <p className="checker-cite"><SourceLink source={ruleCitation(check)} /></p>
    </>
  );
}

function Question({ check, picked, error, headingRef, onPick, onContinue }: {
  check: Check;
  picked: string[];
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
        <div className="checker-error-summary" role="alert" tabIndex={-1} ref={summaryRef} aria-labelledby={`${id}-problem`} data-testid="error-summary">
          <h2 id={`${id}-problem`}>There is a problem</h2>
          <ul>
            <li>
              <a href={`#${firstInput}`} onClick={(event) => { event.preventDefault(); document.getElementById(firstInput)?.focus(); }}>{error}</a>
            </li>
          </ul>
        </div>
      )}
      <form onSubmit={submit} noValidate>
        <fieldset className={`checker-fieldset${error ? ' has-error' : ''}`} aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}>
          <legend className="checker-legend">
            <span className="checker-caption">{TOOL_NAME}</span>
            <h1 ref={headingRef} tabIndex={-1} data-testid="text-question">{check.ask.question}</h1>
          </legend>
          <p className="checker-hint" id={`${id}-hint`}>{check.ask.hint}</p>
          {error && <p className="checker-error-message" id={`${id}-error`}><span className="sr-only">Error: </span>{error}</p>}
          <div className={`checker-options is-${check.ask.type}`}>
            {check.ask.answers.map((answer, index) => (
              <div key={answer.id}>
                {index === firstExclusive && index > 0 && <p className="checker-or">or</p>}
                <div className="checker-option">
                  <input
                    id={`${id}-${answer.id}`}
                    type={isBox ? 'checkbox' : 'radio'}
                    name={check.id}
                    value={answer.id}
                    checked={picked.includes(answer.id)}
                    onChange={() => { toggle(answer.id, Boolean(answer.exclusive)); }}
                    data-testid={`answer-${check.id}-${answer.id}`}
                  />
                  <label htmlFor={`${id}-${answer.id}`}>{answer.label}</label>
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="button" data-testid="button-continue">Continue</button>
      </form>
      <details className="tool-trace checker-rule">
        <summary>What the rule says about this</summary>
        <div><RuleWords check={check} /></div>
      </details>
    </>
  );
}

export default function SnapMedicalExemptionFormChecker() {
  const [step, setStep] = useState(readStep);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState<string | null>(null);
  const [backToReview, setBackToReview] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const ids = { person: useId(), caseNumber: useId(), condition: useId(), otherSigner: useId(), signerName: useId(), signerTitle: useId(), signerPhone: useId(), signerDate: useId() };

  const check = CHECKS.find((entry) => entry.id === step);
  const findings = CHECKS.map((entry) => evaluate(entry, answers[entry.id] ?? []));
  const screenTitle = check ? check.ask.question : SCREEN_TITLES[step] ?? null;

  useEffect(() => {
    const onPop = () => { moved.current = true; setError(null); setStep(readStep()); };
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

  const go = (next: string) => {
    if (next === step) return;
    window.history.pushState({ formChecker: true }, '', `${window.location.pathname}${stepHref(next)}`);
    moved.current = true;
    setError(null);
    setStep(next);
  };
  const goBack = (fallback: string) => {
    if ((window.history.state as { formChecker?: boolean } | null)?.formChecker) window.history.back();
    else go(fallback);
  };
  // Links in the tool bar, the common questions and the screens point at ?step= addresses; this keeps the
  // answers in memory when one is followed instead of loading the page again.
  const followStepLinks = (event: MouseEvent<HTMLDivElement>) => {
    const anchor = (event.target as HTMLElement).closest('a');
    const href = anchor?.getAttribute('href');
    if (event.defaultPrevented || !anchor || !href?.startsWith('?') || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const next = new URLSearchParams(href.slice(1)).get('step') ?? START;
    if (next === CHECKS[0].id && step !== CHECKS[0].id) { setAnswers({}); setBackToReview(false); }
    go(next);
  };

  const onContinue = () => {
    if (!check) return;
    if (!evaluate(check, answers[check.id] ?? [])) {
      setError(check.ask.type === 'checkbox' ? 'Select each kind of signer the form names, or select Not sure' : 'Select the answer that matches the form, or select Not sure');
      return;
    }
    const next = backToReview ? REVIEW : FLOW[FLOW.indexOf(check.id) + 1];
    if (next === REVIEW) setBackToReview(false);
    go(next);
  };
  const change = (checkId: string) => { setBackToReview(true); go(checkId); };
  // The step before this one in the flow; the first question and the model form go back to the start.
  const previous = FLOW.indexOf(step) > 0 ? FLOW[FLOW.indexOf(step) - 1] : START;

  const caption = (children: ReactNode) => (
    <>
      <span className="checker-caption">{TOOL_NAME}</span>
      <h1 ref={headingRef} tabIndex={-1}>{children}</h1>
    </>
  );

  let screen: ReactNode;
  if (check) {
    screen = (
      <div className="checker-screen" key={check.id}>
        <BackLink to={previous} onBack={() => { goBack(previous); }} />
        <StepIndicator step={step} />
        <Question
          check={check}
          picked={answers[check.id] ?? []}
          error={error}
          headingRef={headingRef}
          onPick={(picked) => { setError(null); setAnswers((current) => ({ ...current, [check.id]: picked })); }}
          onContinue={onContinue}
        />
      </div>
    );
  } else if (step === REVIEW) {
    screen = (
      <div className="checker-screen checker-review-screen">
        <BackLink to={previous} onBack={() => { goBack(previous); }} />
        <StepIndicator step={step} />
        {caption(SCREEN_TITLES[REVIEW])}
        <p className="checker-summary" data-testid="text-review-summary">{summarize(findings)}</p>
        <p className="checker-review-note">Each part of the form is on the left. The rule for that part is beside it, in plain words and in its own words, with a link to {SOURCES.rule.label}.</p>
        <ul className="checker-review" aria-label="Each part of the form">
          {CHECKS.map((entry, index) => {
            const finding = findings[index];
            return (
              <li key={entry.id} className="checker-review-row" data-testid={`row-review-${entry.id}`}>
                <div className="checker-review-form">
                  <h2>{entry.name}</h2>
                  {finding ? <StatusLabel verdict={finding.verdict} /> : <span className="checker-status checker-status-unsure">Not answered</span>}
                  <p>{finding ? finding.finding : 'You have not answered this question yet.'}</p>
                  <a className="checker-change no-print" href={stepHref(entry.id)} onClick={(event) => { event.preventDefault(); change(entry.id); }}>
                    {finding ? 'Change' : 'Answer'}<span className="sr-only"> {entry.name.toLowerCase()}</span>
                  </a>
                </div>
                <div className="checker-review-rule">
                  <p className="checker-review-rule-title">The rule</p>
                  <RuleWords check={entry} />
                </div>
              </li>
            );
          })}
        </ul>
        <ul className="checker-key" aria-label="What each result means">
          {VERDICTS.map((verdict) => <li key={verdict}><StatusLabel verdict={verdict} /> {STATUS_MEANINGS[verdict]}</li>)}
        </ul>
        <p className="checker-actions no-print">
          <button type="button" className="button" onClick={() => { window.print(); }} data-testid="button-print-review">Print the review</button>
          <a className="button secondary" href={stepHref(MODEL)} data-testid="link-model-form">See a model form</a>
          <a className="checker-again" href={stepHref(CHECKS[0].id)} data-testid="link-check-again">Check another form</a>
        </p>
        <p className="checker-private no-print">Nothing you entered is saved or sent.</p>
      </div>
    );
  } else if (step === MODEL) {
    screen = (
      <div className="checker-screen model-form-step">
        <BackLink to={START} onBack={() => { goBack(START); }} />
        {caption(SCREEN_TITLES[MODEL])}
        <p className="checker-intro">
          An agency could use this form. It asks one question and lists every kind of person the rule lets sign.
          Agencies decide which forms they take, so ask your worker before you use it. Fill it in here or by hand.
          Printing this page prints the form only. Nothing you type is saved or sent.
        </p>
        <form className="model-form" aria-labelledby="model-form-title" onSubmit={(event) => { event.preventDefault(); }}>
          <h2 id="model-form-title">{MODEL_FORM.title}</h2>
          <p className="model-form-note">{MODEL_FORM.note}</p>
          <div className="model-form-pair">
            <div className="model-form-field"><label htmlFor={ids.person}>Person’s name</label><input id={ids.person} autoComplete="off" /></div>
            <div className="model-form-field"><label htmlFor={ids.caseNumber}>Case number, if known</label><input id={ids.caseNumber} autoComplete="off" /></div>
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
            <label htmlFor={ids.condition}>Condition or limits (optional)</label>
            <span className="screen-field-hint" id={`${ids.condition}-hint`}>{MODEL_FORM.conditionHint}</span>
            <textarea id={ids.condition} rows={2} aria-describedby={`${ids.condition}-hint`} />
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
              <label htmlFor={ids.otherSigner}>Other medical staff the agency accepts</label>
              <input id={ids.otherSigner} autoComplete="off" />
            </div>
          </fieldset>
          <div className="model-form-pair">
            <div className="model-form-field"><label htmlFor={ids.signerName}>Name</label><input id={ids.signerName} autoComplete="off" /></div>
            <div className="model-form-field"><label htmlFor={ids.signerTitle}>Title and organization</label><input id={ids.signerTitle} autoComplete="off" /></div>
            <div className="model-form-field"><label htmlFor={ids.signerPhone}>Phone</label><input id={ids.signerPhone} autoComplete="off" /></div>
            <div className="model-form-field"><label htmlFor={ids.signerDate}>Date</label><input id={ids.signerDate} autoComplete="off" /></div>
          </div>
          <p className="model-form-signature">Signature <span aria-hidden="true" /></p>
          <p className="model-form-footer">{MODEL_FORM.otherWays} Based on {SOURCES.rule.label}(c)(2) and (l).</p>
          <p className="model-form-actions no-print">
            <button type="button" className="button" onClick={() => { window.print(); }} data-testid="button-print-form">Print the form</button>
            <button type="reset" className="button secondary" data-testid="button-clear-form">Clear the form</button>
          </p>
        </form>
        <details className="tool-trace no-print">
          <summary>Why each part of the form is there</summary>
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
        </details>
      </div>
    );
  } else {
    screen = (
      <>
        <header className="page-head">
          <p className="eyebrow"><Link href="/tools">Tools</Link></p>
          <h1 ref={headingRef} tabIndex={-1}>{TOOL_NAME}</h1>
          <p className="lede">Have a SNAP medical exemption form in front of you? Check it against the federal rule.</p>
          <p>
            It helps the person asked for the form, the provider asked to sign it, caseworkers, and outreach and
            agency staff.
          </p>
          <ToolFacts
            facts={[
              { term: 'Checked against', detail: <><SourceLink source={{ label: `${SOURCES.rule.label}(c)(2) and (l)`, url: SOURCES.rule.url }} />, on {longDate(CHECKED_ON)}</> },
              { term: 'Covers', detail: 'The federal rule for people who are unfit for work' },
              { term: 'Leaves out', detail: 'Agency rules that add to the federal rule' },
              { term: 'No internet', detail: <a href={OFFLINE_URL} download data-testid="link-offline-copy">Save the checker as one file</a> },
            ]}
          />
        </header>
        <div className="tool-workspace">
          <div className="checker-start">
            <h2>Before you start</h2>
            <p>You answer {CHECKS.length} questions about the form, one at a time. If you can’t tell, choose Not sure.</p>
            <p>Then you see each part of the form beside the rule’s own words, with a link to the rule. You can print it.</p>
            <p>Nothing you enter is saved or sent.</p>
            <p><a className="button checker-start-button" href={stepHref(CHECKS[0].id)} data-testid="button-start">Start now</a></p>
            <p>Need a form instead? <a href={stepHref(MODEL)}>See a model form that follows the rule</a>.</p>
          </div>
          <aside className="tool-answer checker-questions" aria-labelledby="questions-title">
            <h2 id="questions-title">Common questions</h2>
            {AUDIENCES.map((audience) => (
              <details key={audience.id} className="checker-question" data-testid={`card-audience-${audience.id}`}>
                <summary>{audience.who}</summary>
                <p>{audience.answer}</p>
                <a href={stepHref(AUDIENCE_STEPS[audience.target])}>{audience.link}</a>
              </details>
            ))}
          </aside>
        </div>
      </>
    );
  }

  return (
    // The click handler only routes clicks on ?step= links; every link stays a real link for the keyboard.
    <div className="form-checker tool-page" data-screen={check ? 'question' : step || 'start'} onClick={followStepLinks}>
      <ToolBar
        name={TOOL_NAME}
        links={[
          { href: stepHref(CHECKS[0].id), label: 'Check a form' },
          { href: stepHref(MODEL), label: 'Model form' },
          { href: '#tool-about-title', label: 'How it works' },
        ]}
      />
      {screen}
      <ToolAbout>
        <h3>Use it with clients</h3>
        <ul>
          <li>Ask the worker first. If it is clear the person cannot work, the rule lets the agency exempt them with no form.</li>
          <li>Check the form the person was given, then print the review to show where it asks for more than the rule.</li>
          <li>Print the model form for a doctor, nurse, physician assistant, psychologist or social worker to fill in. The agency decides which forms it takes.</li>
          <li>At an outreach table with no internet, use the <a href={OFFLINE_URL} download>one-file copy</a>. It holds every question, the rule’s words and the model form.</li>
        </ul>
        <h3>For agency staff who write the form</h3>
        <p>
          Answer the questions for your own form. The review shows each part beside the rule’s own words. The model
          form shows one way to ask only what the rule asks, with the reason and source for each part under “Why each
          part of the form is there.”
        </p>
        <h3>How the results are worked out</h3>
        <ul>
          <li>Each answer gives one result under that part of the rule. A form that names all 7 kinds of signer the rule lists follows it, and one that drops any of them leaves something out. The rule lets an agency add signers.</li>
          <li>I read the rule on its official page on {longDate(CHECKED_ON)}. It covers the federal rule only. An agency can have its own rules on top of it.</li>
          <li>
            A 2025 federal law changed the exceptions to SNAP’s 3-month time limit. People whose health keeps them from
            working are still on the list. Homeless people, veterans and former foster youth are not (<SourceLink source={SOURCES.timeLimit} />).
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
    </div>
  );
}
