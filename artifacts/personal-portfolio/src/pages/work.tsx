import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { CASES } from '@/data/cases';
import { CaseCard, caseNumber } from '@/components/case-card';

/**
 * Which example the reader is on: the first card that crosses a band one third down the screen.
 * The list of titles marks it, as the USWDS in-page navigation does.
 */
function useCurrentCase() {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const inBand = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.caseId;
          if (!id) continue;
          if (entry.isIntersecting) inBand.add(id);
          else inBand.delete(id);
        }
        const first = CASES.find((c) => inBand.has(c.id));
        if (first) setCurrent(first.id);
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    document.querySelectorAll<HTMLElement>('li.case[data-case-id]').forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);
  return current;
}

export default function Work() {
  const [, navigate] = useLocation();
  const current = useCurrentCase();
  // The software moved off Work on Nov 29, 2026, and has its own page; older links to /work#software follow it there.
  useEffect(() => {
    const followSoftware = () => {
      if (window.location.hash === '#software') navigate('/software', { replace: true });
    };
    followSoftware();
    window.addEventListener('hashchange', followSoftware);
    return () => window.removeEventListener('hashchange', followSoftware);
  }, [navigate]);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Selected work</p>
        <h1>Work</h1>
        <p className="lede">
          I’ve led programs, partnerships and teams in Maryland, in Philadelphia and nationally.
          Each example separates what I did from what teams and partners delivered.{' '}
          <Link href="/#lead-title" data-testid="link-work-home-lead">See how I lead</Link>.
        </p>
      </header>

      <div className="work-layout">
        <nav className="work-index" aria-labelledby="work-index-title" data-testid="nav-work-index">
          <h2 id="work-index-title" className="work-index-title">On this page</h2>
          <ol>
            {CASES.map((c, i) => (
              <li key={c.id}>
                <a
                  href={`#case-${c.id}`}
                  aria-current={current === c.id ? 'location' : undefined}
                  data-testid={`link-index-${c.id}`}
                >
                  <span className="work-index-num" aria-hidden="true">{caseNumber(i)}</span>
                  <span>{c.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <ol className="cases" aria-label="Work examples">
          {CASES.map((c, i) => (
            <CaseCard key={c.id} c={c} index={i} />
          ))}
        </ol>
      </div>
    </>
  );
}
