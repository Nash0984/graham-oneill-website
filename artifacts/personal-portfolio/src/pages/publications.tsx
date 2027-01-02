import { Fragment } from 'react';
import { Link } from 'wouter';
import { PUBLICATIONS, TALKS } from '@/data/publications';
import { NOTES, note, notePath, type NoteSlug } from '@/data/notes';
import { EntryList } from '@/components/entry-list';
import { PageWithIndex } from '@/components/on-this-page';

const NOTE_GROUPS: ReadonlyArray<{ title: string; slugs: readonly NoteSlug[] }> = [
  {
    title: 'Rules, AI and payment accuracy',
    slugs: [
      'shared-rules-infrastructure-and-benefits-outreach',
      'international-lessons-on-benefits-ai-and-data-security',
      'snap-cost-shifts-sampling-noise-and-asset-tests',
      'test-cases-for-missing-wages-in-snap-and-medicaid',
      'checks-to-write-into-a-vendor-contract',
      'did-the-error-rate-move-or-did-the-ruler',
      'missing-is-not-no',
      'where-ai-touches-a-benefits-case',
    ],
  },
  {
    title: 'Tax administration, privacy and cross-enrollment',
    slugs: [
      'taxpayer-assistance-and-service-act-for-low-income-filers',
      '2026-tax-changes-at-benefit-intake',
      'cross-program-screening-inside-tax-privacy-rules',
      'electronic-tax-administration-and-fed-state-data',
      'filing-season-2027-and-td-10064',
    ],
  },
  {
    title: 'Health coverage and reentry continuity',
    slugs: [
      'medicaid-to-aca-churn-and-2027-ptc-rules',
      'pre-release-tax-and-benefits-continuity',
    ],
  },
];

/** The notes I wrote for this site, grouped by topic and newest first inside each group. */
function NoteList() {
  return (
    <>
      {NOTE_GROUPS.map((group) => (
        <Fragment key={group.title}>
          <h3 className="notes-group-title">{group.title}</h3>
          <div className="pub-card-list">
            <ul className="plain-list entries">
              {group.slugs.map((slug) => {
                const item = note(slug);
                return (
                  <li key={item.slug} data-testid={`entry-note-${item.slug}`}>
                    <Link className="entry-title" href={notePath(slug)}>{item.title}</Link>
                    <p className="meta">{item.kind}, {item.basedOn.date}</p>
                    <p className="entry-idea">{item.summary}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </Fragment>
      ))}
    </>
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
    intro: 'External reports and peer-reviewed papers I wrote, edited or contributed to.',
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
    intro: 'Field notes on SNAP, Medicaid, tax privacy, vendor checks and eligibility software, grouped by topic and newest first.',
    list: <NoteList />,
  },
];

export default function Publications() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Publications</p>
        <h1>Publications</h1>
        <p className="lede">
          Reports, talks and field notes on public benefits, tax policy and the rules, notices and software behind them. Each entry identifies my role.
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
