import { useState, type ComponentType } from 'react';
import { RotateCcw } from 'lucide-react';

/*
 * Portfolio-local illustrations. They reproduce the shape of decisions found in the
 * linked source code using fictional, prewritten scenarios. They do not run the real
 * applications, compute official amounts or produce learned predictions.
 */

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="demo-toggle" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={`toggle-${id}`} />
      <span className="demo-switch" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

function Reset({ onClick, id }: { onClick: () => void; id: string }) {
  return (
    <button type="button" className="demo-btn ghost" onClick={onClick} data-testid={`button-reset-${id}`}>
      <RotateCcw size={15} aria-hidden="true" /> Reset scenario
    </button>
  );
}

function Outcome({ tone, title, children }: { tone: 'go' | 'hold' | 'stop'; title: string; children: string }) {
  return (
    <div className={`demo-outcome tone-${tone}`} role="status" aria-live="polite" data-testid="status-demo-outcome">
      <span className="demo-outcome-tag">{tone === 'go' ? 'Proceeds' : tone === 'hold' ? 'Held for a person' : 'Stopped'}</span>
      <strong key={title} className="demo-outcome-title">{title}</strong>
      <p>{children}</p>
    </div>
  );
}

function JawnDemo() {
  const [consent, setConsent] = useState(true);
  const [authority, setAuthority] = useState(true);
  const [clear, setClear] = useState(true);
  let out: [Parameters<typeof Outcome>[0]['tone'], string, string];
  if (!consent) out = ['stop', 'No tax-linked screening', 'Without consent, the VITA entry point does not use the household’s tax information for referrals.'];
  else if (!authority) out = ['hold', 'Value: unknown', 'The energy-assistance threshold has no recorded authority, so the calculator returns unknown instead of a made-up amount.'];
  else if (!clear) out = ['hold', 'Manual review', 'The rules cannot settle this household, so a worker gets a review item.'];
  else out = ['go', 'Referral suggested', 'A screening result with its provenance attached. A referral, not an eligibility decision.'];
  return (
    <div className="demo-body">
      <p className="demo-scenario">Fictional household: two adults, one child, came in through a free tax site.</p>
      <p className="demo-caveat">Conceptual view: this combines three separate pieces of code (the consent gate, the governed calculator and manual review) to show how they relate. It is not one verified route through the product.</p>
      <div className="demo-controls">
        <Toggle id="jawn-consent" label="Household consented to sharing" checked={consent} onChange={setConsent} />
        <Toggle id="jawn-authority" label="Threshold has a recorded authority" checked={authority} onChange={setAuthority} />
        <Toggle id="jawn-clear" label="Rules can settle the case" checked={clear} onChange={setClear} />
      </div>
      <Outcome tone={out[0]} title={out[1]}>{out[2]}</Outcome>
      <div className="demo-actions"><Reset id="jawn" onClick={() => { setConsent(true); setAuthority(true); setClear(true); }} /></div>
    </div>
  );
}

const VITA_STEPS = ['Draft', 'Signed', 'Reviewed', 'Queued'] as const;

function VitaDemo() {
  const [stage, setStage] = useState(0);
  const [sameReviewer, setSameReviewer] = useState(false);
  const [note, setNote] = useState('A volunteer has prepared a fictional federal and Maryland return.');
  const advance = () => {
    if (stage === 1 && sameReviewer) {
      setNote('Refused: the preparer cannot be the quality reviewer. Assign someone else.');
      return;
    }
    const next = Math.min(stage + 1, 3);
    setStage(next);
    setNote([
      '',
      'Signature verified against the stored filing document.',
      'An independent reviewer approved this exact content.',
      'Approvals checked again at the queue, then claimed for this site with a compare-and-set status check. It stops here: the software has no live IRS connection.',
    ][next]);
  };
  const edit = () => {
    setStage(0);
    setNote('The filing document changed, so earlier signature and review approvals no longer match it. Start again.');
  };
  return (
    <div className="demo-body">
      <ol className="demo-track" aria-label="Return status">
        {VITA_STEPS.map((s, i) => (
          <li key={s} className={i < stage ? 'is-done' : i === stage ? 'is-now' : ''} aria-current={i === stage ? 'step' : undefined}>{s}</li>
        ))}
      </ol>
      <div className="demo-controls">
        <Toggle id="vita-same" label="Preparer also does the review" checked={sameReviewer} onChange={setSameReviewer} />
      </div>
      <div className="demo-actions">
        <button type="button" className="demo-btn" onClick={advance} disabled={stage === 3} data-testid="button-vita-advance">
          {stage === 0 ? 'Sign' : stage === 1 ? 'Run quality review' : stage === 2 ? 'Queue' : 'Queued'}
        </button>
        <button type="button" className="demo-btn ghost" onClick={edit} disabled={stage === 0} data-testid="button-vita-edit">Edit the return</button>
        <Reset id="vita" onClick={() => { setStage(0); setSameReviewer(false); setNote('A volunteer has prepared a fictional federal and Maryland return.'); }} />
      </div>
      <p className="demo-note" role="status" aria-live="polite" data-testid="text-vita-note">{note}</p>
    </div>
  );
}

const QC_CASES = [
  { id: 'a', label: 'Case A', facts: 'Earned income changed mid-period; certified shelter figure present', result: 'flagged' as const },
  { id: 'b', label: 'Case B', facts: 'Stable income; all certified figures present', result: 'not' as const },
  { id: 'c', label: 'Case C', facts: 'Certified income figure missing', result: 'unavailable' as const },
  { id: 'd', label: 'Case D', facts: 'Program type the method was not built for', result: 'refused' as const },
];

function QcDemo() {
  const [pick, setPick] = useState('a');
  const [inComparison, setInComparison] = useState(false);
  const c = QC_CASES.find((x) => x.id === pick)!;
  const map = {
    flagged: ['hold', 'Flagged for a second look', 'An illustrative readable rule matched: “income changed during the period AND shelter claimed.” A reviewer still makes the finding.'],
    not: ['go', 'Not flagged', 'No rule matched. The case is not cleared; it simply is not suggested.'],
    unavailable: ['hold', 'Unavailable', 'Missing input is recorded as unavailable, never as low risk.'],
    refused: ['stop', 'Refused', 'Unsupported program or case types are refused rather than scored.'],
  } as const;
  const [tone, title, body] = map[c.result];
  return (
    <div className="demo-body">
      <fieldset className="demo-cases">
        <legend>Pick a fictional case</legend>
        {QC_CASES.map((x) => (
          <label key={x.id} className="demo-case" data-checked={pick === x.id}>
            <input type="radio" name="qc-case" value={x.id} checked={pick === x.id} onChange={() => setPick(x.id)} data-testid={`radio-qc-${x.id}`} />
            <span><strong>{x.label}</strong> {x.facts}</span>
          </label>
        ))}
      </fieldset>
      <Toggle id="qc-blind" label="Show the reviewer’s blinded view" checked={inComparison} onChange={setInComparison} />
      {inComparison ? (
        <Outcome tone="hold" title="Blinded worklist item">The reviewer sees the case without knowing whether it was flagged or drawn for the randomized comparison group.</Outcome>
      ) : (
        <Outcome tone={tone} title={title}>{body}</Outcome>
      )}
      <div className="demo-actions"><Reset id="qc" onClick={() => { setPick('a'); setInComparison(false); }} /></div>
    </div>
  );
}

/* Made-up parameters. They are deliberately not real SNAP figures. */
const RULE_SETS = {
  earlier: { name: 'Rule set A (fictional, earlier period)', grossLimit: 2100, standard: 190, maxBenefit: 540 },
  later: { name: 'Rule set B (fictional, later period)', grossLimit: 2050, standard: 200, maxBenefit: 560 },
};
const SNAP_SCENARIOS = [
  { id: 'earlier', label: 'Earned income $1,900, dated in period A', income: 1900 },
  { id: 'later', label: 'Same income, dated in period B', income: 1900 },
  { id: 'over', label: 'Earned income $2,080, dated in period B', income: 2080 },
  { id: 'bad', label: 'Household size entered as 2.5', income: 0 },
];
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

function snapTrace(id: string) {
  if (id === 'bad') return [{ step: 'Validate input', line: 'Household size must be a whole number. Rejected; nothing else runs.', stop: true }];
  const sc = SNAP_SCENARIOS.find((x) => x.id === id)!;
  const r = id === 'earlier' ? RULE_SETS.earlier : RULE_SETS.later;
  const steps = [
    { step: 'Validate input', line: 'Household of 3, whole numbers only. Accepted.', stop: false },
    { step: 'Select dated rules', line: `${r.name} is in effect on this date.`, stop: false },
  ];
  const passGross = sc.income <= r.grossLimit;
  steps.push({ step: 'Gross income test', line: `${money(sc.income)} against limit ${money(r.grossLimit)}: ${passGross ? 'passes' : 'fails'}.`, stop: !passGross });
  if (!passGross) return steps;
  const earned = Math.round(sc.income * 0.2);
  const net = sc.income - earned - r.standard;
  steps.push({ step: 'Deductions', line: `${money(sc.income)} minus 20% earned-income deduction (${money(earned)}) minus standard ${money(r.standard)} = net ${money(net)}.`, stop: false });
  const benefit = Math.max(0, Math.floor(r.maxBenefit - net * 0.3));
  steps.push({ step: 'Amount and rounding', line: `${money(r.maxBenefit)} minus 30% of net (${(net * 0.3).toFixed(1)}), rounded down = ${money(benefit)}.`, stop: false });
  return steps;
}

function SnapDemo() {
  const [pick, setPick] = useState('earlier');
  const [step, setStep] = useState(0);
  const trace = snapTrace(pick);
  const last = trace.length - 1;
  const choose = (id: string) => { setPick(id); setStep(0); };
  return (
    <div className="demo-body">
      <p className="demo-caveat">Every number here is invented to show the shape of the calculation: dated rule selection, ordered tests and a trace of each step. It is not a SNAP benefit estimate and does not run the real calculator.</p>
      <fieldset className="demo-cases">
        <legend>Pick a fictional scenario</legend>
        {SNAP_SCENARIOS.map((x) => (
          <label key={x.id} className="demo-case" data-checked={pick === x.id}>
            <input type="radio" name="snap-case" value={x.id} checked={pick === x.id} onChange={() => choose(x.id)} data-testid={`radio-snap-${x.id}`} />
            <span>{x.label}</span>
          </label>
        ))}
      </fieldset>
      <ol className="demo-trace" aria-label="Calculation trace" data-testid="list-snap-trace">
        {trace.slice(0, step + 1).map((t, i) => (
          <li key={t.step} className={i === step ? 'is-now' : 'is-done'}>
            <span className="trace-step">{t.step}</span>
            <span className="trace-line">{t.line}</span>
          </li>
        ))}
      </ol>
      <div className="demo-actions">
        <button type="button" className="demo-btn" onClick={() => setStep((n) => Math.min(n + 1, last))} disabled={step >= last} data-testid="button-snap-step">
          {step >= last ? (trace[last].stop ? 'Stopped' : 'Trace complete') : 'Next step'}
        </button>
        <button type="button" className="demo-btn ghost" onClick={() => setStep(0)} disabled={step === 0} data-testid="button-snap-reset"><RotateCcw size={15} aria-hidden="true" /> Restart</button>
      </div>
      <p className="demo-note" role="status" aria-live="polite">Changing only the date switches the rule set, which changes the limit, the deduction and the amount. In the real code the rule sets are data with validated shapes.</p>
    </div>
  );
}

export const DEMOS: Record<string, ComponentType> = { jawn: JawnDemo, vita: VitaDemo, qc: QcDemo, snap: SnapDemo };
