import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { escapeHtml } from '../../../lib/website-metadata/page-metadata.ts';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function normalizeBase(value) {
  const segments = value.split('/').filter(Boolean);
  return segments.length === 0 ? '/' : `/${segments.join('/')}/`;
}

function mountedPath(base, route) {
  const prefix = base === '/' ? '' : base.slice(0, -1);
  return route === '/' ? `${prefix}/` : `${prefix}${route}`;
}

function outputFile(outDir, route) {
  return path.resolve(outDir, route === '/' ? 'index.html' : `${route.slice(1)}.html`);
}

function replaceRootMarkup(html, markup, renderMode) {
  const rootStart = html.indexOf('<div id="root"');
  if (rootStart < 0 || html.indexOf('<div id="root"', rootStart + 1) >= 0) {
    throw new Error('Expected exactly one app root in the generated HTML.');
  }

  const openingEnd = html.indexOf('>', rootStart);
  if (openingEnd < 0) throw new Error('The generated app root has no closing angle bracket.');

  const openingTag = html.slice(rootStart, openingEnd + 1);
  const divTags = /<\/?div\b[^>]*>/gi;
  divTags.lastIndex = openingEnd + 1;
  let depth = 1;
  let rootEnd = -1;
  let match;

  while ((match = divTags.exec(html))) {
    if (match[0].startsWith('</')) depth -= 1;
    else if (!match[0].endsWith('/>')) depth += 1;
    if (depth === 0) {
      rootEnd = divTags.lastIndex;
      break;
    }
  }
  if (rootEnd < 0) throw new Error('The generated app root is not closed.');

  const cleanOpeningTag = openingTag.replace(/\sdata-prerendered="[^"]*"/, '');
  const markedOpeningTag = cleanOpeningTag.replace(/>$/, ` data-prerendered="${renderMode}">`);
  return `${html.slice(0, rootStart)}${markedOpeningTag}${markup}${html.slice(rootEnd)}`;
}

function interactiveShell(page, base) {
  const heading = page.title.split(' | ')[0];
  const toolsPath = mountedPath(base, '/tools');
  return [
    '<main><div class="wrap">',
    '<header class="page-head">',
    `<h1>${escapeHtml(heading)}</h1>`,
    `<p class="lede">${escapeHtml(page.description)}</p>`,
    '</header>',
    '<p>This page includes an interactive tool. Enable JavaScript to use it.</p>',
    `<p><a href="${escapeHtml(toolsPath)}">Browse all tools</a></p>`,
    '</div></main>',
  ].join('');
}

export async function prerenderRoutes({
  site = PORTFOLIO_METADATA,
  routes = Object.keys(site.pages),
  outDir,
  base = '/',
  baseUrl,
  browser,
}) {
  if (!outDir || !baseUrl || !browser) {
    throw new Error('Prerendering requires an output directory, preview URL, and browser.');
  }

  const normalizedBase = normalizeBase(base);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const browserErrors = [];
  const onPageError = (error) => browserErrors.push(error.message);
  page.on('pageerror', onPageError);
  let prerendered = 0;
  let interactive = 0;

  try {
    for (const route of routes) {
      const metadata = site.pages[route];
      if (!metadata) throw new Error(`Missing page metadata for ${route}.`);

      let markup;
      let renderMode;
      if (metadata.renderMode === 'interactive') {
        markup = interactiveShell(metadata, normalizedBase);
        renderMode = 'interactive';
        interactive += 1;
      } else {
        browserErrors.length = 0;
        const url = new URL(mountedPath(normalizedBase, route), baseUrl).href;
        const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
        if (!response || response.status() !== 200) {
          throw new Error(`${route} returned ${response?.status() ?? 'no response'} during prerendering.`);
        }
        await page.waitForFunction((expectedTitle) => (
          document.title === expectedTitle
          && Boolean(document.querySelector('#root main h1'))
          && !document.querySelector('#root [data-page-loading]')
        ), metadata.title, { timeout: 30_000 });
        if (browserErrors.length > 0) {
          throw new Error(`${route} raised a browser error during prerendering: ${browserErrors.join('; ')}`);
        }
        const result = await page.locator('#root').evaluate((root) => {
          for (const element of root.querySelectorAll('[href], [src], [poster], [action]')) {
            for (const attribute of ['href', 'src', 'poster', 'action']) {
              const value = element.getAttribute(attribute);
              if (!value || !/^https?:\/\//i.test(value)) continue;
              const url = new URL(value);
              if (url.origin === window.location.origin) {
                element.setAttribute(attribute, `${url.pathname}${url.search}${url.hash}`);
              }
            }
          }
          return {
            markup: root.innerHTML,
            heading: root.querySelector('main h1')?.textContent?.trim() ?? '',
            failed: root.querySelector('[role="alert"] h1')?.textContent?.includes("couldn't load") ?? false,
          };
        });
        if (!result.markup.trim() || !result.heading || result.failed) {
          throw new Error(`${route} did not render its expected page content.`);
        }
        if (result.markup.includes(new URL(baseUrl).host)) {
          throw new Error(`${route} contains the temporary preview host in its page content.`);
        }
        markup = result.markup;
        renderMode = 'static';
        prerendered += 1;
      }

      const file = outputFile(outDir, route);
      const template = await readFile(file, 'utf8');
      const output = replaceRootMarkup(template, markup, renderMode);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, output);
    }
  } finally {
    page.off('pageerror', onPageError);
    await page.close();
  }

  return { prerendered, interactive };
}

export async function prerenderPublicPages({
  root = packageRoot,
  outDir = path.resolve(root, 'dist/public'),
  base = process.env.BASE_PATH || '/',
  site = PORTFOLIO_METADATA,
} = {}) {
  const configFile = path.resolve(root, 'vite.config.ts');
  const server = await preview({
    configFile,
    root,
    logLevel: 'error',
    preview: { host: '127.0.0.1', port: 0, strictPort: true },
  });
  let browser;

  try {
    const address = server.httpServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('The local preview server did not provide a network address.');
    }
    const containerChrome = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      || process.env.CHROMIUM_PATH
      || (!existsSync(chromium.executablePath()) && existsSync(containerChrome) ? containerChrome : undefined);
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
      args: ['--no-sandbox'],
    });
    return await prerenderRoutes({
      site,
      outDir,
      base,
      baseUrl: `http://127.0.0.1:${address.port}`,
      browser,
    });
  } finally {
    await browser?.close();
    await server.close();
  }
}

const invokedDirectly = process.argv[1]
  && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (invokedDirectly) {
  try {
    const result = await prerenderPublicPages();
    console.log(`Prerendered ${result.prerendered} informational pages and generated ${result.interactive} interactive tool entry points.`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
