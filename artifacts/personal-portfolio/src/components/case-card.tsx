import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';
import { RelatedReading } from '@/components/related-reading';
import type { CaseStudy } from '@/data/cases';

/** Case numbers show as two digits: 01, 02 and so on. */
const CASE_NUMBER_DIGITS = 2;

export function caseNumber(index: number) {
  return String(index + 1).padStart(CASE_NUMBER_DIGITS, '0');
}

/** One Work example, shown whole. Every reader needs what I did, so nothing is behind a toggle. */
export function CaseCard({ c, index }: { c: CaseStudy; index: number }) {
  return (
    <li className={`case accent-${c.accent}`} data-case-id={c.id} data-page-section data-testid={`card-case-${c.id}`}>
      <article aria-labelledby={`case-${c.id}`}>
        <div className="case-top">
          <span className="case-index" aria-hidden="true">{caseNumber(index)}</span>
          <div className="case-main">
            <p className="case-kicker">{c.kicker}</p>
            <h2 id={`case-${c.id}`}>{c.title}</h2>
            {c.figure && (
              <p className="case-figure">
                <span className="num">{c.figure.num}</span>{' '}
                <span className="figure-label">{c.figure.label}</span>
              </p>
            )}
          </div>
        </div>
        <div className="case-details">
          <div className="case-cols">
            <section>
              <h3>Context</h3>
              <p>{c.context}</p>
            </section>
            <section>
              <h3>What I did</h3>
              <ul>
                {c.did.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </section>
            <section className="case-outcome">
              <h3>Outcome</h3>
              <p>{c.outcome}</p>
            </section>
          </div>
        </div>
        {c.source && (
          <p className="case-source">
            Source: <a href={c.source.href} data-testid={`link-source-${c.id}`}><LinkLabelWithArrow label={c.source.label} /></a>
          </p>
        )}
        {c.reading && <RelatedReading items={c.reading} className="case-reading" testId={`reading-${c.id}`} />}
      </article>
    </li>
  );
}
