import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { PARTNER_CHANGE_REPORTING_VIDEOS } from '../src/data/partner-change-reporting-videos.ts';
import { chromiumExecutablePath } from './chromium-path.mjs';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));

let serverProcess;
let browser;
let baseURL;

async function availablePort() {
  const server = createServer();
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = server.address();
  await new Promise((resolveClose, reject) => {
    server.close((error) => (error ? reject(error) : resolveClose()));
  });
  return port;
}

async function waitForServer(url) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Portfolio test server exited with code ${serverProcess.exitCode}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Vite is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error(`Portfolio test server did not start at ${url}`);
}

test.before(async () => {
  const port = await availablePort();
  baseURL = `http://127.0.0.1:${port}`;
  serverProcess = spawn(
    process.execPath,
    [resolve(packageRoot, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'],
    {
      cwd: packageRoot,
      env: { ...process.env, PORT: String(port), BASE_PATH: '/' },
      stdio: 'ignore',
    },
  );
  await waitForServer(baseURL);
  browser = await chromium.launch({
    ...(chromiumExecutablePath ? { executablePath: chromiumExecutablePath } : {}),
    headless: true,
    args: ['--no-sandbox'],
  });
});

test.after(async () => {
  await browser?.close();
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill('SIGTERM');
    await new Promise((resolveExit) => {
      const timer = setTimeout(resolveExit, 2_000);
      serverProcess.once('exit', () => {
        clearTimeout(timer);
        resolveExit();
      });
    });
  }
});

async function waitForMenuState(page, expanded, focusTarget = null) {
  // A route heading can render before React's route-change effect closes the
  // menu and transfers focus. Observe the outcome; do not sleep or retry tests.
  await page.waitForFunction(({ expanded, focusTarget }) => {
    const menu = document.querySelector('[data-testid="button-menu"]');
    const focus = focusTarget === 'main' ? document.querySelector('main') : menu;
    return menu?.getAttribute('aria-expanded') === String(expanded)
      && (!focusTarget || document.activeElement === focus);
  }, { expanded, focusTarget }, { timeout: 3_000 });
}

test('mobile navigation opens, closes with Escape, and remains keyboard accessible', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(`${baseURL}/work`);
    const menu = page.getByTestId('button-menu');
    const nav = page.getByRole('navigation', { name: 'Main' });

    assert.equal(await menu.isVisible(), true);
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    assert.equal(await nav.isVisible(), false);

    await menu.focus();
    await page.keyboard.press('Enter');
    await waitForMenuState(page, true);
    assert.equal(await menu.getAttribute('aria-expanded'), 'true');
    assert.equal(await nav.isVisible(), true);

    await page.keyboard.press('Escape');
    await waitForMenuState(page, false, 'menu');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    assert.equal(await menu.evaluate((element) => element === document.activeElement), true);

    await menu.press('Enter');
    await page.getByTestId('link-nav-publications').click();
    await page.getByRole('heading', { level: 1, name: 'Publications' }).waitFor();
    await waitForMenuState(page, false, 'main');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('main').evaluate((element) => element === document.activeElement), true);
  } finally {
    await page.close();
  }
});

test('skip link and the list of example titles work with the keyboard on desktop', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.goto(`${baseURL}/work`);
    assert.equal(await page.getByTestId('button-menu').isVisible(), false);
    assert.equal(await page.getByRole('navigation', { name: 'Main' }).isVisible(), true);

    await page.keyboard.press('Tab');
    assert.equal(
      await page.getByTestId('link-skip').evaluate((element) => element === document.activeElement),
      true,
    );
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('main').evaluate((element) => element === document.activeElement), true);

    // Nov 29, 2026: every example shows its details, and the list of titles jumps to each one by keyboard.
    const indexLink = page.getByTestId('link-index-renewals');
    await indexLink.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#case-renewals');
    await page.waitForFunction(() => {
      const target = document.getElementById('case-renewals').getBoundingClientRect();
      const header = document.querySelector('.site-header').getBoundingClientRect();
      return target.top >= header.bottom && target.top < innerHeight;
    });
    const renewalsDetails = page.getByTestId('details-case-renewals');
    await renewalsDetails.locator('summary').click();
    assert.equal(await renewalsDetails.getByText(/Wrote the aligned SNAP, TANF and Medicaid renewal approach/).isVisible(), true);
  } finally {
    await page.close();
  }
});

for (const viewport of [
  { label: 'phone', width: 390, height: 844, key: 'Space' },
  { label: 'desktop', width: 1280, height: 900, key: 'Enter' },
]) {
  test(`contact email copies and announces success by keyboard at ${viewport.label} width`, async () => {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    try {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.goto(`${baseURL}/contact`);

      const email = (await page.getByTestId('link-email').getAttribute('href')).replace('mailto:', '');
      const copyButton = page.getByTestId('button-copy-email');
      await copyButton.focus();
      assert.equal(await copyButton.evaluate((element) => element === document.activeElement), true);
      await page.keyboard.press(viewport.key);

      await page.getByRole('status').getByText('Email address copied').waitFor();
      assert.equal(await page.getByRole('status').innerText(), 'Email address copied');
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), email);
    } finally {
      await page.close();
    }
  });
}

test('a failed copy says so and shows the address to copy by hand', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('Clipboard blocked for this test')) },
      });
    });
    await page.goto(`${baseURL}/contact`);
    const email = (await page.getByTestId('link-email').getAttribute('href')).replace('mailto:', '');
    await page.getByTestId('button-copy-email').click();
    const status = page.getByRole('status');
    await status.getByText("Copying didn't work").waitFor();
    assert.equal(await status.innerText(), `Copying didn't work in this browser. The address is ${email}.`);
    assert.equal(await status.isVisible(), true);
  } finally {
    await page.close();
  }
});

for (const viewport of [
  { label: 'phone', width: 390, height: 844 },
  { label: 'desktop', width: 1280, height: 900 },
]) {
  test(`resume downloads return valid files with their filenames at ${viewport.label} width`, async () => {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    try {
      await page.goto(`${baseURL}/resume`);

      for (const file of [
        { label: 'PDF', name: 'graham-oneill-resume.pdf', signature: '%PDF' },
        { label: 'Word', name: 'graham-oneill-resume.docx', signature: 'PK' },
      ]) {
        const link = page.getByRole('link', { name: `Download resume (${file.label})` });
        assert.equal(await link.isVisible(), true);
        assert.equal(await link.getAttribute('download'), file.name);

        const downloadPromise = page.waitForEvent('download');
        await link.click();
        const download = await downloadPromise;

        assert.equal(download.suggestedFilename(), file.name);
        const downloadedBytes = readFileSync(await download.path());
        const expectedBytes = readFileSync(resolve(packageRoot, 'public', 'downloads', file.name));
        assert.deepEqual(downloadedBytes, expectedBytes);
        assert.equal(downloadedBytes.subarray(0, file.signature.length).toString('ascii'), file.signature);
        assert.ok(downloadedBytes.length > 5_000);
        if (file.label === 'PDF') {
          assert.match(downloadedBytes.toString('latin1'), /%%EOF/);
        }
      }
    } finally {
      await page.close();
    }
  });
}

for (const viewport of [
  { label: 'phone', width: 390, height: 844 },
  { label: 'desktop', width: 1280, height: 900 },
]) {
  test(`case studies show as one numbered list with every detail open at ${viewport.label} width`, async () => {
    // Reduced motion turns off the page's smooth scrolling, so the sticky list is measured after the scroll ends.
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce' });
    try {
      await page.goto(`${baseURL}/work`);
      const cases = page.locator('ol.cases > li');
      assert.equal(await cases.count(), 10);
      assert.equal(await page.getByRole('searchbox').count(), 0);
      assert.equal(await page.getByRole('radio').count(), 0);
      // Nov 29, 2026: Graham asked for one list. Topic buttons and headings made it look like three keywords covered his work.
      assert.equal(await page.locator('ol.cases').count(), 1);
      assert.equal(await page.locator('nav.jump').count(), 0);
      assert.deepEqual(await page.locator('.case-index').allInnerTexts(),
        ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
      // Each case title is the heading right under the page title, so no heading level is skipped.
      // The 11th level-2 heading names the list of titles.
      assert.equal(await page.getByRole('heading', { level: 2 }).count(), 11);
      assert.equal(await page.getByRole('heading', { level: 2, name: 'Tax and benefits at one table' }).isVisible(), true);
      assert.equal(await page.getByTestId('card-case-yei').isVisible(), true);

      // Each example shows its summary upfront and opens What I did + Outcome on demand via native <details>.
      assert.equal(await page.locator('.cases details.case-more').count(), 10);
      assert.equal(await page.getByText('Free tax sites and benefits offices served the same families, but separately and often months apart.').isVisible(), true);
      const firstDetails = page.getByTestId('details-case-tax-and-benefits');
      await firstDetails.locator('summary').click();
      assert.equal(await firstDetails.getByRole('heading', { level: 3, name: 'What I did' }).isVisible(), true);

      // The list of titles links to all 10 examples, in page order.
      const index = page.getByTestId('nav-work-index');
      assert.equal(await index.getByRole('heading', { level: 2, name: 'On this page' }).isVisible(), true);
      const hrefs = await index.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
      const ids = await page.locator('ol.cases > li').evaluateAll((cards) => cards.map((card) => `#case-${card.dataset.caseId}`));
      assert.deepEqual(hrefs, ids);
      const indexBox = await index.boundingBox();
      const firstCardBox = await page.getByTestId('card-case-tax-and-benefits').boundingBox();
      if (viewport.label === 'phone') {
        assert.ok(indexBox.y + indexBox.height <= firstCardBox.y, 'on a phone the list sits above the first example');
      } else {
        assert.ok(indexBox.x > firstCardBox.x + firstCardBox.width, 'on desktop the list sits to the right of the examples');
        await page.getByTestId('card-case-reentry').scrollIntoViewIfNeeded();
        const stuck = await index.boundingBox();
        assert.ok(stuck.y >= 0 && stuck.y < 200, 'on desktop the list stays in view while the reader scrolls');
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        });
        await page.waitForFunction(() => document.querySelector('[data-testid="link-index-yei"]').getAttribute('aria-current') === 'location');
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `Work must not scroll sideways at ${viewport.width}px`);
    } finally {
      await page.close();
    }
  });
}

test('the Work introduction keeps a space before its link to how I lead', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
  try {
    await page.goto(`${baseURL}/work`);
    // JSX drops a line break between text and a link, which once printed "delivered.See how I lead".
    assert.match(await page.locator('.page-head .lede').innerText(), /delivered\. See how I lead\./);
  } finally {
    await page.close();
  }
});

// Each entry opens a page section through a fragment: by address, or by a jump link on the page.
const FRAGMENT_ENTRIES = [
  { label: 'Tools by address', path: '/tools#tool-qc-review', target: 'tool-qc-review' },
  // Dec 5 and 6, 2026: the Living Policy Manual became the Tax and Benefits Policy System, then the Policy Navigator; both old anchors still land.
  { label: 'Tools by former address', path: '/tools#tool-policy-manual', target: 'tool-policy-manual' },
  { label: 'Tools by earlier address', path: '/tools#tool-policy-system', target: 'tool-policy-system' },
  { label: 'Work by address', path: '/work#case-yei', target: 'case-yei' },
  { label: 'Work by link', path: '/work', link: 'link-index-chop', target: 'case-chop' },
  // Dec 11, 2026: Graham asked for navigation on every long page, so each one lists its sections.
  { label: 'Tools by link', path: '/tools', link: 'link-index-tool-qc-review', target: 'tool-qc-review' },
  { label: 'Publications by link', path: '/publications', link: 'link-jump-notes', target: 'notes' },
  { label: 'Resume by link', path: '/resume', link: 'link-index-boards', target: 'boards' },
  { label: 'Note section by address', path: '/notes/five-questions-before-an-ai-tool-touches-a-benefits-case#the-test', target: 'the-test' },
  { label: 'Glossary by address', path: '/tools/plain-language-public-benefits-glossary#program-12', target: 'program-12' },
  { label: 'Glossary by link', path: '/tools/plain-language-public-benefits-glossary', link: 'link-program-12', target: 'program-12' },
];

// The glossary's browse list is five closed areas, so the page starts short; a program link or an address with a
// fragment opens its area, and printing opens every area. It was 80,000 px tall with every term open.
test('glossary browse list starts as five closed areas that a link, an address or printing opens', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    const path = `${baseURL}/tools/plain-language-public-benefits-glossary`;
    await page.goto(path, { waitUntil: 'networkidle' });
    const areas = page.locator('details.glossary-area');
    await areas.first().waitFor({ state: 'attached' });
    assert.equal(await areas.count(), 5, 'five areas');
    assert.equal(await page.locator('details.glossary-area[open]').count(), 0, 'every area starts closed');
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) < 5000, 'the browse page starts short');
    await page.getByTestId('link-program-12').click();
    assert.equal(await page.locator('details.glossary-area[open]').count(), 1, 'the link opens only its area');
    await page.goto(`${path}#area-tax`);
    await page.waitForFunction(() => document.getElementById('area-tax').closest('details').open);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await page.locator('details.glossary-area[open]').count(), 5, 'printing opens every area');
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.getByTestId('input-lookup-search').fill('food stamps');
    await page.getByTestId('term-snap-program').waitFor();
    assert.equal(await areas.count(), 0, 'search results are not folded away');
  } finally {
    await page.close();
  }
});

for (const width of [320, 390, 768, 1280]) {
  test(`fragment links remain below the header after delayed fonts at ${width}px`, async () => {
    for (const entry of FRAGMENT_ENTRIES) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      let releaseFonts;
      const fontsAvailable = new Promise((resolveFonts) => { releaseFonts = resolveFonts; });
      try {
        await page.route('**/*.woff2', async (route) => {
          await fontsAvailable;
          await route.continue();
        });
        await page.goto(`${baseURL}${entry.path}`, { waitUntil: 'domcontentloaded' });
        await page.getByRole('heading', { level: 1 }).waitFor();
        await page.waitForFunction(() => document.fonts.status === 'loading');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          `${entry.label} must reflow with fallback fonts at ${width}px`);
        if (entry.link) await page.getByTestId(entry.link).click();
        releaseFonts();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction((id) => {
          const target = document.getElementById(id).getBoundingClientRect();
          const header = document.querySelector('.site-header').getBoundingClientRect();
          return target.top >= header.bottom && target.top < window.innerHeight;
        }, entry.target, { timeout: 3_000 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          `${entry.label} must reflow after fonts load at ${width}px`);
      } finally {
        releaseFonts();
        await page.close();
      }
    }
  });
}

// Dec 11, 2026: Graham asked for every long page to have navigation that cuts the scrolling. Each long page lists
// its sections, as the USWDS in-page navigation and the GOV.UK contents list do: above the content on a phone and
// beside it, in view, on a wide screen.
const INDEXED_PAGES = [
  { path: '/work', index: 'nav-work-index', sections: 'ol.cases > li h2' },
  { path: '/tools', index: 'nav-tools-index', sections: '.tools-list > li > h2' },
  { path: '/publications', index: 'nav-publications-index', sections: '.entry-section > h2' },
  { path: '/resume', index: 'nav-resume-index', sections: '.resume-section > h2' },
  { path: '/notes/where-ai-touches-a-benefits-case', index: 'nav-note-index', sections: '.article-body > h2' },
  { path: '/notes/five-questions-before-an-ai-tool-touches-a-benefits-case', index: 'nav-note-index', sections: '.article-body > h2' },
  { path: '/notes/missing-is-not-no', index: 'nav-note-index', sections: '.article-body > h2' },
  { path: '/notes/did-the-error-rate-move-or-did-the-ruler', index: 'nav-note-index', sections: '.article-body > h2' },
];

for (const viewport of [
  { label: 'phone', width: 390, height: 844 },
  { label: 'desktop', width: 1280, height: 900 },
]) {
  test(`each long page lists its sections in order at ${viewport.label} width`, async () => {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce' });
    try {
      for (const entry of INDEXED_PAGES) {
        await page.goto(`${baseURL}${entry.path}`);
        const index = page.getByTestId(entry.index);
        await index.getByRole('link').first().waitFor();
        assert.equal(await index.getByRole('heading', { level: 2, name: 'On this page' }).isVisible(), true, entry.path);
        const hrefs = await index.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
        const ids = await page.locator(entry.sections).evaluateAll((headings) => headings.map((heading) => `#${heading.id}`));
        assert.deepEqual(hrefs, ids, `${entry.path} lists every section heading, in page order`);
        const indexBox = await index.boundingBox();
        const firstSection = await page.locator(entry.sections).first().boundingBox();
        if (viewport.label === 'phone') {
          assert.ok(indexBox.y + indexBox.height <= firstSection.y, `${entry.path}: on a phone the list sits above the content`);
        } else {
          assert.ok(indexBox.x > firstSection.x + firstSection.width, `${entry.path}: on desktop the list sits beside the content`);
          // Partway down; near the foot the list rides up with the end of the content, as sticky lists do.
          const count = await page.locator(entry.sections).count();
          await page.locator(entry.sections).nth(Math.floor(count / 2)).scrollIntoViewIfNeeded();
          const stuck = await index.boundingBox();
          assert.ok(stuck.y >= 0 && stuck.y < 200, `${entry.path}: on desktop the list stays in view`);
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          `${entry.path} must not scroll sideways at ${viewport.width}px`);
      }
    } finally {
      await page.close();
    }
  });
}

test('Back to top shows after a screen of scrolling and returns to the page heading by keyboard', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await page.goto(`${baseURL}/tools`, { waitUntil: 'networkidle' });
    const back = page.getByTestId('link-back-to-top');
    // goto resolves at the load event, and React may not have drawn the page yet. Until the page's own content is in, the
    // page is short, a scroll clamps near the top, and no later scroll event comes, so the link would never show. The link
    // belongs to the layout, so it cannot stand in for the content: wait for the page's heading, then for the link.
    await page.getByRole('heading', { level: 1, name: 'Tools' }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await back.waitFor({ state: 'attached' });
    assert.equal(await back.isVisible(), false, 'hidden at the top of the page');
    const heightBefore = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.evaluate(() => window.scrollTo({ top: innerHeight * 3 }));
    await back.waitFor({ state: 'visible' });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollHeight),
      heightBefore,
      'showing Back to top does not change page height',
    );
    const box = await back.boundingBox();
    assert.ok(box.y + box.height <= 844 && box.y > 844 / 2, 'it sits at the bottom of the screen');
    await back.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.scrollY === 0);
    assert.equal(await page.locator('main').evaluate((element) => element === document.activeElement), true);
    await back.waitFor({ state: 'hidden' });
    // A short page never shows it.
    await page.goto(`${baseURL}/contact`);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight }));
    assert.equal(await back.isVisible(), false, 'Contact is too short to need it');
  } finally {
    await page.close();
  }
});

test('older links to the software on Work and Tools open Tools', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
  try {
    await page.goto(`${baseURL}/work#software`);
    await page.waitForURL(`${baseURL}/tools`);
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Tools');
    // The same link followed from inside Work changes only the fragment, so Work listens for it.
    await page.goto(`${baseURL}/work`);
    await page.evaluate(() => { window.location.hash = 'software'; });
    await page.waitForURL(`${baseURL}/tools`);
    // Tools has no software section any more, so its old fragment simply opens Tools.
    await page.goto(`${baseURL}/tools#software`);
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Tools');
  } finally {
    await page.close();
  }
});

// One naming scheme for every page: the eyebrow names the menu tab the page sits under, that tab is marked as
// the current page, and the browser tab title is the H1 and the site name (the GOV.UK page title pattern).
// Home's title is the name alone; on Resume the H1 is the name, so the title says Resume.
test('every page names its menu tab, marks it current, and titles the browser tab with its H1', async () => {
  const pages = [
    ['/work', 'Work'],
    ['/tools', 'Tools'],
    ['/tools/tax-credits-and-benefits-screening', 'Tools'],
    ['/tools/benefits-by-immigration-status', 'Tools'],
    ['/tools/medical-exemption-form-checker', 'Tools'],
    ['/tools/plain-language-public-benefits-glossary', 'Tools'],
    ['/publications', 'Publications'],
    ['/notes/where-ai-touches-a-benefits-case', 'Publications'],
    ['/notes/five-questions-before-an-ai-tool-touches-a-benefits-case', 'Publications'],
    ['/notes/missing-is-not-no', 'Publications'],
    ['/notes/did-the-error-rate-move-or-did-the-ruler', 'Publications'],
    ['/resume', 'Resume'],
    ['/contact', 'Contact'],
  ];
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  try {
    for (const [path, tab] of pages) {
      await page.goto(`${baseURL}${path}`);
      const h1 = (await page.getByRole('heading', { level: 1 }).textContent())?.trim();
      assert.equal((await page.locator('main .eyebrow').first().textContent())?.trim(), tab, `${path} eyebrow`);
      assert.deepEqual(await page.locator('#site-nav a[aria-current="page"]').allTextContents(), [tab], `${path} current tab`);
      // The four tool pages still set their own titles with a typographic apostrophe until their videos are re-recorded.
      const plain = (text) => text.replaceAll('\u2019', "'");
      assert.equal(plain(await page.title()), plain(`${path === '/resume' ? 'Resume' : h1} | Graham O'Neill`), `${path} title`);
    }
  } finally {
    await page.close();
  }
});

test('late fonts do not pull a visitor back after keyboard scrolling', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
  let releaseFonts;
  const fontsAvailable = new Promise((resolveFonts) => { releaseFonts = resolveFonts; });
  try {
    await page.route('**/*.woff2', async (route) => {
      await fontsAvailable;
      await route.continue();
    });
    await page.goto(`${baseURL}/tools#tool-qc-review`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.waitForFunction(() => window.scrollY > 0 && document.fonts.status === 'loading');
    // Right after load the key can go to an element that keeps it (the page's fragment target can hold focus, and a video
    // takes Home for itself) or arrive before the page has focus. Drop focus to the page, then press until it answers.
    for (let attempt = 0; ; attempt += 1) {
      await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
      await page.keyboard.press('Control+Home');
      try {
        await page.waitForFunction(() => window.scrollY === 0, undefined, { timeout: 4000 });
        break;
      } catch (error) {
        if (attempt === 4) throw error;
      }
    }
    releaseFonts();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
    });
    assert.equal(await page.evaluate(() => window.scrollY), 0);
  } finally {
    releaseFonts();
    await page.close();
  }
});

for (const width of [390, 1280]) {
  test(`the QC Platform overview plays and fits the page at ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(`${baseURL}/tools`);
      const video = page.getByTestId('video-qc-review');
      const figure = video.locator('xpath=ancestor::figure');
      const player = figure.locator('.able-player');
      await video.scrollIntoViewIfNeeded();
      await player.waitFor();
      assert.ok((await figure.ariaSnapshot()).includes('figure "A QC director starts the week"'),
        'QC overview is identified by its descriptive figure title');
      assert.equal(await player.getByRole('button', { name: 'Play', exact: true }).count(), 1);
      assert.equal(await player.getByRole('slider', { name: 'video timeline' }).count(), 1);
      assert.equal(await player.getByRole('button', { name: 'Turn off descriptions', exact: true }).count(), 1);
      assert.match(await video.getAttribute('poster'), /videos\/qc-platform\/01-overview\.jpg$/);
      assert.equal(await page.locator('#site-nav a', { hasText: 'Software' }).count(), 0);
      const duration = await video.evaluate((element) => new Promise((resolve) => {
        if (element.readyState >= 1) resolve(element.duration);
        else element.addEventListener('loadedmetadata', () => resolve(element.duration), { once: true });
      }));
      const manifestResponse = await page.request.get(`${baseURL}/videos/qc-platform/videos.json`);
      assert.ok(manifestResponse.ok(), 'the video manifest is served');
      const manifest = await manifestResponse.json();
      const overview = manifest.find((clip) => clip.id === '01-overview');
      assert.ok(overview && duration > 0 && Math.abs(duration - overview.duration) < 1, 'overview duration matches the exported recording');
      assert.equal(await page.getByRole('region', { name: 'Benefits Quality Control System video walkthroughs' }).locator('video').count(), manifest.length);
      await player.getByRole('button', { name: 'Play', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('[data-testid="video-qc-review"]').currentTime > 0);
      await player.getByRole('button', { name: 'Pause', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('[data-testid="video-qc-review"]').paused);
      const box = await video.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1, 'the video stays inside the page');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no overflow at ${width}px`);
      assert.equal(await page.getByText(/JAWN/).count(), 0, 'no JAWN name on Tools');
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}

test('Partner Change Reporting videos play and posters, captions and transcripts load on Tools', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools`);
    const section = page.getByRole('region', { name: 'Community Partner Reporting System video walkthroughs' });
    const videos = section.locator('video.tool-video');
    assert.equal(await videos.count(), PARTNER_CHANGE_REPORTING_VIDEOS.length, 'every listed walkthrough is rendered');
    await section.locator('details').evaluateAll((details) => details.forEach((detail) => { detail.open = true; }));

    for (const { id, title } of PARTNER_CHANGE_REPORTING_VIDEOS) {
      const video = section.getByTestId(`video-pcr-${id}`);
      const figure = video.locator('xpath=ancestor::figure');
      const player = figure.locator('.able-player');
      const expectedBase = `/videos/partner-change-reporting/${id}`;
      await player.waitFor();
      const figureSnapshot = await figure.ariaSnapshot();
      assert.ok(figureSnapshot.includes(`figure "${title}"`), `${id} is identified by its descriptive figure title`);
      assert.equal(await player.getByRole('button', { name: 'Play', exact: true }).count(), 1,
        `${id} exposes a named play control`);
      assert.equal(await player.getByRole('slider', { name: 'video timeline' }).count(), 1,
        `${id} exposes a named seek control`);
      assert.equal(await player.getByRole('button', { name: 'Turn off descriptions', exact: true }).count(), 1,
        `${id} starts with its scene-description control enabled`);
      assert.equal(await player.getByRole('button', { name: 'Turn off descriptions', exact: true }).getAttribute('aria-pressed'), null,
        `${id} uses the action label without an inconsistent pressed state`);
      assert.equal(await video.getAttribute('aria-label'), title, `${id} keeps its accessible title`);
      assert.equal(new URL(await video.getAttribute('poster'), baseURL).pathname, `${expectedBase}.jpg`, `${id} uses its poster`);
      assert.equal(await video.isVisible(), true, `${id} video is visible with its poster`);
      const decodedPoster = await video.evaluate(async (element) => {
        const image = new Image();
        image.src = element.poster;
        await image.decode();
        return { src: image.src, width: image.naturalWidth, height: image.naturalHeight };
      });
      assert.equal(decodedPoster.src, new URL(`${expectedBase}.jpg`, baseURL).href, `${id} decodes the poster attached to its video`);
      assert.deepEqual(
        { width: decodedPoster.width, height: decodedPoster.height },
        { width: 2560, height: 1440 },
        `${id} poster decodes at the expected 2560×1440 landscape dimensions`,
      );
      assert.deepEqual(
        await video.evaluate((element) => ({ paused: element.paused, currentTime: element.currentTime })),
        { paused: true, currentTime: 0 },
        `${id} poster is verified before playback`,
      );

      const source = video.locator('source');
      const track = video.locator('track');
      assert.equal(new URL(await source.getAttribute('src'), baseURL).pathname, `${expectedBase}.mp4`, `${id} uses its MP4`);
      assert.equal(await source.getAttribute('type'), 'video/mp4');
      assert.equal(new URL(await track.getAttribute('src'), baseURL).pathname, `${expectedBase}.vtt`, `${id} uses its caption track`);
      assert.equal(await track.getAttribute('kind'), 'descriptions');
      assert.equal(await track.getAttribute('srclang'), 'en');
      assert.equal(await track.getAttribute('label'), 'Scene descriptions');

      const transcriptLink = section.getByRole('link', { name: `Read the scene descriptions: ${title}` });
      assert.equal(new URL(await transcriptLink.getAttribute('href'), baseURL).pathname, `${expectedBase}.txt`, `${id} links its transcript`);

      const descriptionsButton = player.getByRole('button', { name: 'Turn off descriptions', exact: true });
      await descriptionsButton.click();
      assert.equal(await player.getByRole('button', { name: 'Turn on descriptions', exact: true }).count(), 1,
        `${id} can turn scene descriptions off`);
      await player.getByRole('button', { name: 'Turn on descriptions', exact: true }).click();
      assert.equal(await player.getByRole('button', { name: 'Turn off descriptions', exact: true }).count(), 1,
        `${id} can turn scene descriptions back on`);

      for (const extension of ['mp4', 'jpg', 'vtt', 'txt']) {
        const response = await page.request.get(`${baseURL}${expectedBase}.${extension}`);
        assert.equal(response.status(), 200, `${id}.${extension} loads from Tools`);
        assert.doesNotMatch(response.headers()['content-type'] ?? '', /text\/html/u, `${id}.${extension} is not an HTML fallback`);
      }

      await video.evaluate((element) => {
        element.preload = 'metadata';
        element.load();
      });
      await page.waitForFunction((id) => {
        const media = document.querySelector(`[data-testid="video-pcr-${id}"]`);
        return media?.readyState >= 1;
      }, id, { timeout: 10_000 });
      const duration = await video.evaluate((element) => element.duration);
      assert.ok(Number.isFinite(duration) && duration > 0, `${id} has readable MP4 metadata`);

      await player.getByRole('button', { name: 'Play', exact: true }).click();
      await page.waitForFunction((id) => {
        const media = document.querySelector(`[data-testid="video-pcr-${id}"]`);
        return media && !media.paused && media.currentTime > 0;
      }, id, { timeout: 5_000 });
      await player.getByRole('button', { name: 'Pause', exact: true }).click();
      await page.waitForFunction((id) => document.querySelector(`[data-testid="video-pcr-${id}"]`)?.paused, id);
      const seekbar = player.getByRole('slider', { name: 'video timeline' });
      await seekbar.focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction((id) => document.querySelector(`[data-testid="video-pcr-${id}"]`)?.currentTime > 0, id);
      assert.ok(Number(await seekbar.getAttribute('aria-valuenow')) > 0, `${id} can seek with its keyboard-accessible timeline`);
      await video.evaluate((element) => { element.pause(); element.currentTime = 0; });

      try {
        await video.evaluate(async (element) => {
          element.muted = true;
          await new Promise((resolvePlayback, rejectPlayback) => {
            let settled = false;
            const timeout = setTimeout(() => {
              finish(new Error(`Playback did not advance beyond the opening frame (currentTime: ${element.currentTime})`));
            }, 10_000);
            const cleanup = () => {
              clearTimeout(timeout);
              element.removeEventListener('error', onError);
            };
            const finish = (error) => {
              if (settled) return;
              settled = true;
              cleanup();
              if (error) rejectPlayback(error);
              else resolvePlayback();
            };
            const onError = () => {
              const mediaError = element.error;
              finish(new Error(
                mediaError
                  ? `Media error ${mediaError.code}: ${mediaError.message || 'no additional details'}`
                  : 'The browser reported a media error',
              ));
            };
            const waitForAdvancedFrame = (_now, frame) => {
              if (frame.mediaTime > 0) finish();
              else element.requestVideoFrameCallback(waitForAdvancedFrame);
            };

            element.addEventListener('error', onError, { once: true });
            element.requestVideoFrameCallback(waitForAdvancedFrame);
            element.play().catch(finish);
          });
        });
      } catch (error) {
        throw new Error(`${id} failed to decode and advance during playback: ${error.message}`, { cause: error });
      } finally {
        await video.evaluate((element) => element.pause());
      }

      await track.evaluate((element) => { element.track.mode = 'hidden'; });
      await page.waitForFunction((id) => {
        const captionTrack = document.querySelector(`[data-testid="video-pcr-${id}"] track`);
        return captionTrack?.readyState >= 2;
      }, id, { timeout: 10_000 });
      assert.equal(await track.evaluate((element) => element.readyState), 2, `${id}.vtt loads without a WebVTT error`);
      const cues = await track.evaluate((element) => Array.from(element.track.cues ?? [], (cue) => ({
        startTime: cue.startTime,
        endTime: cue.endTime,
        text: cue.text,
      })));
      assert.ok(cues.length > 0, `${id}.vtt parses into WebVTT cues`);
      for (let index = 0; index < cues.length; index += 1) {
        const cue = cues[index];
        assert.ok(Number.isFinite(cue.startTime) && cue.startTime >= 0, `${id} cue ${index + 1} starts at a valid time`);
        assert.ok(Number.isFinite(cue.endTime) && cue.endTime > cue.startTime, `${id} cue ${index + 1} ends after it starts`);
        assert.ok(cue.endTime <= duration, `${id} cue ${index + 1} ends within the ${duration.toFixed(3)}-second video`);
        if (index > 0) assert.ok(cue.startTime >= cues[index - 1].startTime, `${id} cues stay in time order`);
      }

      const transcriptResponse = await page.request.get(`${baseURL}${expectedBase}.txt`);
      const transcriptParagraphs = (await transcriptResponse.text()).trim().split(/\r?\n\s*\r?\n/u).slice(1);
      assert.deepEqual(
        cues.map(({ text }) => text),
        transcriptParagraphs.map((paragraph) => paragraph.trim()),
        `${id} caption cues match the linked transcript`,
      );

      for (const [index, cue] of cues.entries()) {
        const playbackTime = (cue.startTime + cue.endTime) / 2;
        try {
          await video.evaluate((element, time) => new Promise((resolveSeek, rejectSeek) => {
            const timeout = setTimeout(() => {
              cleanup();
              rejectSeek(new Error(`Seeking to ${time.toFixed(3)} seconds timed out`));
            }, 5_000);
            const cleanup = () => {
              clearTimeout(timeout);
              element.removeEventListener('seeked', onSeeked);
              element.removeEventListener('error', onError);
            };
            const onSeeked = () => {
              cleanup();
              resolveSeek();
            };
            const onError = () => {
              cleanup();
              rejectSeek(new Error('The video reported a media error while seeking'));
            };

            element.addEventListener('seeked', onSeeked, { once: true });
            element.addEventListener('error', onError, { once: true });
            element.currentTime = time;
          }), playbackTime);
          await video.evaluate((element) => element.play());
          await page.waitForFunction(({ id, cue, playbackTime }) => {
            const element = document.querySelector(`[data-testid="video-pcr-${id}"]`);
            const active = Array.from(element?.textTracks[0]?.activeCues ?? []).some((activeCue) => (
              activeCue.startTime === cue.startTime
              && activeCue.endTime === cue.endTime
              && activeCue.text === cue.text
            ));
            return element
              && !element.paused
              && element.currentTime > playbackTime
              && element.currentTime < cue.endTime
              && active;
          }, { id, cue, playbackTime }, { timeout: 5_000 });
        } catch (error) {
          throw new Error(
            `${id} cue ${index + 1} did not become active during playback at ${playbackTime.toFixed(3)} seconds`,
            { cause: error },
          );
        } finally {
          await video.evaluate((element) => element.pause());
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('every Partner Change Reporting video and poster fits phone and tablet screens', async () => {
  const viewports = [
    { label: 'small phone', width: 320, height: 568 },
    { label: 'phone portrait', width: 390, height: 844 },
    { label: 'small phone landscape', width: 667, height: 375 },
    { label: 'phone landscape', width: 844, height: 390 },
    { label: 'tablet portrait', width: 768, height: 1024 },
    { label: 'tablet landscape', width: 1024, height: 768 },
  ];
  const page = await browser.newPage({ viewport: viewports[0], reducedMotion: 'reduce' });
  try {
    await page.goto(`${baseURL}/tools`);
    const section = page.getByRole('region', { name: 'Community Partner Reporting System video walkthroughs' });
    const videos = section.locator('video.tool-video');
    assert.equal(await videos.count(), PARTNER_CHANGE_REPORTING_VIDEOS.length, 'every listed walkthrough is rendered');
    await section.locator('details').evaluateAll((details) => details.forEach((detail) => { detail.open = true; }));

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const { id, title } of PARTNER_CHANGE_REPORTING_VIDEOS) {
        const video = section.getByTestId(`video-pcr-${id}`);
        await video.scrollIntoViewIfNeeded();

        assert.equal(await video.isVisible(), true, `${id} is visible at ${viewport.label} size`);
        assert.equal(await video.getAttribute('playsinline'), '', `${id} can play inline at ${viewport.label} size`);
        assert.equal(await video.getAttribute('aria-label'), title, `${id} keeps its accessible title`);
        const player = video.locator('xpath=ancestor::figure').locator('.able-player');
        assert.equal(await player.getByRole('button', { name: 'Play', exact: true }).count(), 1,
          `${id} keeps a named play control at ${viewport.label} size`);
        assert.equal(await player.getByRole('slider', { name: 'video timeline' }).count(), 1,
          `${id} keeps a named seek control at ${viewport.label} size`);

        const bounds = await video.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            pageWidth: document.documentElement.scrollWidth,
            paused: element.paused,
            currentTime: element.currentTime,
          };
        });
        assert.ok(bounds.width >= 280, `${id} remains large enough to use at ${viewport.label} size`);
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= bounds.viewportWidth + 1,
          `${id} and its controls stay within the horizontal viewport at ${viewport.label} size`);
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= bounds.viewportHeight + 1,
          `${id} and its controls fit vertically after scrolling at ${viewport.label} size: `
          + `${JSON.stringify({ y: bounds.y, height: bounds.height, viewportHeight: bounds.viewportHeight })}`);
        assert.ok(bounds.pageWidth <= bounds.viewportWidth + 1, `the page does not scroll sideways at ${viewport.label} size`);
        assert.deepEqual(
          { paused: bounds.paused, currentTime: bounds.currentTime },
          { paused: true, currentTime: 0 },
          `${id} remains at its poster before playback at ${viewport.label} size`,
        );

        const screenshot = await video.screenshot();
        const visiblePosterColors = await page.evaluate(async (dataUrl) => {
          const image = new Image();
          image.src = dataUrl;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d', { willReadFrequently: true });
          context.drawImage(image, 0, 0);
          const { data, width, height } = context.getImageData(
            0,
            0,
            canvas.width,
            Math.floor(canvas.height * 0.65),
          );
          const colors = new Set();
          const stepX = Math.max(1, Math.floor(width / 24));
          const stepY = Math.max(1, Math.floor(height / 18));
          for (let y = stepY; y < height; y += stepY) {
            for (let x = stepX; x < width; x += stepX) {
              const offset = (y * width + x) * 4;
              colors.add(`${data[offset]},${data[offset + 1]},${data[offset + 2]}`);
            }
          }
          return colors.size;
        }, `data:image/png;base64,${screenshot.toString('base64')}`);
        assert.ok(visiblePosterColors > 20,
          `${id} poster is visibly painted above the controls at ${viewport.label} size`);
      }
    }
  } finally {
    await page.close();
  }
});

test('every Partner Change Reporting video keeps playing and usable through phone and tablet rotation', async () => {
  const orientations = [
    { label: 'phone portrait', width: 390, height: 844 },
    { label: 'phone landscape', width: 844, height: 390 },
    { label: 'tablet portrait', width: 768, height: 1024 },
    { label: 'tablet landscape', width: 1024, height: 768 },
  ];
  const page = await browser.newPage({ viewport: orientations[0], reducedMotion: 'reduce' });
  try {
    await page.goto(`${baseURL}/tools`);
    const section = page.getByRole('region', { name: 'Community Partner Reporting System video walkthroughs' });
    await section.locator('details').evaluateAll((details) => details.forEach((detail) => { detail.open = true; }));

    for (const { id, title } of PARTNER_CHANGE_REPORTING_VIDEOS) {
      const video = section.getByTestId(`video-pcr-${id}`);
      await video.evaluate((element) => {
        element.preload = 'metadata';
        element.load();
      });
      await page.waitForFunction((id) => {
        return document.querySelector(`[data-testid="video-pcr-${id}"]`)?.readyState >= 1;
      }, id, { timeout: 10_000 });
      await video.scrollIntoViewIfNeeded();
      await video.evaluate(async (element) => {
        element.muted = true;
        await element.play();
      });
      await page.waitForFunction((id) => {
        const element = document.querySelector(`[data-testid="video-pcr-${id}"]`);
        return element && !element.paused && element.currentTime > 0;
      }, id, { timeout: 10_000 });

      for (const orientation of orientations) {
        await page.setViewportSize({ width: orientation.width, height: orientation.height });
        await video.scrollIntoViewIfNeeded();

        const bounds = await video.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            pageWidth: document.documentElement.scrollWidth,
            paused: element.paused,
            currentTime: element.currentTime,
          };
        });
        assert.ok(bounds.width >= 280, `${id} remains large enough to use at ${orientation.label}`);
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= bounds.viewportWidth + 1,
          `${id} stays within the horizontal screen at ${orientation.label}`);
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= bounds.viewportHeight + 1,
          `${id} and its controls fit onscreen at ${orientation.label}: ${JSON.stringify(bounds)}`);
        assert.ok(bounds.pageWidth <= bounds.viewportWidth + 1, `the page does not scroll sideways at ${orientation.label}`);
        const player = video.locator('xpath=ancestor::figure').locator('.able-player');
        assert.equal(await player.getByRole('button', { name: bounds.paused ? 'Play' : 'Pause', exact: true }).count(), 1,
          `${id} keeps an accessible playback control after rotating to ${orientation.label}`);
        assert.equal(bounds.paused, false, `${id} keeps playing after rotating to ${orientation.label}`);
        await page.waitForFunction(({ id, currentTime }) => {
          const element = document.querySelector(`[data-testid="video-pcr-${id}"]`);
          return element && !element.paused && element.currentTime > currentTime;
        }, { id, currentTime: bounds.currentTime }, { timeout: 5_000 });

        if (orientation.label === 'phone landscape') {
          await player.getByRole('button', { name: 'Pause', exact: true }).focus();
          await page.keyboard.press('Space');
          await page.waitForFunction((id) => document.querySelector(`[data-testid="video-pcr-${id}"]`)?.paused, id);
          await player.getByRole('button', { name: 'Play', exact: true }).focus();
          await page.keyboard.press('Space');
          await page.waitForFunction((id) => {
            const element = document.querySelector(`[data-testid="video-pcr-${id}"]`);
            return element && !element.paused;
          }, id);
          assert.equal(await video.getAttribute('aria-label'), title, `${id} retains its accessible name after rotation`);
        }
      }
      await video.evaluate((element) => element.pause());
    }
  } finally {
    await page.close();
  }
});

for (const width of [390, 1280]) {
  test(`each tool that runs in the browser shows its walkthrough on its Tools row at ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(`${baseURL}/tools`);
      for (const [rowId, file, name] of [
        ['tool-screening', 'tax-credits-and-benefits-screening', 'Tax Help and Benefits in One Visit'],
        ['tool-immigration-status', 'benefits-by-immigration-status', 'Benefits by Immigration Status'],
        ['tool-form-checker', 'medical-exemption-form-checker', 'Medical Exemption Form Checker'],
        ['tool-plain-language-glossary', 'plain-language-public-benefits-glossary', 'Plain Language Benefits Glossary'],
        ['tool-policy-navigator', 'tax-and-benefits-policy-navigator', 'Tax and Benefits Policy Navigator'],
      ]) {
        const row = page.locator('.tools-item', { has: page.locator(`#${rowId}`) });
        const video = row.getByTestId(`video-row-${file}`);
        const figure = video.locator('xpath=ancestor::figure');
        const player = figure.locator('.able-player');
        await video.scrollIntoViewIfNeeded();
        await player.waitFor();
        assert.equal(await video.isVisible(), true, `${file} shows on its row without opening anything`);
        assert.equal(await video.getAttribute('aria-label'), `Walkthrough of ${name}`, `${file} keeps its descriptive title`);
        assert.ok((await figure.ariaSnapshot()).includes(`figure "Walkthrough of ${name}"`), `${file} figure is labeled by its title`);
        assert.equal(await player.getByRole('button', { name: 'Play', exact: true }).count(), 1, `${file} exposes a named play control`);
        assert.equal(await player.getByRole('slider', { name: 'video timeline' }).count(), 1, `${file} exposes a named seek control`);
        assert.equal(await player.getByRole('button', { name: 'Turn off descriptions', exact: true }).count(), 1, `${file} enables scene descriptions`);
        assert.equal(await video.getAttribute('preload'), 'none', `${file} loads only when played`);
        for (const asset of [await video.getAttribute('poster'), await video.locator('source').getAttribute('src'), await video.locator('track').getAttribute('src')]) {
          const response = await page.request.get(`${baseURL}${asset}`);
          assert.ok(response.ok(), `${asset} is served`);
          assert.doesNotMatch(response.headers()['content-type'] ?? '', /text\/html/u, `${asset} is the file, not the app page`);
        }
        assert.match(await row.locator('figcaption').innerText(), /no sound\./u);
        const box = await video.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1, `${file} stays inside the page`);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no overflow at ${width}px`);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}

test('every individual tool page uses the shared accessible video player with descriptive labels and controls', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    for (const [route, file, name] of [
      ['/tools/tax-credits-and-benefits-screening', 'tax-credits-and-benefits-screening', 'Tax Help and Benefits in One Visit'],
      ['/tools/benefits-by-immigration-status', 'benefits-by-immigration-status', 'Benefits by Immigration Status'],
      ['/tools/medical-exemption-form-checker', 'medical-exemption-form-checker', 'Medical Exemption Form Checker'],
      ['/tools/plain-language-public-benefits-glossary', 'plain-language-public-benefits-glossary', 'Plain Language Benefits Glossary'],
    ]) {
      await page.goto(`${baseURL}${route}`);
      await page.locator('#tool-about-title').click();
      const video = page.getByTestId(`video-${file}`);
      const figure = video.locator('xpath=ancestor::figure');
      const player = figure.locator('.able-player');
      await video.scrollIntoViewIfNeeded();
      await player.waitFor();
      assert.equal(await video.getAttribute('aria-label'), `Walkthrough of ${name}`, `${route} keeps its descriptive title`);
      assert.ok((await figure.ariaSnapshot()).includes(`figure "Walkthrough of ${name}"`), `${route} figure is labeled by its title`);
      assert.equal(await player.getByRole('button', { name: 'Play', exact: true }).count(), 1, `${route} exposes a named play control`);
      assert.equal(await player.getByRole('slider', { name: 'video timeline' }).count(), 1, `${route} exposes a named seek control`);
      assert.equal(await player.getByRole('button', { name: 'Turn off descriptions', exact: true }).count(), 1, `${route} enables scene descriptions`);
      assert.equal(await figure.getByRole('link', { name: `Read the scene descriptions: ${name}` }).count(), 1, `${route} names its transcript link`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

for (const [label, width, height] of [['phone', 390, 844], ['desktop', 1280, 900]]) {
  test(`Benefits by Immigration Status answers by status and by program at ${label} width`, async () => {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const title = page.locator('#status-step-title');
    const focusIsOn = (selector) => page.waitForFunction((target) => document.activeElement === document.querySelector(target), selector, { timeout: 3000 });
    const inView = (testId) => page.waitForFunction((id) => {
      const top = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().top;
      return top >= 0 && top < window.innerHeight;
    }, testId, { timeout: 3000 });
    try {
      await page.goto(`${baseURL}/tools/benefits-by-immigration-status`);
      // The start screen reads like the other tools': its title, one primary action, a second way in, and nothing sent.
      await title.filter({ hasText: 'Benefits by Immigration Status' }).waitFor();
      assert.match(await page.locator('.status-start').innerText(), /Nothing you type is sent\./);
      await page.getByTestId('button-start').click();
      await title.filter({ hasText: 'What papers does the person have?' }).waitFor();
      await focusIsOn('#status-step-title');
      assert.match(page.url(), /\?step=document$/, 'the papers question has its own address');

      // Continue with nothing picked shows the error summary.
      await page.getByTestId('button-continue').click();
      await page.getByTestId('error-summary').filter({ hasText: 'Select the papers the person has' }).waitFor();
      await focusIsOn('[data-testid="error-summary"]');

      // A work permit: the empty lookup shows the error summary, A05 opens the asylee answer, and browser Back returns.
      await page.getByTestId('radio-document-i766').check();
      await page.getByTestId('button-continue').click();
      await title.filter({ hasText: 'What code is under Category on the work permit?' }).waitFor();
      await focusIsOn('#status-step-title');
      await page.getByTestId('img-sample-documents').evaluate((image) => image.decode());
      assert.ok(await page.getByTestId('img-sample-documents').evaluate((image) => image.complete && image.naturalWidth > 0), 'the USCIS samples load');
      assert.ok(await page.locator(`a[href^="https://www.uscis.gov/i-9-central/"]`).count() > 0, 'the picture credits the M-274 handbook');
      await page.getByTestId('button-code-lookup').click();
      await page.getByTestId('text-code-result').filter({ hasText: 'Enter the code from the work permit' }).waitFor();
      await focusIsOn('[data-testid="error-summary"]');
      assert.equal(await page.getByTestId('input-code').getAttribute('aria-invalid'), 'true');
      assert.match(await page.title(), /^Error: /, 'the tab title says there is an error');
      await page.getByTestId('input-code').fill('a5');
      await page.getByTestId('button-code-lookup').click();
      await page.getByTestId('text-detail-title').filter({ hasText: 'Asylee, no green card yet' }).waitFor();
      await focusIsOn('#status-step-title');
      assert.equal(await page.getByTestId('text-code-entered').innerText(), 'A5');
      assert.match(await page.getByTestId('text-lead').innerText(), /^14 of 18\s+federal programs they can get now$/, 'asylees can get 14 of 18 programs now');
      assert.match(page.url(), /\?step=answers$/, 'the address shows the step, not the code or the status');
      // The rule and its sources wait behind "Why?", one click away.
      const snapRow = page.getByTestId('row-program-snap');
      assert.equal(await snapRow.locator('.status-tip-panel').isVisible(), false, 'the rule starts closed');
      await snapRow.getByRole('button', { name: 'Why? for SNAP' }).click();
      assert.equal(await snapRow.getByRole('button').getAttribute('aria-expanded'), 'true');
      assert.ok(await snapRow.locator('.status-tip-panel').getByRole('link', { name: 'P.L. 119-21, sec. 10108' }).isVisible(), 'the SNAP rule links the law');
      // Where they live: California pays for an asylee's Medi-Cal, so the count and the Medicaid row change and quote DHCS.
      const medicaidRow = page.getByTestId('row-program-mcd');
      assert.match(await medicaidRow.getByTestId('text-answer').innerText(), /Some people or some places$/);
      await page.getByTestId('select-place').selectOption('ca');
      await page.getByTestId('text-lead').filter({ hasText: 'programs they can get now in California' }).waitFor();
      assert.match(await page.getByTestId('text-lead').innerText(), /^15 of 18\s+programs they can get now in California$/, 'Medi-Cal adds one program in California');
      assert.match(await medicaidRow.getByTestId('text-answer').innerText(), /Yes, paid by California until June 30, 2027$/);
      assert.equal(await medicaidRow.getByTestId('text-place-mark').innerText(), 'Changes in California');
      assert.equal(await snapRow.getByTestId('text-place-mark').count(), 0, 'SNAP stays federal for an asylee in California');
      await medicaidRow.getByRole('button', { name: 'Why? for Medicaid and CHIP' }).click();
      const medicaidTip = medicaidRow.locator('.status-tip-panel');
      assert.ok(await medicaidTip.locator('a[href^="https://www.dhcs.ca.gov/"]').first().isVisible(), 'the tip links the DHCS notice');
      assert.match(await medicaidTip.innerText(), /"If you are affected, you will get state-funded full-scope Medi-Cal until June 30, 2027\."/, 'the tip quotes DHCS');
      // Dec 19, 2026: each source shows the day it was last checked, here the day the DHCS page was read again.
      assert.match(await medicaidTip.innerText(), /DHCS: Medi-Cal changes \(last checked December 19, 2026\)/);
      await page.getByTestId('select-place').selectOption('');
      await page.getByTestId('text-lead').filter({ hasText: 'federal programs they can get now' }).waitFor();
      assert.match(await page.getByTestId('text-lead').innerText(), /^14 of 18\s+federal programs they can get now$/, 'federal rules only puts the count back');
      await page.goBack();
      await title.filter({ hasText: 'What code is under Category on the work permit?' }).waitFor();

      // C11 fits two statuses, so the tool asks which.
      await page.getByTestId('input-code').fill('c(11)');
      await page.getByTestId('input-code').press('Enter');
      await page.getByTestId('text-code-choices').filter({ hasText: 'Their other papers will show which' }).waitFor();
      await page.getByTestId('button-continue').click();
      await page.getByTestId('error-summary').filter({ hasText: 'Select the status the person has' }).waitFor();
      await page.getByTestId('radio-code-choice-hp').check();
      await page.getByTestId('button-continue').click();
      await page.getByTestId('text-detail-title').filter({ hasText: 'Afghan or Ukrainian humanitarian parolee' }).waitFor();

      // A green card code the page does not list still reads as a green card holder: the tool asks which kind.
      await page.getByTestId('button-another-card').click();
      await title.filter({ hasText: 'What papers does the person have?' }).waitFor();
      await page.getByTestId('radio-document-i551').check();
      await page.getByTestId('button-continue').click();
      await page.getByTestId('input-code').fill('ZZ9');
      await page.getByTestId('button-code-lookup').click();
      await title.filter({ hasText: 'Which kind of green card holder is the person?' }).waitFor();
      assert.match(await page.getByTestId('text-code-choices').innerText(), /ZZ9 is not on this page's list/);
      await page.getByTestId('radio-code-choice-lpr').check();
      await page.getByTestId('button-continue').click();
      await page.getByTestId('text-detail-title').filter({ hasText: 'Green card holder (family, job or lottery)' }).waitFor();

      // An I-94 class no status uses, and a student visa that must not read as a green card.
      await page.getByTestId('button-another-card').click();
      await title.filter({ hasText: 'What papers does the person have?' }).waitFor();
      await page.getByTestId('radio-document-i94').check();
      await page.getByTestId('button-continue').click();
      await page.getByTestId('input-code').fill('ZZ9');
      await page.getByTestId('button-code-lookup').click();
      await page.getByTestId('text-code-result').filter({ hasText: 'No status on this page uses the code "ZZ9"' }).waitFor();
      await page.getByTestId('input-code').fill('F1');
      await page.getByTestId('button-code-lookup').click();
      await page.getByTestId('text-detail-title').filter({ hasText: 'Visa holder, such as H-1B or F-1' }).waitFor();

      // The full table opens a status's answer.
      await page.getByRole('navigation', { name: 'Benefits by Immigration Status' }).getByRole('link', { name: 'Every status and program' }).click();
      await title.filter({ hasText: 'Every status and program' }).waitFor();
      await page.getByTestId('button-status-tps').click();
      await page.getByTestId('text-detail-title').filter({ hasText: 'Temporary Protected Status' }).waitFor();
      await inView('text-detail-title');
      assert.match(await page.getByTestId('row-program-snap').getByTestId('text-answer').innerText(), /\sNo$/, 'SNAP reads No for TPS');

      // The answer prints alone, with every rule and source opened.
      await page.emulateMedia({ media: 'print' });
      assert.equal(await page.getByTestId('panel-detail').isVisible(), true, 'the answer prints');
      assert.equal(await page.locator('.status-grid-wrap').isVisible(), false, 'the full table does not print with an answer');
      assert.equal(await page.getByTestId('button-print-sheet').isVisible(), false);
      assert.ok(await page.getByTestId('row-program-snap').getByRole('link', { name: 'P.L. 119-21, sec. 10108' }).isVisible(), 'the printed answer shows the SNAP law');
      await page.emulateMedia({ media: 'screen' });

      // No card: pick a program from the list.
      await page.getByTestId('button-another-card').click();
      await page.getByTestId('radio-document-none').check();
      await page.getByTestId('button-continue').click();
      await title.filter({ hasText: 'Which immigration status does the person have?' }).waitFor();
      await page.getByTestId('link-by-program').click();
      await page.getByTestId('button-show-program').click();
      await page.getByTestId('error-summary').filter({ hasText: 'Select a program' }).waitFor();
      await page.getByTestId('select-program').selectOption('l8');
      await page.getByTestId('button-show-program').click();
      await page.getByTestId('text-detail-title').filter({ hasText: 'Tax credit refunds (proposed rule)' }).waitFor();
      assert.ok(await page.getByTestId('panel-detail').locator('a[href^="https://www.federalregister.gov/"]').count() > 0, 'the tax credit refunds row links the proposed rule');
      await page.getByTestId('button-rule').click();
      assert.ok(await page.getByTestId('panel-detail').locator('a[href^="https://www.federalregister.gov/"]').first().isVisible(), 'the rule opens with its source');
      if (width > 640) {
        await page.goto(`${baseURL}/tools/benefits-by-immigration-status?step=table`);
        await page.getByTestId('button-program-mcr').click();
        await page.getByTestId('text-detail-title').filter({ hasText: 'Medicare' }).waitFor();
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `the status crosswalk overflows at ${width}px`);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}

// The mandatory consent statements of Rev. Proc. 2013-14, word for word, as the consents screen must show them.
const CONSENT_STATEMENTS = [
  'Federal law requires this consent form be provided to you. Unless authorized by law, we cannot use your tax return information for purposes other than the preparation and filing of your tax return without your consent.',
  'You are not required to complete this form to engage our tax return preparation services. If we obtain your signature on this form by conditioning our tax return preparation services on your consent, your consent will not be valid. Your consent is valid for the amount of time that you specify. If you do not specify the duration of your consent, your consent is valid for one year from the date of signature.',
  'Federal law requires this consent form be provided to you. Unless authorized by law, we cannot disclose your tax return information to third parties for purposes other than the preparation and filing of your tax return without your consent. If you consent to the disclosure of your tax return information, Federal law may not protect your tax return information from further use or distribution.',
  'You are not required to complete this form to engage our tax return preparation services. If we obtain your signature on this form by conditioning our tax return preparation services on your consent, your consent will not be valid. If you agree to the disclosure of your tax return information, your consent is valid for the amount of time that you specify. If you do not specify the duration of your consent, your consent is valid for one year from the date of signature.',
  'If you believe your tax return information has been disclosed or used improperly in a manner unauthorized by law or without your permission, you may contact the Treasury Inspector General for Tax Administration (TIGTA) by telephone at 1-800-366-4484, or by email at complaints@tigta.treas.gov.',
];

test('one tax-site visit connects tax results with optional benefit checks at phone width', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  const requests = [];
  page.on('request', (request) => requests.push({ method: request.method(), url: request.url() }));
  page.on('pageerror', (error) => errors.push(error.message));
  const heading = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  const changeAnswer = async (name) => {
    await page.getByRole('link', { name: `Change ${name}`, exact: true }).click();
  };
  const seeResults = async () => {
    await page.getByRole('button', { name: 'See the results' }).click();
  };
  const next = async () => {
    await page.getByRole('button', { name: 'Continue' }).click();
  };
  // Each explanation sits closed beside the thing it explains; this opens one.
  const openTip = async (testId) => {
    await page.getByTestId(testId).locator(':scope > summary').click();
  };
  const row = (testId) => page.getByTestId(testId).innerText();
  // A rule's entry in a closed "Rule details" list: its id and the day its version took effect, for a reviewer.
  const ruleDetail = (testId, id) => page.getByTestId(testId).locator('li', { has: page.locator('code', { hasText: new RegExp(`^${id.replaceAll('.', '\\.')}$`) }) }).first().textContent();
  // Adds a child under 17 with a Social Security number valid for work, who lives in the home all year.
  const addChild = async (age) => {
    await page.getByTestId('button-add-person').click();
    const index = (await page.getByLabel('Relationship to the taxpayer').count()) - 1;
    // Focus moves to the new row's first question.
    assert.equal(await page.evaluate(() => document.activeElement?.id), await page.getByLabel('Relationship to the taxpayer').nth(index).getAttribute('id'));
    await page.getByLabel('Relationship to the taxpayer').nth(index).selectOption('child');
    await page.getByLabel('Age', { exact: true }).nth(index).fill(age);
    await page.getByLabel('Their identification number').nth(index).selectOption('ssn_work');
  };
  try {
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByRole('heading', { level: 1, name: 'Tax Help and Benefits in One Visit' }).waitFor();
    assert.match(await page.locator('.screener-start').innerText(), /cross-enrollment[\s\S]*consent to use[\s\S]*consent to disclose[\s\S]*does not affect tax preparation/);
    // The sample family without its consents: the return shows, and no benefits check runs.
    await page.getByTestId('button-sample-unsigned').click();
    await page.getByTestId('text-screen-refund').filter({ hasText: '$10,271' }).waitFor();
    assert.match(await heading(), /They could get back about\s*\$10,271/, 'focus moves to the result');
    assert.match(page.url(), /\?step=results$/);
    assert.match(await row('row-eitc'), /Earned Income Tax Credit\s*\$7,316/);
    // The State credit is part of the return, so it shows with no consent: Pennsylvania's is 10 percent of the federal credit.
    await page.getByTestId('row-state-eitc').filter({ hasText: '$732' }).waitFor();
    assert.match(await row('row-state-eitc'), /^Pennsylvania earned income credit\s*\$732$/);
    // Nothing explanatory is open until the visitor asks for it.
    assert.equal(await page.locator('.screener-results details[open]').count(), 0, 'every tip starts closed');
    // One note names every check that did not run, with one way back to the consents, and no check heading repeats it.
    assert.match(await row('text-not-checked'), /^Not checked: the taxpayer did not consent to these uses\./);
    for (const testId of ['text-snap-not-checked', 'text-coverage-not-checked', 'text-wic-not-checked', 'text-liheap-not-checked', 'text-schoolMeals-not-checked', 'text-summerEbt-not-checked', 'text-tanf-not-checked']) {
      await page.getByTestId(testId).waitFor();
    }
    assert.equal(await page.getByTestId('benefits-checks').getByRole('button', { name: 'Change the consents' }).count(), 1, 'one way back to the consents');
    assert.equal(await page.getByTestId('benefits-checks').locator('h3').count(), 0, 'no heading for a check that did not run');
    assert.equal(await page.getByTestId('text-snap-estimate').count(), 0, 'no SNAP figure without a consent to use');
    assert.equal(await row('text-no-referral'), 'No referral: the taxpayer did not consent to disclosure.');
    // The cross-enrollment summary sits under the refund and explains why no benefit checks ran.
    assert.equal(await row('text-cross-enrollment-lead'), 'No benefits checks ran because the taxpayer did not consent to the site using return information for them. The tax return still goes ahead.');
    assert.equal(await page.getByTestId('table-cross-enrollment').locator('tbody tr').count(), 7);
    // With no consent, the year counts the return alone: $10,271 federal plus $732 from Pennsylvania.
    await page.getByTestId('year-total').waitFor();
    assert.equal(await row('text-year-total'), '$11,003');
    assert.equal(await page.getByTestId('year-row-snap').count(), 0, 'no SNAP is counted without a consent to use');
    assert.match(await row('text-year-no-consent'), /did not consent to the benefits checks/);
    assert.equal(await row('text-family-plan-empty'), 'No benefits check found a program to follow up. The return goes ahead at this site.');
    assert.equal(await page.getByTestId('checked-snap').count(), 0, 'the SNAP double-check shows only when SNAP ran');

    // The sample family with both consents signed, which the visitor chooses on the start screen.
    await page.getByRole('button', { name: 'Start again' }).click();
    // The start screen's line about the sample matches what its results show below: $10,271, $539 and 6 programs.
    assert.match(await row('text-sample-outcome'), /about \$10,271 back[\s\S]*about \$539 a month in SNAP, and 5 more programs/);
    await page.getByTestId('button-sample-signed').click();
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$539' }).waitFor();
    // Every program from the one visit, side by side, with where SNAP opens school meals, Summer EBT and WIC.
    await page.getByTestId('cross-enrollment').waitFor();
    assert.equal(await row('text-cross-enrollment-lead'), 'The intake checked 7 of 7 benefits programs: the family may qualify for 6.');
    // The year after the visit: the $10,271 refund, Pennsylvania's $732 and $539 of SNAP for 12 months ($6,468).
    // Pennsylvania's rule works its credit to the cent ($731.60); the page shows every dollar figure whole.
    assert.match(await row('year-row-state'), /^Pennsylvania earned income credit\s*\$732$/);
    assert.equal(await row('text-year-total'), '$17,471');
    assert.match(await row('year-row-snap'), /SNAP, \$539 a month for 12 months\s*\$6,468/);
    assert.match(await row('text-year-others'), /Medicaid and CHIP health coverage \(all 3 people\)[\s\S]*WIC nutrition help \(Maya, age 4\)/);
    // The family's plan names each program to follow up, what to bring and where no application is needed.
    assert.match(await row('plan-snap'), /^SNAP food benefits\. Referral ready[\s\S]*Bring: Photo ID[\s\S]*7 CFR 273\.2\(f\)\(1\)/);
    assert.match(await row('plan-schoolMeals'), /No application once the family gets SNAP[\s\S]*Nothing to bring for that\.$/);
    assert.match(await row('plan-liheap'), /asks the agency what to bring\.$/);
    assert.equal(await page.getByTestId('plan-tanf').count(), 0, 'a program not likely is not in the plan');
    await page.getByTestId('button-print-plan').waitFor();
    // How the results were checked: both cross-checks agree, the consent rule, and nothing sent.
    assert.match(await row('checked-tax'), /both give the same amount/);
    assert.match(await row('checked-snap'), /both give the same amount/);
    assert.match(await row('checked-consent'), /26 CFR 301\.7216-3/);
    assert.match(await row('program-snap'), /SNAP food benefits\s*May qualify: about \$539 a month/);
    assert.match(await row('program-schoolMeals'), /No application once the family gets SNAP: the school district certifies from SNAP records\./);
    assert.match(await page.getByTestId('list-cross-enrollment-links').innerText(), /42 U\.S\.C\. 1758\(b\)\(4\)/);
    assert.ok(
      await page.evaluate(() => document.querySelector('[data-testid="cross-enrollment"]').compareDocumentPosition(document.querySelector('[data-testid="benefits-checks"]')) & Node.DOCUMENT_POSITION_FOLLOWING),
      'the summary comes before the checks it sums up',
    );
    assert.match(await row('basis-snap'), /^Rests on the consent to use, signed [A-Z][a-z]+ \d{1,2}, \d{4}, for SNAP screening\.$/);
    await page.getByTestId('medicaid-and-chip').waitFor();
    assert.match(await page.getByTestId('medicaid-and-chip').innerText(), /The taxpayer, age 34: Medicaid likely/, 'the rules\' "filer" reads as the taxpayer');
    // WIC: only the 4-year-old is someone WIC serves, and $1,850 a month is under the $4,212 limit for 3. The sample names the children.
    await page.getByTestId('wic').waitFor();
    assert.match(await row('wic-person-0'), /^Maya, age 4, a child under 5: WIC likely\./);
    assert.match(await row('program-wic'), /May qualify: Maya, age 4/);
    assert.match(await row('basis-wic'), /for WIC screening\.$/);
    await openTip('tip-wic');
    assert.match(await ruleDetail('tip-wic', 'wic.monthly-income-eligibility-guideline-for-family-size'), /version in force from July 1, 2026\.$/);
    assert.equal(await page.getByTestId('tip-wic').getByText(/^Rule wic\./).count(), 0, 'no rule id shows outside the rule details');
    assert.ok(await page.getByTestId('tip-wic').locator('a[href^="https://www.govinfo.gov/"]').count() > 0, 'the WIC limit links to the Federal Register');
    // LIHEAP: $22,200 is under 110 percent of the $27,320 poverty guideline for 3.
    await page.getByTestId('liheap').waitFor();
    assert.equal(await row('text-liheap-answer'), 'Within the federal LIHEAP income limit.');
    await openTip('tip-liheap');
    assert.match(await ruleDetail('tip-liheap', 'liheap.sixty-percent-of-state-median-income-for-household'), /version in force from October 1, 2026\.$/);
    await page.getByTestId('tip-liheap').getByText('$65,359').waitFor();
    // School meals: the 7-year-old's school serves meals, and the SNAP check found the family likely, so free meals by direct certification.
    await page.getByTestId('school-meals').waitFor();
    assert.match(await row('school-meals-person-1'), /^Leo, age 7: Free meals\. The family may get SNAP[\s\S]*certifies the child for free meals from SNAP records/);
    await openTip('tip-school-meals');
    assert.match(await ruleDetail('tip-school-meals', 'free-and-reduced-price-meals.eligibility'), /version in force from July 1, 2026\.$/);
    // Summer EBT: the 7-year-old may be eligible for summer 2027; Pennsylvania's agency decides whether it takes part.
    await page.getByTestId('summer-ebt').waitFor();
    assert.match(await row('summer-ebt-person-1'), /^Leo, age 7: May be eligible\./);
    assert.match(await row('text-summer-ebt-takes-part'), /^Pennsylvania's agency decides whether it takes part in Summer EBT for summer 2027/);
    assert.match(await row('text-summer-ebt-amount'), /In summer 2026[\s\S]*\$120 for the summer/);
    // TANF: $1,850 a month is over Philadelphia County's limits for a family of 3.
    await page.getByTestId('tanf').waitFor();
    assert.equal(await row('text-tanf-answer'), 'Not likely.');
    await openTip('tip-tanf');
    assert.match(await ruleDetail('tip-tanf', 'tanf.screen.maximum-grant'), /version in force from January 1, 2026\.$/);
    assert.match(await page.getByTestId('referral').innerText(), /Rests on the consent to disclose[\s\S]*the Pennsylvania agency that runs SNAP, Medicaid and TANF[\s\S]*County\s*Philadelphia[\s\S]*Rent or mortgage a month\s*\$1,000/);
    assert.equal(await row('text-referral-not-sent'), 'This website does not send the referral. The taxpayer, or the tax site under the signed consent, gives it to the Pennsylvania agency that runs SNAP, Medicaid and TANF.');
    assert.match(await page.getByTestId('referral').innerText(), /Taxpayer name\s*Jordan Rivera/);
    assert.deepEqual(requests.filter((request) => request.method !== 'GET'), [], 'the tool makes no data-submission requests');
    assert.ok(requests.every(({ url }) => !url.includes('22200')), 'the sample wages do not appear in request URLs');
    await openTip('tip-refund');
    await page.getByRole('button', { name: /\$30,000/ }).click();
    await page.getByTestId('row-eitc').filter({ hasText: '$6,024' }).waitFor();
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$305' }).waitFor();
    await page.getByRole('button', { name: /\$45,000/ }).click();
    await page.getByText(/over the \$2,960 monthly limit for 3 people/).waitFor();
    // A printed result opens every tip, so its figures and sources are on paper.
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await page.locator('.screener-results details:not([open])').count(), 0, 'printing opens every tip');
    assert.equal(await page.locator('.screener-actions').isVisible(), false, 'the buttons do not print');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.emulateMedia({ media: 'screen' });

    // A household the volunteer sets, one part of the intake a screen: married filing jointly, three children,
    // $39,000, $1,400 rent with no utilities apart from it (hand-worked in expected-results.json). Blank optional amounts count as $0.
    await page.getByRole('button', { name: 'Start again' }).click();
    assert.equal(await page.getByTestId('button-sample-signed').innerText(), 'Open it with both consents signed', 'the sample offers its consents as a button, not a box that starts checked');
    await page.getByRole('button', { name: 'Start the intake', exact: true }).click();
    assert.equal(await heading(), 'Parts I and II: the taxpayer and the household');
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Parts I and II: the taxpayer and the household', 'the screen title is the page heading');
    await page.getByText('Step 1 of 6').waitFor();
    // The step names stay on screen at phone width.
    assert.equal(await page.locator('.usa-step-indicator__segment-label').first().isVisible(), true, 'step names show at 390px');
    await next();
    await page.getByRole('alert').filter({ hasText: 'Select whether the taxpayer was married on December 31, 2026.' }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role')), 'alert', 'the error summary takes focus');
    await page.getByTestId('select-jurisdiction').selectOption('PA');
    await page.getByTestId('button-marital-married').check();
    await page.getByLabel('Taxpayer\'s age').fill('35');
    await page.getByLabel('Taxpayer\'s identification number').selectOption('ssn_work');
    await page.getByLabel('Spouse\'s age').fill('34');
    await page.getByLabel('Spouse\'s identification number').selectOption('ssn_work');
    for (const age of ['4', '7', '10']) await addChild(age);
    assert.equal(await page.getByTestId('household-list').locator('tbody tr').count(), 3, 'the household list has a row for each person');
    await next();
    assert.equal(await heading(), 'Filing status for the 2026 return');
    assert.match(await page.locator('.screener-volunteer').first().innerText(), /^Must be completed by certified volunteer/i);
    await page.getByTestId('button-filing-status-married_filing_jointly').check();
    await next();
    await page.getByText('Step 3 of 6').waitFor();
    assert.equal(await heading(), 'Part III: income in 2026');
    await page.getByTestId('input-wages').fill('39000');
    await next();
    // Part III asks whether anyone in the household had other income: yes or no, with nothing chosen ahead of time.
    await page.getByRole('alert').filter({ hasText: 'Select whether anyone in the household had income other than wages.' }).waitFor();
    assert.match(await page.locator('.screener-other-income').first().innerText(), /Asked for the benefits checks\. Form 13614-C asks only whether the taxpayer or spouse received this kind of money; this question covers everyone in the household\./);
    await page.getByTestId('button-other-income-no').check();
    // The SNAP questions in Part III: disability benefits, and the farmworker test explained with the rule's figures.
    await page.getByRole('alert').filter({ hasText: 'Select whether anyone in the household gets disability benefits.' }).waitFor();
    assert.match(await page.locator('.screener-other-income', { has: page.getByTestId('button-destitute-farmworker-no') }).innerText(), /will not pay more than \$25 by the 10th day after it applies/);
    await page.getByTestId('button-disability-benefits-no').check();
    await page.getByTestId('button-destitute-farmworker-no').check();
    await next();
    assert.match(await page.locator('.screener-field', { has: page.getByTestId('input-rent') }).innerText(), /Asked for the benefits checks\./);
    await page.getByTestId('input-rent').fill('1400');
    // No one is 60 or older or gets disability benefits, so the screen asks no medical costs.
    await page.getByTestId('button-utility-kind-none').waitFor();
    assert.equal(await page.getByTestId('input-medical').count(), 0);
    await next();
    await page.getByRole('alert').filter({ hasText: 'Select the utilities the household pays apart from rent or mortgage.' }).waitFor();
    await page.getByRole('alert').filter({ hasText: 'Cash and bank accounts: Enter an amount from $0' }).waitFor();
    // Pennsylvania's fiscal year 2027 allowance comes from its SNAP Handbook, so the screen needs no bills.
    await page.getByTestId('button-utility-kind-heating-and-cooling').check();
    assert.match(await row('text-utility-allowance'), /Pennsylvania's standard utility allowance for this is \$887 a month in February 2027/);
    assert.ok(await page.getByTestId('text-utility-allowance').locator('a[href*="services.dpw.state.pa.us"]').count() > 0, 'the allowance links to the Handbook');
    assert.equal(await page.getByTestId('input-utility-costs').count(), 0);
    await page.getByTestId('button-utility-kind-none').check();
    assert.equal(await page.getByTestId('input-utility-costs').count(), 0);
    await page.getByTestId('input-cash-and-bank').fill('500');
    await next();

    // The consents: two forms, the mandatory statements word for word, nothing checked, and a typed PIN to sign.
    assert.equal(await heading(), 'Consents for the benefits checks');
    await page.getByText('Step 5 of 6').waitFor();
    const consentText = await page.locator('.screener-consents').innerText();
    for (const statement of CONSENT_STATEMENTS) assert.ok(consentText.includes(statement), `the consents show: ${statement.slice(0, 60)}`);
    assert.equal(await page.locator('.screener-consents input[type="checkbox"]:checked').count(), 0, 'no box starts checked');
    await openTip('tip-consent');
    assert.ok(await page.getByTestId('tip-consent').locator('a[href="https://www.ecfr.gov/current/title-26/section-301.7216-3"]').count() > 0, 'the consent rule links its source');
    await page.getByTestId('check-use-snap').check();
    await page.getByTestId('input-use-pin').fill('1234');
    await page.getByTestId('input-disclose-pin').fill('24680');
    await next();
    await page.getByRole('alert').filter({ hasText: 'Consent to use: the taxpayer types a PIN of at least 5 characters' }).waitFor();
    await page.getByRole('alert').filter({ hasText: 'Consent to disclose: check the box if the taxpayer agrees to the referral' }).waitFor();
    assert.equal(await page.getByTestId('input-use-pin').getAttribute('aria-invalid'), 'true');
    // The summary's link moves focus to the field it names.
    await page.getByRole('alert').getByRole('link', { name: /Consent to use/ }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), 'input-use-pin');
    await page.getByTestId('input-use-pin').fill('13579');
    await page.getByTestId('input-disclose-pin').fill('');
    // A signed form names the taxpayer and the preparer, so the names are asked before it counts.
    await next();
    await page.getByRole('alert').filter({ hasText: "Type the taxpayer's name, which both consent forms carry." }).waitFor();
    assert.match(await page.getByTestId('consent-to-use').innerText(), /Tax return preparer\s*Not filled in yet/);
    await page.getByTestId('input-taxpayer-name').fill('Alex Morgan');
    await page.getByTestId('input-site-name').fill('Northside Free Tax Site');
    assert.match(await page.getByTestId('consent-to-use').innerText(), /Tax return preparer\s*Northside Free Tax Site[\s\S]*Taxpayer\s*Alex Morgan/);
    await next();

    assert.equal(await heading(), 'Quality review');
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to use\s*Signed [A-Z][a-z]+ \d{1,2}, \d{4} for SNAP screening/);
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to disclose\s*Not signed, so no referral/);
    // The browser's Back button returns to the consents with what was typed kept.
    await page.goBack();
    assert.equal(await page.getByTestId('input-use-pin').inputValue(), '13579');
    await page.goForward();
    await seeResults();
    await page.getByTestId('text-screen-refund').filter({ hasText: '$11,675' }).waitFor();
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$587' }).waitFor();
    assert.match(await row('text-not-checked'), /^Not checked: the taxpayer did not consent to these uses\./, 'only the chosen use runs');
    await page.getByTestId('text-coverage-not-checked').waitFor();
    assert.equal(await page.getByTestId('text-snap-not-checked').count(), 0, 'the chosen use is not listed as not checked');
    assert.equal(await row('text-no-referral'), 'No referral: the taxpayer did not consent to disclosure.');
    await openTip('tip-snap');
    assert.ok(await page.getByTestId('tip-snap').locator('a[href^="https://www.usda.gov/"]').count() > 0, 'the SNAP lines link to the USDA memo');
    // The SNAP lines read the shared rules, and qc_platform's calc() works the same worksheet as the check.
    assert.match(await ruleDetail('tip-snap', 'snap.l32'), /version in force from October 1, 2026\.$/);
    // A rule whose stored start is a stand-in day shows no start day.
    assert.doesNotMatch(await ruleDetail('tip-snap', 'snap.l9'), /in force from/);
    await page.getByTestId('snap-cross-check').filter({ hasText: 'both give the same amount' }).waitFor();
    await openTip('tip-refund');
    // The pay chart stands in its own section, open, so a raise can be weighed without opening a tip.
    await page.getByTestId('pay-goes-up').getByRole('img', { name: /Tax credits and a year of SNAP from \$0 to \$100,000 of pay/ }).waitFor();
    // The return's lines read the shared rules, which cite Rev. Proc. 2025-32 as printed in Internal Revenue Bulletin 2025-45.
    assert.ok(await page.getByTestId('tip-refund').locator('a[href^="https://www.irs.gov/irb/2025-45_IRB"]').count() > 0, 'the return lines link to Rev. Proc. 2025-32');
    assert.match(await ruleDetail('tip-refund', 'federal.income-tax.regular-tax'), /version in force from January 1, 2026\.$/);
    await page.getByTestId('tax-cross-check').filter({ hasText: 'both give the same amount' }).waitFor();
    await openTip('tip-refund-benefits');
    assert.ok(await page.getByTestId('tip-refund-benefits').locator('a').count() > 0, 'the refund rule links its source');
    // A check not consented to leads back to the consent form, and a change there returns to the quality review.
    await page.getByTestId('text-not-checked').getByRole('button', { name: 'Change the consents' }).click();
    assert.equal(await heading(), 'Consents for the benefits checks');
    await page.getByTestId('check-use-medicaidAndChip').check();
    await next();
    assert.equal(await heading(), 'Quality review');
    await seeResults();
    await page.getByTestId('medicaid-and-chip').waitFor();

    // With other income in Part III, the return and SNAP say they count wages only, and Medicaid can't tell.
    await page.getByRole('button', { name: 'Change answers' }).click();
    await changeAnswer('income other than wages');
    await page.getByTestId('button-other-income-yes').check();
    await next();
    assert.match(await page.locator('.screener-summary').innerText(), /Income other than wages\s*Yes, someone in the household/);
    await seeResults();
    await page.getByTestId('text-other-income-return').waitFor();
    assert.match(await page.getByTestId('benefits-checks').innerText(), /On wages alone, they could get about\s*\$587\s*a month in SNAP\./);
    assert.match(await row('text-snap-other-income'), /SNAP counts most income/);
    assert.equal(await row('text-coverage-count'), "The screen can't tell yet for any of the 5 people.");
    await page.getByRole('button', { name: 'Change answers' }).click();
    await changeAnswer('income other than wages');
    await page.getByTestId('button-other-income-no').check();
    await next();
    await seeResults();
    await page.getByTestId('medicaid-and-chip').waitFor();
    assert.equal(await page.getByTestId('text-other-income-return').count(), 0);

    // Errors show in a summary and beside the field, and the field keeps what was typed.
    await page.getByRole('button', { name: 'Change answers' }).click();
    await changeAnswer('wages from jobs');
    await page.getByTestId('input-wages').fill('abc');
    await next();
    await page.getByRole('alert').filter({ hasText: 'Enter an amount from $0 to $100,000, in dollars and cents, such as 38500.75.' }).waitFor();
    assert.equal(await page.getByTestId('input-wages').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.getByTestId('input-wages').inputValue(), 'abc', 'the field keeps what was typed');
    assert.match(await page.title(), /^Error: /);
    // Cents are rounded to whole dollars as on the return: $29,999.50 counts as $30,000.
    await page.getByTestId('input-wages').fill('29999.50');
    await next();
    await changeAnswer('household members');
    await addChild('12');
    await next();
    await changeAnswer('rent or mortgage a month');
    await page.getByTestId('input-rent').fill('1200');
    await next();
    await seeResults();
    await page.getByTestId('text-screen-refund').filter({ hasText: '$12,356' }).waitFor();

    await page.getByRole('button', { name: 'Change answers' }).click();
    await changeAnswer('wages from jobs');
    assert.equal(await page.getByTestId('input-wages').inputValue(), '29999.50');
    assert.equal(await page.getByTestId('input-wages').getAttribute('aria-invalid'), null);
    await page.getByTestId('input-wages').fill('100');
    await page.getByTestId('input-withheld').fill('200');
    await next();
    await page.getByRole('alert').filter({ hasText: 'Tax withheld cannot be more than the wages.' }).waitFor();
    await page.getByTestId('input-withheld').fill('0');
    await next();
    // With no one else in the home and no spouse, head of household has no qualifying child and stays closed.
    await changeAnswer('household members');
    for (let remaining = 4; remaining > 0; remaining -= 1) await page.getByRole('button', { name: `Remove person ${remaining}` }).click();
    await next();
    await changeAnswer('taxpayer');
    await page.getByTestId('button-marital-single').check();
    await next();
    assert.equal(await heading(), 'Filing status for the 2026 return', 'a household change that closes the chosen status asks again');
    assert.equal(await page.getByTestId('button-filing-status-head_of_household').isDisabled(), true);
    assert.equal(await page.getByTestId('button-filing-status-married_filing_jointly').isDisabled(), true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'the screening overflows at 390px');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('a signed consent stops counting when the answers it covers change, until the taxpayer signs again', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByTestId('button-sample-signed').click();
    await page.getByTestId('referral').waitFor();
    // A pregnancy added after signing is a new fact in the referral, so the consent to disclose stops counting.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    await page.getByText('The taxpayer is pregnant now', { exact: true }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor();
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to disclose\s*The agency, the information in the referral or the names on the form changed after signing/);
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    await page.getByText('The taxpayer is pregnant now', { exact: true }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor();
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to disclose\s*Signed/);
    // Another jurisdiction names another agency, so the consent to disclose no longer covers the referral.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    await page.getByLabel('State where the household lives').selectOption('OH');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor();
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to disclose\s*The agency, the information in the referral or the names on the form changed after signing/);
    // The consent to use still covers the same two checks, so both still run.
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to use\s*Signed/);
    await page.getByRole('button', { name: 'See the results' }).click();
    assert.match(await page.getByTestId('text-no-referral').innerText(), /changed after the taxpayer signed/);
    await page.getByTestId('basis-snap').waitFor();
    // A use changed after signing, and left without signing again, is not signed for: no benefits check runs until the taxpayer signs again.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=consents&change=1`);
    await page.getByTestId('consent-to-use').getByText('SNAP screening', { exact: true }).click();
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=review`);
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to use\s*The consent to use changed after signing/);
    await page.getByRole('button', { name: 'See the results' }).click();
    assert.match(await page.getByTestId('text-not-checked').innerText(), /changed after the taxpayer signed/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the SNAP check uses the jurisdiction\'s utility allowance, the medical deduction and the 7-day test', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const next = async () => { await page.getByRole('button', { name: 'Continue' }).click(); };
  const review = async () => { await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor(); };
  try {
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByTestId('button-sample-signed').click();
    await page.getByTestId('text-snap-expedited').waitFor();
    assert.match(await page.getByTestId('text-snap-expedited').innerText(), /No test for SNAP within 7 days passed/);
    // The family moves to California, the parent gets disability benefits and earned $9,000.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    await page.getByTestId('select-jurisdiction').selectOption('CA');
    await next();
    await review();
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=income&change=1`);
    await page.getByTestId('input-wages').fill('9000');
    await page.getByTestId('button-disability-benefits-yes').check();
    await next();
    await review();
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=expenses&change=1`);
    // A member with disability benefits brings the medical costs question, with the rule's $35 threshold.
    assert.match(await page.getByTestId('text-medical-why').innerText(), /disability benefits, so SNAP counts their medical costs over \$35 a month/);
    await page.getByTestId('input-medical').fill('120');
    await page.getByTestId('button-utility-kind-heating-and-cooling').check();
    assert.match(await page.getByTestId('text-utility-allowance').innerText(), /California's standard utility allowance for this is \$686 a month in February 2027/);
    assert.match(await page.getByTestId('text-utility-allowance').locator('code').textContent(), /^snap\.standard-utility-allowance$/);
    assert.equal(await page.getByTestId('input-utility-costs').count(), 0, 'the allowance takes the place of the bills');
    await page.getByTestId('input-cash-and-bank').fill('50');
    await next();
    await review();
    assert.match(await page.locator('.screener-summary').innerText(), /Utilities paid apart from rent\s*Heating or cooling, billed apart from rent/);
    await page.getByRole('button', { name: 'See the results' }).click();
    // $750 of pay and $50 is less than $1,000 rent and the $686 allowance: test (iii) of 7 CFR 273.2(i)(1).
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$808' }).waitFor();
    const expedited = await page.getByTestId('text-snap-expedited').innerText();
    assert.match(expedited, /They may get SNAP within 7 days of applying\. Test passed: Monthly gross income plus cash and bank accounts less than rent or mortgage plus utilities \(7 CFR 273\.2\(i\)\(1\)\(iii\) \(last checked [A-Z][a-z]+ \d{1,2}, \d{4}\)\)/);
    assert.doesNotMatch(expedited, /Rule snap\.|December 22, 2016/, 'no rule id or stand-in start day in the answer');
    assert.equal(await page.getByTestId('text-snap-expedited').locator('code').count(), 2, 'both rules sit in the rule details');
    await page.getByTestId('tip-snap').locator(':scope > summary').click();
    const tip = page.getByTestId('tip-snap');
    await tip.getByText('Standard utility allowance, heating and cooling').waitFor();
    await tip.getByText('Medical deduction: the State\'s standard, for costs over $35').waitFor();
    assert.equal(await tip.locator('code', { hasText: /^snap\.medical-deduction$/ }).count(), 1);
    assert.ok(await tip.locator('a[href^="https://cdss.ca.gov/"]').count() > 0, 'the allowance links to the State notice');
    await page.getByTestId('snap-cross-check').filter({ hasText: 'both give the same amount' }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

/** A desktop page on the filled-in intake's results with both consents signed, and the page errors it collects. */
async function filledInResults() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening`);
    await page.getByTestId('button-sample-signed').click();
  } catch (error) {
    await page.close();
    throw error;
  }
  return { page, errors };
}

test('a spouse with only an ITIN: no Earned Income Tax Credit with its reason, and SNAP says it cannot tell', async () => {
  const { page, errors } = await filledInResults();
  try {
    await page.getByTestId('text-snap-estimate').filter({ hasText: '$539' }).waitFor();
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=household&change=1`);
    // At 1280px the visit summary fills the column beside the questions.
    assert.match(await page.getByTestId('visit-summary').innerText(), /Lives in\s*Pennsylvania[\s\S]*Filing status\s*Head of household/);
    // A 4-year-old is not asked about pregnancy or breastfeeding.
    assert.equal(await page.getByText('Is pregnant now', { exact: true }).count(), 0);
    await page.getByTestId('button-marital-married').check();
    await page.getByLabel('Spouse\'s age').fill('33');
    await page.getByLabel('Spouse\'s identification number').selectOption('itin');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('heading', { level: 1, name: 'Filing status for the 2026 return' }).waitFor();
    await page.getByTestId('button-filing-status-married_filing_jointly').check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor();
    await page.getByRole('button', { name: 'See the results' }).click();
    await page.getByTestId('row-eitc').filter({ hasText: '$0' }).waitFor();
    assert.match(await page.getByTestId('text-eitc-reason').innerText(), /No Earned Income Tax Credit: the spouse has no Social Security number valid for work[\s\S]*26 U\.S\.C\. 32\(c\)\(1\)\(E\) and 32\(m\)/);
    assert.match(await page.getByTestId('who-counts').innerText(), /Does not count for the Earned Income Tax Credit: the spouse has no Social Security number valid for work/);
    assert.doesNotMatch(await page.getByTestId('who-counts').innerText(), /Counts for the Earned Income Tax Credit\./);
    assert.equal(await page.getByTestId('text-snap-estimate').innerText(), "Can't tell yet.");
    assert.match(await page.getByTestId('program-snap').innerText(), /Can't tell yet: a member may not be an eligible non-citizen/);
    assert.match(await page.getByTestId('text-snap-noncitizen').innerText(), /The spouse has an ITIN or a Social Security number not valid for work[\s\S]*7 CFR 273\.4[\s\S]*7 CFR 273\.11\(c\)/);
    // The pay chart says plainly that no credit applies at any pay.
    await page.getByTestId('pay-goes-up').getByText(/No Earned Income Tax Credit at any level of pay/).waitFor();
    // The result's actions are USWDS buttons.
    assert.equal(await page.locator('.screener-actions .usa-button').count(), 3);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('consents saved before the forms asked for names are not in effect until the taxpayer signs again with them', async () => {
  const { page, errors } = await filledInResults();
  try {
    await page.getByTestId('basis-snap').waitFor();
    // An earlier save: the same signed consents with no names on the forms.
    await page.evaluate(() => {
      const saved = JSON.parse(sessionStorage.getItem('tax-credits-and-benefits-screening'));
      delete saved.answers.consents.parties;
      // An earlier save recorded what was signed for without the names.
      for (const form of ['use', 'disclose']) saved.answers.consents[form].signedFor = saved.answers.consents[form].signedFor.split('#')[0];
      sessionStorage.setItem('tax-credits-and-benefits-screening', JSON.stringify(saved));
    });
    await page.reload();
    await page.getByTestId('text-snap-not-checked').waitFor();
    assert.match(await page.getByTestId('text-not-checked').innerText(), /lacks the taxpayer's or the tax site's name/);
    assert.match(await page.getByTestId('text-no-referral').innerText(), /lacks the taxpayer's or the tax site's name/);
    assert.equal(await page.getByTestId('basis-snap').count(), 0, 'no check rests on an unnamed consent');
    // Typing the names in does not revive the old signature: the taxpayer signs again.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=consents&change=1`);
    await page.getByTestId('input-taxpayer-name').fill('Jordan Rivera');
    await page.getByTestId('input-site-name').fill('Riverside Free Tax Site');
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=results`);
    await page.getByTestId('text-snap-not-checked').waitFor();
    assert.match(await page.getByTestId('text-not-checked').innerText(), /changed after the taxpayer signed/);
    // Signing on the consents screen puts the names into what the taxpayer signed for.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=consents&change=1`);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor();
    await page.getByRole('button', { name: 'See the results' }).click();
    await page.getByTestId('basis-snap').waitFor();
    // A changed volunteer name is a change to the signed form too.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=consents&change=1`);
    await page.getByTestId('input-preparer-name').fill('Alex Kim');
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=results`);
    await page.getByTestId('text-snap-not-checked').waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the screening opens answers saved before the consents screen, with the consents blank', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening`);
    // A save from the earlier version: no consents, no rent-and-utilities wording, and an old yes to the benefits buttons.
    await page.evaluate(() => {
      const person = { relationship: 'child', age: '4', monthsInHome: '12', bornOrDied: false, monthsAlive: '', number: 'ssn_work', citizenOrResident: true, student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false };
      sessionStorage.setItem('tax-credits-and-benefits-screening', JSON.stringify({
        answers: {
          household: { maritalStatus: 'single', filerAge: '34', filerNumber: 'ssn_work', spouseAge: '', spouseNumber: '', keepsUpHome: true, claimedByOther: false, people: [person] },
          filingStatus: 'head_of_household',
          texts: { wagesCents: '22200', withheldCents: '', rentCents: '1000', childCareCents: '' },
        },
        results: null,
        consent: 'yes',
      }));
    });
    // The old step name for the check screen opens the quality review, once the answers before it are complete. Part III's
    // other income question and the SNAP questions came after this save, so the intake opens on them first.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=check`);
    await page.getByRole('heading', { level: 1, name: 'Part III: income in 2026' }).waitFor();
    assert.match(page.url(), /\?step=income$/);
    await page.getByTestId('button-other-income-no').check();
    await page.getByTestId('button-disability-benefits-no').check();
    await page.getByTestId('button-destitute-farmworker-no').check();
    // The SNAP questions on utilities and cash and bank accounts came after this save too.
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=check`);
    await page.getByRole('heading', { level: 1, name: 'Expenses, cash and bank accounts' }).waitFor();
    assert.equal(await page.getByTestId('input-rent').inputValue(), '1000', 'the saved rent is kept');
    await page.getByTestId('button-utility-kind-none').check();
    await page.getByTestId('input-cash-and-bank').fill('0');
    await page.goto(`${baseURL}/tools/tax-credits-and-benefits-screening?step=check`);
    await page.getByRole('heading', { level: 1, name: 'Quality review' }).waitFor();
    assert.match(page.url(), /\?step=review$/);
    assert.match(await page.locator('.screener-summary').innerText(), /Consent to use\s*Not signed, so no benefits checks/);
    await page.getByRole('button', { name: 'See the results' }).click();
    await page.getByTestId('text-screen-refund').waitFor();
    await page.getByTestId('text-snap-not-checked').waitFor();
    assert.match(await page.getByTestId('text-no-referral').innerText(), /Part I does not say where the household lives/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the Medical Exemption Form Checker checks a form against the Medicaid rule and both rules', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools/medical-exemption-form-checker`);
    assert.match(await page.locator('h1').first().innerText(), /^Medical Exemption Form Checker$/);
    assert.match(await page.locator('.lede').innerText(), /federal work rules for the Supplemental Nutrition Assistance Program \(SNAP\) and Medicaid/);
    await page.getByTestId('button-start').click();
    await page.getByTestId('answer-program-medicaid').check();
    await page.getByTestId('button-continue').click();
    // The optional step that reads the form from a file comes next; this test answers by hand.
    await page.waitForURL(/\?step=read-form$/);
    await page.getByTestId('button-skip-read').click();
    await page.waitForURL(/\?step=records-first$/);
    await page.getByTestId('answer-records-first-no').check();
    await page.getByTestId('button-continue').click();
    await page.waitForURL(/\?step=frailty$/);
    await page.getByTestId('answer-frailty-list').check();
    await page.getByTestId('button-continue').click();
    await page.waitForURL(/\?step=request-route$/);
    await page.getByTestId('answer-request-route-no-way').check();
    await page.getByTestId('button-continue').click();
    await page.waitForURL(/\?step=review$/);
    assert.equal((await page.getByTestId('text-answer').innerText()).replace(/\s+/g, ' '), '2 of 3 parts of this form don\'t fully match the federal rule');
    assert.match(await page.getByTestId('row-review-request-route').innerText(), /Leaves something out/);
    assert.match(await page.getByTestId('row-review-frailty').innerText(), /Partly follows/);
    // A form checked against both rules shows one line a program.
    await page.getByTestId('link-check-again').click();
    await page.getByTestId('answer-program-both').check();
    await page.getByTestId('button-continue').click();
    await page.waitForURL(/\?step=read-form$/);
    await page.getByTestId('button-skip-read').click();
    await page.waitForURL(/\?step=signers$/);
    await page.goto(`${baseURL}/tools/medical-exemption-form-checker?step=review`);
    await page.getByTestId('text-answer').waitFor();
    const summary = await page.locator('.checker-summary').allInnerTexts();
    assert.ok(summary.some((line) => /^SNAP: /.test(line)), 'a SNAP line');
    assert.ok(summary.some((line) => /^Medicaid: /.test(line)), 'a Medicaid line');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the Medical Exemption Form Checker answers Do I need a form? and builds a letter that prints alone', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools/medical-exemption-form-checker?step=need`);
    await page.getByRole('heading', { name: 'Do I need a form?' }).waitFor();
    assert.match(await page.getByTestId('need-result').innerText(), /Nothing is ticked/);
    await page.getByTestId('need-snap-obvious').check();
    assert.match(await page.getByTestId('need-result').innerText(), /SNAP needs no statement when the State agency decides/);
    assert.equal(await page.getByTestId('need-result').locator('a[href*="273.24"]').count(), 1, 'the SNAP paragraph is linked');
    await page.getByTestId('need-mc-veteran').check();
    assert.match(await page.getByTestId('need-result').innerText(), /veteran|Medicaid leaves this person out/);
    assert.equal(await page.getByTestId('need-result').locator('a[href*="435.554"]').count(), 1, 'the Medicaid paragraph is linked');
    assert.match(await page.getByTestId('need-result').innerText(), /not a decision about anyone's case/);
    await page.getByRole('link', { name: 'Make a short letter' }).first().click();
    await page.waitForURL(/\?step=letter$/);
    await page.getByRole('heading', { name: 'A short letter for a provider to sign' }).waitFor();
    await page.getByLabel('Person\'s name').fill('Sample Person');
    await page.getByTestId('letter-program-medicaid').check();
    await page.getByLabel('A disabling mental disorder').check();
    await page.getByLabel('7 to 12 months').check();
    await page.getByLabel('Your name').fill('Sample Nurse');
    const letter = await page.getByTestId('letter').innerText();
    assert.match(letter, /Sample Person is physically or mentally unfit for employment\./);
    assert.match(letter, /Sample Person is medically frail or otherwise has special medical needs\./);
    assert.match(letter, /one of these groups: a disabling mental disorder\./);
    assert.match(letter, /I expect this to last: 7 to 12 months\./);
    assert.match(letter, /Sample Nurse/);
    await page.getByTestId('letter-program-snap').uncheck();
    assert.doesNotMatch(await page.getByTestId('letter').innerText(), /unfit for employment/, 'unticking SNAP drops its sentence');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'the letter overflows at 390px');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.getByTestId('letter').isVisible(), true, 'the letter prints');
    assert.equal(await page.locator('.letter-form').isVisible(), false, 'the fields do not print');
    assert.equal(await page.locator('.tool-about').isVisible(), false, 'the rest of the page does not print');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the SNAP Medical Exemption Form Checker works by keyboard at phone width and prints the form only', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const focusedText = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  // Ticks a box or picks a radio from the keyboard, then presses Continue with Enter.
  const answer = async (testId) => {
    await page.getByTestId(testId).focus();
    await page.keyboard.press('Space');
  };
  const next = async () => {
    await page.getByTestId('button-continue').focus();
    await page.keyboard.press('Enter');
  };
  try {
    await page.goto(`${baseURL}/tools/medical-exemption-form-checker`);
    await page.getByTestId('button-start').waitFor();
    assert.equal(await page.locator('[data-testid^="card-audience-"]').count(), 4, 'four kinds of visitor each get a question');
    await page.getByTestId('button-start').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/\?step=program$/);
    assert.equal(await focusedText(), 'Which federal rule do you want to check the form against?', 'the first question picks the rule');
    await answer('answer-program-snap');
    await next();
    // The optional read step takes focus on its heading, and its skip button works from the keyboard.
    await page.waitForURL(/\?step=read-form$/);
    assert.equal(await focusedText(), 'Do you have the form as a file or a photo?');
    await page.getByTestId('button-skip-read').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/\?step=signers$/);
    assert.equal(await focusedText(), 'Who does the form say can sign it?', 'focus moves to the question');
    assert.equal(await page.locator('.checker-tip[open]').count(), 0, 'the rule behind the question starts closed');
    await next();
    await page.getByTestId('error-summary').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), 'error-summary', 'an unanswered question moves focus to the error summary');
    assert.match(await page.title(), /^Error: /);
    for (const signer of ['physician', 'physician-assistant', 'nurse-practitioner', 'psychologist', 'social-worker', 'others']) await answer(`answer-signers-${signer}`);
    await next();
    await page.waitForURL(/\?step=diagnosis$/);
    assert.equal(await focusedText(), 'Does the form ask for a diagnosis?');
    // The Back link returns to the last question with its answers kept.
    await page.getByTestId('link-back').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/\?step=signers$/);
    assert.equal(await page.getByTestId('answer-signers-physician').isChecked(), true, 'Back keeps the answers');
    await next();
    await page.waitForURL(/\?step=diagnosis$/);
    await answer('answer-diagnosis-required');
    await next();
    await answer('answer-question-plus-more');
    await next();
    await answer('answer-obvious-no');
    await next();
    // The browser's Back button returns to the last question, and Forward comes back.
    await page.goBack();
    await page.waitForURL(/\?step=obvious$/);
    await page.goForward();
    await page.waitForURL(/\?step=records-first$/);
    await answer('answer-records-first-no');
    await next();
    // A reload keeps the answers given so far in this tab.
    await page.reload();
    await page.getByTestId('answer-release-unsure').waitFor();
    await answer('answer-release-unsure');
    await next();
    await page.waitForURL(/\?step=review$/);
    assert.equal(await focusedText(), '4 of 6 parts of this form don\'t fully match the federal rule', 'the answer leads with how many parts miss the rule');
    assert.equal(
      await page.getByTestId('text-review-summary').innerText(),
      '1 asks for more, 2 leave something out, and 1 partly follows. 1 follows the rule. 1 needs a second look.',
    );
    const flags = { signers: 'Leaves something out', diagnosis: 'Asks for more', question: 'Partly follows', obvious: 'Leaves something out', 'records-first': 'Follows the rule', release: 'Check this part' };
    for (const [id, flag] of Object.entries(flags)) assert.match(await page.getByTestId(`row-review-${id}`).innerText(), new RegExp(flag), id);
    assert.match(await page.getByTestId('row-review-signers').innerText(), /leaves off nurse and someone from the doctor's office\. It adds others, which the rule allows\./);
    assert.ok(await page.locator('a[href^="https://www.ecfr.gov/"]').count() >= 6, 'each check links to 7 CFR 273.24');
    // The rule for each part is one click away on screen and printed open beside each part.
    await page.getByTestId('row-review-diagnosis').getByText('What the rule says').click();
    assert.match(await page.getByTestId('row-review-diagnosis').innerText(), /physically or mentally unfit for employment/);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await page.locator('.checker-review details[open]').count(), 6, 'printing opens the rule beside every part');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    // Change one answer from the review and come straight back to it.
    await page.getByTestId('row-review-release').getByRole('link', { name: /Change/ }).click();
    await page.waitForURL(/\?step=release$/);
    await answer('answer-release-no');
    await next();
    await page.waitForURL(/\?step=review$/);
    await page.getByTestId('text-review-summary').filter({ hasText: /and 1 partly follows\. 2 follow the rule\.$/ }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'the review overflows at 390px');
    await page.getByTestId('link-model-form').click();
    await page.waitForURL(/\?step=model-form$/);
    await page.getByLabel('Person\'s name').fill('Sample Person');
    await page.getByRole('radio', { name: 'Yes' }).check();
    await page.getByRole('radio', { name: 'Nurse', exact: true }).check();
    await page.getByTestId('button-clear-form').click();
    assert.equal(await page.getByLabel('Person\'s name').inputValue(), '', 'Clear the form empties every field');
    await page.getByLabel('Person\'s name').fill('Sample Person');
    assert.equal(await page.getByRole('group', { name: /physically or mentally unfit for employment/ }).count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'the checker overflows at 390px');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.model-form').isVisible(), true, 'the form prints');
    assert.equal(await page.locator('.tool-about').isVisible(), false, 'the rest of the page does not print');
    assert.equal(await page.getByRole('heading', { level: 1 }).isVisible(), false, 'the page heading does not print');
    assert.equal(await page.getByTestId('button-print-form').isVisible(), false);
    const pdf = await page.pdf({ format: 'Letter' });
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length, 1, 'the form prints on one Letter page');
    await page.emulateMedia({ media: 'screen' });
    const offline = await page.request.get(`${baseURL}/downloads/medical-exemption-form-checker.html`);
    assert.equal(offline.status(), 200);
    assert.doesNotMatch(await offline.text(), /<script/i);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the Plain Language Benefits Glossary looks up a term and checks a notice by keyboard at phone width', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools/plain-language-public-benefits-glossary`);
    await page.getByTestId('input-lookup-search').fill('food stamps');
    await page.getByTestId('term-snap-program').waitFor();
    assert.equal(await page.locator('article.glossary-term').first().getAttribute('data-testid'), 'term-snap-program', 'SNAP comes first for food stamps');
    await page.getByTestId('select-lookup-jurisdiction').selectOption('US-PA');
    await page.getByTestId('input-lookup-search').fill('eitc');
    assert.equal(await page.locator('article.glossary-term').first().getAttribute('data-testid'), 'term-pa-wptc', 'Pennsylvania\'s credit comes first in Pennsylvania');
    await page.getByTestId('tab-lookup').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForURL(/\?view=check$/);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), 'tab-check', 'the arrow key moves to the next tab');
    await page.getByTestId('button-sample-notice').focus();
    await page.keyboard.press('Enter');
    await page.getByTestId('list-check-findings').waitFor();
    assert.match(await page.getByTestId('text-check-verdict').textContent(), /Review \d+ warnings/);
    await page.getByTestId('button-apply-fixes').focus();
    await page.keyboard.press('Enter');
    assert.match(await page.getByTestId('input-check-text').inputValue(), /^Under 7 CFR 273\.13/);
    await page.getByTestId('button-undo-fixes').click();
    assert.match(await page.getByTestId('input-check-text').inputValue(), /^Pursuant to 7 CFR 273\.13/);
    await page.goBack();
    await page.getByTestId('input-lookup-search').waitFor();
    const offline = await page.request.get(`${baseURL}/downloads/plain-language-public-benefits-glossary.html`);
    assert.equal(offline.status(), 200);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('the retired tool and Software addresses lead to Tools', () => {
  const redirects = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8');
  for (const path of ['/tools/multi-program-screen', '/tools/snap-payment-accuracy-check', '/tools/state-cost-share', '/software']) {
    assert.match(redirects, new RegExp(`^${path} /tools 301$`, 'm'), path);
  }
});

test('the retired work hours and income check address leads to Tools', () => {
  assert.match(readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8'), /^\/tools\/work-hours-and-income-check \/tools 301$/m);
});

test('an AI and benefits piece reads on a phone and Work and Tools link to it', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await page.goto(`${baseURL}/notes/where-ai-touches-a-benefits-case`);
    await page.getByRole('heading', { level: 1, name: 'Where AI touches a benefits case' }).waitFor();
    // The seven-stage table stacks into labeled blocks, so nothing scrolls sideways.
    assert.equal(await page.locator('.article-table tbody tr').count(), 7);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
    assert.equal(await page.locator('.article-table td').first().evaluate((cell) => getComputedStyle(cell, '::before').content), '"Client"');
    assert.ok(await page.getByRole('heading', { level: 2, name: 'Sources' }).isVisible());

    await page.goto(`${baseURL}/work`);
    await page.getByTestId('details-case-ai-rules').locator('summary').click();
    await page.getByTestId('reading-ai-rules').getByRole('link', { name: 'Missing is not no' }).click();
    await page.getByRole('heading', { level: 1, name: 'Missing is not no' }).waitFor();
    assert.equal(new URL(page.url()).pathname, '/notes/missing-is-not-no');

    await page.goto(`${baseURL}/tools`);
    await page.getByTestId('reading-tool-qc-review').waitFor();
    assert.equal(await page.getByTestId('reading-tool-qc-review').getByRole('link').count(), 4);
    await page.getByTestId('link-tools-blueprint').click();
    await page.getByRole('heading', { level: 1, name: 'Where AI touches a benefits case' }).waitFor();
  } finally {
    await page.close();
  }
});

// Dec 6, 2026: Writing became Publications and the articles became notes. Old addresses lead to the new ones, and
// a note's eyebrow leads back to its section.
test('old Writing and Articles addresses lead to Publications and each note, and a note leads back', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const here = () => { const url = new URL(page.url()); return `${url.pathname}${url.hash}`; };
  try {
    await page.goto(`${baseURL}/articles`);
    await page.getByRole('heading', { level: 2, name: 'Notes on this site' }).waitFor();
    assert.equal(here(), '/publications#notes');
    assert.equal(await page.locator('#site-nav a[aria-current="page"]').textContent(), 'Publications');
    assert.equal(await page.locator('#notes ~ ul > li').count(), 4);
    await page.goto(`${baseURL}/writing`);
    await page.getByRole('heading', { level: 1, name: 'Publications' }).waitFor();
    assert.equal(here(), '/publications');
    for (const old of ['articles', 'writing']) {
      await page.goto(`${baseURL}/${old}/missing-is-not-no`);
      await page.getByRole('heading', { level: 1, name: 'Missing is not no' }).waitFor();
      assert.equal(here(), '/notes/missing-is-not-no');
    }
    await page.locator('main .eyebrow a').click();
    await page.getByRole('heading', { level: 2, name: 'Notes on this site' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#notes');
    await page.goto(`${baseURL}/resume`);
    assert.equal(await page.locator('#boards ~ ul > li').count(), 3);
  } finally {
    await page.close();
  }
});
