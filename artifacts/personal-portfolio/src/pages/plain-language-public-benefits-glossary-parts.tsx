// Small parts the glossary's tabs share: the source line, a labelled select, a calm screen reader message, the
// alert kind for a result, and the plural helper.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { SourceLink } from '@/components/tool-parts';
import type { Citation } from '@/tools/plain-language-public-benefits-glossary/glossary.ts';

export type Language = 'en' | 'es';
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
export const ALERT_KIND: Record<string, string> = { error: 'error', warning: 'warning', pass: 'success' };
const ANNOUNCE_DELAY_MS = 600;

/** A message for screen readers that waits until typing pauses, so each keystroke is not read out. */
export function useCalmAnnouncement(message: string) {
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => { setSpoken(message); }, ANNOUNCE_DELAY_MS);
    return () => { window.clearTimeout(timer); };
  }, [message]);
  return spoken;
}

export function Sources({ heading, citations }: { heading: string; citations: Citation[] }) {
  if (citations.length === 0) return null;
  return (
    <p className="glossary-sources">
      <span className="glossary-label">{heading}</span>{' '}
      {citations.map((citation, index) => (
        <span key={`${citation.url}-${citation.label}`}>{index > 0 ? '; ' : ''}<SourceLink source={citation} /></span>
      ))}
    </p>
  );
}

export function SelectField({ label, value, onChange, children, testId }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  testId: string;
}) {
  const id = useId();
  return (
    <div className="usa-form-group glossary-field">
      <label className="usa-label" htmlFor={id}>{label}</label>
      <select className="usa-select" id={id} value={value} onChange={(event) => { onChange(event.target.value); }} data-testid={testId}>{children}</select>
    </div>
  );
}
