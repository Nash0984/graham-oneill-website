export type PageRenderMode = 'static' | 'interactive';

export type PageCopy = {
  title: string;
  description: string;
  /** Interactive pages with date-dependent answers use a safe HTML shell until their client code runs. */
  renderMode?: PageRenderMode;
};

export type SiteMetadata = {
  origin: string;
  imageAlt: string;
  siteName?: string;
  pages: Readonly<Record<string, PageCopy>>;
  notFound: PageCopy;
};

type HeadTag = readonly [attribute: 'name' | 'property' | 'rel', key: string, value: string];

export function pageMetadata(site: SiteMetadata, route: string | null) {
  const page = route === null ? site.notFound : site.pages[route];
  if (!page) throw new Error(`No page metadata for ${route}`);

  const image = new URL('/og-image.png', site.origin).href;
  const tags: HeadTag[] = [
    ['name', 'description', page.description],
    ['name', 'robots', route === null ? 'noindex' : 'index, follow'],
    ['property', 'og:title', page.title],
    ['property', 'og:description', page.description],
    ['property', 'og:type', 'website'],
    ['property', 'og:image', image],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', site.imageAlt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', page.title],
    ['name', 'twitter:description', page.description],
    ['name', 'twitter:image', image],
  ];
  if (site.siteName) tags.push(['property', 'og:site_name', site.siteName]);
  if (route !== null) {
    const url = new URL(route, site.origin).href;
    tags.push(['property', 'og:url', url], ['rel', 'canonical', url]);
  }
  return { title: page.title, tags };
}

export function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const ROUTE_SCHEMA_SELECTOR = 'script[type="application/ld+json"][data-route-schema="true"]';

function routeStructuredData(site: SiteMetadata, route: string | null): Record<string, unknown> | null {
  if (route === null) return null;
  const page = site.pages[route];
  if (!page) return null;
  const url = new URL(route, site.origin).href;
  const personRef = { '@id': `${site.origin}/#person` };
  const heading = page.title.split(' | ')[0];

  if (route === '/') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${site.origin}/#website`,
      name: site.siteName ?? page.title,
      url,
      description: page.description,
      author: personRef,
    };
  }
  if (route.startsWith('/notes/')) {
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: heading,
      description: page.description,
      url,
      mainEntityOfPage: url,
      author: personRef,
      publisher: personRef,
    };
  }
  if (page.renderMode === 'interactive') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: heading,
      description: page.description,
      url,
      applicationCategory: 'GovernmentApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      author: personRef,
    };
  }
  return null;
}

function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function renderPageMetadata(site: SiteMetadata, route: string | null) {
  const { title, tags } = pageMetadata(site, route);
  const schema = routeStructuredData(site, route);
  const lines = [
    `<title>${escapeHtml(title)}</title>`,
    ...tags.map(([attribute, key, value]) => attribute === 'rel'
      ? `<link rel="${key}" href="${escapeHtml(value)}" />`
      : `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`),
  ];
  if (schema) {
    lines.push(`<script type="application/ld+json" data-route-schema="true">${serializeJsonLd(schema)}</script>`);
  }
  return lines.join('\n    ');
}

export function applyPageMetadata(head: HTMLHeadElement, site: SiteMetadata, route: string | null) {
  const { title, tags } = pageMetadata(site, route);
  head.ownerDocument.title = title;

  if (route === null) {
    head.querySelectorAll('link[rel="canonical"], meta[property="og:url"]').forEach((tag) => tag.remove());
  }
  for (const [attribute, key, value] of tags) {
    const isLink = attribute === 'rel';
    const element = isLink ? 'link' : 'meta';
    const tag = head.querySelector(`${element}[${attribute}="${key}"]`)
      ?? head.ownerDocument.createElement(element);
    tag.setAttribute(attribute, key);
    tag.setAttribute(isLink ? 'href' : 'content', value);
    if (!tag.parentNode) head.append(tag);
  }

  const schema = routeStructuredData(site, route);
  const existing = head.querySelector(ROUTE_SCHEMA_SELECTOR);
  if (schema) {
    const script = existing ?? head.ownerDocument.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-route-schema', 'true');
    script.textContent = serializeJsonLd(schema);
    if (!script.parentNode) head.append(script);
  } else {
    existing?.remove();
  }
}
