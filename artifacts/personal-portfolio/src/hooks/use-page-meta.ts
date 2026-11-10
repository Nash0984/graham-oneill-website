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
    document.title = full;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:url', window.location.href);
    setMeta('name', 'twitter:title', full);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'robots', noindex ? 'noindex' : 'index, follow');
  }, [title, description, home, noindex]);
}
