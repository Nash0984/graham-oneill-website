// /tools groups its rows by what a frontline helper has at the desk: a notice, a question about eligibility, or
// office planning. The reference systems stay last.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

const GROUPS = [
  ['Notices and deadlines', ['tool-denial-cure-hearing', 'tool-medicaid-timeline', 'tool-form-checker', 'tool-plain-language-glossary']],
  ['What someone qualifies for', ['tool-screening', 'tool-immigration-status', 'tool-benefit-cliff-explorer']],
  ['Planning for offices', ['tool-pathway-planner']],
  ['Reference systems and walkthroughs', ['tool-policy-navigator', 'tool-tax-roundtable', 'tool-vita-tax-preparation', 'tool-partner-change-reporting', 'tool-program-cases', 'tool-qc-review']],
];

test('each group on /tools holds its rows in order, and the section index follows the same order', async () => {
  const { page, context } = await site.openPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.goto(`${site.baseURL}/tools`);
    await page.getByRole('heading', { level: 1, name: 'Tools' }).waitFor();
    for (const [label, ids] of GROUPS) {
      const list = page.getByRole('list', { name: label });
      assert.deepEqual(await list.locator(':scope > li > h2').evaluateAll((rows) => rows.map((row) => row.id)), ids, label);
    }
    const indexed = await page.getByTestId('nav-tools-index').locator('[data-testid^="link-index-"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('data-testid').slice('link-index-'.length)));
    assert.deepEqual(indexed, GROUPS.flatMap(([, ids]) => ids));
  } finally {
    await context.close();
  }
});
