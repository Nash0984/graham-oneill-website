import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { STEP, STEP_NAMES, useWorkHoursAndIncomeCheck, type SourceKind } from '@/tools/work-hours-and-income-check/use-work-hours-and-income-check';
import {
  DECISION_RECORD_INDENT, EVIDENCE_STATUS, JURISDICTION_NAMES, LIMITS, MEDICAID_STATUS, PAY_FREQUENCY_WORDS, SNAP_MONTH_STATUS, TRACE,
  centsAsDollars, codeWords, dateName, dollars, holdHarmlessText, medicaidMonthHow, monthName, shortCommit, shortHash, snapMonthWhy,
} from '@/tools/work-hours-and-income-check/result-text.js';

type Tone = 'good' | 'bad' | 'warn' | 'neutral';
type StatusEntry = { word: string; tone: Tone };

/** A status is always a dot and a word, never color alone (WCAG 1.4.1). */
function Status({ word, tone }: StatusEntry) {
  return (
    <span className={`tool-status tool-status-${tone}`}>
      <span className="tool-status-dot" aria-hidden="true" />
      {word}
    </span>
  );
}

function TraceTheCode({ files }: { files: string[] }) {
  const rows = TRACE.engineFiles.filter((item) => files.includes(item.file));
  return (
    <details className="tool-trace">
      <summary>Trace the code</summary>
      <p>
        From <strong>{TRACE.sourceRepository}</strong> at commit <code>{shortCommit(TRACE.sourceCommit)}</code>, copied
        unchanged. The copy passes its original {TRACE.testsRun} tests on this site.
      </p>
      <ul>
        {rows.map((item) => <li key={item.file}><code>{item.file}</code>: {item.does}</li>)}
      </ul>
    </details>
  );
}

const statusOf = (table: Record<string, StatusEntry>, code: string): StatusEntry => table[code] ?? { word: 'Unknown', tone: 'warn' };
const frequency = (code: string) => PAY_FREQUENCY_WORDS[code as keyof typeof PAY_FREQUENCY_WORDS] ?? code;
const sourceName = (kind: SourceKind) => (kind === 'employerRecord' ? 'Sample employer record' : 'Sample pay stubs');
const RAIL_NUMBER_WIDTH = 2;
const railNumber = (index: number) => String(index + 1).padStart(RAIL_NUMBER_WIDTH, '0');

export default function WorkHoursAndIncomeCheck() {
  const check = useWorkHoursAndIncomeCheck();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [check.step]);

  useEffect(() => {
    setAmount(check.evidence?.recordMonthlyIncome == null ? '' : String(check.evidence.recordMonthlyIncome));
    setReason('');
  }, [check.evidence]);

  const onConfirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await check.confirm(Number(amount.trim() === '' ? Number.NaN : amount), reason);
  };

  const download = () => {
    const record = check.decisionRecord();
    if (!record) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, DECISION_RECORD_INDENT)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `decision-record-${record.sampleCase}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const { sampleCase, evidence, results } = check;
  const snap = results?.snapTimeLimit.structured;
  const medicaid = results?.medicaid.structured;
  const benefit = results?.snapBenefit.structured;
  const holdHarmless = holdHarmlessText(medicaid?.holdHarmless);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Work hours and income check</h1>
        <p className="lede">
          Check a fictional person’s pay and hours against the SNAP time limit and the Medicaid work rule, month by
          month. Each answer cites its rule, and a caseworker confirms the income before the rules run.
        </p>
        <p>
          I built this because the Medicaid work rule and the new SNAP time limit land on the same people and the same
          caseworkers. A program team should see both rules on one case, with the evidence each one needs.
        </p>
        <section className="tool-limits" aria-labelledby="tool-limits-title">
          <h2 id="tool-limits-title">What this tool does not do</h2>
          <ul>{LIMITS.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
        <p>Sample cases only. Nothing you choose here leaves this browser.</p>
      </header>

      <nav aria-label="Steps">
        <p className="tool-steps-short">Step {check.step + 1} of {STEP_NAMES.length}: {STEP_NAMES[check.step]}</p>
        <ol className="tool-rail">
          {STEP_NAMES.map((name, index) => (
            <li key={name} aria-current={index === check.step ? 'step' : undefined} className={index === check.step ? 'is-current' : undefined}>
              <span className="tool-rail-number" aria-hidden="true">{railNumber(index)}</span> {name}
            </li>
          ))}
        </ol>
      </nav>

      <section className="tool-screen" aria-labelledby="tool-step-title">
        <h2 id="tool-step-title" ref={headingRef} tabIndex={-1}>{STEP_NAMES[check.step]}</h2>

        {check.step === STEP.start && (
          <>
            <p>Choose a fictional person. Each case runs the same rules engine.</p>
            <ul className="tool-list">
              {check.cases.map((item) => (
                <li key={item.id} className="tool-card">
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <button className="button" type="button" onClick={() => { void check.chooseCase(item.id); }}>
                    Use this case<span className="sr-only">: {item.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {check.step === STEP.income && sampleCase && (
          <>
            <p>{sampleCase.title} reported <strong>{dollars(sampleCase.reportedMonthlyIncome)}</strong> a month. Choose where the check gets the pay record.</p>
            <div className="actions">
              {(['employerRecord', 'payStubs'] as SourceKind[]).filter((kind) => sampleCase.income[kind]).map((kind) => (
                <button key={kind} className="button secondary" type="button" onClick={() => { void check.chooseSource(kind); }}>
                  {kind === 'employerRecord' ? 'Check my income for me' : 'Use my pay stubs'}
                </button>
              ))}
            </div>
            <p>The employer record is a sample record. This site has no live payroll connection. Pay stub amounts count as read but not confirmed until a caseworker checks them.</p>
          </>
        )}

        {check.step === STEP.evidence && evidence && (
          <>
            <p>{sourceName(evidence.sourceKind as SourceKind)} from {evidence.employer}, paid {frequency(evidence.payFrequency)}.</p>
            <table className="tool-table">
              <caption className="sr-only">Pay records</caption>
              <thead><tr><th scope="col">Pay date</th><th scope="col">Pay period</th><th scope="col">Gross pay</th><th scope="col">Hours</th></tr></thead>
              <tbody>
                {evidence.payments.map((payment) => (
                  <tr key={payment.payDate}>
                    <td data-label="Pay date">{dateName(payment.payDate)}</td>
                    <td data-label="Pay period">{dateName(payment.periodStart)} to {dateName(payment.periodEnd)}</td>
                    <td data-label="Gross pay">{centsAsDollars(payment.grossCents)}</td>
                    <td data-label="Hours">{payment.hours}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="tool-table">
              <caption>Monthly income</caption>
              <thead><tr><th scope="col">You reported</th><th scope="col">Record shows</th><th scope="col">Difference</th><th scope="col">Status</th></tr></thead>
              <tbody>
                <tr>
                  <td data-label="You reported">{dollars(evidence.reportedMonthlyIncome)}</td>
                  <td data-label="Record shows">{evidence.recordMonthlyIncome == null ? 'Not worked out' : dollars(evidence.recordMonthlyIncome)}</td>
                  <td data-label="Difference">{evidence.difference == null ? 'Not worked out' : dollars(evidence.difference)}</td>
                  <td data-label="Status"><Status {...statusOf(EVIDENCE_STATUS as Record<string, StatusEntry>, evidence.status)} /></td>
                </tr>
              </tbody>
            </table>
            <p>{evidence.reason}</p>
            {evidence.conversionCitation && <p className="tool-note">Monthly amount from pay received {frequency(evidence.payFrequency)} [{evidence.conversionCitation}].</p>}
            <TraceTheCode files={['src/income/incomeEvidence.js', 'src/income/convertIncomeToMonthly.js']} />
            <div className="actions">
              <button className="button secondary" type="button" onClick={() => { check.goTo(STEP.income); }}>Back</button>
              <button className="button" type="button" onClick={() => { check.goTo(STEP.confirm); }}>Switch to the caseworker</button>
            </div>
          </>
        )}

        {check.step === STEP.confirm && evidence && (
          <form className="tool-form" onSubmit={(event) => { void onConfirm(event); }} noValidate>
            <p>You are now the caseworker. The rules run only on an amount you confirm. A changed amount needs a reason.</p>
            <label htmlFor="confirmed-amount">Monthly income to use, in whole dollars</label>
            {check.confirmError && <p className="tool-error" id="confirm-error" role="alert">{check.confirmError}</p>}
            <input
              id="confirmed-amount"
              inputMode="numeric"
              value={amount}
              aria-invalid={Boolean(check.confirmError)}
              aria-describedby={check.confirmError ? 'confirm-error' : undefined}
              onChange={(event) => { setAmount(event.target.value); }}
            />
            <label htmlFor="confirm-reason">Reason for a change (needed only if you change the record’s amount)</label>
            <textarea id="confirm-reason" value={reason} onChange={(event) => { setReason(event.target.value); }} />
            <div className="actions">
              <button className="button secondary" type="button" onClick={() => { check.goTo(STEP.evidence); }}>Back</button>
              <button className="button" type="submit">Confirm and run the rules</button>
            </div>
          </form>
        )}

        {check.step === STEP.status && sampleCase && snap && medicaid && (
          <>
            <p aria-live="polite">Rule sets: {check.ruleSets.map((set) => `${set.id} (${dateName(set.from)} to ${dateName(set.to)})`).join('; ')}.</p>
            <div className="tool-columns">
              <section aria-labelledby="snap-limit-title">
                <h3 id="snap-limit-title">SNAP time limit</h3>
                <table className="tool-table">
                  <thead><tr><th scope="col">Month</th><th scope="col">Status</th><th scope="col">Why</th></tr></thead>
                  <tbody>
                    {snap.months.map((month) => (
                      <tr key={month.month}>
                        <td data-label="Month">{monthName(month.month)}</td>
                        <td data-label="Status"><Status {...statusOf(SNAP_MONTH_STATUS as Record<string, StatusEntry>, month.status)} /></td>
                        <td data-label="Why">{snapMonthWhy(month, snap)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p><strong>Short months: {snap.shortMonths} of {snap.countableMonthsAllowed}</strong> countable months allowed in {snap.periodMonths} (7 CFR 273.24(b)).</p>
                <p className="tool-note">A short month counts only if the person got SNAP that month. The agency decides that from the case file.</p>
              </section>
              <section aria-labelledby="medicaid-title">
                <h3 id="medicaid-title">Medicaid work rule</h3>
                <p>Overall: <Status {...statusOf(MEDICAID_STATUS as Record<string, StatusEntry>, medicaid.status)} /></p>
                {medicaid.startDate && <p>{JURISDICTION_NAMES[sampleCase.jurisdiction as keyof typeof JURISDICTION_NAMES]}: the rule applies from {dateName(medicaid.startDate)}. Source: {medicaid.startDateSource}.</p>}
                {(medicaid.reasons ?? []).length > 0 && (
                  <ul>{(medicaid.reasons ?? []).map((item) => <li key={item.code}>{codeWords(item.code)} [{item.citation}]</li>)}</ul>
                )}
                {(medicaid.months ?? []).length > 0 && (
                  <table className="tool-table">
                    <thead><tr><th scope="col">Month</th><th scope="col">Status</th><th scope="col">How</th></tr></thead>
                    <tbody>
                      {(medicaid.months ?? []).map((month) => (
                        <tr key={month.month}>
                          <td data-label="Month">{monthName(month.month)}</td>
                          <td data-label="Status"><Status {...statusOf(MEDICAID_STATUS as Record<string, StatusEntry>, month.status)} /></td>
                          <td data-label="How">{medicaidMonthHow(month)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {(medicaid.notes ?? []).map((note) => <p key={note} className="tool-note">{note}</p>)}
                {holdHarmless && <p>{holdHarmless}</p>}
                <p className="tool-note">This is not a decision. The agency decides from its own records.</p>
              </section>
            </div>
            <TraceTheCode files={['src/mcp/tools.js', 'src/partners/abawdRules.js', 'src/calculation/checkMedicaidCommunityEngagement.js']} />
            <div className="actions">
              <button className="button" type="button" onClick={() => { check.goTo(STEP.benefit); }}>See the SNAP benefit</button>
            </div>
          </>
        )}

        {check.step === STEP.benefit && benefit && (
          <>
            <p aria-live="polite"><strong>Monthly SNAP benefit: {dollars(benefit.benefit)}</strong> on {dateName(benefit.date)}, using the monthly income the caseworker confirmed. Rule set {benefit.ruleSetId}.</p>
            <table className="tool-table">
              <thead><tr><th scope="col">Step</th><th scope="col">Calculation</th><th scope="col">Result</th><th scope="col">Rule</th></tr></thead>
              <tbody>
                {benefit.steps.map((step) => (
                  <tr key={step.number}>
                    <td data-label="Step">{step.number}. {step.title}</td>
                    <td data-label="Calculation">{step.calculation}</td>
                    <td data-label="Result">{step.result}</td>
                    <td data-label="Rule">{step.cite}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="tool-note">Covers a full month with no homeless shelter deduction, child support or utility allowance. Each deduction is rounded to the dollar, so a jurisdiction that keeps cents can differ by $1.</p>
            <TraceTheCode files={['src/calculation/calculateSnapBenefit.js', 'src/mcp/tools.js']} />
            <div className="actions">
              <button className="button secondary" type="button" onClick={() => { check.goTo(STEP.status); }}>Back</button>
              <button className="button" type="button" onClick={() => { check.goTo(STEP.record); }}>See the case record</button>
            </div>
          </>
        )}

        {check.step === STEP.record && (
          <>
            <p>Every action, in order. Each row stores the hash of the row before it, so a changed row shows up.</p>
            <ol className="tool-record">
              {check.rows.map((row) => (
                <li key={row.seq}>
                  <strong>{row.event}</strong> by {row.actor} <code>{shortHash(row.hash)}</code>
                  <span className="tool-note">{row.detailsJson}</span>
                </li>
              ))}
            </ol>
            <div className="actions">
              <button className="button" type="button" onClick={() => { void check.checkRecord(); }}>Check this record</button>
              <button className="button secondary" type="button" disabled={check.tampered} onClick={() => { void check.changePastRow(); }}>Change a past row</button>
              <button className="button secondary" type="button" onClick={download}>Download the decision record</button>
            </div>
            <div aria-live="polite">
              {check.recordCheck?.ok && <p><Status word="Record intact" tone="good" /> {check.recordCheck.checked} rows checked.</p>}
              {check.recordCheck && !check.recordCheck.ok && <p role="alert"><Status word="Record changed" tone="bad" /> Row {check.recordCheck.firstBadSequence} no longer matches its hash.</p>}
            </div>
            <p className="tool-note">This check cannot tell if rows were cut from the end.</p>
            <button className="button ghost" type="button" onClick={check.reset}>Start over with another case</button>
          </>
        )}
      </section>
    </>
  );
}
