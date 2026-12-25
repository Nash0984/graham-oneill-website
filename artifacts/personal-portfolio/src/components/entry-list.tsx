import type { Entry } from '@/data/publications';
import { Reveal } from '@/components/motion';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';

/** Milliseconds between one entry's reveal and the next. */
export const REVEAL_STEP_MS = 60;

/** A list of outside entries, such as a publication, a talk or a board, each with its link and my role. */
export function EntryList({ items, id }: { items: Entry[]; id: string }) {
  return (
    <ul className="plain-list entries">
      {items.map((e, i) => (
        <Reveal as="li" key={e.title} delay={i * REVEAL_STEP_MS} data-testid={`entry-${id}-${i}`}>
          {e.href ? (
            <a className="entry-title" href={e.href}>
              <LinkLabelWithArrow label={e.title} size={16} />
            </a>
          ) : (
            <strong className="entry-title">{e.title}</strong>
          )}
          <p className="meta">
            {e.meta}
            {e.extra && (
              <>
                {e.extra.prefix}
                <a href={e.extra.href}>{e.extra.label}</a>
              </>
            )}
          </p>
          {e.idea && <p className="entry-idea"><span>The idea</span> {e.idea}</p>}
        </Reveal>
      ))}
    </ul>
  );
}
