import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { escapeHtml, renderPageMetadata, type SiteMetadata } from './page-metadata.ts';

const HEAD_SLOT = '<!-- page-metadata -->';
const CONTENT_SLOT = '<!-- page-content -->';

type BuildContext = {
  environment: { config: { base: string } };
  error(message: string): never;
  emitFile(file: { type: 'asset'; fileName: string; source: string }): string;
};

type PreviewServer = {
  config: { root: string; build: { outDir: string } };
  middlewares: {
    use(handler: (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => void): unknown;
  };
};

function pathOnly(url: string) {
  return url.split('?', 1)[0];
}

function routePath(path: string) {
  let end = path.length;
  while (end > 0 && path.charCodeAt(end - 1) === 47) end -= 1;
  return path.slice(0, end).toLowerCase() || '/';
}

/** Emit route-specific documents using the same bundled entry and assets. */
export function staticPageMetadata(
  site: SiteMetadata,
  redirects: Readonly<Record<string, string>> = {},
) {
  const routes = Object.keys(site.pages);

  function render(template: string, route: string | null, base: string) {
    if (!template.includes(HEAD_SLOT) || !template.includes(CONTENT_SLOT)) {
      throw new Error('The site HTML template is missing its page metadata or content slot');
    }
    return template
      .replace(HEAD_SLOT, () => renderPageMetadata(site, route))
      .replace(CONTENT_SLOT, () => route === null
        ? `<main><h1>Page not found</h1><p><a href="${escapeHtml(base)}">Go to the home page</a></p></main>`
        : '');
  }

  return {
    name: 'static-page-metadata',
    config: (_config: unknown, { command, isPreview }: { command: string; isPreview?: boolean }) => ({
      appType: command === 'serve' && !isPreview ? 'spa' as const : 'mpa' as const,
    }),
    transformIndexHtml: {
      order: 'post' as const,
      handler(html: string, { server, originalUrl, path }: {
        server?: { config: { base: string } };
        originalUrl?: string;
        path: string;
      }) {
        if (!server) return html;
        const base = server.config.base;
        const request = pathOnly(originalUrl ?? path);
        const local = request.startsWith(base) ? `/${request.slice(base.length)}` : request;
        const route = routePath(local === '/index.html' ? '/' : local);
        const destination = redirects[route] ?? Object.entries(redirects).find(([from]) =>
          from.endsWith('/*') && route.startsWith(from.slice(0, -1)))?.[1] ?? route;
        return render(html, Object.hasOwn(site.pages, destination) ? destination : null, base);
      },
    },
    generateBundle: {
      order: 'post' as const,
      handler(this: BuildContext, _options: unknown, bundle: Record<string, { type: 'asset'; source: string | Uint8Array } | { type: 'chunk' }>) {
        const entry = bundle['index.html'];
        if (entry?.type !== 'asset' || typeof entry.source !== 'string') {
          this.error('Vite did not generate the site HTML template');
        }
        const base = this.environment.config.base;
        const template = entry.source;
        entry.source = render(template, '/', base);
        for (const route of routes.filter((path) => path !== '/')) {
          this.emitFile({ type: 'asset', fileName: `${route.slice(1)}.html`, source: render(template, route, base) });
        }
        this.emitFile({ type: 'asset', fileName: '404.html', source: render(template, null, base) });
      },
    },
    configurePreviewServer(server: PreviewServer) {
      return () => {
        server.middlewares.use(async (req, res, next) => {
          if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.url) return next();
          const accept = req.headers.accept;
          if (accept && !accept.includes('text/html') && !accept.includes('*/*')) return next();
          const path = pathOnly(req.url);
          const route = routePath(path);
          // Vite already resolves /page and existing files. Match the app's slash aliases as well.
          if (route !== '/' && Object.hasOwn(site.pages, route)) {
            req.url = `${route}.html`;
            return next();
          }
          if (path === '/' || path === '/index.html' || routes.some((route) => `${route}.html` === path)) return next();
          // Leave missing assets to Vite; only send the HTML error page to document requests.
          if (!path.endsWith('.html') && !accept?.includes('text/html') && path.split('/').at(-1)?.includes('.')) {
            return next();
          }
          try {
            const html = await readFile(resolve(server.config.root, server.config.build.outDir, '404.html'));
            res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(req.method === 'HEAD' ? undefined : html);
          } catch (error) {
            next(error);
          }
        });
      };
    },
  };
}
