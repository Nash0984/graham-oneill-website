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
        <p className="lede">That page is not on this site. It may have moved, or the link may have a typo.</p>
      </header>
      <div className="actions">
        <Link className="button" href="/" data-testid="link-404-home">Go to the home page</Link>
        <Link className="button secondary" href="/work" data-testid="link-404-work">See the case studies</Link>
      </div>
    </div>
  );
}
