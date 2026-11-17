import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveChromiumExecutablePath } from './chromium-path.mjs';

test('Chromium executable path configuration', async (t) => {
  await t.test('prefers the Playwright-specific setting', () => {
    const checked = [];
    const path = resolveChromiumExecutablePath(
      {
        PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: '/custom/chromium',
        CHROMIUM_PATH: '/fallback/chromium',
      },
      (candidate) => {
        checked.push(candidate);
        return true;
      },
    );

    assert.equal(path, '/custom/chromium');
    assert.deepEqual(checked, ['/custom/chromium']);
  });

  await t.test('supports the generic Chromium setting', () => {
    assert.equal(
      resolveChromiumExecutablePath(
        { CHROMIUM_PATH: '/custom/chromium' },
        () => true,
      ),
      '/custom/chromium',
    );
  });

  await t.test('uses Playwright default when no executable is configured', () => {
    assert.equal(resolveChromiumExecutablePath({}, () => false), undefined);
  });

  await t.test('fails clearly when the configured executable is missing', () => {
    assert.throws(
      () => resolveChromiumExecutablePath({ CHROMIUM_PATH: '/missing/chromium' }, () => false),
      { message: 'Configured Chromium executable does not exist: /missing/chromium' },
    );
  });
});
