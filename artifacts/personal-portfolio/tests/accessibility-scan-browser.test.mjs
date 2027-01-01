// An automated axe scan of every public page against the WCAG 2.0, 2.1 and 2.2 A and AA rules. It checks each page as
// it first opens. It does not replace testing by people or with a screen reader.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';
import { startSite } from './support/site-in-browser.mjs';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

for (const width of [390, 1280]) {
  test(`no page has an axe WCAG A or AA violation at ${width}px`, { timeout: 240_000 }, async () => {
    const { page, context } = await site.openPage({ viewport: { width, height: 900 } });
    const violations = [];
    try {
      for (const path of Object.keys(PORTFOLIO_METADATA.pages)) {
        await page.goto(`${site.baseURL}${path}`);
        await page.locator('main h1').first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        // Pages fade in. Text read halfway through a fade looks faint, so the scan waits for each animation to end.
        await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState === 'finished'));
        await page.addScriptTag({ path: axePath });
        const found = await page.evaluate(async (tags) => {
          const result = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
          return result.violations.map(({ id, nodes }) => `${id} (${nodes.length}): ${nodes.slice(0, 3).map((node) => node.target.join(' ')).join(' | ')}`);
        }, TAGS);
        violations.push(...found.map((line) => `${path} ${line}`));
      }
      assert.deepEqual(violations, []);
    } finally {
      await context.close();
    }
  });
}
