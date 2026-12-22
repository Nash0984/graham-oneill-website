import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowUp } from 'lucide-react';

/**
 * A "Back to top" link that stays at the bottom of the screen once the reader has scrolled a full screen, as the
 * GOV.UK Design System's long pages do. It returns to the page heading, where the list of sections starts on a
 * phone. The link sits at the end of the main content, so a keyboard reaches it after the page and before the
 * footer.
 */
export function BackToTop({ location, menuOpen = false }: { location: string; menuOpen?: boolean }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const update = () => setShown(window.scrollY > window.innerHeight);
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [location]);

  const toTop = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    // The page's own scroll-behavior decides smooth or instant, so reduced motion stays instant.
    window.scrollTo({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  return (
    <div className="wrap back-to-top no-print" hidden={!shown || menuOpen}>
      <a href="#main" onClick={toTop} data-testid="link-back-to-top">
        <ArrowUp size={16} aria-hidden="true" /><span className="back-to-top-words"> Back to top</span>
      </a>
    </div>
  );
}
