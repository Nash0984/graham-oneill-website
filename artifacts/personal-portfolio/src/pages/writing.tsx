import { Link } from 'wouter';
import { COMMITTEES, PUBLICATIONS, TALKS, type Entry } from '@/data/writing';
import { ARTICLES, articlePath } from '@/data/articles';
import { Reveal } from '@/components/motion';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';

/** Milliseconds between one entry's reveal and the next. */
const REVEAL_STEP_MS = 60;

function EntryList({ items, id }: { items: Entry[]; id: string }) {
  return (
    <ul className="plain-list entries">
      {items.map((e, i) => (
        <Reveal as="li" key={e.title} delay={i * REVEAL_STEP_MS} data-testid={`entry-${id}-${i}`}>
          {e.href ? (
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

/** My own articles, published on this site. Each opens here and is dated by the work it grew out of. */
function ArticleList() {
  return (
    <ul className="plain-list entries articles-list">
      {ARTICLES.map((item, i) => (
        <Reveal as="li" key={item.slug} delay={i * REVEAL_STEP_MS} data-testid={`entry-article-${item.slug}`}>
          <Link className="entry-title" href={articlePath(item.slug)}>{item.title}</Link>
          <p className="meta">
            {item.kind}. Based on {item.basedOn.material}, {item.basedOn.date}
          </p>
          <p>{item.summary}</p>
        </Reveal>
      ))}
    </ul>
  );
}

/**
 * Dec 6, 2026: Graham asked that everything he has written sit in one place, as sections of one page. My own
 * articles come first because they're published here; the record of outside publications, committees and talks
 * follows, each list in its own section.
 */
const SECTIONS = [
  {
    id: 'articles',
    title: 'Articles',
    count: ARTICLES.length,
    intro: 'Published on this site, on using AI in SNAP and Medicaid casework without costing eligible people their benefits.',
    list: <ArticleList />,
  },
  { id: 'publications', title: 'Publications and contributions', count: PUBLICATIONS.length, list: <EntryList items={PUBLICATIONS} id="publications" /> },
  { id: 'committees', title: 'Advisory committees and boards', count: COMMITTEES.length, list: <EntryList items={COMMITTEES} id="committees" /> },
  { id: 'talks', title: 'Talks and media', count: TALKS.length, list: <EntryList items={TALKS} id="talks" /> },
];

export default function Writing() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Writing</p>
        <h1>Writing and service</h1>
        <p className="lede">
          I write and speak about how public programs reach the people they serve, from free tax preparation to benefits,
          tax policy and AI in casework. Start with my articles here, then the reports I wrote, edited or contributed to,
          my advisory work, and my talks and interviews. Each entry identifies my role.
        </p>
      </header>
      <nav className="jump" aria-label="Writing and service sections">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} data-testid={`link-jump-${s.id}`}>
            {s.title} <span className="count">{s.count}</span>
          </a>
        ))}
      </nav>
      {SECTIONS.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="entry-section">
          <h2 id={s.id} tabIndex={-1}>{s.title}</h2>
          {s.intro && <p className="entry-section-intro">{s.intro}</p>}
          {s.list}
        </section>
      ))}
    </>
  );
}
