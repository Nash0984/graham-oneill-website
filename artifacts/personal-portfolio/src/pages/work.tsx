import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Search, X } from 'lucide-react';
import { usePageMeta } from '@/hooks/use-page-meta';
import { META } from '@/data/site';
import { CASES, MORE_WORK, TOPICS, type CaseStudy, type Topic } from '@/data/cases';
import { CaseCard } from '@/components/case-card';
import { Reveal } from '@/components/motion';

function haystack(c: CaseStudy) {
  return [c.kicker, c.title, c.figure.num, c.figure.label, c.context, ...c.did, c.outcome, c.source.label]
    .join(' ')
    .toLowerCase();
}

export default function Work() {
  usePageMeta(META.work);
  const [topic, setTopic] = useState<Topic | 'all'>('all');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const results = useMemo(
    () =>
      CASES.filter((c) => (topic === 'all' || c.topics.includes(topic)) && (!q || haystack(c).includes(q))),
    [topic, q],
  );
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
        <p className="lede">Five projects where tax filing and benefits came together. Each one sets out the problem, what I did, the result and the public source for it.</p>
      </header>

      <section className="case-browser" aria-labelledby="case-browser-title">
        <h2 id="case-browser-title" className="case-browser-title">Browse projects by topic</h2>
        <div className="browser-controls">
          <fieldset className="case-filters" aria-describedby="case-filter-hint">
            <legend>Show projects about</legend>
            <p className="case-filter-hint" id="case-filter-hint">Select a topic to show related case studies. Choose all projects to reset.</p>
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
                  <span className="count" aria-label={`${counts[t.value] ?? 0} projects`}>{counts[t.value] ?? 0}</span>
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
          Showing {results.length} of {CASES.length} projects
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
            <p className="muted">Try a broader word, or look through all five projects.</p>
            <button type="button" className="button secondary" onClick={reset} data-testid="button-reset-filters">
              Show all projects
            </button>
          </div>
        )}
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
