import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { APS_METADATA } from '../../applied-policy-systems/src/content/page-metadata.ts';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';
import { chromiumExecutablePath } from './chromium-path.mjs';

const sites = [
  {
    root: fileURLToPath(new URL('..', import.meta.url)),
    name: 'Portfolio',
    metadata: PORTFOLIO_METADATA,
    paths: ['/', '/work', '/writing', '/resume', '/contact'],
    navigationPath: '/work',
  },
  {
    root: fileURLToPath(new URL('../../applied-policy-systems/', import.meta.url)),
    name: 'APS',
    metadata: APS_METADATA,
    paths: ['/', '/services', '/about', '/demos', '/contact', '/privacy', '/terms'],
    navigationPath: '/services',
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

    const crawler = await browser.newPage({ javaScriptEnabled: false });
    const titles = new Set();
    const descriptions = new Set();
    for (const path of paths) {
      const response = await crawler.goto(`${address}${path}`);
      assert.equal(response.status(), 200, path);
      await assertHead(crawler, metadata, path);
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
    await visitor.goto(`${address}/`);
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
  });
}
