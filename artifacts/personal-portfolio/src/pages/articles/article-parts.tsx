import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';
import { ARTICLES, ARTICLES_CHECKED_ON, article, articlePath, type ArticleSlug, type Reading } from '@/data/articles';
import './articles.css';

export function Cite({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href}>{children}</a>;
}

/**
 * A table that stacks into labeled rows on a phone (the USWDS stacked table pattern), so no column scrolls
 * off screen. The first column is each row's header. The explicit roles keep the table's meaning for screen
 * readers once the phone layout sets the parts to display: block.
 */
export function ArticleTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: ReactNode[][] }) {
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

/** Every article: its head, its body, the full list of sources, related reading and the other pieces. */
export function ArticlePage({ slug, lede, sources, reading, children }: {
  slug: ArticleSlug;
  /** The answer, first: what the article tells the reader. */
  lede: ReactNode;
  sources: ReactNode[];
  /** The firm's guides and my tools that go further on the same subject. The other articles are listed below it. */
  reading?: readonly Reading[];
  children: ReactNode;
}) {
  const current = article(slug);
  return (
    <article className="article" aria-labelledby="article-title">
      <header className="page-head">
        <p className="eyebrow"><Link href="/writing#articles">Writing</Link></p>
        <h1 id="article-title">{current.title}</h1>
        <p className="lede">{lede}</p>
        <p className="meta article-meta">
          {current.kind}. Based on {current.basedOn.material}, {current.basedOn.date}. Sources checked{' '}
          {ARTICLES_CHECKED_ON}
        </p>
      </header>
      <div className="article-body">
        {children}
        <h2>Sources</h2>
        <ul className="article-sources">
          {sources.map((source, index) => <li key={index}>{source}</li>)}
        </ul>
        {reading && reading.length > 0 && (
          <>
            <h2>Related reading</h2>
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
      <nav className="article-more" aria-labelledby="article-more-title">
        <h2 id="article-more-title">More articles</h2>
        <ul>
          {ARTICLES.filter((item) => item.slug !== slug).map((item) => (
            <li key={item.slug}>
              <Link href={articlePath(item.slug)}>{item.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
