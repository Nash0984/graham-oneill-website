import { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { CASES } from '@/data/cases';
import { CaseCard, caseNumber } from '@/components/case-card';
import { PageWithIndex } from '@/components/on-this-page';

/** The list of example titles, numbered as the cards are. */
const INDEX = CASES.map((c, i) => ({ id: `case-${c.id}`, label: c.title, mark: caseNumber(i), testId: `link-index-${c.id}` }));

export default function Work() {
  const [, navigate] = useLocation();
  // The software moved off Work on Nov 29, 2026, and now sits on Tools; older links to /work#software follow it there.
  useEffect(() => {
    const followSoftware = () => {
      if (window.location.hash === '#software') navigate('/tools', { replace: true });
    };
    followSoftware();
    window.addEventListener('hashchange', followSoftware);
    return () => window.removeEventListener('hashchange', followSoftware);
  }, [navigate]);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Work</p>
        <h1>Selected work</h1>
        <p className="lede">
          Programs, coalitions, rules and public-interest software I've built in Maryland, in Philadelphia and nationally.
          Each example separates what I did from what teams and partners delivered.{' '}
          <Link href="/#lead-title" data-testid="link-work-home-lead">See how I lead</Link>.
        </p>
      </header>

      <PageWithIndex items={INDEX} testId="nav-work-index">
        <ol className="cases" aria-label="Work examples">
          {CASES.map((c, i) => (
            <CaseCard key={c.id} c={c} index={i} />
          ))}
        </ol>
      </PageWithIndex>
    </>
  );
}
