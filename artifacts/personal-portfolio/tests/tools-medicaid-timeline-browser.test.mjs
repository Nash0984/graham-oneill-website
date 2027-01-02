// The 2027 Medicaid Rule Timeline Checker in a real browser: each choice changes the dates, nothing leaves the site,
// and the page fits a narrow phone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

async function openChecker(viewport) {
  const { page, context } = await site.openPage({ viewport });
  const errors = [];
  const sent = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(site.baseURL).origin || request.method() !== 'GET') sent.push(request.url());
  });
  await page.goto(`${site.baseURL}/tools/medicaid-timeline`);
  await page.getByRole('heading', { level: 1, name: '2027 Medicaid Rule Timeline Checker' }).waitFor();
  const text = (id) => page.getByTestId(`text-mrt-${id}`).textContent();
  return { page, context, errors, sent, text };
}

test('each choice changes the dates on the page and nothing is sent off the site', async () => {
  const { page, context, errors, sent, text } = await openChecker({ width: 1280, height: 900 });
  try {
    // Opens on an enrolled expansion adult, hold harmless, July renewal.
    assert.match(await text('end'), /A July renewal normally starts by June 30/);
    assert.match(await text('renewals'), /following renewal is due in January 2028/);
    assert.match(await text('retro'), /^1 month /);

    await page.getByTestId('select-mrt-month').selectOption({ label: 'February' });
    assert.match(await text('checks'), /A February renewal may have started in 2026/);
    assert.match(await text('renewals'), /following renewal is due in August 2027/);

    await page.getByTestId('select-mrt-month').selectOption({ label: 'October' });
    assert.match(await text('end'), /coverage can end at that renewal/);

    await page.getByTestId('select-mrt-mode').selectOption('january');
    assert.match(await text('end'), /A renewal started on or after January 1, 2027 can end coverage/);

    await page.getByTestId('select-mrt-mode').selectOption('early');
    assert.match(await text('checks'), /before January 1, 2027, on the date the agency set/);

    await page.getByTestId('select-mrt-person').selectOption('applicant');
    assert.equal(await page.getByTestId('select-mrt-month').count(), 0, 'an applicant has no renewal month to pick');
    assert.match(await text('renewals'), /gets a 6-month period/);

    await page.getByTestId('select-mrt-category').selectOption('other');
    assert.match(await text('checks'), /does not apply/);
    assert.match(await text('retro'), /^2 months /);

    await page.getByTestId('select-mrt-category').selectOption('expansion');
    await page.getByTestId('select-mrt-person').selectOption('enrollee');
    await page.getByTestId('select-mrt-state').selectOption('AK');
    assert.equal(await page.getByTestId('select-mrt-mode').inputValue(), 'good-faith');
    assert.match(await text('checks'), /July 1, 2027/);
    assert.match(await page.getByTestId('text-mrt-state-note').textContent(), /Alaska/);

    await page.getByTestId('select-mrt-state').selectOption('NE');
    assert.equal(await page.getByTestId('select-mrt-mode').inputValue(), 'early');
    assert.match(await text('checks'), /May 1, 2026/);

    await page.getByTestId('select-mrt-state').selectOption('TX');
    assert.match(await text('checks'), /has not adopted ACA adult Medicaid expansion/);

    assert.deepEqual(sent, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('the checker fits a 320px phone, works from the keyboard and leads to its note', async () => {
  const { page, context, errors, text } = await openChecker({ width: 320, height: 700 });
  try {
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(await overflow(), 0);

    await page.getByLabel('Eligibility category').focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.getByTestId('select-mrt-category').inputValue(), 'other');
    assert.match(await text('checks'), /does not apply/);
    assert.equal(await overflow(), 0);

    await page.locator('main section').getByRole('link', { name: 'Medicaid Churn, Immigrant PTC Cuts and the 2027 ACA Cliff' }).click();
    await page.getByRole('heading', { level: 1, name: 'Medicaid Churn, Immigrant PTC Cuts and the 2027 ACA Cliff' }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});
