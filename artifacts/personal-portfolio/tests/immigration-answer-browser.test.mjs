// The immigration answer as a visitor sees it: the short answer, what to do next with where to apply, then the programs, each
// with the change behind it. The clock is set, so the tests show an answer turning on the day a rule starts and a proposal
// changing nothing.
import assert from 'node:assert/strict';
import test from 'node:test';
import { startSite } from './support/site-in-browser.mjs';

let site;
test.before(async () => { site = await startSite(); });
test.after(async () => { await site?.stop(); });

async function answerFor(status, { day = '2026-12-26', place, width = 390 } = {}, check) {
  const { page, context } = await site.openPage();
  try {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=list`);
    await page.getByTestId('select-status').selectOption(status);
    await page.getByTestId('button-show-status').click();
    await page.getByTestId('text-detail-title').waitFor();
    if (place) await page.getByLabel('Where do they live?').selectOption(place);
    await check(page);
  } finally {
    await context.close();
  }
}
const words = async (locator) => (await locator.innerText()).replaceAll(/\s+/g, ' ');

test('the answer comes first, then what to do next, then the programs, each open one with a link to apply', async () => {
  await answerFor('lpr', {}, async (page) => {
    const order = await page.locator('.status-sheet h2').allInnerTexts();
    assert.deepEqual(order.slice(0, 3), ['Food, health and cash help under federal rules', 'What to do next', 'Can get now']);
    assert.match(await words(page.getByTestId('text-next-steps')), /Apply for what is open now\..*Bring the papers that show the status\..*Look again when the five-year wait ends for SNAP, TANF, Medicaid and CHIP and Medicare\./);
    const open = page.getByTestId('group-now').locator('.status-row');
    assert.equal(await open.locator('.status-apply').count(), await open.count());
    const labels = await page.locator('.status-apply').allInnerTexts();
    assert.equal(new Set(labels).size, labels.length, 'each link says where it goes');
    assert.equal(await page.getByTestId('group-no').locator('.status-apply').count(), 0, 'nothing to apply for');
    assert.match(await words(page.getByTestId('text-other-help')), /community health centers, adult education classes or emergency shelter/);
  });
});

test('in Pennsylvania the next step names the one application, and a green card applicant is told to get advice first', async () => {
  await answerFor('padj', { place: 'pa' }, async (page) => {
    const steps = page.getByTestId('text-next-steps').locator('li');
    assert.match(await words(steps.first()), /If they have asked or plan to ask for a green card, get legal advice first\..*Homeland Security rule/);
    assert.equal(await page.getByTestId('text-next-steps').getByRole('link', { name: 'COMPASS' }).getAttribute('href'), 'https://www.compass.dhs.pa.gov/');
  });
  await answerFor('ref', {}, async (page) => { assert.equal(await page.getByTestId('step-public-charge').count(), 0, 'refugees are exempt'); });
  await answerFor('none', {}, async (page) => { assert.doesNotMatch(await words(page.getByTestId('text-next-steps')), /Bring the papers|SAVE/); });
});

test('on January 1, 2027 the Marketplace credit moves to Cannot get for a refugee, and says why', async () => {
  const row = (page) => page.getByTestId('row-program-ptc');
  await answerFor('ref', { day: '2026-12-31' }, async (page) => {
    await page.getByTestId('group-now').getByTestId('row-program-ptc').waitFor();
    await row(page).getByRole('button').click();
    assert.match(await words(row(page)), /What changed Starts January 1, 2027: H\.R\. 1 ends the credit for this status\./);
  });
  await answerFor('ref', { day: '2027-01-01' }, async (page) => {
    await page.getByTestId('group-no').getByTestId('row-program-ptc').waitFor();
    assert.match(await words(row(page)), /In force since January 1, 2027: H\.R\. 1 ends the credit for this status\./);
  });
});

test('a proposed rule and a paused rule are marked, and the answers beside them stay the same months later', async () => {
  for (const day of ['2026-12-26', '2027-06-01']) {
    await answerFor('lpr', { day }, async (page) => {
      const open = page.getByTestId('group-now');
      assert.match(await words(open.getByTestId('row-program-ccdf')), /Goes by the child's status\..*Proposed December 22, 2026, not in force:/, day);
      assert.match(await words(open.getByTestId('row-program-hud')), /Paused by a court December 11, 2026: HUD's rule to check every household member\. The older rules still apply\./, day);
      const child = open.getByTestId('row-program-ccdf');
      await child.getByRole('button').click();
      assert.match(await words(child), day < '2027-02-22' ? /Comments close February 22, 2027/ : /Comments closed February 22, 2027/);
    });
  }
});

test('the short answer says when SNAP closed to a refugee, and a jurisdiction with its own rule shows its rule, not the federal change', async () => {
  await answerFor('ref', {}, async (page) => {
    assert.match(await words(page.getByTestId('lead-snap')), /No\. In force since July 4, 2025: H\.R\. 1 closed SNAP to this status\./);
    assert.match(await words(page.getByTestId('lead-mcd')), /In force since October 1, 2026:/);
    await page.getByLabel('Where do they live?').selectOption('ca');
    assert.doesNotMatch(await words(page.getByTestId('lead-mcd')), /In force since/);
    // California's own rule has a dated change of its own, read from the rules.
    await page.getByTestId('row-program-mcd').getByRole('button').click();
    assert.match(await words(page.getByTestId('row-program-mcd')), /Starts July 1, 2027:/);
  });
});

test('in Pennsylvania a green card holder is told to look again for Medicaid, which opens to everyone else after the wait', async () => {
  await answerFor('lpr', { place: 'pa' }, async (page) => {
    assert.match(await words(page.getByTestId('text-next-steps')), /Look again when the five-year wait ends for SNAP, Medicaid and CHIP and Medicare\./);
  });
});

test('a parent with no lawful status learns that a citizen child can get child care, and where to apply', async () => {
  await answerFor('none', {}, async (page) => {
    const row = page.getByTestId('group-no').getByTestId('row-program-ccdf');
    assert.match(await words(row), /A parent's status does not count\. A child who is a U\.S\. citizen can still get it\./);
    assert.equal(await row.locator('.status-apply').count(), 1);
  });
});

test('a program page says a change for some statuses on their rows, and never says an open program checks status', async () => {
  const { page, context } = await site.openPage();
  const open = async (program) => {
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status?step=program`);
    await page.getByTestId('select-program').selectOption(program);
    await page.getByTestId('button-show-program').click();
    await page.getByTestId('text-detail-title').waitFor();
  };
  try {
    await open('snap');
    await page.getByTestId('button-rule').click();
    assert.doesNotMatch(await words(page.locator('.status-tip').filter({ has: page.getByTestId('button-rule') })), /to this status/);
    assert.match(await words(page.getByTestId('row-status-ref')), /In force since July 4, 2025: H\.R\. 1 closed SNAP to this status\./);
    for (const program of ['hs', 'meals', 'emc', 'l8']) {
      await open(program);
      assert.doesNotMatch(await words(page.locator('.status-next')), /SAVE/, program);
    }
  } finally {
    await context.close();
  }
});

test('on paper each apply link shows its address', async () => {
  await answerFor('lpr', { width: 1280 }, async (page) => {
    await page.emulateMedia({ media: 'print' });
    const link = page.getByTestId('row-program-wic').locator('.status-apply');
    assert.ok(await link.isVisible());
    assert.match(await link.evaluate((element) => getComputedStyle(element, '::after').content), /fns\.usda\.gov/);
  });
});

test('at 320 px the answer does not scroll sideways, and each apply link is at least 24 px tall', async () => {
  await answerFor('par', { width: 320 }, async (page) => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
    const heights = await page.locator('.status-apply').evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height));
    assert.ok(heights.length > 5 && heights.every((height) => height >= 24), heights.join());
  });
});

test('the start page says how the answers keep up, and links the list of changes', async () => {
  const { page, context } = await site.openPage();
  try {
    await page.goto(`${site.baseURL}/tools/benefits-by-immigration-status`);
    const line = page.getByTestId('text-rules-change');
    await line.waitFor();
    assert.match(await words(line), /A rule that starts on a later day changes the answer on that day\. A proposed rule, or one a court has paused, is marked and changes no answer\./);
    await line.getByRole('link').click();
    await page.getByRole('heading', { level: 1, name: 'Source changes' }).waitFor();
    assert.match(await words(page.getByTestId('section-changes-2026-12-26')), /Child care help \(CCDF\) is the 19th program/);
  } finally {
    await context.close();
  }
});
