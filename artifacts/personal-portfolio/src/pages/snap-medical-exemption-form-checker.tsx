import { useId, useState } from 'react';
import { Link } from 'wouter';
import { Choice, SourceLink, StepHeading, ToolNotice } from '@/components/tool-parts';
import {
  CHECKED_ON,
  CHECKS,
  FORMS,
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
const STEPS = ['Pick a form', 'Check it field by field', 'Print a form that follows the rule'];

function StatusLabel({ status }: { status: Status }) {
  return <span className={`checker-status checker-status-${status}`}>{STATUS_LABELS[status]}</span>;
}

export default function SnapMedicalExemptionFormChecker() {
  const [formId, setFormId] = useState(FORMS[0].id);
  const form = FORMS.find((entry) => entry.id === formId) ?? FORMS[0];
  const ids = { person: useId(), caseNumber: useId(), condition: useId(), otherSigner: useId(), signerName: useId(), signerTitle: useId(), signerPhone: useId(), signerDate: useId() };
  const obviousOnForm = formsWhere('obvious', 'follows');

  return (
    <div className="form-checker">
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>SNAP medical exemption form checker</h1>
        <p className="lede">
          Pick an agency’s SNAP medical exemption form and see, field by field, where it follows the federal rule and
          where it asks for more. Then print a one-page form built on the rule’s own text.
        </p>
        <ToolNotice>
          I read each form and the rule, <SourceLink source={{ label: `${SOURCES.rule.label}(c)(2) and (l)`, url: SOURCES.rule.url }} />,
          on their official pages on {longDate(CHECKED_ON)}. Six forms is a sample, not every agency. To use the checker
          without a connection, <a href={OFFLINE_URL} download data-testid="link-offline-copy">download it as one HTML file</a>.
        </ToolNotice>
      </header>

      <ol className="screen-path" aria-label="Steps">
        {STEPS.map((step, index) => (
          <li key={step}><span className="screen-number" aria-hidden="true">{index + 1}</span>{step}</li>
        ))}
      </ol>

      <section className="screen-step" aria-labelledby="step-1">
        <StepHeading id="step-1" number={1}>Pick a form</StepHeading>
        <p>
          H.R. 1 rewrote the exceptions to SNAP’s three-month time limit. The new list keeps people “medically certified
          as physically or mentally unfit for employment” and drops homeless people, veterans and former foster youth
          (<SourceLink source={SOURCES.timeLimit} />). The rule asks only whether a person is unfit for employment, and a
          worker can decide an obvious case without any form. Only {obviousOnForm.join(' and ')} says so on its form.
        </p>
        <Choice<string>
          label="Agency form"
          options={FORMS.map((entry) => ({ value: entry.id, label: entry.short }))}
          value={form.id}
          onChange={setFormId}
          testId="button-form"
        />
        <div className="checker-overview" role="region" aria-labelledby="overview-caption" tabIndex={0}>
          <table className="checker-grid">
            <caption id="overview-caption">Six forms against six checks</caption>
            <thead>
              <tr>
                <th scope="col">Form</th>
                {CHECKS.map((check) => <th key={check.id} scope="col">{check.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {FORMS.map((entry) => (
                <tr key={entry.id} className={entry.id === form.id ? 'is-picked' : undefined} aria-current={entry.id === form.id ? 'true' : undefined}>
                  <th scope="row">{entry.short}</th>
                  {CHECKS.map((check) => <td key={check.id}><StatusLabel status={entry.results[check.id].status} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="checker-key" aria-label="What each result means">
          {STATUSES.map((status) => (
            <li key={status}>
              <StatusLabel status={status} />{' '}
              {{
                follows: 'The form asks what the rule asks.',
                'asks-more': 'The form asks for something the rule doesn’t.',
                'leaves-out': 'The form leaves out a signer or a path the rule gives.',
                mixed: 'Part of the field matches the rule and part goes further.',
              }[status]}
            </li>
          ))}
        </ul>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>Check it field by field</StepHeading>
        <div>
          <h3 className="checker-form-name" data-testid="text-form-name">{form.short}: {form.name}</h3>
          <p className="checker-form-meta">
            {form.agency}. Revised {form.revised}. <SourceLink source={{ label: 'Read the form', url: form.url }} />
            {form.also.map((source) => <span key={source.url}>; <SourceLink source={source} /></span>)}.
          </p>
          <p className="screen-result" aria-live="polite" data-testid="text-form-summary">{form.short}. {summarize(form)}</p>
        </div>
        <table className="tool-table checker-table">
          <caption className="sr-only">{form.short} compared with the federal rule, check by check</caption>
          <thead>
            <tr>
              <th scope="col">Check</th>
              <th scope="col">The rule</th>
              <th scope="col">This form</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {CHECKS.map((check) => {
              const result = form.results[check.id];
              return (
                <tr key={check.id} data-testid={`row-check-${check.id}`}>
                  <th scope="row" data-label="Check">{check.name}</th>
                  <td data-label="The rule">{check.rule} <SourceLink source={ruleCitation(check)} /></td>
                  <td data-label="This form">{result.says}</td>
                  <td data-label="Result"><StatusLabel status={result.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="screen-step model-form-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>Print a form that follows the rule</StepHeading>
        <p>
          This form asks one question, takes every signer the rule names, and tells the person they may not need it.
          Type into it and print it. Printing this page prints the form only. Nothing you type is saved or sent.
        </p>
        <p className="no-print">
          <button type="button" className="button" onClick={() => { window.print(); }} data-testid="button-print-form">Print the form</button>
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
            <legend>Who is signing</legend>
            <div className="model-form-choices">
              {MODEL_FORM.signers.map((label) => <label key={label}><input type="checkbox" name="signer" /> {label}</label>)}
            </div>
            <div className="model-form-field">
              <label htmlFor={ids.otherSigner}>Other medical personnel the agency accepts</label>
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
        </form>
        <details className="tool-trace no-print">
          <summary>Why each field is there</summary>
          <table className="tool-table">
            <caption className="sr-only">The reason and source for each field of the form</caption>
            <thead>
              <tr><th scope="col">Field</th><th scope="col">Why</th><th scope="col">Source</th></tr>
            </thead>
            <tbody>
              {MODEL_FORM.why.map((item) => (
                <tr key={item.field}>
                  <td data-label="Field">{item.field}</td>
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
    </div>
  );
}
