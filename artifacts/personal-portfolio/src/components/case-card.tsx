import { useId, useState } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
import type { CaseStudy } from '@/data/cases';
import { TOPICS } from '@/data/cases';

function Mark({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

export function CaseCard({ c, index, query, defaultOpen = false }: { c: CaseStudy; index: number; query: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const q = query.trim();
  const topicLabels = c.topics.map((t) => TOPICS.find((x) => x.value === t)?.label ?? t);

  return (
    <li className={`case accent-${c.accent} ${open ? 'is-open' : ''}`} data-testid={`card-case-${c.id}`}>
      <article aria-labelledby={`case-${c.id}`}>
        <div className="case-top">
          <span className="case-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <div className="case-main">
            <p className="case-kicker"><Mark text={c.kicker} query={q} /></p>
            <h2 id={`case-${c.id}`}><Mark text={c.title} query={q} /></h2>
            <p className="case-figure">
              <span className="num">{c.figure.num}</span>{' '}
              <span className="figure-label"><Mark text={c.figure.label} query={q} /></span>
            </p>
            <ul className="case-tags" aria-label="Topics">
              {topicLabels.map((t) => <li key={t}>{t}</li>)}
            </ul>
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
              <h3>Context</h3>
              <p><Mark text={c.context} query={q} /></p>
            </section>
            <section>
              <h3>What I did</h3>
              <ul>
                {c.did.map((d) => <li key={d}><Mark text={d} query={q} /></li>)}
              </ul>
            </section>
            <section className="case-outcome">
              <h3>Outcome</h3>
              <p><Mark text={c.outcome} query={q} /></p>
            </section>
          </div>
        </div>
        <p className="case-source">
          Source: <a href={c.source.href} data-testid={`link-source-${c.id}`}>{c.source.label}<ArrowUpRight size={15} aria-hidden="true" className="ext" /></a>
        </p>
      </article>
    </li>
  );
}
