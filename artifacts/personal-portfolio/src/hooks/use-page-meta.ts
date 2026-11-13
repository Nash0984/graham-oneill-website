import { useEffect } from 'react';
import { SITE_NAME } from '@/data/site';

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Sets a unique title, description, Open Graph and robots tags for the current route. */
export function usePageMeta({
  title,
  description,
  home = false,
  noindex = false,
}: {
  title: string;
  description: string;
  home?: boolean;
  noindex?: boolean;
}) {
  useEffect(() => {
    const full = home ? SITE_NAME : `${title} | ${SITE_NAME}`;
    const imageUrl = new URL(
      `${import.meta.env.BASE_URL}og-image.png`,
      window.location.origin,
    ).href;
    document.title = full;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:url', window.location.href);
    setMeta('property', 'og:image', imageUrl);
    setMeta('property', 'og:image:width', '1200');
    setMeta('property', 'og:image:height', '630');
    setMeta(
      'property',
      'og:image:alt',
      'Graham O’Neill’s portfolio in a warm paper-and-rust color palette.',
    );
    setMeta('name', 'twitter:title', full);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:image', imageUrl);
    setMeta('name', 'robots', noindex ? 'noindex' : 'index, follow');
  }, [title, description, home, noindex]);
}
