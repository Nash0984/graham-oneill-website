import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { BUILDS, CODE_IS_PUBLIC, THREADS, type Build } from '@/data/builds';
import { DEMOS } from '@/components/software-demos';

type Lens = 'flow' | 'decisions' | 'boundary' | 'try';
const LENSES: { id: Lens; label: string }[] = [
  { id: 'flow', label: 'How it works' },
  { id: 'decisions', label: 'Tradeoffs' },
  { id: 'try', label: 'Try it' },
  { id: 'boundary', label: 'What it is not' },
];

function Flow({ b }: { b: Build }) {
  const [node, setNode] = useState(b.flow[0].id);
  const current = b.flow.find((n) => n.id === node) ?? b.flow[0];
  return (
    <div className="flow">
      <ol className="flow-rail" aria-label={`${b.title} flow`}>
        {b.flow.map((n, i) => (
          <li key={n.id}>
            <button type="button" className="flow-node" aria-pressed={n.id === current.id} onClick={() => setNode(n.id)} data-testid={`button-flow-${b.id}-${n.id}`}>
              <span className="flow-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="flow-tag">{n.tag}</span>
              <span className="flow-label">{n.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="flow-detail" key={current.id} aria-live="polite">
        <h4>{current.label}</h4>
        <p>{current.detail}</p>
      </div>
    </div>
  );
}

export function SoftwareAtlas({ headingLevel = 'h3' }: { headingLevel?: 'h2' | 'h3' }) {
  const [active, setActive] = useState(BUILDS[0].id);
  const [lens, setLens] = useState<Lens>('flow');
  const [thread, setThread] = useState<string | null>(null);
  const [showThreads, setShowThreads] = useState(false);
  const b = BUILDS.find((x) => x.id === active) ?? BUILDS[0];
  const lit = thread ? THREADS.find((t) => t.id === thread)?.builds ?? [] : null;
  const Demo = DEMOS[b.id];
  const H = headingLevel;

  return (
    <div className="atlas">
      <div className="threads-wrap">
        <button type="button" className="threads-toggle" aria-expanded={showThreads} aria-controls="atlas-threads" onClick={() => { if (showThreads) setThread(null); setShowThreads(!showThreads); }} data-testid="button-toggle-threads">
          {showThreads ? 'Hide capability tracing' : 'Trace a capability across projects'}
          <span className="threads-toggle-icon" aria-hidden="true">{showThreads ? '−' : '+'}</span>
        </button>
        {thread && <span className="threads-status" role="status">Outlined: {THREADS.find((t) => t.id === thread)?.label}</span>}
      </div>
      {showThreads && (
      <div className="threads" id="atlas-threads" role="group" aria-label="Highlight a capability across projects">
        {THREADS.map((t) => (
          <button key={t.id} type="button" className="thread" aria-pressed={thread === t.id} onClick={() => setThread(thread === t.id ? null : t.id)} data-testid={`button-thread-${t.id}`}>
            {t.label}
          </button>
        ))}
      </div>
      )}

      <ul className="build-cards">
        {BUILDS.map((x, i) => (
          <li key={x.id} className={`build-card accent-${x.accent} ${lit && !lit.includes(x.id) ? 'is-dim' : ''} ${lit?.includes(x.id) ? 'is-lit' : ''}`}>
            <button type="button" className="build-card-btn" aria-pressed={x.id === b.id} aria-controls="atlas-panel" onClick={() => setActive(x.id)} data-testid={`button-build-${x.id}`}>
              <span className="build-card-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="build-kind">{x.kind}</span>
              <span className="build-card-title">{x.title}</span>
              <span className="build-card-purpose">{x.purpose}</span>
              <span className="build-card-glyph" aria-hidden="true">
                {x.flow.map((n) => <i key={n.id} />)}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <section id="atlas-panel" className={`atlas-panel accent-${b.accent}`} aria-labelledby={`atlas-title-${b.id}`}>
        <div className="atlas-head" key={b.id}>
          <p className="atlas-kind">{b.kind}</p>
          <H id={`atlas-title-${b.id}`} className="atlas-title">{b.title}</H>
          <p className="atlas-summary">{b.summary}</p>
          <ul className="build-stack" aria-label={`${b.title} techniques`}>
            {b.stack.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>

        <div className="lenses" role="group" aria-label="Views of this software project">
          {LENSES.map((l) => (
            <button key={l.id} type="button" className="lens" aria-pressed={lens === l.id} onClick={() => setLens(l.id)} data-testid={`button-lens-${l.id}`}>
              {l.label}
            </button>
          ))}
        </div>

        <div className="lens-body" key={`${b.id}-${lens}`}>
          {lens === 'flow' && <Flow b={b} />}
          {lens === 'decisions' && (
            <ol className="decisions">
              {b.decisions.map((d) => (
                <li key={d.title}>
                  <h4>{d.title}</h4>
                  <p><span className="dl">Choice</span>{d.choice}</p>
                  <p><span className="dl">Cost</span>{d.tradeoff}</p>
                </li>
              ))}
            </ol>
          )}
          {lens === 'try' && Demo && (
            <div className="demo">
              <p className="demo-flag"><strong>Illustration.</strong> A fictional scenario that mirrors the decision logic in the linked source. It does not run the real application or produce real amounts, predictions or filings.</p>
              <Demo key={b.id} />
            </div>
          )}
          {lens === 'boundary' && (
            <ul className="boundary">
              {b.boundary.map((x) => <li key={x}>{x}</li>)}
            </ul>
          )}
        </div>

        <div className="atlas-sources">
          <span className="sources-label">{CODE_IS_PUBLIC ? 'Read the code' : 'Code reviewed'}</span>
          <ul>
            {[...b.sources, ...(b.href && b.linkLabel ? [{ label: b.linkLabel, href: b.href }] : [])].map((s) => (
              <li key={s.href}>
                {CODE_IS_PUBLIC
                  ? <a href={s.href} data-testid={`link-source-${b.id}`}>{s.label}<ArrowUpRight size={14} aria-hidden="true" /></a>
                  : s.label}
              </li>
            ))}
          </ul>
          <p className="sources-note">
            {CODE_IS_PUBLIC
              ? 'Links are pinned to the reviewed commit.'
              : <>The code is in private repositories. It’s available on request through my <Link href="/contact">contact page</Link>.</>}
          </p>
        </div>
      </section>
    </div>
  );
}
