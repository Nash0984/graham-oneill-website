import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const chromiumPath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  process.env.CHROMIUM_PATH;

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
    [resolve(packageRoot, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: packageRoot,
      env: { ...process.env, PORT: String(port), BASE_PATH: '/' },
      stdio: 'ignore',
    },
  );
  await waitForServer(baseURL);
  browser = await chromium.launch({
    ...(chromiumPath ? { executablePath: chromiumPath } : {}),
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
    await page.getByTestId('link-nav-writing').click();
    await page.getByRole('heading', { name: 'Writing' }).waitFor();
    await waitForMenuState(page, false, 'main');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('main').evaluate((element) => element === document.activeElement), true);
  } finally {
    await page.close();
  }
});

test('skip link and topic filters work with the keyboard on desktop', async () => {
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

    const allProjects = page.getByTestId('radio-filter-all');
    await allProjects.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getByTestId('radio-filter-benefits').isChecked(), true);
    assert.equal((await page.getByTestId('text-result-count').innerText()).trim(), 'Showing 2 of 5 projects');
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
        const link = page.getByRole('link', { name: `Download ${file.label} resume` });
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
  test(`case filters, search, empty state, and details work at ${viewport.label} width`, async () => {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    try {
      await page.goto(`${baseURL}/work`);
      await page.getByTestId('radio-filter-tax').check();
      assert.equal((await page.getByTestId('text-result-count').innerText()).trim(), 'Showing 4 of 5 projects');

      await page.getByTestId('input-search').fill('Philadelphia');
      assert.equal((await page.getByTestId('text-result-count').innerText()).trim(), 'Showing 3 of 5 projects');
      assert.equal(await page.getByTestId('card-case-yei').isVisible(), true);

      await page.getByTestId('input-search').fill('no-such-case-study');
      assert.equal(await page.getByTestId('state-empty').isVisible(), true);
      await page.getByTestId('button-reset-filters').click();
      assert.equal((await page.getByTestId('text-result-count').innerText()).trim(), 'Showing 5 of 5 projects');

      const firstCaseToggle = page.getByTestId('button-toggle-case-sunbucks');
      assert.equal(await firstCaseToggle.getAttribute('aria-expanded'), 'true');
      await firstCaseToggle.click();
      assert.equal(await firstCaseToggle.getAttribute('aria-expanded'), 'false');
      await firstCaseToggle.focus();
      await page.keyboard.press('Enter');
      assert.equal(await firstCaseToggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await page.getByText('Families getting SUN Bucks, the Summer EBT grocery benefit for children, were often eligible for SNAP but not enrolled.').isVisible(), true);
    } finally {
      await page.close();
    }
  });
}
