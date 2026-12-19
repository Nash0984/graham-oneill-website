// Shared steps for the tool walkthrough videos: a browser that records, a title card that sets out whose story the
// video tells and an end card with the outcome, a step caption at the bottom of the frame, a pointer dot that moves to
// each control before it is used, and the MP4, poster and caption files made from the recording.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { resolveExecutable } from '../../../../scripts/resolve-executable.mjs';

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

/**
 * Builds a WebVTT file from step captions. A caption shows until the next entry starts or the video ends; an entry
 * with no text marks a moment the caption was hidden, so no cue covers it.
 */
export function buildVtt(captions, endSeconds) {
  const spans = [];
  captions.forEach((caption, index) => {
    if (!caption.text) return;
    const end = index + 1 < captions.length ? captions[index + 1].at : endSeconds;
    const last = spans.at(-1);
    if (last && last.text === caption.text && caption.at - last.end < 0.2) last.end = end;
    else spans.push({ at: caption.at, end, text: caption.text });
  });
  const cues = spans
    .filter((span) => span.end - span.at >= 0.2)
    .map((span, index) => `${index + 1}\n${vttTime(span.at)} --> ${vttTime(span.end)}\n${span.text}`);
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
      /* Room under the page, so the caption bar never covers the last lines of a page scrolled to its end. */
      body::after { content: ''; display: block; height: 96px; }
      #walkthrough-pointer { position: fixed; width: 22px; height: 22px; margin: -11px 0 0 -11px;
        border-radius: 50%; background: rgba(37, 99, 235, 0.35); border: 3px solid #2563eb;
        z-index: 2147483646; pointer-events: none; left: 640px; top: 400px;
        transition: transform 120ms ease, background 120ms ease; }
      #walkthrough-pointer.pressed { transform: scale(0.7); background: rgba(37, 99, 235, 0.7); }
      #walkthrough-card { position: fixed; inset: 0; z-index: 2147483647; display: flex; flex-direction: column;
        justify-content: center; padding: 0 120px; background: var(--bg, #f0f0ec); color: var(--text, #2e2e2a);
        border-top: 8px solid var(--rust, #914734); pointer-events: none; opacity: 0; transition: opacity 450ms ease; }
      #walkthrough-card.instant { transition: none; }
      #walkthrough-card .card-label { margin: 0 0 18px; color: var(--rust, #914734);
        font: 700 18px/1.2 var(--sans, system-ui, sans-serif); letter-spacing: .08em; text-transform: uppercase; }
      #walkthrough-card .card-title { margin: 0; max-width: 980px; color: var(--ink, #28312a);
        font: 600 48px/1.15 var(--serif, Georgia, serif); letter-spacing: -.018em; }
      #walkthrough-card .card-detail { margin: 26px 0 0; max-width: 900px; color: var(--muted, #5d5d52);
        font: 400 26px/1.4 var(--sans, system-ui, sans-serif); }
      #walkthrough-card .card-where { margin: 48px 0 0; padding-top: 18px; max-width: 900px;
        border-top: 1px solid var(--rule, #cac9c0); color: var(--link, #633a32);
        font: 600 20px/1.3 var(--sans, system-ui, sans-serif); }`;
    const caption = document.createElement('div');
    caption.id = 'walkthrough-caption';
    const pointer = document.createElement('div');
    pointer.id = 'walkthrough-pointer';
    const card = document.createElement('div');
    card.id = 'walkthrough-card';
    card.setAttribute('aria-hidden', 'true');
    document.documentElement.append(style, caption, pointer, card);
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

/** The bottom of the frame the caption bar covers. A thing narrated must sit above it. */
const CAPTION_ZONE = 96;

/** How much of a thing must be in the frame, in pixels, for a viewer to see it: all of a short thing, a slice of a tall one. */
const SEEN = 160;

/** Where a locator's element sits in the frame, and how far down a bar that stays at the top of the screen reaches. Null when it is missing. */
async function measure(locator) {
  if (!(await locator.count())) return null;
  return locator.first().evaluate((element) => {
    let covered = 0;
    for (const bar of document.querySelectorAll('body *')) {
      const style = getComputedStyle(bar);
      if (style.position !== 'sticky' && style.position !== 'fixed') continue;
      const top = Number.parseFloat(style.top);
      const box = bar.getBoundingClientRect();
      if (!Number.isFinite(top) || top > 200 || box.height > 200 || box.width < innerWidth * 0.6) continue;
      covered = Math.max(covered, top + box.height);
    }
    const box = element.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom, height: box.height, covered, viewport: innerHeight };
  });
}

/**
 * Whether every locator's element is in the part of the frame a viewer sees: below any bar that stays at the top
 * of the screen, above the caption bar and at least partly on screen. A missing element is not on screen. `scrolled`
 * asks about the frame after the page scrolls down by that many pixels.
 */
async function inFrame(locators, scrolled = 0) {
  for (const locator of locators) {
    const box = await measure(locator);
    if (!box || box.height <= 0) return false;
    const shown = Math.min(box.bottom - scrolled, box.viewport - CAPTION_ZONE) - Math.max(box.top - scrolled, box.covered);
    if (shown < Math.min(box.height, SEEN) - 1) return false;
  }
  return true;
}

/** The smallest scroll, in pixels, that puts the whole of a control in the frame; 0 when it is there. */
async function scrollNeeded(locator) {
  const box = await measure(locator);
  if (!box) return 0;
  const floor = box.viewport - CAPTION_ZONE;
  if (box.top < box.covered + 8) return Math.round(box.top - box.covered - 24);
  if (box.bottom > floor) return Math.round(Math.min(box.bottom - floor + 16, box.top - box.covered - 24));
  return 0;
}

/**
 * The smallest scroll, in pixels, that puts every locator's element in the frame as inFrame counts it: all of a short
 * element, or its first SEEN pixels of a tall one, above the caption bar and below any bar at the top of the screen.
 * 0 when they are all in the frame already or cannot all fit.
 */
async function scrollToFrame(locators) {
  const boxes = (await Promise.all(locators.map((locator) => measure(locator)))).filter((box) => box && box.height > 0);
  if (!boxes.length) return 0;
  const below = Math.max(...boxes.map((box) => box.top + Math.min(box.height, SEEN) - (box.viewport - CAPTION_ZONE) + 16));
  const room = Math.min(...boxes.map((box) => box.top - box.covered - 24));
  if (below <= 0 || room < below) return 0;
  return Math.round(below);
}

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
  // The caption on screen, and what it describes. The caption hides while the screen moves, so it never sits over
  // something else, and comes back only when what it describes is in the frame.
  let current = null;
  let shown = false;
  const hiddenFor = new Map();
  const drift = new Map();
  const now = () => (Date.now() - startedAt) / 1000;
  const paint = (text, visible) => page.evaluate(([value, on]) => {
    const caption = document.getElementById('walkthrough-caption');
    if (!caption) return;
    if (value !== null) caption.textContent = value;
    caption.style.opacity = on ? '1' : '0';
  }, [text, visible]);
  /** Shows or hides the full-frame card. Instant skips the fade, for the first frame of the video. */
  const paintCard = (story, visible, instant = false) => page.evaluate(([value, on, now]) => {
    const card = document.getElementById('walkthrough-card');
    if (!card) return;
    if (value) {
      card.replaceChildren();
      for (const [className, text] of [['card-label', value.label], ['card-title', value.title],
        ['card-detail', value.detail], ['card-where', value.where]]) {
        if (!text) continue;
        const line = document.createElement('p');
        line.className = className;
        line.textContent = text;
        card.append(line);
      }
    }
    card.classList.toggle('instant', now);
    card.style.opacity = on ? '1' : '0';
  }, [story, visible, instant]);
  /** The words of a card, for the caption file, so a viewer who cannot see the frame still gets the story. */
  const cardText = (story) => [story.title, story.detail].filter(Boolean)
    .map((line) => (/[.?!]$/u.test(line) ? line : `${line}.`)).join(' ').replace(/\.$/u, '');
  /**
   * Waits until the caption on screen has been up long enough to read: 2 seconds, or a third of a second a word
   * plus half a second, whichever is longer. Captions that change faster than people read get skipped.
   */
  let shownSince = 0;
  /** How long a card stays up: long enough to read its title and detail at the same pace as the captions. */
  const cardHold = (story) => story.hold ?? Math.max(4, cardText(story).split(/\s+/u).length / 3 + 0.5) * 1000;
  async function letRead() {
    if (!shown || !current) return;
    const words = current.text.split(/\s+/u).length;
    const wait = Math.max(2, words / 3 + 0.5) * 1000 - (Date.now() - shownSince);
    if (wait > 0) await page.waitForTimeout(wait);
  }
  async function showCaption() {
    if (!current || shown) return;
    shown = true;
    shownSince = Date.now();
    captions.push({ at: now(), text: current.text });
    await paint(null, true);
  }
  async function hideCaption() {
    if (!shown) return;
    await letRead();
    shown = false;
    captions.push({ at: now(), text: '' });
    await paint(null, false);
  }
  /** Brings the caption back after the screen moves, when what it describes is in the frame. */
  async function restoreCaption() {
    if (current && !shown && (await inFrame(current.anchors))) await showCaption();
  }
  // Every quarter second, notes a caption that sits over something it describes that is not in the frame.
  const watch = new AbortController();
  const watcher = (async () => {
    while (!watch.signal.aborted) {
      await page.waitForTimeout(250);
      // The caption checked is held, because a step can change or end it while the check runs; a caption that changed
      // or hid meanwhile is not counted.
      const watched = current;
      if (!watch.signal.aborted && shown && watched?.anchors.length && !(await inFrame(watched.anchors).catch(() => true))
        && watched === current && shown) {
        const where = await Promise.all(watched.anchors.map((anchor) => measure(anchor).catch(() => null)));
        const seen = drift.get(watched.text) ?? { seconds: 0 };
        drift.set(watched.text, { seconds: seen.seconds + 0.25, at: now().toFixed(1), where: JSON.stringify(where) });
      }
      if (!watch.signal.aborted && current && !shown) hiddenFor.set(current.text, (hiddenFor.get(current.text) ?? 0) + 0.25);
    }
  })();

  const helpers = {
    page,
    /**
     * Opens the first page after loading the tool once, so the video starts on a ready page and the
     * tool opens without a loading screen. The video and its captions start from here.
     */
    async begin(url, toolLink, story) {
      await page.goto(url, { waitUntil: 'networkidle' });
      const toolUrl = await toolLink.getAttribute('href');
      if (toolUrl) await page.goto(new URL(toolUrl, page.url()).href, { waitUntil: 'networkidle' });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      if (!story) { startedAt = Date.now(); return; }
      // The title card covers the page from the first frame, then fades to the page the person starts on.
      await paintCard(story, true, true);
      await page.waitForTimeout(120);
      startedAt = Date.now();
      captions.push({ at: 0, text: cardText(story) });
      await page.waitForTimeout(cardHold(story));
      captions.push({ at: now(), text: '' });
      await paintCard(null, false);
      await page.waitForTimeout(700);
    },
    /**
     * Ends the video on a card with what the person came away with. The step caption hides first, so the card is the
     * only words on screen, and the caption file carries the same words.
     */
    async end(story) {
      await hideCaption();
      current = null;
      await paintCard(story, true);
      await page.waitForTimeout(500);
      captions.push({ at: now(), text: cardText(story) });
      await page.waitForTimeout(cardHold(story));
    },
    /**
     * Shows a step caption and notes when it started, for the caption file. A closing full stop is dropped. The anchor
     * is what the caption describes, a locator or a list of them: the caption hides whenever the screen moves
     * and comes back only while every anchor is in the frame, and finishing fails if one was out of it for long.
     */
    async say(value, anchor) {
      const text = value.replace(/\.$/u, '');
      await letRead();
      current = { text, anchors: [anchor].flat().filter(Boolean) };
      shown = false;
      // A page that is still loading shows no caption: the words wait for what they describe.
      for (const locator of current.anchors) await locator.first().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
      await paint(text, false);
      // A new page can leave what the caption describes under the caption bar: the visitor scrolls it up first.
      if (current.anchors.length && !(await inFrame(current.anchors))) {
        const distance = await scrollToFrame(current.anchors);
        if (distance > 0) await helpers.wheel(distance);
      }
      await showCaption();
    },
    pause: (ms) => page.waitForTimeout(ms),
    /** Waits out what is left of the reading time of the caption on screen, for a step that should land only after it. */
    readOut: () => letRead(),
    /** Reads a line of text from the page, so a caption repeats what the tool says today. */
    async textOf(locator) { return (await locator.first().innerText()).replace(/\s+/gu, ' ').trim(); },
    /** Marks this moment as the frame for the poster image. */
    markPoster() { posterAt = (Date.now() - startedAt) / 1000 + 0.5; },
    /** Moves the real mouse to a control in small steps, as a hand would, and waits for the viewer to see it. */
    async pointAt(locator) {
      const distance = await scrollNeeded(locator);
      if (distance) await helpers.wheel(distance);
      const box = await locator.boundingBox();
      if (!box) return;
      await page.mouse.move(box.x + Math.min(box.width / 2, 40), box.y + box.height / 2, { steps: 24 });
      await page.waitForTimeout(250);
    },
    /**
     * Clicks a control. A caption given as next replaces the old one: the old caption hides as the page changes, so it
     * never sits over the new page, and the new one shows once the page is ready. It can be a function that reads the
     * new page. Its anchor is what it describes. With next false the page changes and the caption is left to a
     * later say, after the part it describes has been scrolled into view.
     */
    async click(locator, next, anchor) {
      // The pointer travels to the control while the caption is still being read; hideCaption below waits out what is left.
      await helpers.pointAt(locator);
      const box = await locator.boundingBox();
      if (box) {
        await page.mouse.down();
        await page.waitForTimeout(90);
        if (next !== undefined) await hideCaption();
        await page.mouse.up();
      } else {
        if (next !== undefined) await hideCaption();
        await locator.click();
      }
      // With next false the caption's part of the story is over: it is not waiting to come back.
      if (next === false) current = null;
      if (next) await helpers.say(typeof next === 'function' ? await next() : next, anchor);
      await page.waitForTimeout(500);
    },
    async check(locator) { await helpers.pointAt(locator); await locator.check(); await page.waitForTimeout(400); },
    async type(locator, text) {
      await helpers.pointAt(locator);
      await locator.click();
      await locator.pressSequentially(text, { delay: 90 });
      await page.waitForTimeout(300);
    },
    async choose(locator, label) { await helpers.pointAt(locator); await locator.selectOption({ label }); await page.waitForTimeout(500); },
    /**
     * Scrolls the page with the mouse wheel, in small ticks, the way a visitor does. The mouse moves over the
     * page first, so the wheel acts on the content under it.
     */
    async wheel(distance) {
      // The caption stays when what it describes is in the frame before and after the scroll, and so all along it.
      if (current && shown && !((await inFrame(current.anchors)) && (await inFrame(current.anchors, distance)))) await hideCaption();
      // A scroll that takes what the caption describes out of the frame moves the story on: that caption is over.
      if (current && !(await inFrame(current.anchors, distance))) current = null;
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
      await page.waitForTimeout(450);
      await restoreCaption();
    },
    /**
     * Scrolls a part of the page toward the top of the frame with the wheel. It stops just below any bar that
     * stays at the top of the screen, such as a tool's sticky bar, so the part is not hidden under it.
     */
    async show(locator) {
      const distance = await locator.evaluate((element) => {
        let covered = 0;
        for (const bar of document.querySelectorAll('body *')) {
          const style = getComputedStyle(bar);
          if (style.position !== 'sticky' && style.position !== 'fixed') continue;
          const top = Number.parseFloat(style.top);
          const box = bar.getBoundingClientRect();
          if (!Number.isFinite(top) || top > 200 || box.height > 200 || box.width < innerWidth * 0.6) continue;
          covered = Math.max(covered, top + box.height);
        }
        return Math.round(element.getBoundingClientRect().top - covered - 24);
      });
      if (Math.abs(distance) > 8) await helpers.wheel(distance);
      // Moving on to a new part of the page ends a caption whose part scrolled away; the next say starts the new one.
      if (current && !shown) current = null;
    },
    /** Scrolls back to the top of the page with the wheel. */
    async toTop() {
      const distance = await page.evaluate(() => window.scrollY);
      if (distance > 8) await helpers.wheel(-distance);
    },
  };

  async function finish() {
    const endSeconds = (Date.now() - startedAt) / 1000;
    watch.abort();
    await watcher;
    await context.close();
    await browser.close();
    const lost = [...drift].filter(([, found]) => found.seconds > 0.5);
    if (lost.length) {
      throw new Error(`A caption sat over something it describes that was not in the frame:\n${lost
        .map(([text, found]) => `  ${found.seconds.toFixed(2)} s, last at ${found.at} s: ${text}\n    ${found.where}`).join('\n')}`);
    }
    for (const [text, seconds] of hiddenFor) if (seconds > 2.5) console.warn(`  caption hidden ${seconds.toFixed(1)} s: ${text}`);
    const recorded = readdirSync(workDir).find((name) => name.endsWith('.webm'));
    if (!recorded) throw new Error(`No recording was saved in ${workDir}`);
    const webm = path.join(workDir, 'recording.webm');
    renameSync(path.join(workDir, recorded), webm);
    return { webm, captions, endSeconds, posterAt, trimSeconds: (startedAt - videoStartedAt) / 1000 };
  }

  return { ...helpers, finish };
}

function ffmpeg(args) {
  const result = spawnSync(resolveExecutable('ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ffmpeg ${args.join(' ')}`);
}

/**
 * The scene descriptions as plain text: each caption once, in order, a blank line between them. Pages link this file
 * for people who would rather read the walkthrough than watch it.
 */
export function buildText(captions) {
  const lines = [];
  for (const { text } of captions) if (text && text !== lines.at(-1)) lines.push(text);
  return `${lines.map((line) => (/[.?!]$/u.test(line) ? line : `${line}.`)).join('\n\n')}\n`;
}

/** Writes the MP4 (H.264, no sound), a poster image, the caption file and the scene descriptions next to each other. */
export function saveVideo({ webm, captions, endSeconds, posterAt, trimSeconds = 0 }, outDir, name) {
  mkdirSync(outDir, { recursive: true });
  const mp4 = path.join(outDir, `${name}.mp4`);
  ffmpeg(['-ss', trimSeconds.toFixed(3), '-i', webm, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p',
    '-r', '25', '-movflags', '+faststart', mp4]);
  ffmpeg(['-ss', String(posterAt ?? Math.max(0, endSeconds - 2)), '-i', mp4, '-frames:v', '1', '-q:v', '4',
    path.join(outDir, `${name}-poster.jpg`)]);
  writeFileSync(path.join(outDir, `${name}.vtt`), buildVtt(captions, endSeconds));
  writeFileSync(path.join(outDir, `${name}.txt`), buildText(captions));
  return { mp4, seconds: endSeconds };
}
