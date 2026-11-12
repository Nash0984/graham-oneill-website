import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { EMAIL, LINKEDIN, NAV, SITE_NAME } from '@/data/site';

function isCurrent(href: string, location: string) {
  if (href === '/') return location === '/' || location === '';
  return location === href || location.startsWith(href + '/');
}

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const first = useRef(true);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
    if (window.location.hash) {
      const frame = window.requestAnimationFrame(() => {
        let id: string;
        try { id = decodeURIComponent(window.location.hash.slice(1)); }
        catch { return; }
        document.getElementById(id)?.scrollIntoView({ block: 'start' });
      });
      first.current = false;
      return () => window.cancelAnimationFrame(frame);
    }
    if (first.current) {
      first.current = false;
      return undefined;
    }
    window.scrollTo({ top: 0 });
    mainRef.current?.focus({ preventScroll: true });
    return undefined;
  }, [location]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <a className="skip-link" href="#main" data-testid="link-skip">
        Skip to main content
      </a>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="wrap header-row">
          <Link href="/" className="site-name" data-testid="link-home-logo">
            <span className="mark" aria-hidden="true">GO</span>
            {SITE_NAME}
          </Link>
          <button
            ref={toggleRef}
            type="button"
            className="menu-toggle"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((v) => !v)}
            data-testid="button-menu"
          >
            <span className="menu-bars" aria-hidden="true" data-open={open} />
            {open ? 'Close' : 'Menu'}
          </button>
          <nav id="site-nav" className={`site-nav ${open ? 'is-open' : ''}`} aria-label="Main">
            <ul>
              {NAV.map((item, i) => {
                const cur = isCurrent(item.href, location);
                return (
                  <li key={item.key} style={{ ['--i' as string]: i }}>
                    <Link
                      href={item.href}
                      aria-current={cur ? 'page' : undefined}
                      data-testid={`link-nav-${item.key}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" ref={mainRef} tabIndex={-1}>
        <div className="wrap page-enter" key={location}>
          {children}
        </div>
      </main>
      <footer className="site-footer">
        <div className="wrap footer-grid">
          <p className="footer-line">I make complex public programs easier to use—and easier to run.</p>
          <ul className="footer-links">
            <li>
              <a href={`mailto:${EMAIL}`} data-testid="link-footer-email">{EMAIL}</a>
            </li>
            <li>
              <a href={LINKEDIN} data-testid="link-footer-linkedin">LinkedIn</a>
            </li>
          </ul>
          <p className="footer-note">No tracking, no cookies.</p>
        </div>
      </footer>
    </>
  );
}
