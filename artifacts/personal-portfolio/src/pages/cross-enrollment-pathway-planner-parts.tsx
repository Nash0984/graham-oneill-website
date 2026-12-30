import { useId, useState } from 'react';
import { SourceLink } from '@/components/tool-parts';
import { getSource, type SourceKey } from '@/tools/cross-enrollment-pathway-planner/sources.ts';

/** Copies text. Where the browser refuses, it shows the text selected for the person to copy. */
export function CopyButton({ label, text, testId }: { label: string; text: string; testId: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const fallbackId = useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="planner-copy">
      <button type="button" className="usa-button" onClick={copy} data-testid={testId}>{label}</button>
      <p role="status" data-testid={`${testId}-status`}>
        {state === 'copied' ? 'Copied.' : state === 'failed' ? 'Copying did not work. Select the text below and copy it.' : ''}
      </p>
      {state === 'failed' && (
        <>
          <label className="usa-label" htmlFor={fallbackId}>Text to copy</label>
          <textarea id={fallbackId} className="usa-textarea" readOnly value={text} ref={(node) => node?.select()} />
        </>
      )}
    </div>
  );
}

export function Cite({ source }: { source: SourceKey }) {
  return <SourceLink source={getSource(source)} />;
}

/** A horizontal bar drawn with SVG attributes, which the site's style rules allow. The figure beside it says the value. */
export function Bar({ share }: { share: number }) {
  return (
    <svg className="planner-bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect className="planner-bar-track" width="100" height="8" />
      <rect className="planner-bar-fill" width={Math.max(0, Math.min(100, share))} height="8" />
    </svg>
  );
}

export function Filters<Id extends string>({ label, options, value, onChange }: {
  label: string; options: readonly { id: Id; label: string }[]; value: Id; onChange: (id: Id) => void;
}) {
  return (
    <div className="planner-filters" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={option.id === value ? 'usa-button' : 'usa-button usa-button--outline'}
          aria-pressed={option.id === value}
          onClick={() => { onChange(option.id); }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
