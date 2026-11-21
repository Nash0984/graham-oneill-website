import { ArrowUpRight } from 'lucide-react';
import { usePageMeta } from '@/hooks/use-page-meta';
import { META } from '@/data/site';
import { COMMITTEES, PUBLICATIONS, TALKS, type Entry } from '@/data/writing';
import { Reveal } from '@/components/motion';

function EntryList({ items, id }: { items: Entry[]; id: string }) {
  return (
    <ul className="plain-list entries">
      {items.map((e, i) => (
        <Reveal as="li" key={e.title} delay={i * 60} data-testid={`entry-${id}-${i}`}>
          {e.href ? (
            <a className="entry-title" href={e.href}>
              {e.title}
              <ArrowUpRight size={16} aria-hidden="true" className="ext" />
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
  { id: 'publications', title: 'Publications and contributions', items: PUBLICATIONS },
  { id: 'committees', title: 'Advisory committees and boards', items: COMMITTEES },
  { id: 'talks', title: 'Talks and media', items: TALKS },
];

export default function Writing() {
  usePageMeta(META.writing);
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Publications, committees and media</p>
        <h1>Writing and service</h1>
        <p className="lede">
          I write about how people find and use public services, from free tax preparation to claiming credits.
          Start with the publications to see what I wrote, edited or contributed to, or browse my advisory work,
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
