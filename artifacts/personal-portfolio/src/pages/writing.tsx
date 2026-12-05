import { Link } from 'wouter';
import { AI_AND_BENEFITS, COMMITTEES, PUBLICATIONS, TALKS, type Entry } from '@/data/writing';
import { Reveal } from '@/components/motion';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';

function EntryList({ items, id }: { items: Entry[]; id: string }) {
  return (
    <ul className="plain-list entries">
      {items.map((e, i) => (
        <Reveal as="li" key={e.title} delay={i * 60} data-testid={`entry-${id}-${i}`}>
          {e.href?.startsWith('/') ? (
            <Link className="entry-title" href={e.href}>{e.title}</Link>
          ) : e.href ? (
            <a className="entry-title" href={e.href}>
              <LinkLabelWithArrow label={e.title} size={16} />
            </a>
          ) : (
            <strong className="entry-title">{e.title}</strong>
          )}
          <p className="meta">
            {e.meta}
            {e.extra && (
              <>
                {e.extra.prefix}
                <a href={e.extra.href}>{e.extra.label}</a>
              </>
            )}
          </p>
        </Reveal>
      ))}
    </ul>
  );
}

const SECTIONS = [
  { id: 'ai-and-benefits', title: 'AI and benefits', items: AI_AND_BENEFITS },
  { id: 'publications', title: 'Publications and contributions', items: PUBLICATIONS },
  { id: 'committees', title: 'Advisory committees and boards', items: COMMITTEES },
  { id: 'talks', title: 'Talks and media', items: TALKS },
];

export default function Writing() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Writing</p>
        <h1>Writing and service</h1>
        <p className="lede">
          I write and speak about how public programs reach the people they serve, from free tax preparation to benefits and tax policy.
          Start with my pieces on AI and benefits, then see what I wrote, edited or contributed to, my advisory work,
          talks and interviews. Each entry identifies my role.
        </p>
      </header>
      <nav className="jump" aria-label="Writing and service sections">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} data-testid={`link-jump-${s.id}`}>
            {s.title} <span className="count">{s.items.length}</span>
          </a>
        ))}
      </nav>
      {SECTIONS.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="entry-section">
          <h2 id={s.id} tabIndex={-1}>{s.title}</h2>
          <EntryList items={s.items} id={s.id} />
        </section>
      ))}
    </>
  );
}
