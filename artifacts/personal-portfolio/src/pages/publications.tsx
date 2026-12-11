import { Link } from 'wouter';
import { PUBLICATIONS, TALKS } from '@/data/publications';
import { NOTES, notePath } from '@/data/notes';
import { Reveal } from '@/components/motion';
import { EntryList, REVEAL_STEP_MS } from '@/components/entry-list';
import { PageWithIndex } from '@/components/on-this-page';

/** The notes I wrote for this site. Each opens here and is dated by the work it grew out of. */
function NoteList() {
  return (
    <ul className="plain-list entries notes-list">
      {NOTES.map((item, i) => (
        <Reveal as="li" key={item.slug} delay={i * REVEAL_STEP_MS} data-testid={`entry-note-${item.slug}`}>
          <Link className="entry-title" href={notePath(item.slug)}>{item.title}</Link>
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
 * Dec 6, 2026: Graham approved one Publications tab that keeps work others published apart from the notes he
 * wrote for this site, with talks and media between them. His boards and committees moved to Resume.
 */
const SECTIONS = [
  {
    id: 'published',
    title: 'Published by others',
    count: PUBLICATIONS.length,
    intro: 'Reports, papers and briefs that others published, with my role in each.',
    list: <EntryList items={PUBLICATIONS} id="published" />,
  },
  {
    id: 'talks',
    title: 'Talks and media',
    count: TALKS.length,
    intro: 'Talks I gave or hosted, and interviews and news stories that quote me.',
    list: <EntryList items={TALKS} id="talks" />,
  },
  {
    id: 'notes',
    title: 'Notes on this site',
    count: NOTES.length,
    intro: 'Notes I wrote here on using AI in SNAP and Medicaid casework without costing eligible people their benefits. Each is dated by the work it grew out of.',
    list: <NoteList />,
  },
];

export default function Publications() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Publications</p>
        <h1>Publications, talks and notes</h1>
        <p className="lede">
          I write and speak about how public programs reach the people they serve, from free tax preparation to
          benefits, tax policy and AI in casework. Here is work others published, my talks and interviews, and the
          notes I wrote for this site. Each entry identifies my role.
        </p>
      </header>
      <PageWithIndex
        items={SECTIONS.map((s) => ({ id: s.id, label: s.title, count: s.count, testId: `link-jump-${s.id}` }))}
        testId="nav-publications-index"
      >
        {SECTIONS.map((s) => (
          <section key={s.id} aria-labelledby={s.id} className="entry-section" data-page-section>
            <h2 id={s.id} tabIndex={-1}>{s.title}</h2>
            <p className="entry-section-intro">{s.intro}</p>
            {s.list}
          </section>
        ))}
      </PageWithIndex>
    </>
  );
}
