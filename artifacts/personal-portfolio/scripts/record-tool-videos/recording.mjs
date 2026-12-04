// Shared steps for the tool walkthrough videos: a browser that records, a step caption at the
// bottom of the frame, a pointer dot that moves to each control before it is used, and the MP4,
// poster and caption files made from the recording.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const VIEWPORT = { width: 1280, height: 800 };

/** Formats seconds as a WebVTT time, such as 00:01:05.250. */
export function vttTime(seconds) {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}.${pad(ms, 3)}`;
}

/** Builds a WebVTT file from step captions, each shown until the next one starts or the video ends. */
export function buildVtt(captions, endSeconds) {
  const cues = captions.map((caption, index) => {
    const end = index + 1 < captions.length ? captions[index + 1].at : endSeconds;
    return `${index + 1}\n${vttTime(caption.at)} --> ${vttTime(end)}\n${caption.text}`;
  });
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}

/** The caption bar and pointer dot, added to every page the recording opens. */
const OVERLAY = () => {
  const install = () => {
    if (document.getElementById('walkthrough-caption')) return;
    const style = document.createElement('style');
    style.textContent = `
      #walkthrough-caption { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%);
        max-width: 80%; padding: 10px 18px; border-radius: 6px; background: rgba(17, 24, 39, 0.92);
        color: #fff; font: 600 20px/1.35 system-ui, sans-serif; text-align: center; z-index: 2147483647;
        pointer-events: none; opacity: 0; transition: opacity 200ms; }
      #walkthrough-pointer { position: fixed; width: 22px; height: 22px; margin: -11px 0 0 -11px;
        border-radius: 50%; background: rgba(37, 99, 235, 0.35); border: 3px solid #2563eb;
        z-index: 2147483646; pointer-events: none; left: 640px; top: 400px;
        transition: transform 120ms ease, background 120ms ease; }
      #walkthrough-pointer.pressed { transform: scale(0.7); background: rgba(37, 99, 235, 0.7); }`;
    const caption = document.createElement('div');
    caption.id = 'walkthrough-caption';
    const pointer = document.createElement('div');
    pointer.id = 'walkthrough-pointer';
    document.documentElement.append(style, caption, pointer);
    // The dot follows the real mouse, so it travels to a control the way a hand would.
    addEventListener('mousemove', (event) => {
      pointer.style.left = `${event.clientX}px`;
      pointer.style.top = `${event.clientY}px`;
    }, true);
    addEventListener('mousedown', () => pointer.classList.add('pressed'), true);
    addEventListener('mouseup', () => pointer.classList.remove('pressed'), true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
};

/** Opens a recording browser. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to use a Chromium already on the machine. */
export async function startRecording(chromium, workDir) {
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
  const browser = await chromium.launch({ executablePath });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    reducedMotion: 'no-preference',
    recordVideo: { dir: workDir, size: VIEWPORT },
  });
  await context.addInitScript(OVERLAY);
  const page = await context.newPage();
  const videoStartedAt = Date.now();
  let startedAt = videoStartedAt;
  const captions = [];
  let posterAt;

  const helpers = {
    page,
    /**
     * Opens the first page after loading the tool once, so the video starts on a ready page and the
     * tool opens without a loading screen. The video and its captions start from here.
     */
    async begin(url, toolLink) {
      await page.goto(url, { waitUntil: 'networkidle' });
      const toolUrl = await toolLink.getAttribute('href');
      if (toolUrl) await page.goto(new URL(toolUrl, page.url()).href, { waitUntil: 'networkidle' });
      await page.goto(url, { waitUntil: 'networkidle' });
      startedAt = Date.now();
    },
    /** Shows a step caption and notes when it started, for the caption file. A closing full stop is dropped. */
    async say(value) {
      const text = value.replace(/\.$/u, '');
      captions.push({ at: (Date.now() - startedAt) / 1000, text });
      await page.evaluate((value) => {
        const caption = document.getElementById('walkthrough-caption');
        if (!caption) return;
        caption.textContent = value;
        caption.style.opacity = '1';
      }, text);
    },
    pause: (ms) => page.waitForTimeout(ms),
    /** Reads a line of text from the page, so a caption repeats what the tool says today. */
    async textOf(locator) { return (await locator.first().innerText()).replace(/\s+/gu, ' ').trim(); },
    /** Marks this moment as the frame for the poster image. */
    markPoster() { posterAt = (Date.now() - startedAt) / 1000 + 0.5; },
    /** Moves the real mouse to a control in small steps, as a hand would, and waits for the viewer to see it. */
    async pointAt(locator) {
      await locator.scrollIntoViewIfNeeded();
      const box = await locator.boundingBox();
      if (!box) return;
      await page.mouse.move(box.x + Math.min(box.width / 2, 40), box.y + box.height / 2, { steps: 24 });
      await page.waitForTimeout(250);
    },
    /**
     * Clicks a control. A caption given as next shows as soon as the page changes, so the old step's caption
     * never sits over the new page. It can be a function that reads the new page.
     */
    async click(locator, next) {
      await helpers.pointAt(locator);
      const box = await locator.boundingBox();
      if (box) {
        await page.mouse.down();
        await page.waitForTimeout(90);
        await page.mouse.up();
      } else await locator.click();
      if (next) await helpers.say(typeof next === 'function' ? await next() : next);
      await page.waitForTimeout(900);
    },
    async check(locator) { await helpers.pointAt(locator); await locator.check(); await page.waitForTimeout(600); },
    async type(locator, text) {
      await helpers.pointAt(locator);
      await locator.click();
      await locator.pressSequentially(text, { delay: 90 });
      await page.waitForTimeout(500);
    },
    async choose(locator, label) { await helpers.pointAt(locator); await locator.selectOption({ label }); await page.waitForTimeout(900); },
    /**
     * Scrolls the page with the mouse wheel, in small ticks, the way a visitor does. The mouse moves over the
     * page first, so the wheel acts on the content under it.
     */
    async wheel(distance) {
      await page.mouse.move(VIEWPORT.width - 140, VIEWPORT.height / 2, { steps: 20 });
      await page.waitForTimeout(180);
      const tick = 110;
      let left = Math.abs(distance);
      while (left > 0) {
        const step = Math.min(tick, left);
        await page.mouse.wheel(0, Math.sign(distance) * step);
        left -= step;
        await page.waitForTimeout(45);
      }
      await page.waitForTimeout(700);
    },
    /** Scrolls a part of the page toward the top of the frame with the wheel. */
    async show(locator) {
      const distance = await locator.evaluate((element) => Math.round(element.getBoundingClientRect().top - 24));
      if (Math.abs(distance) > 8) await helpers.wheel(distance);
    },
    /** Scrolls back to the top of the page with the wheel. */
    async toTop() {
      const distance = await page.evaluate(() => window.scrollY);
      if (distance > 8) await helpers.wheel(-distance);
    },
  };

  async function finish() {
    const endSeconds = (Date.now() - startedAt) / 1000;
    await context.close();
    await browser.close();
    const recorded = readdirSync(workDir).find((name) => name.endsWith('.webm'));
    if (!recorded) throw new Error(`No recording was saved in ${workDir}`);
    const webm = path.join(workDir, 'recording.webm');
    renameSync(path.join(workDir, recorded), webm);
    return { webm, captions, endSeconds, posterAt, trimSeconds: (startedAt - videoStartedAt) / 1000 };
  }

  return { ...helpers, finish };
}

function ffmpeg(args) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ffmpeg ${args.join(' ')}`);
}

/** Writes the MP4 (H.264, no sound), a poster image and the caption file next to each other. */
export function saveVideo({ webm, captions, endSeconds, posterAt, trimSeconds = 0 }, outDir, name) {
  mkdirSync(outDir, { recursive: true });
  const mp4 = path.join(outDir, `${name}.mp4`);
  ffmpeg(['-ss', trimSeconds.toFixed(3), '-i', webm, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p',
    '-r', '25', '-movflags', '+faststart', mp4]);
  ffmpeg(['-ss', String(posterAt ?? Math.max(0, endSeconds - 2)), '-i', mp4, '-frames:v', '1', '-q:v', '4',
    path.join(outDir, `${name}-poster.jpg`)]);
  writeFileSync(path.join(outDir, `${name}.vtt`), buildVtt(captions, endSeconds));
  return { mp4, seconds: endSeconds };
}
