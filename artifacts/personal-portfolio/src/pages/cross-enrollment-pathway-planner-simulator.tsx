import { useId, useState } from 'react';
import { RANGES, simulate } from '@/tools/cross-enrollment-pathway-planner/simulator.ts';
import { Bar, Cite } from './cross-enrollment-pathway-planner-parts';

/** A judgment call for this planner, not a limit taken from the study. */
const LARGE_CHANGE_POINTS = 20;

const count = (value: number) => Math.abs(value).toLocaleString('en-US');
const points = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)} points`;

function Slider({ label, range, value, shown, onChange, testId }: {
  label: string; range: { min: number; max: number; step: number }; value: number; shown: string; onChange: (value: number) => void; testId: string;
}) {
  const id = useId();
  return (
    <div>
      <label className="usa-label" htmlFor={id}>{label}: {shown}</label>
      <input
        id={id} type="range" className="planner-range" min={range.min} max={range.max} step={range.step} value={value}
        onChange={(event) => { onChange(Number(event.target.value)); }} data-testid={testId}
      />
    </div>
  );
}

function Toggle({ label, checked, onChange, testId }: { label: string; checked: boolean; onChange: (checked: boolean) => void; testId: string }) {
  const id = useId();
  return (
    <div className="usa-checkbox">
      <input id={id} type="checkbox" className="usa-checkbox__input" checked={checked} onChange={(event) => { onChange(event.target.checked); }} data-testid={testId} />
      <label className="usa-checkbox__label" htmlFor={id}>{label}</label>
    </div>
  );
}

export function ExParteSimulator() {
  const [baseline, setBaseline] = useState<number>(RANGES.baseline.initial);
  const [target, setTarget] = useState<number>(RANGES.target.initial);
  const [volume, setVolume] = useState<number>(RANGES.volume.initial);
  const [snapReuse, setSnapReuse] = useState(false);
  const [historicalScan, setHistoricalScan] = useState(false);
  const result = simulate({ baseline, target, volume, snapReuse });
  const fewer = result.gainPoints >= 0 ? 'fewer' : 'more';
  const cards = [
    { id: 'added', label: result.gainPoints >= 0 ? 'More renewals done ex parte' : 'Fewer renewals done ex parte', value: count(result.addedExParte), note: points(result.gainPoints) },
    { id: 'disenrollment', label: `Associated with ${fewer} disenrollments`, value: count(result.disenrollments), note: `${points(result.disenrollmentPoints)} overall disenrollment` },
    { id: 'procedural', label: `Associated with ${fewer} procedural terminations`, value: count(result.proceduralTerminations), note: points(result.proceduralPoints) },
  ];

  return (
    <div>
      <h2>Ex Parte Simulator</h2>
      <p>An ex parte renewal is one the agency completes from data it already has.</p>
      <div className="planner-fields">
        <Slider label="Baseline ex parte rate" range={RANGES.baseline} value={baseline} shown={`${baseline}%`} onChange={setBaseline} testId="range-planner-baseline" />
        <Slider label="Target ex parte rate" range={RANGES.target} value={target} shown={`${target}%`} onChange={setTarget} testId="range-planner-target" />
        <Slider label="Completed redeterminations a year" range={RANGES.volume} value={volume} shown={volume.toLocaleString('en-US')} onChange={setVolume} testId="range-planner-volume" />
      </div>
      <Toggle label="Adopt Permanent SNAP Gross-Income Reuse (about +7.0 points)" checked={snapReuse} onChange={setSnapReuse} testId="checkbox-planner-reuse" />
      <p className="planner-hint">
        <Cite source="medicaidVerify" /> and <Cite source="medicaidReasonable" />. The 15 adopters averaged 64.64% ex parte
        against 57.65% for others (about 7.0 points higher; 6.99 from rounded means). SNAP payment error rates showed no
        statistically significant difference (9.79% and 9.81%, p = 0.9790).
      </p>
      <Toggle label="Enable Post-Taylor v. Kennedy (>12-Month Historical Claims Scan)" checked={historicalScan} onChange={setHistoricalScan} testId="checkbox-planner-scan" />
      <p className="planner-hint">
        The December 28, 2026 order vacated the 12-month claims lookback cap, the extra work-impairment test, the 5-year
        substance use recovery cutoff and limits on self-attestation in <Cite source="communityRule" />. <Cite source="taylor" />.
      </p>
      {historicalScan && (
        <p className="planner-note" data-testid="text-planner-scan">
          Older claims can now count toward a medically frail finding. No study measures the effect, so the figures below do not change.
        </p>
      )}

      <h3>Observational Estimate</h3>
      {Math.abs(result.gainPoints) > LARGE_CHANGE_POINTS && (
        <p className="planner-note" data-testid="text-planner-large-change">
          A change of more than {LARGE_CHANGE_POINTS} points stretches a straight-line fit. Read these figures as
          illustrations, not forecasts.
        </p>
      )}
      <dl className="planner-stats" aria-live="polite">
        {cards.map((card) => (
          <div key={card.id} className="planner-stat">
            <dt>{card.label}</dt>
            <dd data-testid={`text-planner-${card.id}`}>{card.value}</dd>
            <dd className="planner-hint">{card.note}</dd>
          </div>
        ))}
      </dl>
      <div className="planner-bars">
        <p>Baseline: {baseline}%</p>
        <Bar share={baseline} />
        <p>Target with choices above: {result.effectiveRate}%</p>
        <Bar share={result.effectiveRate} />
      </div>
      <p className="planner-hint">
        Fits across 49 jurisdictions: for each 10-point rise in ex parte renewals, 2.71 points less overall disenrollment
        (r = -0.498, p = 0.0003, R-squared = 0.248) and 1.31 points fewer procedural terminations (r = -0.293, p = 0.0413).
        An association does not show cause. <Cite source="note" />.
      </p>
      <p className="planner-hint">31 jurisdictions elected the <Cite source="holdHarmless" /> hold-harmless period through June 30, 2027.</p>
    </div>
  );
}
