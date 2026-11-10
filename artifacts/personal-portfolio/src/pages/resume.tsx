import { Printer } from 'lucide-react';
import { usePageMeta } from '@/hooks/use-page-meta';
import { META } from '@/data/site';
import { AREAS, EDUCATION, ROLES, SERVICE, SUMMARY } from '@/data/resume';
import { Reveal } from '@/components/motion';

export default function Resume() {
  usePageMeta(META.resume);
  return (
    <>
      <header className="page-head resume-head">
        <h1>Graham O’Neill</h1>
        <p className="resume-role">Public benefits and tax administration</p>
        <p className="meta">graham.oneill@gmail.com · linkedin.com/in/grahamoneill1</p>
      </header>
      <p className="summary">{SUMMARY}</p>
      <p className="focus-label"><strong>Areas</strong></p>
      <ul className="focus">
        {AREAS.map((a) => <li key={a}>{a}</li>)}
      </ul>
      <div className="no-print print-row">
        <p className="muted">To save a PDF, print this page and choose “Save as PDF”. The page prints without the menu and footer.</p>
        <button type="button" className="button secondary" onClick={() => window.print()} data-testid="button-print">
          <Printer size={18} aria-hidden="true" /> Print this page
        </button>
      </div>

      <h2>Experience</h2>
      <ol className="timeline">
        {ROLES.map((r, i) => (
          <Reveal as="li" key={r.org} delay={i * 50} className="role" data-testid={`role-${i}`}>
            <div className="role-head">
              <h3>{r.org}</h3>
              <span className="meta role-dates">{r.dates}</span>
            </div>
            <p className="meta role-title">{r.title}</p>
            {r.points.length > 0 && (
              <ul>
                {r.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            )}
          </Reveal>
        ))}
      </ol>

      <div className="resume-split">
        <section aria-labelledby="service-title">
          <h2 id="service-title">Service</h2>
          <ul>{SERVICE.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section aria-labelledby="edu-title">
          <h2 id="edu-title">Education and certification</h2>
          <ul>{EDUCATION.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      </div>
    </>
  );
}
