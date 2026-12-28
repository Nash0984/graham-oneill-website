import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';
import { prerenderRoutes } from '../scripts/prerender-public-pages.mjs';
import { chromiumExecutablePath } from './chromium-path.mjs';

const sites = [
  {
    root: fileURLToPath(new URL('..', import.meta.url)),
    name: 'Portfolio',
    metadata: PORTFOLIO_METADATA,
    paths: Object.keys(PORTFOLIO_METADATA.pages),
    navigationPath: '/work',
  },
];

async function headValue(page, selector, attribute) {
  const tags = page.locator(`head ${selector}`);
  assert.equal(await tags.count(), 1, `${page.url()}: exactly one ${selector}`);
  return attribute ? tags.getAttribute(attribute) : tags.textContent();
}

async function assertHead(page, site, path) {
  const expected = path === null ? site.notFound : site.pages[path];
  const url = path === null ? null : new URL(path, site.origin).href;
  const tags = [
    ['meta[name="description"]', expected.description],
    ['meta[name="robots"]', url ? 'index, follow' : 'noindex'],
    ['meta[property="og:title"]', expected.title],
    ['meta[property="og:description"]', expected.description],
    ['meta[property="og:type"]', 'website'],
    ['meta[property="og:image"]', `${site.origin}/og-image.png`],
    ['meta[property="og:image:alt"]', site.imageAlt],
    ['meta[name="twitter:title"]', expected.title],
    ['meta[name="twitter:description"]', expected.description],
    ['meta[name="twitter:card"]', 'summary_large_image'],
    ['meta[name="twitter:image"]', `${site.origin}/og-image.png`],
  ];
  assert.equal(await headValue(page, 'title'), expected.title);
  for (const [selector, value] of tags) {
    assert.equal(await headValue(page, selector, 'content'), value, `${page.url()}: ${selector}`);
  }
  if (url) {
    assert.equal(await headValue(page, 'link[rel="canonical"]', 'href'), url);
    assert.equal(await headValue(page, 'meta[property="og:url"]', 'content'), url);
  } else {
    assert.equal(await page.locator('head link[rel="canonical"], head meta[property="og:url"]').count(), 0);
  }
}

for (const { root, name, metadata, paths, navigationPath } of sites) {
  test(`${name} built pages serve distinct link previews without JavaScript and keep them during navigation`, { timeout: 90_000 }, async (t) => {
    const outDir = await mkdtemp(join(tmpdir(), 'shared-link-metadata-'));
    t.after(() => rm(outDir, { recursive: true, force: true }));
    const config = { root, base: '/', build: { outDir }, logLevel: 'error' };
    await build(config);
    const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } });
    t.after(() => server.close());
    const address = `http://127.0.0.1:${server.httpServer.address().port}`;
    const browser = await chromium.launch({
      ...(chromiumExecutablePath ? { executablePath: chromiumExecutablePath } : {}),
      headless: true,
      args: ['--no-sandbox'],
    });
    t.after(() => browser.close());
    const rendered = await prerenderRoutes({
      site: metadata,
      routes: Object.keys(metadata.pages),
      outDir,
      base: '/',
      baseUrl: address,
      browser,
    });
    assert.equal(rendered.prerendered + rendered.interactive, Object.keys(metadata.pages).length);

    const crawler = await browser.newPage({ javaScriptEnabled: false });
    const titles = new Set();
    const descriptions = new Set();
    for (const path of paths) {
      const response = await crawler.goto(`${address}${path}`);
      assert.equal(response.status(), 200, path);
      await assertHead(crawler, metadata, path);
      assert.ok(await crawler.locator('#root main h1').count(), `${path}: page content is present without JavaScript`);
      assert.match(await response.text(), /id="root" data-prerendered="(?:static|interactive)"/, `${path}: render mode is marked`);
      if (metadata.pages[path].renderMode === 'interactive') {
        assert.equal((await crawler.locator('#root main h1').textContent())?.trim(), metadata.pages[path].title.split(' | ')[0]);
        assert.equal((await crawler.locator('#root .lede').textContent())?.trim(), metadata.pages[path].description);
        assert.match(await crawler.locator('#root').textContent(), /Enable JavaScript to use it/);
      }
      titles.add(await crawler.title());
      descriptions.add(await headValue(crawler, 'meta[name="description"]', 'content'));
      if (path !== '/') assert.ok(!(await response.text()).includes(metadata.pages['/'].description));
    }
    assert.equal(titles.size, paths.length);
    assert.equal(descriptions.size, paths.length);

    assert.equal((await crawler.goto(`${address}${navigationPath}/?ref=shared`)).status(), 200);
    await assertHead(crawler, metadata, navigationPath);
    const missing = await crawler.goto(`${address}/this/does-not-exist`);
    assert.equal(missing.status(), 404);
    assert.ok(!(await missing.text()).includes(metadata.pages['/'].description));
    await assertHead(crawler, metadata, null);
    assert.ok(await crawler.getByRole('heading', { name: 'Page not found' }).isVisible());
    await crawler.getByRole('link', { name: 'Go to the home page' }).click();
    await assertHead(crawler, metadata, '/');
    await crawler.close();

    const visitor = await browser.newPage();
    const runtimeErrors = [];
    visitor.on('pageerror', (error) => runtimeErrors.push(error.message));
    visitor.on('console', (message) => {
      if (message.type() === 'error') runtimeErrors.push(message.text());
    });
    await visitor.goto(`${address}/`);
    await visitor.waitForFunction(() => document.getElementById('root')?.dataset.appMounted === 'true');
    await visitor.locator(`nav a[href="${navigationPath}"]`).first().click();
    await visitor.waitForFunction((title) => document.title === title, metadata.pages[navigationPath].title);
    await assertHead(visitor, metadata, navigationPath);
    // Use client history to enter an unknown route without reloading the HTML.
    await visitor.evaluate(() => {
      history.pushState(null, '', '/this/does-not-exist');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await visitor.getByRole('heading', { name: 'Page not found' }).waitFor();
    await assertHead(visitor, metadata, null);
    await visitor.getByRole('link', { name: 'Go to the home page' }).click();
    await visitor.waitForFunction((title) => document.title === title, metadata.pages['/'].title);
    await assertHead(visitor, metadata, '/');
    assert.deepEqual(runtimeErrors, []);

    const responsive = await browser.newPage();
    for (const width of [390, 768, 1280]) {
      await responsive.setViewportSize({ width, height: 900 });
      await responsive.goto(`${address}/tools`);
      await responsive.waitForFunction(() => document.getElementById('root')?.dataset.appMounted === 'true');
      const metrics = await responsive.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        headings: document.querySelectorAll('#root main h1').length,
      }));
      assert.ok(metrics.document <= metrics.viewport + 1, `tools page fits ${width}px viewport`);
      assert.equal(metrics.headings, 1, `tools page has one main heading at ${width}px`);
      if (width === 390) {
        const menu = responsive.getByTestId('button-menu');
        await menu.click();
        assert.equal(await menu.getAttribute('aria-expanded'), 'true');
        await menu.click();
      }
    }
    await responsive.close();
  });
}
