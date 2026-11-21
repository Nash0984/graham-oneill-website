import { useEffect } from 'react';

/** Keep fragment targets visible through font swaps without overriding user input. */
export function useFragmentScroll(location: string) {
  useEffect(() => {
    let cancelPending = () => {};

    // placeNow: a route change needs the target placed; after a same-page
    // link click the browser has already started its own scroll.
    const alignFragment = (placeNow: boolean) => {
      cancelPending();
      const hash = window.location.hash;
      let id: string;
      try { id = decodeURIComponent(hash.slice(1)); }
      catch { return; }
      const target = document.getElementById(id);
      if (!target) return;

      let active = true;
      let frame = 0;
      // The first placement follows the page's CSS scroll-behavior. The
      // post-font correction is instant so it cannot race a smooth scroll.
      const align = (behavior: ScrollBehavior | undefined) => {
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(() => {
          if (active && window.location.hash === hash && target.isConnected) {
            target.scrollIntoView(behavior ? { block: 'start', behavior } : { block: 'start' });
          }
        });
      };
      const cancelAlignment = () => {
        active = false;
        window.cancelAnimationFrame(frame);
      };
      const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      for (const event of events) {
        window.addEventListener(event, cancelAlignment, { passive: true });
      }
      cancelPending = () => {
        cancelAlignment();
        for (const event of events) window.removeEventListener(event, cancelAlignment);
      };

      if (placeNow) align(undefined);
      // Native fragment scrolling can precede a font swap that changes wrapping
      // and section positions. Correct once fonts settle, unless the visitor has
      // interacted or navigation has moved elsewhere. Fonts that already loaded
      // cannot move the section, so no correction is scheduled.
      if (document.fonts.status === 'loading') {
        void document.fonts.ready.then(() => {
          if (active) align('instant');
        });
      }
    };

    const onHashChange = () => alignFragment(false);
    alignFragment(true);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      cancelPending();
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [location]);
}
