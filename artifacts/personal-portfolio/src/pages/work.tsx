import { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { CASES } from '@/data/cases';
import { CaseCard } from '@/components/case-card';

export default function Work() {
  const [, navigate] = useLocation();
  // The software moved to the Tools page on Nov 29, 2026; older links to /work#software follow it there.
  useEffect(() => {
    const followSoftware = () => {
      if (window.location.hash === '#software') navigate('/tools#software', { replace: true });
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

      <ol className="cases" aria-label="Work examples">
        {CASES.map((c, i) => (
          <CaseCard key={c.id} c={c} index={i} defaultOpen={i === 0} />
        ))}
      </ol>
    </>
  );
}
