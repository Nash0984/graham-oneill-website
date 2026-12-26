import { Link } from 'wouter';
import { PUBLICATIONS, TALKS } from '@/data/publications';
import { NOTES, notePath } from '@/data/notes';
import { Reveal } from '@/components/motion';
import { EntryList, REVEAL_STEP_MS } from '@/components/entry-list';
import { PageWithIndex } from '@/components/on-this-page';

/** The notes I wrote for this site. Each opens here and is dated by the work it grew out of. */
function NoteList() {
  return (
    <ul className="plain-list entries">
      {NOTES.map((item, i) => (
        <Reveal as="li" key={item.slug} delay={i * REVEAL_STEP_MS} data-testid={`entry-note-${item.slug}`}>
          <Link className="entry-title" href={notePath(item.slug)}>{item.title}</Link>
          <p className="meta">{item.kind}, {item.basedOn.date}</p>
          <p className="entry-idea">{item.summary}</p>
        </Reveal>
      ))}
    </ul>
  );
}

/**
 * Dec 6, 2026: Graham approved one Publications tab that keeps work others published apart from the notes he
 * wrote for this site, with talks and media between them. His boards and committees moved to Resume.
 */
const SECTIONS = [
  {
    id: 'published',
    title: 'Published by others',
    count: PUBLICATIONS.length,
    intro: 'Reports and papers I wrote, edited or contributed to, published by other organizations.',
    list: <div className="pub-card-list"><EntryList items={PUBLICATIONS} id="published" /></div>,
  },
  {
    id: 'talks',
    title: 'Talks and media',
    count: TALKS.length,
    intro: 'Webinars, panels and press interviews.',
    list: <div className="pub-card-list"><EntryList items={TALKS} id="talks" /></div>,
  },
  {
    id: 'notes',
    title: 'Notes on this site',
    count: NOTES.length,
    intro: 'Short notes on SNAP, Medicaid, tax credits, reentry, testing and buying agency systems, and lessons from other countries.',
    list: <div className="pub-card-list"><NoteList /></div>,
  },
];

export default function Publications() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Publications</p>
        <h1>Publications</h1>
        <p className="lede">
          Reports, talks, press interviews and notes on benefits and tax policy. Each entry identifies my role.
        </p>
      </header>
      <PageWithIndex
        items={SECTIONS.map((s) => ({ id: s.id, label: s.title, count: s.count, testId: `link-jump-${s.id}` }))}
        testId="nav-publications-index"
      >
        {SECTIONS.map((s) => (
          <section key={s.id} aria-labelledby={s.id} className="entry-section" data-page-section>
            <h2 id={s.id} tabIndex={-1}>
              {s.title} <span className="entry-section-count" aria-hidden="true">{s.count}</span>
            </h2>
            <p className="entry-section-intro">{s.intro}</p>
            {s.list}
          </section>
        ))}
      </PageWithIndex>
    </>
  );
}
