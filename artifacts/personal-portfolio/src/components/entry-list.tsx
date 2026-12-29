import type { Entry } from '@/data/publications';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';

/** A list of outside entries, such as a publication, a talk or a board, each with its link and my role. */
export function EntryList({ items, id }: { items: Entry[]; id: string }) {
  return (
    <ul className="plain-list entries">
      {items.map((e, i) => (
        <li key={e.title} data-testid={`entry-${id}-${i}`}>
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
        </li>
      ))}
    </ul>
  );
}
