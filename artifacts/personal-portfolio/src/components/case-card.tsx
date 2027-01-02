import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';
import { RelatedReading } from '@/components/related-reading';
import type { CaseStudy } from '@/data/cases';

/** Case numbers show as two digits: 01, 02 and so on. */
const CASE_NUMBER_DIGITS = 2;

export function caseNumber(index: number) {
  return String(index + 1).padStart(CASE_NUMBER_DIGITS, '0');
}

/** One Work example: a calm scannable summary upfront, with full actions, outcome and sources in a native disclosure. */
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
            <p className="case-context">{c.context}</p>
            <p className="case-idea"><span>The idea</span> {c.idea}</p>
            <details className="case-more" data-testid={`details-case-${c.id}`}>
              <summary>Read what I did and the results</summary>
              <div className="case-details">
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
                {c.source && (
                  <p className="case-source">
                    {c.secondSource ? 'Sources: ' : 'Source: '}
                    <a href={c.source.href} data-testid={`link-source-${c.id}`}><LinkLabelWithArrow label={c.source.label} /></a>
                    {c.secondSource && (
                      <>
                        {' and '}
                        <a href={c.secondSource.href} data-testid={`link-second-source-${c.id}`}><LinkLabelWithArrow label={c.secondSource.label} /></a>
                      </>
                    )}
                  </p>
                )}
                {c.tools && <RelatedReading heading="Related tools" items={c.tools} className="case-reading" testId={`tools-${c.id}`} />}
                {c.reading && <RelatedReading items={c.reading} className="case-reading" testId={`reading-${c.id}`} />}
              </div>
            </details>
          </div>
        </div>
      </article>
    </li>
  );
}
