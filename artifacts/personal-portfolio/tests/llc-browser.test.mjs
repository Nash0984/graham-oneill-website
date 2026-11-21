import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { chromiumExecutablePath } from './chromium-path.mjs';

// Keep browser tooling in the existing workspace that already owns Playwright.
// Exercise the other site's real app, not a copied or mocked component.
const llcRoot = fileURLToPath(new URL('../../applied-policy-systems/', import.meta.url));

test('APS public pages render with unique page metadata on phone and desktop', async () => {
  const reservation = createServer();
  await new Promise((resolve, reject) => {
    reservation.once('error', reject);
    reservation.listen(0, '127.0.0.1', resolve);
  });
  const { port } = reservation.address();
  await new Promise((resolve) => reservation.close(resolve));
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--strictPort'], {
    cwd: llcRoot,
    env: { ...process.env, PORT: String(port), BASE_PATH: '/' },
    stdio: 'ignore',
  });
  let spawnError;
  child.on('error', (error) => { spawnError = error; });
  let browser;
  try {
    const base = `http://127.0.0.1:${port}`;
    let ready = false;
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null) throw new Error(`LLC test server exited: ${child.exitCode}`);
      try {
        if ((await fetch(base)).ok) { ready = true; break; }
      } catch {
        // Wait for Vite, without hiding startup failure or timing out indefinitely.
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    assert.ok(ready, 'LLC test server must start');
    browser = await chromium.launch({
      ...(chromiumExecutablePath ? { executablePath: chromiumExecutablePath } : {}),
      headless: true,
      args: ['--no-sandbox'],
    });
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const descriptions = new Set();
      try {
        for (const route of ['/', '/services', '/about', '/demos', '/contact', '/privacy', '/terms', '/not-a-page']) {
          await page.goto(`${base}${route}`);
          await page.getByRole('heading', { level: 1 }).waitFor();
          assert.equal(await page.getByRole('main').count(), 1, `${route}: one main landmark`);
          assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1, `${route}: one page title`);
          const description = page.locator('head meta[name="description"]');
          assert.equal(await description.count(), 1, `${route}: one description`);
          const text = await description.getAttribute('content');
          assert.ok(text && !descriptions.has(text), `${route}: its own description`);
          descriptions.add(text);
          assert.equal(await page.locator('head meta[property="og:description"]').getAttribute('content'), text);
          assert.equal(await page.locator('head meta[name="twitter:description"]').getAttribute('content'), text);
          assert.ok(await page.evaluate(() =>
            document.documentElement.scrollWidth <= window.innerWidth + 1,
          ), `${route} overflows at ${width}px`);
        }
        assert.deepEqual(errors, [], `No runtime errors at ${width}px`);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    if (child.exitCode === null) {
      await new Promise((resolve) => {
        const timer = setTimeout(() => child.kill('SIGKILL'), 2_000);
        child.once('exit', () => { clearTimeout(timer); resolve(); });
        child.kill('SIGTERM');
      });
    }
  }
});
