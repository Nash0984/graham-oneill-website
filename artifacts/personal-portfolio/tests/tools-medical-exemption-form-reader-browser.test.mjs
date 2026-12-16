// The form checker's "Read my form" step in a real browser, under the Content Security Policy the live site sends:
// a photo is read with OCR and a PDF by its text, the picks show above each question for the person to confirm,
// and no request leaves the site or carries the form.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { jsPDF } from 'jspdf';
import { sentOut, startSite } from './support/site-in-browser.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PHOTO = path.join(here, 'fixtures/medical-exemption-form-checker/sample-form-photo.jpg');
const READ_WAIT_MS = 120_000;
let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

async function openReadStep(page) {
  await page.goto(`${site.baseURL}/tools/medical-exemption-form-checker?step=program`);
  await page.getByTestId('text-question').waitFor();
  await page.getByTestId('answer-program-both').check();
  await page.getByTestId('button-continue').click();
  await page.getByTestId('section-read-form').waitFor();
}

test('a photo of a form is read in the browser, and each pick waits for the person to confirm it', { timeout: READ_WAIT_MS * 2 }, async () => {
  const { page, context, requests } = await site.openPage({ headers: true });
  const errors = [];
  page.on('pageerror', (error) => { errors.push(error.message); });
  try {
    await openReadStep(page);
    await page.getByTestId('input-form-file').setInputFiles(PHOTO);
    await page.getByTestId('button-read-form').click();
    await page.getByTestId('button-check-answers').waitFor({ timeout: READ_WAIT_MS });
    assert.match(await page.getByTestId('text-read-status').textContent(), /^Read 1 page\. The checker picked answers for \d of 8 questions/u);
    await page.getByTestId('button-check-answers').click();

    await page.getByTestId('text-proposal').waitFor();
    assert.equal(await page.getByTestId('answer-signers-physician').isChecked(), true);
    assert.equal(await page.getByTestId('answer-signers-nurse').isChecked(), false);
    await page.getByTestId('button-continue').click();
    await page.getByTestId('text-proposal').waitFor();
    assert.equal(await page.getByTestId('answer-diagnosis-required').isChecked(), true);
    assert.match(await page.getByTestId('text-proposal').textContent(), /Line \d+: .*Diagnosis/u);

    // The picks and the answers confirmed from them stay in memory only: the tab keeps just the program choice.
    await page.getByTestId('button-continue').click();
    await page.getByTestId('text-proposal').waitFor();
    const stored = await page.evaluate(() => ({ session: { ...window.sessionStorage }, local: { ...window.localStorage } }));
    assert.deepEqual(stored.local, {});
    assert.deepEqual(JSON.parse(stored.session['medical-exemption-form-checker']), { program: ['both'] });
    assert.deepEqual(sentOut(requests, site.baseURL), []);
    assert.ok(requests.some((request) => request.url.endsWith('/form-reader/eng.traineddata.gz')), 'the OCR data comes from this site');
    assert.deepEqual(errors, []);
  } finally {
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }
});

test('a PDF with text is read without OCR, and a file it cannot read gets a plain error', { timeout: READ_WAIT_MS }, async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'form-reader-'));
  const { page, context, requests } = await site.openPage({ headers: true });
  try {
    const pdf = new jsPDF();
    ['Medical statement', 'A diagnosis is not needed.', 'Is this person unfit for employment?', 'Signed by a physician, nurse or social worker.']
      .forEach((line, index) => { pdf.text(line, 20, 20 + index * 10); });
    const pdfPath = path.join(dir, 'form.pdf');
    writeFileSync(pdfPath, Buffer.from(pdf.output('arraybuffer')));
    const textPath = path.join(dir, 'notes.txt');
    writeFileSync(textPath, 'not a form');

    await openReadStep(page);
    await page.getByTestId('input-form-file').setInputFiles(textPath);
    await page.getByTestId('button-read-form').click();
    assert.match(await page.getByTestId('text-read-error').textContent(), /PDF, PNG, JPEG and TIFF/u);

    await page.getByTestId('input-form-file').setInputFiles(pdfPath);
    await page.getByTestId('button-read-form').click();
    await page.getByTestId('button-check-answers').waitFor({ timeout: READ_WAIT_MS });
    await page.getByTestId('button-check-answers').click();
    await page.getByTestId('text-proposal').waitFor();
    assert.equal(await page.getByTestId('answer-signers-social-worker').isChecked(), true);
    assert.equal(requests.some((request) => request.url.includes('eng.traineddata')), false, 'a PDF with text needs no OCR');
    assert.deepEqual(sentOut(requests, site.baseURL), []);
  } finally {
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('skipping the read leaves every question for the person to answer', async () => {
  const { page, context } = await site.openPage();
  try {
    await openReadStep(page);
    await page.getByTestId('button-skip-read').click();
    await page.getByTestId('text-question').waitFor();
    assert.equal(await page.getByTestId('text-proposal').count(), 0);
    assert.equal(await page.locator('input[type="checkbox"]:checked').count(), 0);
  } finally {
    await context.close();
  }
});
