// Every public page, at phone, tablet and desktop width: one main heading, nothing wider than the screen, no script
// error and no file that fails to load.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';
import { startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

for (const width of [390, 768, 1440]) {
  test(`every page has one main heading, fits the screen and loads without errors at ${width}px`, { timeout: 120_000 }, async () => {
    const { page, context } = await site.openPage({ viewport: { width, height: 1000 } });
    const problems = [];
    page.on('pageerror', (error) => { problems.push(`${page.url()}: ${error.message}`); });
    // The test server answers a missing picture or data file with the page itself, so an HTML answer to one is a miss too.
    page.on('response', (response) => {
      if (!response.url().startsWith(site.baseURL)) return;
      const isPage = response.request().resourceType() === 'document';
      const gotPage = response.headers()['content-type']?.startsWith('text/html');
      if (response.status() >= 400 || (gotPage && !isPage)) problems.push(`${response.status()} ${response.url()}`);
    });
    try {
      for (const path of Object.keys(PORTFOLIO_METADATA.pages)) {
        await page.goto(`${site.baseURL}${path}`);
        await page.locator('main h1').first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('h1').count(), 1, `${path} has one main heading`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} is wider than ${width}px`);
      }
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });
}
