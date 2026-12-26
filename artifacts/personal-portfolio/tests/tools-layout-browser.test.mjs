// Checks from the 2026-12-19 portfolio re-walk, such as the glossary's jurisdiction picker listing places by name, and,
// since 2026-12-26, the screening's questions on where in Alaska and New York the household lives.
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

/** The filled-in intake with both consents signed, moved to another place, open on the expenses screen. */
async function sampleFamilyIn(place, viewport, opens = 'Expenses, cash and bank accounts') {
  const { page, context } = await site.openPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize(viewport);
  const next = async () => { await page.getByRole('button', { name: 'Continue' }).click(); };
  const review = async () => { await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor(); };
  /** From the expenses screen reached in order: the consents screen comes next, already signed. */
  const throughConsents = async () => {
    await next();
    await page.getByRole('heading', { level: 1, name: 'Consents for the benefits checks' }).waitFor();
    await next();
    await review();
  };
  await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening`);
  await page.getByTestId('button-sample-signed').click();
  await page.getByTestId('text-snap-estimate').waitFor();
  await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
  await page.getByTestId('select-jurisdiction').selectOption(place);
  await next();
  // Where the place adds a question to the expenses screen, the quality review sends the volunteer there first.
  await page.getByRole('heading', { level: 1, name: opens }).waitFor();
  return { page, context, errors, next, review, throughConsents };
}

test('a family in Alaska gives its SNAP area and utility region, and SNAP uses Alaska\'s figures', async () => {
  const { page, context, errors, next, throughConsents } = await sampleFamilyIn('AK', { width: 390, height: 844 });
  try {
    await page.getByTestId('button-alaska-area-alaska-urban').waitFor({ state: 'attached' });
    assert.equal(await page.getByTestId('button-alaska-utility-region-central').count(), 0, 'no region is asked while the household pays no utilities');
    await next();
    await page.locator('.screener-error-summary').getByText('Select the SNAP area of Alaska the household lives in.').waitFor();
    // By keyboard: the error link moves to the question, and the arrow keys choose.
    await page.locator('.screener-error-summary a').first().press('Enter');
    await page.keyboard.press('Space');
    assert.equal(await page.getByTestId('button-alaska-area-alaska-urban').isChecked(), true);
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.getByTestId('button-alaska-area-alaska-rural-1').isChecked(), true);
    await page.getByTestId('button-utility-kind-heating-and-cooling').check();
    await page.getByTestId('button-alaska-utility-region-central').check();
    await page.getByTestId('text-utility-allowance').filter({ hasText: "Alaska's standard utility allowance for this is $647 a month in February 2027" }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the questions fit a phone');
    await throughConsents();
    assert.match(await page.locator('.screener-summary').innerText(), /SNAP area of Alaska\s*Rural 1[\s\S]*Utility region of Alaska\s*Central/);
    await page.getByRole('button', { name: 'See the results' }).click();
    // $1,850 - 20% - $371 = $1,109; half $554.50; rent and allowance $1,647 - $554.50 = $1,092.50; net $16.50, rounded to $17; 30% is $6; $1,316 - $6.
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$1,310' }).waitFor();
    await page.getByTestId('tip-snap').locator(':scope > summary').click();
    await page.getByTestId('tip-snap').getByText('with the federal figures for Alaska in February 2027').waitFor();
    await page.getByTestId('snap-cross-check').filter({ hasText: 'both give the same amount' }).waitFor();
    // 7 AAC 45.470: $2,226 for 3 after $90.
    await page.getByTestId('text-tanf-answer').filter({ hasText: 'May be eligible.' }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('a family in New York gives where it lives, and the TANF answer says what it rests on', async () => {
  const { page, context, errors, next, review, throughConsents } = await sampleFamilyIn('NY', { width: 1280, height: 900 });
  try {
    await page.getByTestId('button-new-york-area-new-york-city').check();
    await throughConsents();
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=income&change=1`);
    await page.getByTestId('input-wages').fill('10800');
    await next();
    await review();
    await page.getByRole('button', { name: 'See the results' }).click();
    // $900 a month is under $389 + $400 of the $1,000 rent + $150 off pay = $939.
    await page.getByTestId('text-tanf-answer').filter({ hasText: 'May be eligible.' }).waitFor();
    await page.getByTestId('tip-tanf').locator(':scope > summary').click();
    await page.getByTestId('tip-tanf').getByText('with the deductions the agency takes off pay').waitFor();
    // The rest of the State has a limit for each county, so the same pay cannot be told there.
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=expenses&change=1`);
    await page.getByTestId('button-new-york-area-rest-of-state').check();
    await next();
    await review();
    // A changed answer clears the results worked from the old one, so their address opens the quality review.
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=results`);
    await review();
    await page.getByRole('button', { name: 'See the results' }).click();
    await page.getByTestId('text-tanf-answer').filter({ hasText: "Can't tell yet." }).waitFor();
    await page.getByTestId('tanf').getByText("New York's TANF income test turns on which county the family lives in").waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('a DC parent over the Medicaid limit is told of the Healthy DC Plan and where to apply', async () => {
  const { page, context, errors, next, review } = await sampleFamilyIn('DC', { width: 390, height: 844 }, 'Quality review');
  try {
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=income&change=1`);
    await page.getByTestId('input-wages').fill('45000');
    await next();
    await review();
    await page.getByRole('button', { name: 'See the results' }).click();
    // $3,750 a month is over 138 percent of $27,320 ($3,141.80) for the parent, and the year is under 200 percent ($54,640).
    const parent = page.getByTestId('coverage-filer');
    await parent.filter({ hasText: 'The Healthy DC Plan may cover them' }).waitFor();
    assert.match(await parent.innerText(), /Not likely\.[\s\S]*adults 21 to 64 with no other coverage and income up to \$54,640 a year for a family of 3/u);
    assert.equal(await parent.getByRole('link', { name: 'DC Health Link, Healthy DC Plan' }).getAttribute('href'), 'https://dchealthlink.com/HealthyDCPlan-new-applicants');
    assert.match(await page.getByTestId('plan-medicaidAndChip').innerText(), /apply for the Healthy DC Plan at DC Health Link\./u);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the results fit a phone');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});
