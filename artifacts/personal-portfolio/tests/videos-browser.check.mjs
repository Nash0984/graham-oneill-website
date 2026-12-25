// The video checks, kept out of the merge path: they play each walkthrough in Chromium and check that its poster, captions,
// transcript and player controls load and fit. Run them by hand with `pnpm run videos:check` (owner decision, 2026-12-19:
// no video check gates a merge or a build). The file ends in .check.mjs, not .test.mjs, so `pnpm test` does not run it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { PARTNER_CHANGE_REPORTING_VIDEOS } from '../src/data/partner-change-reporting-videos.ts';
import { PROGRAM_CASE_VIDEOS } from '../src/data/program-case-videos.ts';
import { clearOldDescriptionPause } from '../src/components/video-player-settings.ts';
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

test('a pause setting saved before December 25, 2026 is cleared once, and a later choice is kept', () => {
  const box = new Map();
  const storage = { getItem: (key) => box.get(key) ?? null, setItem: (key, value) => box.set(key, value) };
  const saved = () => JSON.parse(box.get('Able-Player')).preferences;
  const save = (preferences) => box.set('Able-Player', JSON.stringify({ preferences, sign: {}, transcript: {}, voices: [] }));
  save({ prefDesc: 0, prefDescPause: 1 });
  clearOldDescriptionPause(() => storage);
  assert.equal(saved().prefDescPause, undefined, 'the old setting is cleared');
  assert.equal(saved().prefDesc, 0, 'other settings stay');
  save({ ...saved(), prefDescPause: 1 });
  clearOldDescriptionPause(() => storage);
  assert.equal(saved().prefDescPause, 1, 'a visitor who turns pausing on keeps it');
  box.clear();
  clearOldDescriptionPause(() => storage);
  save({ ...saved(), prefDescPause: 1 });
  clearOldDescriptionPause(() => storage);
  assert.equal(saved().prefDescPause, 1, 'a new visitor who turns pausing on keeps it');
  assert.doesNotThrow(() => clearOldDescriptionPause(() => { throw new Error('storage is blocked'); }));
});

for (const width of [390, 1280]) {
  test(`the first QC Platform walkthrough plays and fits the page at ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(`${baseURL}/tools`);
      await page.locator('summary', { hasText: 'A reviewer finds a rent variance' }).click();
      const video = page.getByTestId('video-qc-review');
      const figure = video.locator('xpath=ancestor::figure');
      const player = figure.locator('.able-player');
      await video.scrollIntoViewIfNeeded();
      await player.waitFor();
      const volume = player.locator('.able-volume-slider input[type="range"]');
      await volume.waitFor({ state: 'attached' });
      assert.deepEqual(await volume.evaluate((input) => {
        const style = getComputedStyle(input);
        return [style.writingMode, style.direction];
      }), ['vertical-lr', 'rtl'], 'the volume slider uses standard vertical range styling');
      assert.ok((await figure.ariaSnapshot()).includes('figure "A reviewer finds a rent variance"'),
        'QC walkthrough is identified by its descriptive figure title');
      assert.equal(await player.getByRole('button', { name: 'Play', exact: true }).count(), 1);
      assert.equal(await player.getByRole('slider', { name: 'video timeline' }).count(), 1);
      assert.equal(await video.locator('track').count(), 0, 'no text track repeats the words burned into the picture');
      assert.equal(await player.getByRole('button', { name: /descriptions|captions/ }).count(), 0);
      assert.match(await video.getAttribute('poster'), /videos\/qc-platform\/01-rent-variance\.jpg$/);
      assert.equal(await page.locator('#site-nav a', { hasText: 'Software' }).count(), 0);
      const duration = await video.evaluate((element) => new Promise((resolve) => {
        if (element.readyState >= 1) resolve(element.duration);
        else element.addEventListener('loadedmetadata', () => resolve(element.duration), { once: true });
      }));
      const manifestResponse = await page.request.get(`${baseURL}/videos/qc-platform/videos.json`);
      assert.ok(manifestResponse.ok(), 'the video manifest is served');
      const manifest = await manifestResponse.json();
      const [first] = manifest;
      assert.ok(duration > 0 && Math.abs(duration - first.duration) < 1, 'first walkthrough duration matches the exported recording');
      const section = page.getByRole('region', { name: 'Benefits Quality Control System video walkthroughs' });
      assert.equal(await section.locator('video').count(), manifest.length);
      assert.doesNotMatch(await section.textContent(), /no sound/i, 'the narrated videos are not called silent');
      for (const [index, clip] of manifest.entries()) {
        const recording = section.locator('video').nth(index);
        assert.equal(await recording.getAttribute('aria-label'), clip.title, `${clip.id} is listed in order with its title`);
        assert.equal(new URL(await recording.locator('source').getAttribute('src'), baseURL).pathname, `/videos/qc-platform/${clip.file}`);
        for (const extension of ['mp4', 'jpg', 'vtt', 'txt']) {
          const response = await page.request.get(`${baseURL}/videos/qc-platform/${clip.id}.${extension}`);
          assert.equal(response.status(), 200, `${clip.id}.${extension} loads`);
          assert.doesNotMatch(response.headers()['content-type'] ?? '', /text\/html/u, `${clip.id}.${extension} is not an HTML fallback`);
        }
      }
      await player.getByRole('button', { name: 'Play', exact: true }).click();
      // Two seconds in, past the first scene description: a description must not leave the video stopped.
      await page.waitForFunction(() => document.querySelector('[data-testid="video-qc-review"]').currentTime > 2);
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

test('Benefits Program Case System videos play and their files load on Tools, which offers no link to the system', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${baseURL}/tools`);
    const row = page.locator('#tool-program-cases').locator('xpath=ancestor::li');
    assert.equal(await row.getByTestId('link-tool-program-cases-run').count(), 0, 'the row shows its recordings and no link to an address that does not exist');
    const section = row.getByRole('region', { name: 'Benefits Program Case System video walkthroughs' });
    const videos = section.locator('video.tool-video');
    assert.equal(await videos.count(), PROGRAM_CASE_VIDEOS.length, 'every listed walkthrough is rendered');
    await section.locator('details').evaluateAll((details) => details.forEach((detail) => { detail.open = true; }));

    for (const { id, title } of PROGRAM_CASE_VIDEOS) {
      const video = section.getByTestId(`video-pc-${id}`);
      const expectedBase = `/videos/program-cases/${id}`;
      assert.equal(await video.getAttribute('aria-label'), title, `${id} keeps its accessible title`);
      assert.equal(new URL(await video.getAttribute('poster'), baseURL).pathname, `${expectedBase}.jpg`, `${id} uses its poster`);
      assert.equal(new URL(await video.locator('source').getAttribute('src'), baseURL).pathname, `${expectedBase}.mp4`, `${id} uses its MP4`);
      assert.equal(new URL(await video.locator('track').getAttribute('src'), baseURL).pathname, `${expectedBase}.vtt`, `${id} uses its caption track`);
      const transcriptLink = section.getByRole('link', { name: `Read the scene descriptions: ${title}` });
      assert.equal(new URL(await transcriptLink.getAttribute('href'), baseURL).pathname, `${expectedBase}.txt`, `${id} links its transcript`);
      for (const extension of ['mp4', 'jpg', 'vtt', 'txt']) {
        const response = await page.request.get(`${baseURL}${expectedBase}.${extension}`);
        assert.equal(response.status(), 200, `${id}.${extension} loads from Tools`);
        assert.doesNotMatch(response.headers()['content-type'] ?? '', /text\/html/u, `${id}.${extension} is not an HTML fallback`);
      }
      await video.evaluate((element) => {
        element.preload = 'metadata';
        element.load();
      });
      await page.waitForFunction((id) => document.querySelector(`[data-testid="video-pc-${id}"]`)?.readyState >= 1, id, { timeout: 10_000 });
      await video.scrollIntoViewIfNeeded();
      await video.evaluate(async (element) => {
        element.muted = true;
        await element.play();
      });
      await page.waitForFunction((id) => {
        const element = document.querySelector(`[data-testid="video-pc-${id}"]`);
        return element && !element.paused && element.currentTime > 0;
      }, id, { timeout: 10_000 });
      await video.evaluate((element) => element.pause());
    }
    assert.deepEqual(errors, [], 'the page raised no errors');
  } finally {
    await page.close();
  }
});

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
      const allVideos = await page.locator('.tools-item video').all();
      assert.ok(allVideos.length > 0, 'walkthrough videos remain available on the Tools page');
      for (const video of allVideos) {
        assert.equal(await video.isVisible(), false, 'walkthrough players stay closed until a visitor requests one');
      }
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
        await row.scrollIntoViewIfNeeded();
        assert.equal(await video.isVisible(), false, `${file} stays out of view until its walkthrough is requested`);
        await row.getByText(`Watch walkthrough: ${name}`, { exact: true }).click();
        await player.waitFor();
        assert.equal(await video.isVisible(), true, `${file} shows after its walkthrough is opened`);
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
