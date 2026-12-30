import { useId, useState } from 'react';
import { assessmentText, evaluatePathway } from '@/tools/cross-enrollment-pathway-planner/evaluate-pathway.ts';
import { ARCHITECTURES, ORIGINS, PRESETS, TARGETS, type Pathway } from '@/tools/cross-enrollment-pathway-planner/pathway-options.ts';
import { Cite, CopyButton, Filters } from './cross-enrollment-pathway-planner-parts';

function Select<Id extends string>({ label, value, options, onChange, testId }: {
  label: string; value: Id; options: readonly { id: Id; label: string }[]; onChange: (id: Id) => void; testId: string;
}) {
  const id = useId();
  return (
    <div>
      <label className="usa-label" htmlFor={id}>{label}</label>
      <select id={id} className="usa-select" value={value} onChange={(event) => { onChange(event.target.value as Id); }} data-testid={testId}>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </div>
  );
}

export function PathwayChecker() {
  const [pathway, setPathway] = useState<Pathway>(PRESETS[0]);
  const result = evaluatePathway(pathway);
  const preset = PRESETS.find((item) => item.origin === pathway.origin && item.target === pathway.target && item.architecture === pathway.architecture);
  const change = (part: Partial<Pathway>) => { setPathway((now) => ({ ...now, ...part })); };

  return (
    <div>
      <h2>Pathway Checker</h2>
      <Filters
        label="Examples"
        options={PRESETS}
        value={preset?.id ?? ''}
        onChange={(id) => { const next = PRESETS.find((item) => item.id === id); if (next) setPathway(next); }}
      />
      <div className="planner-fields">
        <Select label="Originating System" value={pathway.origin} options={ORIGINS} onChange={(origin) => { change({ origin }); }} testId="select-planner-origin" />
        <Select label="Target Program" value={pathway.target} options={TARGETS} onChange={(target) => { change({ target }); }} testId="select-planner-target" />
        <Select label="Handoff Architecture" value={pathway.architecture} options={ARCHITECTURES} onChange={(architecture) => { change({ architecture }); }} testId="select-planner-architecture" />
      </div>

      <section className="planner-card" aria-labelledby="planner-result-title" aria-live="polite">
        <h3 id="planner-result-title">Legal status</h3>
        <p className={`planner-badge planner-badge-${result.status}`} data-testid="badge-planner-status">{result.statusLabel}</p>
        {result.statutes.length > 0 && (
          <>
            <h4>Governing rules</h4>
            <ul>
              {result.statutes.map((item) => <li key={item.text}>{item.text} <Cite source={item.source} /></li>)}
            </ul>
          </>
        )}
        <h4>Operational and legal traps</h4>
        <ul>{result.traps.map((text) => <li key={text}>{text}</li>)}</ul>
        <h4>Conversion benchmark</h4>
        <p>{result.benchmark}</p>
        <h4>Required boundary controls</h4>
        <ul>{result.controls.map((text) => <li key={text}>{text}</li>)}</ul>
        <CopyButton label="Copy Pathway Assessment" text={assessmentText(pathway)} testId="button-planner-copy-assessment" />
      </section>
    </div>
  );
}
