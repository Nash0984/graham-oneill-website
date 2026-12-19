// Two checks from the 2026-12-19 portfolio re-walk: the glossary's jurisdiction picker lists places by name,
// and the tax credits and benefits screening page does not scroll sideways at 320 px.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('the glossary jurisdiction picker lists places by name, federal first', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary`);
    await page.getByRole('heading', { level: 1, name: 'Plain language benefits glossary' }).waitFor();
    const labels = await page.getByTestId('select-lookup-jurisdiction').locator('option').allTextContents();
    assert.deepEqual(labels.slice(0, 2), ['All jurisdictions', 'Federal (US)']);
    const places = labels.slice(2);
    assert.deepEqual(places, [...places].sort((a, b) => a.localeCompare(b)));
    assert.ok(places.indexOf('Alabama') < places.indexOf('Alaska'));
    assert.ok(places.indexOf('Idaho') < places.indexOf('Iowa'));
  } finally {
    await context.close();
  }
});

test('the screening page does not scroll sideways at 320 px', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByRole('heading', { level: 1, name: 'Tax help and benefits in one visit' }).waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflow, 0);
  } finally {
    await context.close();
  }
});

test('the utility answers on the screening expenses screen are at least 24 px tall', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByRole('button', { name: 'Open it with both consents signed' }).click();
    await page.getByRole('button', { name: 'Change answers' }).first().click();
    await page.locator('a[href*="step=expenses&change=1"]').first().click();
    await page.getByRole('heading', { level: 1, name: 'Expenses, cash and bank accounts' }).waitFor();
    await page.locator('input[name="utility-kind"]').first().waitFor({ state: 'attached' });
    const heights = await page.locator('input[name="utility-kind"]').evaluateAll(
      (inputs) => inputs.map((input) => Math.min(input.getBoundingClientRect().height, input.labels[0].getBoundingClientRect().height)),
    );
    assert.ok(heights.length >= 9, `found ${heights.length} utility answers`);
    heights.forEach((height) => { assert.ok(height >= 24, `an answer is ${height} px tall`); });
  } finally {
    await context.close();
  }
});
