import { useId, useState } from 'react';
import { Plus } from 'lucide-react';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';
import type { CaseStudy } from '@/data/cases';

/** Case numbers show as two digits: 01, 02 and so on. */
const CASE_NUMBER_DIGITS = 2;

export function CaseCard({ c, index, defaultOpen = false }: { c: CaseStudy; index: number; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <li className={`case accent-${c.accent} ${open ? 'is-open' : ''}`} data-testid={`card-case-${c.id}`}>
      <article aria-labelledby={`case-${c.id}`}>
        <div className="case-top">
          <span className="case-index" aria-hidden="true">{String(index + 1).padStart(CASE_NUMBER_DIGITS, '0')}</span>
          <div className="case-main">
            <p className="case-kicker">{c.kicker}</p>
            <h3 id={`case-${c.id}`}>{c.title}</h3>
            {c.figure && (
              <p className="case-figure">
                <span className="num">{c.figure.num}</span>{' '}
                <span className="figure-label">{c.figure.label}</span>
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          className="case-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          data-testid={`button-toggle-case-${c.id}`}
        >
          <Plus className="case-toggle-icon" aria-hidden="true" size={18} />
          {open ? 'Hide details' : 'Context, what I did and outcome'}
          <span className="sr-only"> for {c.title}</span>
        </button>
        <div id={panelId} className="case-details" hidden={!open}>
          <div className="case-cols">
            <section>
              <h4>Context</h4>
              <p>{c.context}</p>
            </section>
            <section>
              <h4>What I did</h4>
              <ul>
                {c.did.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </section>
            <section className="case-outcome">
              <h4>Outcome</h4>
              <p>{c.outcome}</p>
            </section>
          </div>
        </div>
        {c.source && (
          <p className="case-source">
            Source: <a href={c.source.href} data-testid={`link-source-${c.id}`}><LinkLabelWithArrow label={c.source.label} /></a>
          </p>
        )}
      </article>
    </li>
  );
}
