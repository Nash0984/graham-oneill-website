// The notes with a sheet to print: the sheet prints alone on one Letter or A4 page, as a table, by keyboard, and the page
// comes back afterward. Each note fits a 320 px screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

const SHEETS = [
  {
    name: 'the vendor contract checklist',
    path: '/notes/checks-to-write-into-a-vendor-contract',
    id: 'checklist',
    rows: 8,
    link: 'Go to the one-page checklist',
    section: 'one-page-checklist',
  },
  {
    name: 'the missing wages test sheet',
    path: '/notes/test-cases-for-missing-wages-in-snap-and-medicaid',
    id: 'test-sheet',
    rows: 13,
    link: 'Go to the printable test sheet',
    section: 'printable-test-sheet',
  },
];
const MARGIN = { top: '0.5in', right: '0.5in', bottom: '0.5in', left: '0.5in' };
const pageCount = (pdf) => pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

for (const { name, path, id, rows, link, section } of SHEETS) {
  test(`${name} prints alone on one page, and the note comes back after`, async () => {
    const { page, context } = await site.openPage();
    try {
      await page.goto(`${site.baseURL}${path}`);
      const button = page.getByTestId(`button-print-${id}`);
      const sheet = page.getByTestId(`section-printable-${id}`);
      await button.waitFor();
      assert.equal(await sheet.locator('tbody tr').count(), rows);
      await page.evaluate(() => { window.print = () => {}; });
      const whole = pageCount(await page.pdf({ format: 'Letter', margin: MARGIN }));
      assert.ok(whole > 1, 'the browser\'s own print command still prints the whole note');
      for (const format of ['Letter', 'A4']) {
        await button.focus();
        await page.keyboard.press('Enter');
        await page.emulateMedia({ media: 'print' });
        assert.equal(await sheet.isVisible(), true);
        assert.equal(await sheet.locator('thead').evaluate((head) => getComputedStyle(head).position), 'static', 'the headings print');
        assert.equal(await page.getByRole('heading', { level: 1 }).isVisible(), false, 'the rest of the note is left out');
        // Chromium ends each printout with an afterprint event, which brings the rest of the note back.
        assert.equal(pageCount(await page.pdf({ format, margin: MARGIN })), 1, `one ${format} page`);
        await page.emulateMedia({ media: 'screen' });
        await page.getByRole('heading', { level: 1 }).waitFor();
      }
    } finally {
      await context.close();
    }
  });

  test(`the note with ${name} fits a 320 px screen and its link to the sheet works`, async () => {
    const { page, context } = await site.openPage({ viewport: { width: 320, height: 900 } });
    try {
      await page.goto(`${site.baseURL}${path}`);
      await page.getByRole('heading', { level: 1 }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
      await page.getByRole('link', { name: link }).click();
      await page.waitForFunction((target) => {
        const top = document.getElementById(target).getBoundingClientRect().top;
        return top >= 0 && top < innerHeight / 2;
      }, section);
    } finally {
      await context.close();
    }
  });
}
