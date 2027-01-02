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
    await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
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
    await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
    assert.equal(await page.getByTestId('input-lookup-date').inputValue(), '2026-12-31');

    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=table`);
    await page.getByRole('heading', { level: 1, name: 'Every status and program' }).waitFor();
    const row = page.locator('tbody tr').filter({ hasText: 'Cuban or Haitian entrant' }).first();
    assert.match(await row.locator('td[data-label="Medicare"]').getAttribute('title'), /With enough Social Security work credits until January 1, 2027/u);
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
    assert.ok(await links.count() >= 19, 'one link for each program');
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
    const byline = await page.locator('.status-byline').first().textContent();
    assert.match(byline, /Each answer comes from its law, rule or court order, as of December 26, 2026\./u);
    // Dec 25, 2026: the start page keeps one line; the note on Pennsylvania's memos sits under How this tool works.
    assert.doesNotMatch(byline, /Pennsylvania/u);
    await page.locator('#tool-about-title').click();
    const about = page.locator('.tool-about');
    await about.getByText('State and city rules are as of December 26, 2026').first().waitFor();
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
    assert.equal(records.length, 101, 'the fallback returns the pinned rule list');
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
    assert.match(await openMedicare('2026-12-31'), /Medicare: With enough Social Security work credits until January 1, 2027/u);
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

test('a pregnant parent in Alabama over the Medicaid limit is told of ALL Babies, the insurance it allows and where to apply', async () => {
  const { page, context, errors, next, review } = await sampleFamilyIn('AL', { width: 390, height: 844 }, 'Quality review');
  try {
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    await page.getByText('The taxpayer is pregnant now', { exact: true }).click();
    await next();
    await review();
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=income&change=1`);
    await page.getByTestId('input-wages').fill('60000');
    await next();
    await review();
    await page.getByRole('button', { name: 'See the results' }).click();
    // $5,000 a month for 4 with the baby is over 146 percent of $33,000 ($4,015) and under 317 percent ($8,717.50).
    const parent = page.getByTestId('coverage-filer');
    await parent.filter({ hasText: 'CHIP likely if they have no other insurance.' }).waitFor();
    assert.match(await parent.innerText(), /limit for ALL Babies, Alabama's CHIP coverage in pregnancy\. It is only for someone with no comprehensive health coverage\.[\s\S]*Apply at the ALL Babies online application, or the paper application to ALL Kids\./u);
    assert.equal(await parent.getByRole('link', { name: 'Alabama Department of Public Health, ALL Babies' }).getAttribute('href'), 'https://www.alabamapublichealth.gov/allbabies/about.html');
    assert.match(await page.getByTestId('plan-medicaidAndChip').innerText(), /apply for ALL Babies at the ALL Babies online application, or the paper application to ALL Kids\. Say what other health insurance you have\. Ask the agency how immigration status counts/iu);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the results fit a phone');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('a Georgia family over the asset limit is told when the limit for older or disabled adults applies, at phone width', async () => {
  const { page, context, errors, next, review } = await sampleFamilyIn('GA', { width: 390, height: 844 }, 'Quality review');
  try {
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=income&change=1`);
    await page.getByTestId('input-wages').fill('36600');
    await page.getByTestId('button-disability-benefits-yes').check();
    await next();
    await review();
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=expenses&change=1`);
    await page.getByTestId('input-cash-and-bank').fill('6000');
    await next();
    await review();
    await page.getByRole('button', { name: 'See the results' }).click();
    // $3,050 a month for 3 is over 130 percent ($2,960) and under 200 ($4,554), with cash over the federal $4,750.
    await page.getByTestId('text-snap-estimate').filter({ hasText: 'Their cash and bank accounts, $6,000, are over the $4,750 SNAP limit in Georgia.' }).waitFor();
    assert.equal(await page.getByTestId('text-snap-agency-note').innerText(), "Apply anyway if every adult in the household is 60 or older or gets disability benefits: Georgia's limit is then $4,554 a month, with no limit on cash and bank accounts.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the results fit a phone');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('a family between the federal SNAP limit and Pennsylvania\'s own may get SNAP, at phone width', async () => {
  // Until December 26, 2026 this family was told it was not likely to get SNAP, and the pay chart stopped at $35,000.
  const { page, context, errors, next, review } = await sampleFamilyIn('PA', { width: 390, height: 844 }, 'Quality review');
  try {
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=income&change=1`);
    await page.getByTestId('input-wages').fill('39600');
    await next();
    await review();
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=expenses&change=1`);
    await page.getByTestId('button-utility-kind-heating-and-cooling').check();
    await next();
    await review();
    await page.getByRole('button', { name: 'See the results' }).click();
    // $3,300 - $660 - $217 = $2,423; half $1,211.50; $1,000 rent and the $887 allowance - $1,211.50 = $675.50; net $1,747.50, rounded to $1,748; 30% is $525; $808 - $525.
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$283' }).waitFor();
    assert.match(await page.getByTestId('text-snap-own-limit').innerText(), /over the federal limit of \$2,960 for 3 people and at or under Pennsylvania's own limit of \$4,554/u);
    assert.match(await page.getByTestId('year-total').innerText(), /SNAP is counted at its February 2027 amount for 12 months/u);
    assert.doesNotMatch(await page.locator('figcaption').innerText(), /SNAP stops after about \$35,000/u);
    await page.getByTestId('tip-snap').locator(':scope > summary').click();
    const tip = page.getByTestId('tip-snap');
    await tip.getByText('Gross income limit for 3 people in Pennsylvania (200% of poverty)').waitFor();
    await tip.getByText('The wages for the year, divided by 12').first().waitFor();
    assert.match(await page.getByTestId('text-snap-household').innerText(), /Rule: people who live together and buy food and make meals together are one SNAP household/u);
    // The allowance's row links the federal rule and Pennsylvania's handbook, and no other jurisdiction's page.
    const hosts = await tip.locator('tr').filter({ hasText: 'Standard utility allowance' }).locator('a').evaluateAll((links) => links.map((link) => new URL(link.href).hostname));
    assert.ok(hosts.length >= 2 && hosts.every((host) => host === 'www.ecfr.gov' || host.endsWith('.state.pa.us')), hosts.join(', '));
    await page.getByTestId('tip-coverage').locator(':scope > summary').click();
    await page.getByTestId('tip-coverage').getByText('reads the answer to the citizenship and status question').waitFor();
    // The three buttons at the end stand at least 8 px apart, side by side or stacked.
    const boxes = await page.locator('.screener-actions button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()));
    assert.equal(boxes.length, 3);
    for (const [index, box] of boxes.slice(1).entries()) {
      const before = boxes[index];
      assert.ok(box.left - before.right >= 8 || box.top - before.bottom >= 8, `button ${index + 2} is apart from the one before it`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the results fit a phone');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('every choice in the household step\'s menus fits its menu on a 360 px phone', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByTestId('button-sample-signed').click();
    await page.getByTestId('text-snap-estimate').waitFor();
    await page.goto(`${site.baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    await page.getByRole('heading', { level: 1, name: 'The taxpayer and the household' }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const cut = await page.locator('select').evaluateAll((menus) => menus.flatMap((menu) => {
      const style = getComputedStyle(menu);
      const pen = document.createElement('canvas').getContext('2d');
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = menu.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return [...menu.options].filter((option) => pen.measureText(option.label).width > room).map((option) => `${option.label} needs ${Math.ceil(pen.measureText(option.label).width)} of ${Math.floor(room)} px`);
    }));
    assert.deepEqual(cut, []);
  } finally {
    await context.close();
  }
});

test('the immigration status answer puts each program that depends on the person in its own group and says who', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=table`);
    await page.getByRole('heading', { level: 1, name: 'Every status and program' }).waitFor();
    await page.locator('tbody th a').filter({ hasText: 'Green card' }).first().click();
    await page.getByLabel('Where do they live?').selectOption('pa');
    await page.getByTestId('lead-mcd').filter({ hasText: 'Children under 21, pregnant people and some adults. Everyone else with this status: after the five-year wait.' }).waitFor();
    const depends = page.getByTestId('group-depends').locator('.status-row');
    assert.deepEqual(await depends.locator('.status-row-name > strong').allInnerTexts(), ['SSI', 'Medicaid and CHIP']);
    assert.match(await depends.first().innerText(), /With 40 work quarters after five years/u);
    // Medicare's work credits have a plain page behind them.
    await page.getByTestId('row-program-mcr').getByRole('button').click();
    await page.getByTestId('row-program-mcr').getByRole('link', { name: 'SSA, How You Earn Credits' }).waitFor();
  } finally {
    await context.close();
  }
});
