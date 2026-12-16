import { useEffect, useState, type ReactNode } from 'react';

/** How close to the foot of the page, in pixels, counts as having reached it. */
const FOOT_SLACK_PX = 4;

export type PageIndexItem = {
  /** The id of the heading the link jumps to. */
  id: string;
  label: ReactNode;
  /** A short mark before the label, such as the case number on Work. */
  mark?: string;
  /** A small count after the label, such as how many entries a Publications section holds. */
  count?: number;
  testId?: string;
};

/** The id in the address's fragment, or nothing when the fragment can't be read. */
function hashTarget() {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return '';
  }
}

/**
 * Which section the reader is on: the first one that crosses a band one third down the screen, as the USWDS
 * in-page navigation marks it. A section is the nearest element marked data-page-section around the heading,
 * or the heading itself. At the foot of the page the last section counts, because it may never reach the band.
 */
function useCurrentSection(ids: readonly string[]) {
  const [current, setCurrent] = useState<string | null>(null);
  const key = ids.join(' ');
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const sections = key.split(' ').filter(Boolean)
      .map((id) => {
        const heading = document.getElementById(id);
        return heading ? { id, element: heading.closest<HTMLElement>('[data-page-section]') ?? heading } : null;
      })
      .filter((entry): entry is { id: string; element: HTMLElement } => entry !== null);
    const isAtFoot = () => {
      const scroller = document.documentElement;
      return sections.length > 0 && scroller.scrollHeight - (window.scrollY + window.innerHeight) < FOOT_SLACK_PX;
    };
    const inBand = new Set<string>();
    const syncCurrent = () => {
      if (isAtFoot()) {
        setCurrent(sections[sections.length - 1].id);
        return;
      }
      // Two sections side by side (Resume's focus and education) enter the band together; the one the reader
      // jumped to wins, and otherwise the first in page order.
      const inView = sections.filter((section) => inBand.has(section.id));
      const jumpedTo = hashTarget();
      const first = inView.find((section) => section.id === jumpedTo) ?? inView[0];
      if (first) setCurrent(first.id);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = sections.find((section) => section.element === entry.target)?.id;
          if (!id) return;
          if (entry.isIntersecting) inBand.add(id);
          else inBand.delete(id);
        });
        syncCurrent();
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    sections.forEach((section) => observer.observe(section.element));
    window.addEventListener('scroll', syncCurrent, { passive: true });
    window.addEventListener('resize', syncCurrent);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', syncCurrent);
      window.removeEventListener('resize', syncCurrent);
    };
  }, [key]); // The ids arrive as a new array on every render; their joined text says when they really change.
  return current;
}

/**
 * The list of a long page's sections, after the USWDS in-page navigation and the GOV.UK contents list. It sits
 * above the content on a phone and stays beside it on a wide screen, and marks the section the reader is on.
 */
export function OnThisPage({ items, testId, title = 'On this page' }: { items: readonly PageIndexItem[]; testId?: string; title?: string }) {
  const current = useCurrentSection(items.map((item) => item.id));
  const titleId = `${testId ?? 'page-index'}-title`;
  return (
    <nav className="page-index" id="on-this-page" aria-labelledby={titleId} data-testid={testId}>
      <h2 id={titleId} className="page-index-title">{title}</h2>
      <ol>
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} aria-current={current === item.id ? 'location' : undefined} data-testid={item.testId}>
              {item.mark && <span className="page-index-mark" aria-hidden="true">{item.mark}</span>}
              <span>{item.label}</span>
              {item.count !== undefined && <span className="page-index-count">{item.count}</span>}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** A long page's content with its list of sections: beside it on a wide screen, above it on a phone. */
export function PageWithIndex({ items, testId, title, children }: {
  items: readonly PageIndexItem[];
  testId?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="page-index-layout">
      <OnThisPage items={items} testId={testId} title={title} />
      <div className="page-index-main">{children}</div>
    </div>
  );
}
