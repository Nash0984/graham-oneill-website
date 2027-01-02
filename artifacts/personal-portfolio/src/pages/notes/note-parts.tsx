import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { PageWithIndex, type PageIndexItem } from '@/components/on-this-page';
import { useFragmentScroll } from '@/hooks/use-fragment-scroll';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';
import { NOTES, NOTES_CHECKED_ON, RELATED_NOTES, note, notePath, type NoteSlug, type Reading } from '@/data/notes';
import './notes.css';

export function Cite({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href}>{children}</a>;
}

export function Rule({ children }: { children: ReactNode }) {
  return <p className="article-rule"><strong>The rule: </strong>{children}</p>;
}

/** My own advice, labeled so no reader takes it for a requirement. */
export function GoodPractice({ children }: { children: ReactNode }) {
  return <p className="article-rule article-rule-practice"><strong>Good practice: </strong>{children}</p>;
}

/** USWDS Summary Box pattern: scannable key takeaways at the top of a policy note. */
export function SummaryBox({ id = 'summary-box', heading = 'Key points', items }: {
  id?: string;
  heading?: string;
  items: ReactNode[];
}) {
  return (
    <aside className="usa-summary-box" aria-labelledby={id}>
      <h2 id={id} className="usa-summary-box__heading">{heading}</h2>
      <ul className="usa-summary-box__list">
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </aside>
  );
}

/** USWDS Process List pattern: numbered step circles connected by a vertical rail. */
export function ProcessList({ steps }: { steps: { heading: string; body: ReactNode }[] }) {
  return (
    <ol className="usa-process-list">
      {steps.map((step, index) => (
        <li key={index} className="usa-process-list__item">
          <h3 className="usa-process-list__heading">{step.heading}</h3>
          <p>{step.body}</p>
        </li>
      ))}
    </ol>
  );
}

/**
 * A table that stacks into labeled rows on a phone (the USWDS stacked table pattern), so no column scrolls
 * off screen. The first column is each row's header. The explicit roles keep the table's meaning for screen
 * readers once the phone layout sets the parts to display: block.
 */
export function NoteTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: ReactNode[][] }) {
  return (
    <table className="article-table" role="table">
      <caption>{caption}</caption>
      <thead role="rowgroup">
        <tr role="row">
          {headers.map((header) => <th key={header} scope="col" role="columnheader">{header}</th>)}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex} role="row">
            {row.map((cell, cellIndex) => (
              cellIndex === 0
                ? <th key={cellIndex} scope="row" role="rowheader" data-label={headers[0]}>{cell}</th>
                : <td key={cellIndex} role="cell" data-label={headers[cellIndex]}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The note's own section headings, read from the page once it renders, as the USWDS in-page navigation reads
 * them. Each body heading carries its own id in the note's source, so a link to a section works on its own.
 */
function useNoteContents() {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<PageIndexItem[]>([]);
  useLayoutEffect(() => {
    const headings = Array.from(bodyRef.current?.querySelectorAll<HTMLHeadingElement>(':scope > h2[id]') ?? []);
    setItems(headings.map((heading) => ({ id: heading.id, label: heading.textContent ?? '' })));
  }, []);
  return { bodyRef, items };
}

/** Every note: its head, its body, the full list of sources, related reading and the other notes. */
export function NotePage({ slug, lede, sources, reading, checkedOn = NOTES_CHECKED_ON, children }: {
  slug: NoteSlug;
  /** The answer, first: what the note tells the reader. */
  lede: ReactNode;
  sources: ReactNode[];
  /** The firm's guides and my tools that go further on the same subject. The other notes are listed below it. */
  reading?: readonly Reading[];
  /** The day this note's sources were checked, when it is not the day the first notes were. */
  checkedOn?: string;
  children: ReactNode;
}) {
  const current = note(slug);
  const contents = useNoteContents();
  const [location] = useLocation();
  // A note loads after the page around it, so a link to one of its sections is placed once the note is here.
  useFragmentScroll(location);
  return (
    <article className="article" aria-labelledby="article-title">
      <header className="page-head">
        <p className="eyebrow"><Link href="/publications#notes">Publications</Link></p>
        <h1 id="article-title">{current.title}</h1>
        <p className="lede">{lede}</p>
        <p className="meta article-meta">
          {current.kind}. Based on {current.basedOn.material}, {current.basedOn.date}. Sources checked{' '}
          {checkedOn}
        </p>
      </header>
      <PageWithIndex items={contents.items} testId="nav-note-index">
        <div className="article-body" ref={contents.bodyRef}>
          {children}
          <h2 id="sources">Sources</h2>
          <ul className="article-sources">
            {sources.map((source, index) => <li key={index}>{source}</li>)}
          </ul>
          {reading && reading.length > 0 && (
            <>
              <h2 id="related-reading">Related reading</h2>
              <ul className="article-sources">
                {reading.map((item) => (
                  <li key={item.href}>
                    {item.href.startsWith('/')
                      ? <Link href={item.href}>{item.label}</Link>
                      : <a href={item.href}><LinkLabelWithArrow label={item.label} /></a>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </PageWithIndex>
      <nav className="article-more" aria-labelledby="article-more-title">
        <h2 id="article-more-title">More notes</h2>
        <ul>
          {RELATED_NOTES[slug].map((relatedSlug) => {
            const item = note(relatedSlug);
            return (
              <li key={item.slug}>
                <Link href={notePath(relatedSlug)}>{item.title}</Link>
              </li>
            );
          })}
        </ul>
        <p className="article-more-all">
          <Link href="/publications#notes">All {NOTES.length} notes on Publications</Link>
        </p>
      </nav>
    </article>
  );
}
