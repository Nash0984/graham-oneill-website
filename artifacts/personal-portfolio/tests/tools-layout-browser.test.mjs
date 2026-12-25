// Two checks from the 2026-12-19 portfolio re-walk: the glossary's jurisdiction picker lists places by name,
// and the tax credits and benefits screening page does not scroll sideways at 320 px.
import assert from 'node:assert/strict';
import test from 'node:test';
import RELEASE from '../src/tools/benefits-by-immigration-status/release.json' with { type: 'json' };
import { startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('the glossary jurisdiction picker lists places by name, federal first', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary`);
    await page.getByRole('heading', { level: 1, name: 'Plain Language Benefits Glossary' }).waitFor();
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

test('the glossary date and immigration-status rules use the visitor’s local day', async () => {
  const { page, context } = await site.openPage({ timezoneId: 'America/Los_Angeles' });
  try {
    // It is January 1 in UTC, but still December 31 in Los Angeles.
    await page.clock.setFixedTime(new Date('2027-01-01T01:00:00.000Z'));
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary`);
    await page.getByRole('heading', { level: 1, name: 'Plain Language Benefits Glossary' }).waitFor();
    assert.equal(await page.getByTestId('input-lookup-date').inputValue(), '2026-12-31');

    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=table`);
    await page.getByRole('heading', { level: 1, name: 'Every status and program' }).waitFor();
    const row = page.locator('tbody tr').filter({ hasText: 'Cuban or Haitian entrant' }).first();
    assert.match(await row.locator('td[data-label="Medicare"]').getAttribute('title'), /Some people or some places/u);
  } finally {
    await context.close();
  }
});

test('the screening page does not scroll sideways at 320 px', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByRole('heading', { level: 1, name: 'Tax Help and Benefits in One Visit' }).waitFor();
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

test('on the immigration status tool at 320 px every tool bar link is on screen and every program can be opened from the table', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status`);
    await page.getByRole('heading', { level: 1, name: 'Benefits by Immigration Status' }).waitFor();
    const bar = await page.locator('.tool-bar ul').evaluate((list) => ({ scroll: list.scrollWidth, client: list.clientWidth }));
    assert.ok(bar.scroll <= bar.client, `the tool bar scrolls sideways: ${bar.scroll} px in ${bar.client} px`);

    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=table`);
    await page.getByRole('heading', { level: 1, name: 'Every status and program' }).waitFor();
    const links = page.locator('[data-testid^="link-program-"]');
    assert.ok(await links.count() >= 18, 'one link for each program');
    const box = await links.first().boundingBox();
    assert.ok(box && box.width >= 24 && box.height >= 24, 'a program link is on screen and at least 24 px');
    await links.first().click();
    await page.getByTestId('text-detail-title').waitFor();
  } finally {
    await context.close();
  }
});

test('the visitor class B2 on an I-94 reads as a visa holder', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status`);
    await page.getByTestId('button-start').click();
    await page.getByTestId('radio-document-i94').check();
    await page.getByTestId('button-continue').click();
    await page.getByTestId('input-code').fill('B2');
    await page.getByTestId('button-code-lookup').click();
    const title = page.getByTestId('text-detail-title');
    await title.waitFor();
    assert.match(await title.textContent(), /Visa holder/u);
  } finally {
    await context.close();
  }
});

test('the immigration status start page says when the federal answers and the state and city rules were checked', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status`);
    await page.getByRole('heading', { level: 1, name: 'Benefits by Immigration Status' }).waitFor();
    const byline = await page.locator('.status-byline').textContent();
    assert.match(byline, /Each answer comes from its law, rule or court order, as of December 25, 2026\./u);
    // Dec 25, 2026: the start page keeps one line; the note on Pennsylvania's memos sits under How this tool works.
    assert.doesNotMatch(byline, /Pennsylvania/u);
    await page.locator('#tool-about-title').click();
    const about = page.locator('.tool-about');
    await about.getByText('State and city rules are as of December 25, 2026').first().waitFor();
    assert.match(await about.textContent(), /Pennsylvania's list of its newest operations memos could not be read/u);
  } finally {
    await context.close();
  }
});

test('the immigration status tool fetches its bundled rules asset when the rules API is unavailable', async () => {
  const { page, context } = await site.openPage();
  const apiOrigin = new URL(RELEASE.api).origin;
  const apiPath = `/v1/releases/${RELEASE.commit}/pack`;
  await page.route((url) => {
    return url.origin === apiOrigin && url.pathname === apiPath;
  }, (route) => route.abort());
  try {
    const bundledResponse = page.waitForResponse((response) => {
      return new URL(response.url()).pathname.endsWith('/benefits-by-immigration-status/rules.json')
        && response.headers()['content-type']?.startsWith('application/json')
        && response.status() === 200;
    });
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=table`);
    await page.getByRole('heading', { level: 1, name: 'Every status and program' }).waitFor();
    const records = await (await bundledResponse).json();
    assert.equal(records.length, 51, 'the fallback returns the pinned rule list');
    assert.ok(await page.locator('tbody tr').count() > 0, 'the table renders answers from the bundled records');
  } finally {
    await context.close();
  }
});

test('on January 1, 2027 the Medicare answer for a Cuban or Haitian entrant turns to Yes with no edit to the page', async () => {
  const { page, context } = await site.openPage();
  try {
    const openMedicare = async (day) => {
      await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
      await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=table`);
      await page.getByRole('heading', { level: 1, name: 'Every status and program' }).waitFor();
      const row = page.locator('tbody tr').filter({ hasText: 'Cuban or Haitian entrant' }).first();
      const cell = row.locator('td[data-label="Medicare"]');
      return (await cell.getAttribute('title')) ?? '';
    };
    assert.match(await openMedicare('2026-12-31'), /Medicare: Some people or some places/u);
    assert.match(await openMedicare('2027-01-01'), /Medicare: Yes/u);
  } finally {
    await context.close();
  }
});
