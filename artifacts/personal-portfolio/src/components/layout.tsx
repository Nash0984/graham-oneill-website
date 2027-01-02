import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { EMAIL, GITHUB, LINKEDIN, NAV, SITE_NAME } from '@/data/site';
import { useFragmentScroll } from '@/hooks/use-fragment-scroll';
import { BackToTop } from '@/components/back-to-top';

/** A tab is current on its own page, on pages under it, and on pages under any other address it covers. */
function isCurrent(item: (typeof NAV)[number], location: string) {
  if (item.href === '/') return location === '/' || location === '';
  const covered: readonly string[] = 'also' in item ? item.also : [];
  return [item.href, ...covered].some((href) => location === href || location.startsWith(href + '/'));
}

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const first = useRef(true);
  const initialLocation = useRef(location);
  const [animateRoute, setAnimateRoute] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useFragmentScroll(location);

  useEffect(() => {
    if (location !== initialLocation.current) setAnimateRoute(true);
  }, [location]);

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const rootStyle = document.documentElement.style;
    const measureHeader = () => {
      rootStyle.setProperty('--portfolio-header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
    };
    const observer = new ResizeObserver(measureHeader);
    measureHeader();
    observer.observe(header, { box: 'border-box' });
    return () => {
      observer.disconnect();
      rootStyle.removeProperty('--portfolio-header-height');
    };
  }, []);

  useEffect(() => {
    setOpen(false);
    if (window.location.hash) {
      // useFragmentScroll places the target and corrects it after fonts load.
      first.current = false;
      return undefined;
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
      <header ref={headerRef} className={scrolled ? 'site-header is-scrolled' : 'site-header'}>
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
          <nav id="site-nav" className={open ? 'site-nav is-open' : 'site-nav'} aria-label="Main">
            <ul>
              {NAV.map((item) => {
                const cur = isCurrent(item, location);
                return (
                  <li key={item.key}>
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
        <div className={animateRoute ? 'wrap page-enter' : 'wrap'} key={location}>
          {children}
        </div>
        <BackToTop location={location} menuOpen={open} />
      </main>
      <footer className="site-footer">
        <div className="wrap footer-grid">
          <p className="footer-line">I make public benefits and tax programs easier to use and run.</p>
          <ul className="footer-links">
            <li>
              <a href={`mailto:${EMAIL}`} data-testid="link-footer-email">{EMAIL}</a>
            </li>
            <li>
              <a href={LINKEDIN} data-testid="link-footer-linkedin">LinkedIn</a>
            </li>
            <li>
              <a href={GITHUB} data-testid="link-footer-github">GitHub</a>
            </li>
            <li>
              <Link href="/accessibility" data-testid="link-footer-accessibility">Accessibility</Link>
            </li>
            <li>
              <Link href="/privacy" data-testid="link-footer-privacy">Privacy</Link>
            </li>
          </ul>
        </div>
      </footer>
    </>
  );
}
