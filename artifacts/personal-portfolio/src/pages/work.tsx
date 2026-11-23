import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Search, X } from 'lucide-react';
import { CASES, MORE_WORK, TOPICS, type CaseStudy, type Topic } from '@/data/cases';
import { filterCases } from '@/data/filter-cases';
import { CaseCard } from '@/components/case-card';
import { Reveal } from '@/components/motion';
import { JawnName } from '@/components/jawn-name';
import { SoftwareAtlas } from '@/components/software-atlas';

export default function Work() {
  const [topic, setTopic] = useState<Topic | 'all'>('all');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const results = useMemo(() => filterCases(CASES, topic, q), [topic, q]);
  const counts = useMemo(() => {
    const m: Record<string, number> = { all: CASES.length };
    for (const c of CASES) for (const t of c.topics) m[t] = (m[t] ?? 0) + 1;
    return m;
  }, []);

  const reset = () => {
    setTopic('all');
    setQuery('');
  };

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Case studies</p>
        <h1>Work</h1>
        <p className="lede">
          I’ve led work on benefits outreach, free filing and tax credits in Maryland and Philadelphia.
          The case studies separate what I did from what teams and partners delivered. The software projects below
          show how I approached related problems in code, with links to the implementation and notes on its limits.
        </p>
        <nav className="jump" aria-label="Work sections">
          <a href="#case-browser-title" data-testid="link-jump-cases">Program case studies</a>
          <a href="#software" data-testid="link-jump-software">Software</a>
        </nav>
      </header>

      <section className="case-browser" aria-labelledby="case-browser-title">
        <h2 id="case-browser-title" className="case-browser-title">Browse case studies by topic</h2>
        <div className="browser-controls">
          <fieldset className="case-filters" aria-describedby="case-filter-hint">
            <legend>Filter case studies</legend>
            <p className="case-filter-hint" id="case-filter-hint">Pick a topic or search by keyword. You can use both together.</p>
            <div className="case-filter-buttons">
              {TOPICS.map((t) => (
                <label key={t.value} className="case-filter" data-checked={topic === t.value}>
                  <input
                    type="radio"
                    name="case-filter"
                    value={t.value}
                    checked={topic === t.value}
                    onChange={() => setTopic(t.value)}
                    data-testid={`radio-filter-${t.value}`}
                  />
                  <span>{t.label}</span>
                  <span className="count" aria-hidden="true">{counts[t.value] ?? 0}</span>
                  <span className="sr-only">{`${counts[t.value] ?? 0} ${(counts[t.value] ?? 0) === 1 ? 'case study' : 'case studies'}`}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="search">
            <label htmlFor="case-search">Search case studies</label>
            <div className="search-box">
              <Search size={18} aria-hidden="true" />
              <input
                id="case-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try SNAP, Philadelphia, mRelief"
                autoComplete="off"
                data-testid="input-search"
              />
              {query && (
                <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear search" data-testid="button-clear-search">
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="result-count" role="status" aria-live="polite" data-testid="text-result-count">
          Showing {results.length} of {CASES.length} case studies
        </p>

        {results.length > 0 ? (
          <ol className="cases">
            {results.map((c, i) => (
              <CaseCard key={c.id} c={c} index={CASES.indexOf(c)} query={query} defaultOpen={i === 0 && !q && topic === 'all'} />
            ))}
          </ol>
        ) : (
          <div className="empty" data-testid="state-empty">
            <p className="empty-title">No case study matches that.</p>
            <p className="muted">Try a different search term or reset the filters.</p>
            <button type="button" className="button secondary" onClick={reset} data-testid="button-reset-filters">
              Reset case study filters
            </button>
          </div>
        )}
      </section>

      <section id="software" className="work-software" aria-labelledby="software-title">
        <p className="eyebrow">Software</p>
        <h2 id="software-title">From the policy work to the code</h2>
        <div className="crosswalk">
          <p><strong>Referrals from tax sites.</strong> I built consent into the tax-to-benefits screening path in <JawnName punctuation="." /> Agreeing to share information is separate from getting an estimate or enrolling.</p>
          <p><strong>Quality control.</strong> I worked on ways to direct a reviewer’s attention without letting a score become a finding. The reviewer still checks the evidence.</p>
          <p><strong>Explaining SNAP.</strong> I built a calculator that shows the rule and date behind a step, so a reviewer can see why an estimate changed.</p>
        </div>
        <SoftwareAtlas />
      </section>

      <section aria-labelledby="more-title" className="more">
        <Reveal as="h2" id="more-title">More work</Reveal>
        <ul className="more-list">
          {MORE_WORK.map((m, i) => (
            <Reveal as="li" key={m.lead} delay={i * 70}>
              <strong>{m.lead}</strong> {m.body}
              {m.writingLink && (
                <>
                  {' '}
                  <Link href="/writing" data-testid="link-more-writing">See Writing</Link>.
                </>
              )}
            </Reveal>
          ))}
        </ul>
      </section>
    </>
  );
}
