import { useLayoutEffect } from 'react';
import { PORTFOLIO_METADATA } from '@/data/site';
import { applyPageMetadata } from '../../../../lib/website-metadata/page-metadata.ts';

export function usePageMeta(route: keyof typeof PORTFOLIO_METADATA.pages | null) {
  useLayoutEffect(() => {
    applyPageMetadata(document.head, PORTFOLIO_METADATA, route);
  }, [route]);
}
