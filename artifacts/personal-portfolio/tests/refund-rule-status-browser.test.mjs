// The notes on the tax refund rule (T.D. 10064), as a visitor sees them: the rule, the form and the lawsuits each under
// their own heading, the same words on both tools, and document checks apart from the taxpayer's own answer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FACTS, FORM_1040_QUESTION, REFUND_RULE_STATUS, SEASON_FACTS, SOURCES, TWO_CHECKS } from '../src/tools/shared-policy-facts/policy-facts.ts';
import { startSite } from './support/site-in-browser.mjs';

const SCREENING = '/tools/tax-credits-and-benefits-screening';
const IMMIGRATION = '/tools/benefits-by-immigration-status';
const PHONE = { width: 320, height: 800 };

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

async function onPage(path, check) {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}${path}`);
    await page.getByRole('heading', { level: 1 }).first().waitFor();
    await check(page);
  } finally {
    await context.close();
  }
}
const textOf = async (page, testId) => (await page.getByTestId(testId).innerText()).replaceAll(/\s+/g, ' ');
const holdsParts = (text, parts) => parts.forEach((part) => part.paragraphs.forEach((paragraph) => assert.ok(text.includes(paragraph), paragraph)));

for (const path of [SCREENING, IMMIGRATION]) {
  test(`${path} opens with the rule, the form and the lawsuits under their own headings`, async () => {
    await onPage(path, async (page) => {
      const note = page.getByTestId('refund-rule-status');
      await note.waitFor();
      assert.deepEqual(await note.getByRole('heading', { level: 3 }).allInnerTexts(), REFUND_RULE_STATUS.map((part) => part.heading));
      holdsParts(await textOf(page, 'refund-rule-status'), REFUND_RULE_STATUS);
      const links = await note.getByRole('link').evaluateAll((all) => all.map((link) => link.href));
      REFUND_RULE_STATUS.flatMap((part) => part.sources).forEach((source) => assert.ok(links.includes(source.url), source.url));
      await page.setViewportSize(PHONE);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, 'no sideways scroll on a phone');
    });
  });
}

test('the screening shows the largest credit for both years and the earliest refund date', async () => {
  await onPage(SCREENING, async (page) => {
    holdsParts(await textOf(page, 'filing-season-facts'), [...SEASON_FACTS, FORM_1040_QUESTION]);
    assert.match(await textOf(page, 'filing-season-facts'), /\$8,231 for tax year 2026[\s\S]*\$8,496[\s\S]*February 15, 2027/);
  });
});

test('the immigration tool keeps agency document checks apart from the taxpayer\'s answer on a return', async () => {
  await onPage(IMMIGRATION, async (page) => {
    holdsParts(await textOf(page, 'two-status-checks'), TWO_CHECKS);
    assert.match(await textOf(page, 'status-agency-checks-documents'), /SNAP and Medicaid[\s\S]*SAVE/);
    assert.doesNotMatch(await textOf(page, 'status-agency-checks-documents'), /Schedule 3-A|perjury/);
    assert.match(await textOf(page, 'status-taxpayer-answers'), /VITA and TCE[\s\S]*penalty of perjury/);
  });
});

test('the question steps of the immigration tool stay on their question, and the full table shows the notes', async () => {
  await onPage(`${IMMIGRATION}?step=document`, async (page) => {
    assert.equal(await page.getByTestId('refund-rule-status').count(), 0);
    assert.equal(await page.getByTestId('two-status-checks').count(), 0);
  });
  await onPage(`${IMMIGRATION}?step=table`, async (page) => { await page.getByTestId('refund-rule-status').waitFor(); });
});

test('the screening shows the rule status beside its status question and the refund date in the results', async () => {
  await onPage(SCREENING, async (page) => {
    await page.getByRole('button', { name: 'Open it with both consents signed' }).click();
    await page.getByTestId('text-refund-date').waitFor();
    assert.match(await textOf(page, 'text-refund-date'), /cannot send any of the refund before February 15, 2027/);
    await page.goto(`${site.baseURL}${SCREENING}?step=filing&change=1`);
    await page.getByTestId('tip-refund-rule-status').locator('summary').click();
    await page.getByTestId('refund-rule-status').waitFor();
    holdsParts(await textOf(page, 'refund-rule-status'), REFUND_RULE_STATUS);
  });
});

test('the filing season note names both lawsuits as of a day', async () => {
  await onPage('/notes/filing-season-2027-and-td-10064', async (page) => {
    const text = (await page.locator('main').innerText()).replaceAll(/\s+/g, ' ');
    assert.match(text, /As of December 26, 2026, two federal lawsuits ask a court to block the rule/);
    for (const name of ['cambridge', 'taxpayer-rights', 'form-1040-question-case', 'form-1040']) assert.ok(await page.locator(`main a[href="${SOURCES[name].url}"]`).count() > 0, name);
  });
});

test('the old immigration lookup address opens the tool', async () => {
  const redirects = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8');
  for (const from of ['/tools/look-up-benefits-by-immigration-status', '/tools/look-up-benefits-by-immigration-status/']) {
    assert.ok(redirects.split('\n').includes(`${from} ${IMMIGRATION} 301`), from);
    await onPage(from, async (page) => {
      await page.waitForURL(`**${IMMIGRATION}`);
      await page.getByTestId('refund-rule-status').waitFor();
    });
  }
});

test('Source changes logs the December 26 updates to the three tools, with their citations', async () => {
  await onPage('/tools/source-changes', async (page) => {
    const day = await textOf(page, 'section-changes-2026-12-26');
    ['Tax Help and Benefits in One Visit', 'Benefits by Immigration Status', 'Plain Language Benefits Glossary'].forEach((tool) => assert.ok(day.includes(tool), tool));
    ['refund-rule.short-name', 'refund-rule.citation', 'cambridge.number', 'ebt-proposal.printed-number', 'ebt-proposal.impact-analysis', 'kansas-order.name']
      .forEach((fact) => assert.ok(day.includes(FACTS[fact]), fact));
    assert.doesNotMatch(day, /\{\{/);
  });
});
