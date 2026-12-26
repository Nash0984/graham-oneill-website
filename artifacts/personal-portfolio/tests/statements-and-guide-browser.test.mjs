// The accessibility statement, privacy statement and rules API guide: reached from every page's footer or from Tools,
// readable at 320 px, with links that do not rely on color.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

const PAGES = [
  ['/accessibility', 'Accessibility statement'],
  ['/privacy', 'Privacy statement'],
  ['/tools/rules-api-guide', 'Rules API guide'],
];

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('the footer leads to both statements and Tools leads to the rules API guide by keyboard', async () => {
  const { page, context } = await site.openPage();
  try {
    for (const [testId, heading] of [['link-footer-accessibility', 'Accessibility statement'], ['link-footer-privacy', 'Privacy statement']]) {
      await page.goto(`${site.baseURL}/work`);
      await page.getByTestId(testId).focus();
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { level: 1, name: heading }).waitFor();
    }
    await page.goto(`${site.baseURL}/tools`);
    await page.getByTestId('link-rules-api-guide').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { level: 1, name: 'Rules API guide' }).waitFor();
    assert.deepEqual(await page.locator('#site-nav a[aria-current="page"]').allTextContents(), ['Tools']);
  } finally {
    await context.close();
  }
});

test('each page fits 320 px, underlines its links, and lists sections that exist', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.setViewportSize({ width: 320, height: 900 });
    for (const [path, heading] of PAGES) {
      await page.goto(`${site.baseURL}${path}`);
      await page.getByRole('heading', { level: 1, name: heading }).waitFor();
      const found = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        // A link inside a video tag shows only in a browser that cannot play video. This browser never draws it and gives it no style to read.
        plainLinks: [...document.querySelectorAll('.reading-page .lede a, .article-body a')].filter((link) => !link.closest('video')).filter((link) => !getComputedStyle(link).textDecorationLine.includes('underline')).map((link) => link.textContent),
        missing: [...document.querySelectorAll('.page-index a')].map((link) => link.getAttribute('href').slice(1)).filter((id) => !document.getElementById(id)),
        unlisted: [...document.querySelectorAll('.article-body > h2')].filter((h2) => !document.querySelector(`.page-index a[href="#${h2.id}"]`)).map((h2) => h2.textContent),
      }));
      assert.deepEqual(found, { overflow: 0, plainLinks: [], missing: [], unlisted: [] }, path);
    }
  } finally {
    await context.close();
  }
});
