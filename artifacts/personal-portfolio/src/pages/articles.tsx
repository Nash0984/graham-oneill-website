import { Link } from 'wouter';
import { ARTICLES, articlePath } from '@/data/articles';

/**
 * My own articles, published on this site. They have their own page because they're a different kind of item from
 * Writing, which records outside publications, committees and talks. Each is dated by the work it grew out of.
 */
export default function Articles() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Articles</p>
        <h1>Articles</h1>
        <p className="lede">
          I write here about using AI in SNAP and Medicaid casework without costing eligible people their benefits.
          Each article grows out of earlier work of mine, dated below, and links to the rules it relies on.
        </p>
      </header>
      <ul className="plain-list entries articles-list" aria-label="Articles">
        {ARTICLES.map((item) => (
          <li key={item.slug} data-testid={`entry-article-${item.slug}`}>
            <Link className="entry-title" href={articlePath(item.slug)}>{item.title}</Link>
            <p className="meta">
              {item.kind} · Based on {item.basedOn.material}, {item.basedOn.date}
            </p>
            <p>{item.summary}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
