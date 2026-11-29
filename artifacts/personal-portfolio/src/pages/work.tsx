import { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { CASES, CASE_GROUPS } from '@/data/cases';
import { CaseCard } from '@/components/case-card';

/** Cases in page order: by group, then by their order in CASES. Numbers run 1 to 10 down the page. */
const ORDERED = CASE_GROUPS.flatMap((g) => CASES.filter((c) => c.group === g.id));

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
        <nav className="jump" aria-label="Work sections">
          {CASE_GROUPS.map((g) => (
            <a key={g.id} href={`#group-${g.id}`} data-testid={`link-jump-${g.id}`}>{g.title}</a>
          ))}
        </nav>
      </header>

      {CASE_GROUPS.map((g) => {
        const cases = ORDERED.filter((c) => c.group === g.id);
        return (
          <section key={g.id} className="case-list" aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} className="case-list-title">{g.title}</h2>
            <ol className="cases" start={ORDERED.indexOf(cases[0]) + 1}>
              {cases.map((c) => (
                <CaseCard key={c.id} c={c} index={ORDERED.indexOf(c)} defaultOpen={ORDERED.indexOf(c) === 0} />
              ))}
            </ol>
          </section>
        );
      })}
    </>
  );
}
