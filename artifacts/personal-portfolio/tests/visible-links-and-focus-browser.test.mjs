// WCAG 1.4.1 and 1.4.11: a link in a sentence is underlined, so color is not its only sign, and the keyboard outline
// on each tool's dark bar shows against it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';
import { startSite } from './support/site-in-browser.mjs';

const TOOL_STEPS = [
  '/tools/benefits-by-immigration-status?step=list',
  '/tools/benefits-by-immigration-status?step=table',
  '/tools/medical-exemption-form-checker?step=need',
  '/tools/medical-exemption-form-checker?step=letter',
  '/tools/medical-exemption-form-checker?step=model-form',
];
const TOOLS = Object.entries(PORTFOLIO_METADATA.pages).filter(([, meta]) => meta.renderMode === 'interactive').map(([path]) => path);

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('every link that shares a line of text with other words is underlined', { timeout: 180_000 }, async () => {
  const { page, context } = await site.openPage();
  try {
    const missing = [];
    for (const path of [...Object.keys(PORTFOLIO_METADATA.pages), ...TOOL_STEPS]) {
      await page.goto(`${site.baseURL}${path}`);
      await page.locator('main h1').first().waitFor();
      const found = await page.evaluate(() => {
        const isInline = (element) => getComputedStyle(element).display.startsWith('inline') || getComputedStyle(element).display === 'contents';
        // The words around a link in its own block, leaving out other links and any block inside it.
        const wordsAround = (node) => [...node.childNodes].map((child) => {
          if (child.nodeType === Node.TEXT_NODE) return child.textContent;
          if (child.nodeType !== Node.ELEMENT_NODE || child.matches('a, button, svg, .sr-only') || !isInline(child)) return '';
          return wordsAround(child);
        }).join(' ');
        return [...document.querySelectorAll('main a')].filter((link) => {
          if (link.matches('.button, .usa-button') || link.closest('nav')) return false;
          let block = link.parentElement;
          while (isInline(block)) block = block.parentElement;
          return /[a-z]{2}/i.test(wordsAround(block)) && !getComputedStyle(link).textDecorationLine.includes('underline');
        }).map((link) => link.textContent.trim());
      });
      if (found.length > 0) missing.push([path, [...new Set(found)]]);
    }
    assert.deepEqual(missing, []);
  } finally {
    await context.close();
  }
});

test('the keyboard outline on each tool bar is the orange made for it, at desktop and phone width', { timeout: 90_000 }, async () => {
  const { page, context } = await site.openPage();
  try {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of TOOLS) {
        await page.goto(`${site.baseURL}${path}`);
        await page.locator('.tool-bar a').first().waitFor();
        await page.keyboard.press('Tab');
        for (const link of await page.locator('.tool-bar a').all()) {
          await link.focus();
          const outline = await link.evaluate((element) => { const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(element); return [outlineColor, outlineStyle, outlineWidth]; });
          assert.deepEqual(outline, ['rgb(243, 150, 109)', 'solid', '3px'], `${path} at ${width}: ${await link.textContent()}`);
        }
      }
    }
    assert.equal(TOOLS.length, 7);
  } finally {
    await context.close();
  }
});
