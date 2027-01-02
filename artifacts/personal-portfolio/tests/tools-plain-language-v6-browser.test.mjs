// Browser tests for Wave 3 glossary features: 7-item adverse-action notice checklist (?caper=1),
// reverse notice decoder (?view=decode), Spanish page toggle (?lang=es), IRS CP75 jump to cure tab,
// zero external requests, zero console/page errors, and no horizontal overflow across 320/390/768/1280px.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sentOut, startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('7-item adverse-action checklist toggles via checkbox and ?caper=1 deep link', async () => {
  const { page, context, requests } = await site.openPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary?view=check&caper=1`);
    await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
    assert.equal(await page.getByTestId('checkbox-adverse-action').isChecked(), true);
    await page.getByTestId('section-adverse-action-checklist').waitFor();

    await page.getByTestId('button-sample-adverse-incomplete').click();
    await page.getByTestId('caper-item-legal_authority').waitFor();
    assert.match(await page.getByTestId('section-adverse-action-checklist').textContent(), /\(3\/7\)/u);
    assert.match(await page.getByTestId('caper-item-legal_authority').textContent(), /Missing:/u);

    await page.getByTestId('label-adverse-action').click();
    assert.equal(await page.getByTestId('checkbox-adverse-action').isChecked(), false);
    assert.equal(await page.getByTestId('section-adverse-action-checklist').count(), 0);
    assert.ok(!page.url().includes('caper=1'));

    assert.deepEqual(sentOut(requests, site.baseURL), []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('decode tab explains SNAP EN, PR PAN ES, and jumps from IRS CP75 to cure tab with zero network', async () => {
  const { page, context, requests } = await site.openPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary?view=decode`);
    await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
    assert.equal(await page.getByTestId('tab-decode').getAttribute('aria-selected'), 'true');

    await page.getByTestId('button-decode-sample-snapEn').click();
    await page.getByTestId('text-decode-plain-reading').waitFor();
    assert.match(await page.getByTestId('list-decode-facts').textContent(), /\$312/u);
    assert.match(await page.getByTestId('list-decode-facts').textContent(), /7 CFR 273\.13/u);
    assert.match(await page.getByTestId('card-decode-portal').textContent(), /Pennsylvania/u);

    await page.getByTestId('button-decode-sample-prPanEs').click();
    assert.match(await page.getByTestId('list-decode-facts').textContent(), /31 de diciembre de 2026/u);
    assert.match(await page.getByTestId('card-decode-portal').textContent(), /Puerto Rico/u);

    await page.getByTestId('button-decode-sample-irsCp75En').click();
    await page.getByTestId('button-decode-open-cure').click();
    await page.getByTestId('panel-cure-builder').waitFor();
    assert.equal(await page.getByTestId('select-cure-scenario').inputValue(), 'cp75');
    assert.match(page.url(), /\?view=cure$/u);

    assert.deepEqual(sentOut(requests, site.baseURL), []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('Spanish page toggle (?lang=es) localizes UI, keeps fallback badge, and carries across tabs', async () => {
  const { page, context, requests } = await site.openPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary?lang=es`);
    await page.getByRole('heading', { level: 1, name: 'Cartas de beneficios y herramientas en lenguaje claro' }).waitFor();
    assert.equal(await page.getByTestId('button-lang-es').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByTestId('tab-decode').textContent(), 'Entender una carta');

    await page.getByTestId('input-lookup-search').fill('beneficios continuos');
    await page.getByTestId('term-fh-continued-benefits').waitFor();
    assert.match(await page.getByTestId('term-fh-continued-benefits').textContent(), /mantener sus mismos beneficios mientras apela/u);

    // Term without a Spanish overlay shows English fallback badge.
    await page.getByTestId('input-lookup-search').fill('ImpaCT');
    await page.getByTestId('term-org-system-ct').waitFor();
    assert.match(await page.getByTestId('term-org-system-ct').textContent(), /Texto en inglés/u);

    await page.getByTestId('tab-check').click();
    assert.match(page.url(), /view=check/u);
    assert.match(page.url(), /lang=es/u);
    await page.getByTestId('button-sample-notice-es').click();
    assert.match(await page.getByTestId('text-check-verdict').textContent(), /Revise/u);

    await page.getByTestId('tab-text').click();
    await page.getByTestId('button-sample-risky-es').click();
    await page.getByTestId('text-message-verdict').waitFor();
    assert.match(await page.getByTestId('text-message-verdict').textContent(), /Falla|estafa/u);

    await page.getByTestId('tab-cure').click();
    await page.getByTestId('panel-cure-builder').waitFor();
    assert.equal(await page.getByTestId('select-cure-language').inputValue(), 'es');

    assert.deepEqual(sentOut(requests, site.baseURL), []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('all five glossary tabs have no horizontal overflow across 320, 390, 768, and 1280px', async () => {
  const { page, context } = await site.openPage();
  const widths = [320, 390, 768, 1280];
  const views = ['lookup', 'check', 'decode', 'text', 'cure'];
  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const view of views) {
        await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary${view === 'lookup' ? '' : `?view=${view}`}`);
        await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
        if (view === 'decode') await page.getByTestId('panel-decode').waitFor();
        if (view === 'cure') await page.getByTestId('panel-cure-builder').waitFor();
        if (view === 'text') await page.getByTestId('input-text-message').waitFor();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 1, `overflow ${overflow}px at ${width}px on view=${view}`);
      }
    }
  } finally {
    await context.close();
  }
});
