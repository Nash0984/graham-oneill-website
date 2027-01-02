// The glossary's "Check a text message" tab in a real browser: it opens by its own address and by the arrow keys,
// a sample shows the message count and the checks, the swap button brings a text back to the standard alphabet,
// and nothing typed leaves the page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sentOut, startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

test('the text message tab checks a sample, swaps curly quotes, and sends nothing', async () => {
  const { page, context, requests } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary?view=text`);
    await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
    assert.equal(await page.getByRole('tab', { name: 'Check a text message' }).getAttribute('aria-selected'), 'true');

    await page.getByTestId('button-sample-risky').click();
    await page.getByTestId('text-message-verdict').waitFor();
    assert.match(await page.getByTestId('text-message-verdict').textContent(), /^This looks like a scam text\. It misses 8 checks of 9\./u);
    assert.match(await page.getByTestId('text-message-count').textContent(), /3 messages/u);
    assert.equal(await page.locator('[data-testid="list-text-checks"] li.is-error').count(), 8);
    await page.getByTestId('text-message-scam-advice').waitFor();
    assert.match(await page.getByTestId('text-message-scam-advice').innerText(), /If you got this text[\s\S]*Do not reply[\s\S]*7726/u);

    await page.getByTestId('button-standard-characters').click();
    assert.match(await page.getByTestId('text-message-count').textContent(), /1 message$/u);
    assert.equal(await page.getByTestId('text-check-alphabet').getAttribute('class'), 'is-pass');
    await page.getByTestId('button-undo-standard').click();
    assert.match(await page.getByTestId('text-message-count').textContent(), /3 messages/u);

    await page.getByTestId('button-sample-reminder').click();
    assert.equal(await page.getByTestId('text-message-verdict').textContent(), 'It passes all 9 checks. That does not prove a text is real. If you got it, call the number on your letter or card to check.');

    await page.getByTestId('input-text-message').fill('Reply with your PIN to private-check.example 555-0100');
    assert.equal(await page.getByTestId('text-check-no-pin').getAttribute('class'), 'is-error');
    assert.equal(await page.getByTestId('text-message-scam-advice').count(), 1, 'a PIN request reads as a scam');
    assert.deepEqual(sentOut(requests, site.baseURL), []);
  } finally {
    await context.close();
  }
});

test('the arrow keys move between all five tabs, and wrap at the ends', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/plain-language-public-benefits-glossary`);
    await page.getByRole('heading', { level: 1, name: 'Benefits Letters and Plain Language Tools' }).waitFor();
    await page.getByRole('tab', { name: 'Look up a term' }).focus();
    const selected = () => page.locator('[role="tab"][aria-selected="true"]').textContent();
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), 'Check text');
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), 'Decode a letter');
    assert.match(page.url(), /\?view=decode$/u);
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), 'Check a text message');
    assert.match(page.url(), /\?view=text$/u);
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), 'IRS letter help');
    assert.match(page.url(), /\?view=cure$/u);
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), 'Look up a term');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await selected(), 'IRS letter help');
  } finally {
    await context.close();
  }
});
