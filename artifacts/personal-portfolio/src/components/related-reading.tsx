import { Fragment } from 'react';
import { Link } from 'wouter';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';
import type { Reading } from '@/data/ai-and-benefits-pieces';

/**
 * One line of related reading under a Work example or a tool. My pieces open on this site; the firm's guides
 * open on the Applied Policy Systems site and carry the outward arrow.
 */
export function RelatedReading({ items, className, testId }: { items: readonly Reading[]; className?: string; testId?: string }) {
  return (
    <p className={className} data-testid={testId}>
      <span>Related reading</span>{' '}
      {items.map((item, index) => (
        <Fragment key={item.href}>
          {index > 0 && ' · '}
          {item.href.startsWith('/')
            ? <Link href={item.href}>{item.label}</Link>
            : <a href={item.href}><LinkLabelWithArrow label={item.label} /></a>}
        </Fragment>
      ))}
    </p>
  );
}
