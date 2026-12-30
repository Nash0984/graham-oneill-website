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

test('Pay Raise and Benefit Change Calculator updates comparison, ladder, and presets using pinned rules', async () => {
  const { page, context } = await site.openPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${site.baseURL}/tools/benefit-cliff-explorer`);
    await page.getByRole('heading', { level: 1, name: 'Pay Raise and Benefit Change Calculator' }).waitFor();
    assert.match(await page.getByTestId('text-cliff-cutoff').textContent(), /Room before SNAP ends/i);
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

test('SNAP and Medicaid Denial and Hearing Deadlines calculates deadlines, links form checker, and prints on 1 Letter page', async () => {
  const { page, context } = await site.openPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${site.baseURL}/tools/denial-cure-and-fair-hearing-calculator`);
    await page.getByRole('heading', { level: 1, name: 'SNAP and Medicaid Denial and Hearing Deadlines' }).waitFor();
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

test('both standalone Wave 2 tools fit 320px and 390px screens without horizontal overflow', async () => {
  const routes = [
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
