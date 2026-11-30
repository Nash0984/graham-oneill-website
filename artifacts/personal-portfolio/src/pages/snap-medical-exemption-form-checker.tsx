import { useId, useRef, useState } from 'react';
import { Link } from 'wouter';
import { Choice, SourceLink, StepHeading, ToolAbout, ToolBar, ToolFacts } from '@/components/tool-parts';
import {
  AUDIENCES,
  CHECKED_ON,
  CHECKS,
  FORMS,
  GLOSSARY,
  MODEL_FORM,
  OFFLINE_FILE,
  SOURCES,
  STATUSES,
  STATUS_LABELS,
  formsWhere,
  longDate,
  ruleCitation,
  summarize,
  type SourceKey,
  type Status,
} from '@/tools/snap-medical-exemption-form-checker/form-checker.ts';

const OFFLINE_URL = `${import.meta.env.BASE_URL}${OFFLINE_FILE}`;
const STEPS = ['Pick a form', 'See what it asks', 'See a model form'];
const STATUS_MEANINGS: Record<Status, string> = {
  follows: 'The form asks what the rule asks.',
  'asks-more': 'The form asks for something the rule does not.',
  'leaves-out': 'The form leaves out a kind of signer, or a way to qualify, that the rule allows.',
  mixed: 'Part of it matches the rule, and part goes further.',
};

function StatusLabel({ status }: { status: Status }) {
  return <span className={`checker-status checker-status-${status}`}>{STATUS_LABELS[status]}</span>;
}

export default function SnapMedicalExemptionFormChecker() {
  const [formId, setFormId] = useState(FORMS[0].id);
  const form = FORMS.find((entry) => entry.id === formId) ?? FORMS[0];
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const ids = { person: useId(), caseNumber: useId(), condition: useId(), otherSigner: useId(), signerName: useId(), signerTitle: useId(), signerPhone: useId(), signerDate: useId() };
  const obviousOnForm = formsWhere('obvious', 'follows');
  const pickAndShow = (id: string) => {
    setFormId(id);
    resultsHeading.current?.focus();
  };

  return (
    <div className="form-checker tool-page">
      <ToolBar
        name="SNAP medical exemption form checker"
        links={[...STEPS.map((step, index) => ({ href: `#step-${index + 1}`, label: `${index + 1}. ${step}` })), { href: '#compare-title', label: 'Compare all six' }, { href: '#tool-about-title', label: 'How it works' }]}
      />
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>SNAP medical exemption form checker</h1>
        <p className="lede">
          Pick an agency’s SNAP medical exemption form. See where it asks for more than the federal rule, then fill in
          a one-page model form that asks only what the rule asks.
        </p>
        <ToolFacts
          facts={[
            { term: 'Checked', detail: <>Six agency forms and <SourceLink source={{ label: `${SOURCES.rule.label}(c)(2) and (l)`, url: SOURCES.rule.url }} />, on {longDate(CHECKED_ON)}</> },
            { term: 'Covers', detail: FORMS.map((entry) => entry.short).join(', ') },
            { term: 'Leaves out', detail: 'Other agencies’ forms. Six forms is a sample.' },
            { term: 'No internet', detail: <a href={OFFLINE_URL} download data-testid="link-offline-copy">Save the checker as one file</a> },
          ]}
        />
      </header>

      <section className="screen-step" aria-labelledby="step-1">
        <StepHeading id="step-1" number={1}>Pick a form</StepHeading>
        <div className="tool-workspace">
          <div>
            <Choice<string>
              label="Agency form"
              options={FORMS.map((entry) => ({ value: entry.id, label: entry.short }))}
              value={form.id}
              onChange={setFormId}
              testId="button-form"
            />
            <p className="checker-picked" aria-live="polite">
              <strong>{form.short}: {form.name}.</strong> {summarize(form)}{' '}
              <a href="#step-2">See each check</a>
            </p>
            <p className="checker-context">
              A 2025 federal law changed the exceptions to SNAP’s 3-month time limit. People whose health keeps them
              from working are still on the list. Homeless people, veterans and former foster youth are not (
              <SourceLink source={SOURCES.timeLimit} />). The rule lets a worker decide a clear case with no form, but
              only {obviousOnForm.join(' and ')} says so on its form.
            </p>
          </div>
          <aside className="tool-answer checker-questions" aria-labelledby="questions-title">
            <h2 id="questions-title">Common questions</h2>
            {AUDIENCES.map((audience) => (
              <details key={audience.id} className="checker-question" data-testid={`card-audience-${audience.id}`}>
                <summary>{audience.who}</summary>
                <p>{audience.answer}</p>
                <a href={`#${audience.target}`}>{audience.link}</a>
              </details>
            ))}
          </aside>
        </div>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>See what it asks</StepHeading>
        <h3 className="checker-form-name" ref={resultsHeading} tabIndex={-1} data-testid="text-form-name">{form.short}: {form.name}</h3>
        <p className="checker-form-meta">
          {form.agency}. Revised {form.revised}. <SourceLink source={{ label: 'Read the form', url: form.url }} />
          {form.also.map((source) => <span key={source.url}>; <SourceLink source={source} /></span>)}.
        </p>
        <p className="screen-result" data-testid="text-form-summary">{summarize(form)}</p>
        <table className="tool-table checker-table">
          <caption className="sr-only">{form.short} compared with the federal rule, one check at a time</caption>
          <thead>
            <tr>
              <th scope="col">Check</th>
              <th scope="col">What the rule says</th>
              <th scope="col">What this form says</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {CHECKS.map((check) => {
              const result = form.results[check.id];
              return (
                <tr key={check.id} data-testid={`row-check-${check.id}`}>
                  <th scope="row" data-label="Check">{check.name}</th>
                  <td data-label="What the rule says">
                    {check.plain}
                    <span className="checker-rule-words">In the rule’s words: {check.rule} <SourceLink source={ruleCitation(check)} /></span>
                  </td>
                  <td data-label="What this form says">{result.says}</td>
                  <td data-label="Result"><StatusLabel status={result.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="screen-step" aria-labelledby="compare-title">
        <h2 id="compare-title">Compare all six forms</h2>
        <div className="checker-overview" role="region" aria-labelledby="overview-caption" tabIndex={0}>
          <table className="checker-grid">
            <caption id="overview-caption">Six forms, six checks. Pick a form’s name to see its details in step 2.</caption>
            <thead>
              <tr>
                <th scope="col">Form</th>
                {CHECKS.map((check) => <th key={check.id} scope="col">{check.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {FORMS.map((entry) => (
                <tr key={entry.id} className={entry.id === form.id ? 'is-picked' : undefined}>
                  <th scope="row">
                    <button type="button" className="checker-grid-pick" aria-current={entry.id === form.id ? 'true' : undefined} onClick={() => { pickAndShow(entry.id); }} data-testid={`button-grid-${entry.id}`}>
                      {entry.short}
                    </button>
                  </th>
                  {CHECKS.map((check) => <td key={check.id} data-label={check.name}><StatusLabel status={entry.results[check.id].status} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="checker-key" aria-label="What each result means">
          {STATUSES.map((status) => <li key={status}><StatusLabel status={status} /> {STATUS_MEANINGS[status]}</li>)}
        </ul>
      </section>

      <section className="screen-step model-form-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>See a model form</StepHeading>
        <p>
          This is a model form an agency could use. It asks one question and lists every kind of person the rule lets
          sign. Agencies decide which forms they take, so ask your worker before you use it. Fill it in here or by
          hand. Printing this page prints the form only. Nothing you type is saved or sent.
        </p>
        <form className="model-form" aria-labelledby="model-form-title" onSubmit={(event) => { event.preventDefault(); }}>
          <h3 id="model-form-title">{MODEL_FORM.title}</h3>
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
                  <td data-label="Source"><SourceLink source={{ ...SOURCES[item.source as SourceKey], detail: 'detail' in item ? String(item.detail) : null }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>What a form should leave off:</p>
          <ul>
            {MODEL_FORM.leaveOff.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </details>
      </section>

      <ToolAbout>
        <h3>Use it with clients</h3>
        <ul>
          <li>Ask the worker first. If it is clear the person cannot work, the rule lets the agency exempt them with no form.</li>
          <li>Print the model form for a doctor, nurse, physician assistant, psychologist or social worker to fill in. The agency decides which forms it takes.</li>
          <li>At an outreach table with no internet, use the <a href={OFFLINE_URL} download>one-file copy</a>. It holds every form, check and source.</li>
        </ul>
        <h3>For agency staff who write the form</h3>
        <p>
          Pick the form closest to yours and read each check against the rule’s own words. The model form shows one
          way to ask only what the rule asks, with the reason and source for each part under “Why each part of the
          form is there.”
        </p>
        <h3>How the results are checked</h3>
        <ul>
          <li>I read each form and the rule on their official pages on {longDate(CHECKED_ON)}. A result changes only after the form is read again.</li>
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
