// End-to-end Playwright checks for the three Wave 2 zero-PII browser tools: interactive flows,
// responsive layout at 320px/390px/1280px, keyboard operation, zero console errors, and 1-page Letter PDF printing.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

const MARGIN = { top: '0.5in', right: '0.5in', bottom: '0.5in', left: '0.5in' };
const pageCount = (pdf) => pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('Tax-Refund 12-Month Asset Shield calculates dates, switches states, and prints on 1 Letter page', async () => {
  const { page, context } = await site.openPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${site.baseURL}/tools/tax-refund-asset-shield`);
    await page.getByRole('heading', { level: 1, name: 'Tax-Refund 12-Month Asset Shield' }).waitFor();
    assert.equal(await page.getByTestId('text-shield-raw-balance').textContent(), '$5,300');
    assert.equal(await page.getByTestId('text-shield-countable').textContent(), '$1,100');
    assert.equal(await page.getByTestId('text-shield-end-date').textContent(), 'February 29, 2028');
    assert.match(await page.getByTestId('text-shield-end-date').locator('..').textContent(), /Counts March 1, 2028/);
    assert.equal(await page.getByTestId('text-shield-anniversary-date').textContent(), 'February 22, 2028');

    await page.getByTestId('select-shield-jurisdiction').selectOption('AR');
    assert.match(await page.getByTestId('row-shield-snap').textContent(), /12 months|5 years/i);

    await page.getByTestId('select-shield-jurisdiction').selectOption('PA');
    assert.match(await page.getByTestId('row-shield-snap').textContent(), /No asset limit under BBCE/);

    await page.getByTestId('select-shield-jurisdiction').selectOption('TX');
    await page.getByTestId('input-shield-refund').fill('5000');
    await page.getByTestId('input-shield-spent').fill('1000');
    assert.equal(await page.getByTestId('text-shield-raw-balance').textContent(), '$5,100');

    // Verify 1-page Letter print sheet and screen restore on afterprint.
    await page.evaluate(() => { window.print = () => {}; });
    const printButton = page.getByTestId('button-print-exclusion-sheet');
    await printButton.focus();
    await page.keyboard.press('Enter');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.getByTestId('section-printable-exclusion-sheet').isVisible(), true);
    assert.equal(await page.getByRole('heading', { level: 1 }).isVisible(), false);
    assert.equal(pageCount(await page.pdf({ format: 'Letter', margin: MARGIN })), 1, 'exclusion summary fits 1 Letter page');
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); });
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('Benefit Cliff Explorer updates comparison, ladder, and presets using pinned rules', async () => {
  const { page, context } = await site.openPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${site.baseURL}/tools/benefit-cliff-explorer`);
    await page.getByRole('heading', { level: 1, name: 'Hourly Raise and Extra-Shift Benefit Cliff Explorer' }).waitFor();
    assert.match(await page.getByTestId('text-cliff-cutoff').textContent(), /SNAP cutoff headroom/i);
    assert.equal(await page.getByTestId('table-cliff-ladder').locator('tbody tr').count(), 7);

    await page.getByTestId('button-preset-tx').click();
    assert.equal(await page.getByTestId('select-cliff-jurisdiction').inputValue(), 'TX');
    await page.getByTestId('input-proposed-hourly').fill('16.00');
    const netText = await page.getByTestId('text-cliff-net-monthly').textContent();
    assert.match(netText, /[+-]?\$[\d,]+(?:\.\d{2})?\/mo/);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('Denial Cure and Hearing Calculator calculates deadlines, links form checker, and prints on 1 Letter page', async () => {
  const { page, context } = await site.openPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${site.baseURL}/tools/denial-cure-and-fair-hearing-calculator`);
    await page.getByRole('heading', { level: 1, name: 'SNAP and Medicaid Denial Cure and Hearing Calculator' }).waitFor();
    await page.getByTestId('select-hearing-program').selectOption('both');
    await page.getByTestId('input-hearing-notice-date').fill('2026-12-23');
    assert.match(await page.getByTestId('card-deadline-snap-aid-paid-pending').textContent(), /January 4, 2027/);
    assert.match(await page.getByTestId('card-deadline-medicaid-maintain').textContent(), /January 1, 2027/);

    await page.getByTestId('select-hearing-reason').selectOption('work-rule-exemption');
    assert.equal(await page.getByTestId('panel-cure-guidance').getByRole('link', { name: 'Medical Exemption Form Checker' }).isVisible(), true);

    // Later effective date keeps SNAP continuation anchored to the 10-day advance notice floor.
    await page.getByTestId('input-hearing-effective-date').fill('2027-01-31');
    assert.match(await page.getByTestId('card-deadline-snap-aid-paid-pending').textContent(), /January 4, 2027/);
    assert.match(await page.getByTestId('card-deadline-medicaid-maintain').textContent(), /January 30, 2027/);

    // Application denial with blank app date prompts for application date.
    await page.getByTestId('select-hearing-action').selectOption('application-denial');
    assert.match(await page.getByTestId('card-deadline-snap-reopen').textContent(), /Enter application date/);
    await page.getByTestId('input-hearing-app-date').fill('2026-12-01');
    assert.match(await page.getByTestId('card-deadline-snap-reopen').textContent(), /January 30, 2027/);

    // SNAP renewal letter never cites 7 CFR 273.15(k)(1).
    await page.getByTestId('select-hearing-program').selectOption('snap');
    await page.getByTestId('select-hearing-action').selectOption('renewal-termination');
    assert.doesNotMatch(await page.getByTestId('section-printable-hearing-request').textContent(), /273\.15\(k\)\(1\)/);

    // Medicaid filters out SNAP-only denial reasons.
    await page.getByTestId('select-hearing-program').selectOption('medicaid');
    const medicaidOptions = await page.getByTestId('select-hearing-reason').locator('option').allTextContents();
    assert.equal(medicaidOptions.some((label) => /Missed SNAP interview/i.test(label)), false);

    // Restore both + reduction for 1-page Letter print check.
    await page.getByTestId('select-hearing-program').selectOption('both');
    await page.getByTestId('select-hearing-action').selectOption('reduction-or-termination');
    await page.getByTestId('input-hearing-effective-date').fill('');
    await page.getByTestId('select-hearing-reason').selectOption('work-rule-exemption');

    await page.evaluate(() => { window.print = () => {}; });
    const printButton = page.getByTestId('button-print-hearing-request');
    await printButton.focus();
    await page.keyboard.press('Enter');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.getByTestId('section-printable-hearing-request').isVisible(), true);
    assert.equal(await page.getByRole('heading', { level: 1 }).isVisible(), false);
    assert.equal(pageCount(await page.pdf({ format: 'Letter', margin: MARGIN })), 1, 'hearing request fits 1 Letter page');
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); });
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('all three Wave 2 tools fit 320px and 390px screens without horizontal overflow', async () => {
  const routes = [
    '/tools/tax-refund-asset-shield',
    '/tools/benefit-cliff-explorer',
    '/tools/denial-cure-and-fair-hearing-calculator',
  ];
  for (const width of [320, 390]) {
    const { page, context } = await site.openPage({ viewport: { width, height: 900 } });
    try {
      for (const route of routes) {
        await page.goto(`${site.baseURL}${route}`);
        await page.getByRole('heading', { level: 1 }).waitFor();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.equal(overflow, 0, `${route} overflows at ${width}px by ${overflow}px`);
        const bar = await page.locator('.tool-bar ul').evaluate((list) => ({ scroll: list.scrollWidth, client: list.clientWidth }));
        assert.ok(bar.scroll <= bar.client, `${route} tool bar scrolls sideways at ${width}px: ${bar.scroll} in ${bar.client}`);
      }
    } finally {
      await context.close();
    }
  }
});
