import type { ReactNode } from 'react';
import { useLocation } from 'wouter';
import { PageWithIndex, type PageIndexItem } from '@/components/on-this-page';
import { useFragmentScroll } from '@/hooks/use-fragment-scroll';
import '@/pages/notes/notes.css';
import './reading-page.css';

/** A statement or guide to read: its head, the list of its sections and one readable column. */
export function ReadingPage({ eyebrow, title, lede, updated, sections, testId, children }: {
  eyebrow: ReactNode;
  title: string;
  /** The answer, first: what the page tells the reader. */
  lede: ReactNode;
  /** The day the page was last checked against the site, as an ISO date and in words. */
  updated: { iso: string; words: string };
  sections: readonly PageIndexItem[];
  testId: string;
  children: ReactNode;
}) {
  const [location] = useLocation();
  // The page loads in its own chunk, so a link to one of its sections is placed once the page is here.
  useFragmentScroll(location);
  return (
    <article className="article reading-page" aria-labelledby="reading-page-title">
      <header className="page-head">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="reading-page-title">{title}</h1>
        <p className="lede">{lede}</p>
        <p className="meta article-meta">Last updated <time dateTime={updated.iso}>{updated.words}</time></p>
      </header>
      <PageWithIndex items={sections} testId={testId}>
        <div className="article-body">{children}</div>
      </PageWithIndex>
    </article>
  );
}
