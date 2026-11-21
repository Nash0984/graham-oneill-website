import { Link } from 'wouter';
import { usePageMeta } from '@/hooks/use-page-meta';
import { META } from '@/data/site';

export default function NotFound() {
  usePageMeta({ ...META.notFound, noindex: true });
  return (
    <div className="nf">
      <div className="nf-stamp" aria-hidden="true">404</div>
      <header className="page-head">
        <p className="eyebrow">Error 404</p>
        <h1>Page not found</h1>
        <p className="lede">That page isn’t here. Start at the home page or browse my work.</p>
      </header>
      <div className="actions">
        <Link className="button" href="/" data-testid="link-404-home">Go to the home page</Link>
        <Link className="button secondary" href="/work" data-testid="link-404-work">Explore my work</Link>
      </div>
    </div>
  );
}
