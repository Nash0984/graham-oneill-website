// The recorder behind the film-style tool videos. It drives the page the way a visitor does and keeps two things:
// clean 1920 by 1080 footage of the page (capture.mjs), and a log of every step with its time, its caption, the
// screen boxes of what the step is about and each scroll and pointer move. Nothing is drawn into the page.
// plan-film.mjs turns the log into the camera, captions and pointer, and Remotion renders the finished video.
//
// The steps are the helpers the walkthrough scripts already use: begin, say, click, check, type, choose, show,
// wheel, toTop and end. A caption still shows only while what it describes is in the frame and stays up long enough to read.
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { encodeFootage, startCapture, VIEWPORT } from './capture.mjs';
import { makeGeometry } from './frame-geometry.mjs';

/**
 * The bottom of the frame, in pixels, that holds the captions. The film draws the captions in a band there, under the
 * footage, so nothing on the page is covered; the footage shows only the frame above it. Whatever a step narrates must
 * sit above the band, and the recorder adds this much room under every page so the last lines can scroll up clear of it.
 */
export const CAPTION_ZONE = 150;

/** The tool pages' own bar at the top is 1120 pixels wide, 0.58 of the 1920 pixel page, so a bar counts from 0.4. */
const { measure, inFrame, scrollNeeded, scrollToFrame } = makeGeometry({ zone: CAPTION_ZONE, barShare: 0.4 });

/** Seconds a caption is read for: 2, or a third of a second a word plus half a second, whichever is longer. */
export const readingSeconds = (text) => Math.max(2, text.trim().split(/\s+/u).length / 3 + 0.5);

/** The words of a card, for the caption file, so a viewer who cannot see the frame still gets the story. */
export const cardText = (story) => [story.title, story.detail].filter(Boolean)
  .map((line) => (/[.?!]$/u.test(line) ? line : `${line}.`)).join(' ').replace(/\.$/u, '');

/** How long a card stays up: long enough to read its title and detail at the same pace as the captions. */
export const cardSeconds = (story) => story.hold ?? Math.max(4, cardText(story).split(/\s+/u).length / 3 + 0.5);

const boxOf = (measured) => (measured ? { x: measured.x, y: measured.top, w: measured.width, h: measured.height } : null);

/** Opens a recording browser. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to use a Chromium already on the machine. */
export async function startFilm(chromium, workDir) {
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
  const browser = await chromium.launch({ executablePath });
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  // Room under every page, so the caption bar the film adds never covers the last lines of a page scrolled to its end.
  await context.addInitScript((room) => {
    const install = () => {
      const style = document.createElement('style');
      style.textContent = `body::after { content: ''; display: block; height: ${room}px; }`;
      document.documentElement.append(style);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
    else install();
  }, CAPTION_ZONE);
  const page = await context.newPage();

  let startedAt = Date.now();
  let capture = null;
  let posterAt;
  let titleStory = null;
  let endStory = null;
  let endedAt = null;
  /** Every step, in order: caption, focus, scroll, pointer and press events, each with its time in seconds. */
  const events = [];
  /** The captions for the caption file: a text shows from its time until the next entry; empty text hides it. */
  const captions = [];
  const now = () => (Date.now() - startedAt) / 1000;
  let pointer = { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };

  // The caption on screen, and what it describes. The caption hides while the screen moves, so it never sits over
  // something else, and comes back only when what it describes is in the frame.
  let current = null;
  let shown = false;
  let shownSince = 0;
  const hiddenFor = new Map();
  const drift = new Map();

  const boxesOf = async (anchors) => (await Promise.all(anchors.map((anchor) => measure(anchor).catch(() => null)))).map(boxOf).filter(Boolean);

  async function letRead() {
    if (!shown || !current) return;
    const wait = readingSeconds(current.text) * 1000 - (Date.now() - shownSince);
    if (wait > 0) await page.waitForTimeout(wait);
  }
  async function showCaption() {
    if (!current || shown) return;
    shown = true;
    shownSince = Date.now();
    captions.push({ at: now(), text: current.text });
    events.push({ k: 'caption', t: now(), text: current.text, boxes: await boxesOf(current.anchors) });
  }
  async function hideCaption() {
    if (!shown) return;
    await letRead();
    shown = false;
    captions.push({ at: now(), text: '' });
    events.push({ k: 'caption-off', t: now() });
  }
  /** Brings the caption back after the screen moves, when what it describes is in the frame. */
  async function restoreCaption() {
    if (current && !shown && (await inFrame(current.anchors, 0, CAPTION_ZONE))) await showCaption();
  }
  // Every quarter second, notes a caption that sits over something it describes that is not in the frame.
  const watch = new AbortController();
  const watcher = (async () => {
    while (!watch.signal.aborted) {
      await page.waitForTimeout(250);
      // The caption checked is held, because a step can change or end it while the check runs; a caption that changed
      // or hid meanwhile is not counted.
      const watched = current;
      if (!watch.signal.aborted && shown && watched?.anchors.length && !(await inFrame(watched.anchors, 0, CAPTION_ZONE).catch(() => true))
        && watched === current && shown) {
        const where = await Promise.all(watched.anchors.map((anchor) => measure(anchor).catch(() => null)));
        const seen = drift.get(watched.text) ?? { seconds: 0 };
        drift.set(watched.text, { seconds: seen.seconds + 0.25, at: now().toFixed(1), where: JSON.stringify(where) });
      }
      if (!watch.signal.aborted && current && !shown) hiddenFor.set(current.text, (hiddenFor.get(current.text) ?? 0) + 0.25);
    }
  })();

  /** Moves the real mouse and logs where it started, where it went and when, for the pointer the film draws. */
  async function moveMouse(x, y, steps) {
    const from = pointer;
    const t0 = now();
    await page.mouse.move(x, y, { steps });
    events.push({ k: 'pointer', t0, t1: now(), from, to: { x, y } });
    pointer = { x, y };
  }
  const press = async () => { events.push({ k: 'press', t: now() }); await page.mouse.down(); };
  const release = async () => { await page.mouse.up(); events.push({ k: 'release', t: now() }); };
  const focusOn = async (locators, why) => {
    const boxes = await boxesOf([locators].flat());
    if (boxes.length) events.push({ k: 'focus', t: now(), why, boxes });
  };

  const helpers = {
    page,
    /**
     * Opens the first page after loading the tool once, so the video starts on a ready page and the tool opens
     * without a loading screen. Footage and the log start from here; the title card is added in the film.
     */
    async begin(url, toolLink, story) {
      await page.goto(url, { waitUntil: 'networkidle' });
      const toolUrl = await toolLink.getAttribute('href');
      if (toolUrl) await page.goto(new URL(toolUrl, page.url()).href, { waitUntil: 'networkidle' });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      titleStory = story ?? null;
      capture = await startCapture(page, path.join(workDir, 'frames'));
      await page.waitForTimeout(250);
      startedAt = Date.now();
      // The title card is still dissolving away for the first 0.6 seconds of footage; the first caption waits for it.
      await page.waitForTimeout(750);
    },
    /** Ends the video: the footage stops after the step caption hides, and the film closes on a card with the outcome. */
    async end(story) {
      await hideCaption();
      current = null;
      endStory = story;
      await page.waitForTimeout(700);
      endedAt = Date.now();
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
      // A new page can leave what the caption describes under the caption bar: the visitor scrolls it up first.
      if (current.anchors.length && !(await inFrame(current.anchors, 0, CAPTION_ZONE))) {
        const distance = await scrollToFrame(current.anchors, CAPTION_ZONE);
        if (distance > 0) await helpers.wheel(distance);
      }
      await showCaption();
      if (current.anchors.length) await focusOn(current.anchors, 'say');
    },
    pause: (ms) => page.waitForTimeout(ms),
    /** Waits out what is left of the reading time of the caption on screen, for a step that should land only after it. */
    readOut: () => letRead(),
    /** Reads a line of text from the page, so a caption repeats what the tool says today. */
    async textOf(locator) { return (await locator.first().innerText()).replace(/\s+/gu, ' ').trim(); },
    /** Marks this moment as the frame for the poster image. */
    markPoster() { posterAt = now() + 0.5; },
    /** Moves the real mouse to a control in small steps, as a hand would, and waits for the viewer to see it. */
    async pointAt(locator) {
      const distance = await scrollNeeded(locator, CAPTION_ZONE);
      if (distance) await helpers.wheel(distance);
      const box = await locator.boundingBox();
      if (!box) return;
      await focusOn(locator, 'point');
      await moveMouse(box.x + Math.min(box.width / 2, 40), box.y + box.height / 2, 24);
      await page.waitForTimeout(250);
    },
    /**
     * Clicks a control. A caption given as next replaces the old one: the old caption hides as the page changes, so it
     * never sits over the new page, and the new one shows once the page is ready. It can be a function that reads the
     * new page. Its anchor is what it describes. With next false the page changes and the caption is left to a
     * later say, after the part it describes has been scrolled into view.
     */
    async click(locator, next, anchor) {
      await helpers.pointAt(locator);
      const box = await locator.boundingBox();
      if (box) {
        await press();
        await page.waitForTimeout(90);
        if (next !== undefined) await hideCaption();
        await release();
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
     * Scrolls the page with the mouse wheel in eased ticks, so the page glides as a trackpad scroll does. The mouse
     * moves over the page first, so the wheel acts on the content under it.
     */
    async wheel(distance) {
      // The caption stays when what it describes is in the frame before and after the scroll, and so all along it.
      if (current && shown && !((await inFrame(current.anchors, 0, CAPTION_ZONE)) && (await inFrame(current.anchors, distance, CAPTION_ZONE)))) await hideCaption();
      // A scroll that takes what the caption describes out of the frame moves the story on: that caption is over.
      if (current && !(await inFrame(current.anchors, distance, CAPTION_ZONE))) current = null;
      await moveMouse(VIEWPORT.width - 140, VIEWPORT.height / 2, 20);
      await page.waitForTimeout(180);
      const t0 = now();
      const ticks = Math.min(36, Math.max(8, Math.round(Math.abs(distance) / 40)));
      const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
      let sent = 0;
      for (let tick = 1; tick <= ticks; tick += 1) {
        const target = Math.round(distance * ease(tick / ticks));
        if (target !== sent) await page.mouse.wheel(0, target - sent);
        sent = target;
        await page.waitForTimeout(28);
      }
      events.push({ k: 'scroll', t0, t1: now(), dy: distance });
      await page.waitForTimeout(450);
      // A caption that stayed up through the scroll now has its subjects somewhere else on the screen.
      if (current && shown) events.push({ k: 'caption-update', t: now(), boxes: await boxesOf(current.anchors) });
      await restoreCaption();
    },
    /**
     * Scrolls a part of the page toward the top of the frame with the wheel. It stops just below any bar that
     * stays at the top of the screen, such as a tool's sticky bar, so the part is not hidden under it.
     */
    async show(locator) {
      const box = await measure(locator);
      const distance = box ? Math.round(box.top - box.covered - 24) : 0;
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

  async function finish(footagePath) {
    const endMs = endedAt ?? Date.now();
    watch.abort();
    await watcher;
    const frames = await capture.stop();
    await context.close();
    await browser.close();
    const lost = [...drift].filter(([, found]) => found.seconds > 0.5);
    if (lost.length) {
      throw new Error(`A caption sat over something it describes that was not in the frame:\n${lost
        .map(([text, found]) => `  ${found.seconds.toFixed(2)} s, last at ${found.at} s: ${text}\n    ${found.where}`).join('\n')}`);
    }
    for (const [text, seconds] of hiddenFor) if (seconds > 2.5) console.warn(`  caption hidden ${seconds.toFixed(1)} s: ${text}`);
    encodeFootage(frames, startedAt, endMs, path.join(workDir, 'frames.ffconcat'), footagePath);
    return { events, captions, titleStory, endStory, posterAt, footageSeconds: (endMs - startedAt) / 1000, viewport: VIEWPORT };
  }

  return { ...helpers, finish };
}
