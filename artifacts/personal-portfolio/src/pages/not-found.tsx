import { Link } from 'wouter';

export default function NotFound() {
  return (
    <div className="nf">
      <div className="nf-stamp" aria-hidden="true">404</div>
      <header className="page-head">
        <p className="eyebrow">Error 404</p>
        <h1>Page not found</h1>
        <p className="lede">That page isn't on this site. Start at the home page or see selected work.</p>
      </header>
      <div className="actions">
        <Link className="button" href="/" data-testid="link-404-home">Go to the home page</Link>
        <Link className="button secondary" href="/work" data-testid="link-404-work">See selected work</Link>
      </div>
    </div>
  );
}
