// Records the SNAP quality control review video on the Tools page.
//
// One run shows the whole path in the QC platform: a QC reviewer signs in, adds a passkey,
// fixes a case a supervisor returned and sends it back; then a QC supervisor signs in,
// adds a passkey, reviews the case and clears it. The cases are the fictional Example
// State sample cases.
//
// Run it against a fresh copy of the platform, because each sample sign-in can add a
// passkey only once:
//   1. In a qc_platform checkout: remove data/training-pgdata, then run
//      `npm run sandbox:load && npm run training:start`.
//   2. Here: `pnpm --filter @workspace/personal-portfolio run videos:record-qc-review`.
//
// Settings, all optional:
//   QC_PLATFORM_URL  the platform address (default http://localhost:3000). Passkeys need
//                    localhost or an https address.
//   PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH or CHROMIUM_PATH
//                    a Chromium program, when Playwright's own browser is missing (as in the tests).
//
// It writes public/videos/snap-quality-control-review.mp4 and its poster image. It needs
// ffmpeg on the PATH.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE = process.env.QC_PLATFORM_URL ?? 'http://localhost:3000';
const SIZE = { width: 1280, height: 800 };
const here = path.dirname(fileURLToPath(import.meta.url));
const videosDir = path.resolve(here, '../public/videos');
const VIDEO = path.join(videosDir, 'snap-quality-control-review.mp4');
const POSTER = path.join(videosDir, 'snap-quality-control-review-poster.jpg');
const workDir = mkdtempSync(path.join(tmpdir(), 'qc-review-video-'));

// The note the reviewer adds after the supervisor's return. The figures match the sample case.
const WAGE_NOTE =
  ' Wage check after the return: the reviewer used the two December 2026 pay stubs in the certification file.' +
  ' Gross earned income of $960 matches the interview.';

/** A visible pointer, because a recorded browser shows none. */
function addPointer() {
  const draw = () => {
    const dot = document.createElement('div');
    dot.id = 'recording-pointer';
    Object.assign(dot.style, {
      position: 'fixed', left: '0px', top: '0px', width: '22px', height: '22px', marginLeft: '-11px',
      marginTop: '-11px', borderRadius: '50%', background: 'rgba(17, 46, 81, 0.35)',
      border: '2px solid #112e51', zIndex: '2147483647', pointerEvents: 'none', transition: 'transform 120ms',
    });
    document.body.append(dot);
    addEventListener('mousemove', (event) => {
      dot.style.left = `${event.clientX}px`;
      dot.style.top = `${event.clientY}px`;
    }, true);
    addEventListener('mousedown', () => { dot.style.transform = 'scale(0.7)'; }, true);
    addEventListener('mouseup', () => { dot.style.transform = 'scale(1)'; }, true);
  };
  if (document.body) draw();
  else addEventListener('DOMContentLoaded', draw);
}

const pause = (page, seconds) => page.waitForTimeout(seconds * 1000);

async function pointAndClick(page, locator, hold = 0.6) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element to click is not on the screen.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 24 });
  await pause(page, hold);
  await locator.click();
}

async function smoothScroll(page, y) {
  await page.evaluate((top) => scrollTo({ top, behavior: 'smooth' }), y);
  await pause(page, 1.2);
}

/** Opens a recorded browser with a test passkey device, then signs in with a public sample sign-in. */
async function signIn(browser, role) {
  const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: workDir, size: SIZE } });
  await context.addInitScript(addPointer);
  const page = await context.newPage();
  const started = Date.now();
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true,
      isUserVerified: true, automaticPresenceSimulation: true,
    },
  });
  await page.goto(BASE);
  await page.getByRole('button', { name: `Use the ${role} sign-in` }).waitFor();
  const blankSeconds = (Date.now() - started) / 1000;
  await page.mouse.move(900, 200);
  await pause(page, 2.5);
  await pointAndClick(page, page.getByRole('button', { name: `Use the ${role} sign-in` }));
  await pause(page, 1.2);
  await pointAndClick(page, page.getByRole('button', { name: 'Sign in', exact: true }));
  const register = page.getByRole('button', { name: 'Register a passkey or security key' });
  await register.waitFor();
  await pause(page, 3);
  await pointAndClick(page, register);
  await page.getByRole('heading', { name: 'Home' }).waitFor();
  return { context, page, blankSeconds };
}

async function reviewerPart(browser) {
  const { context, page, blankSeconds } = await signIn(browser, 'QC reviewer');
  await pause(page, 4);
  await pointAndClick(page, page.getByRole('button', { name: 'Open the case', exact: true }));
  await page.getByText('Returned by supervisor:').waitFor();
  await pause(page, 5);
  await smoothScroll(page, 900);
  await pause(page, 3);
  await smoothScroll(page, 0);
  await pointAndClick(page, page.getByRole('tab', { name: 'Computation' }));
  await pause(page, 2.5);
  await page.getByText('From gross income to net income').scrollIntoViewIfNeeded();
  await pause(page, 5);
  await pointAndClick(page, page.getByRole('tab', { name: 'Narrative' }));
  const narrative = page.getByRole('textbox', { name: 'Case narrative', exact: true });
  await pause(page, 2);
  await pointAndClick(page, narrative);
  await page.keyboard.press('End');
  await page.keyboard.type(WAGE_NOTE, { delay: 28 });
  const saved = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes('/api/cases/'));
  await pointAndClick(page, page.getByRole('textbox', { name: 'Worksheet narrative', exact: true }));
  if ((await saved).status() !== 200) throw new Error('The case narrative did not save.');
  await pause(page, 2);
  await pointAndClick(page, page.getByRole('tab', { name: 'Overview' }));
  await smoothScroll(page, 0);
  await pause(page, 1.5);
  await pointAndClick(page, page.getByRole('button', { name: 'Complete determination', exact: true }));
  await page.getByRole('button', { name: /^Send to / }).waitFor();
  await pause(page, 3);
  await pointAndClick(page, page.getByRole('button', { name: /^Send to / }));
  await page.getByText('Sent to supervisory review.').waitFor();
  await pause(page, 4);
  await pointAndClick(page, page.getByRole('button', { name: 'Sign out' }));
  await pause(page, 2);
  const video = page.video();
  await context.close();
  return { file: await video.path(), blankSeconds };
}

async function supervisorPart(browser) {
  const { context, page, blankSeconds } = await signIn(browser, 'QC supervisor');
  await pause(page, 4);
  await pointAndClick(page, page.getByRole('button', { name: 'Open supervisory review' }).first());
  await pause(page, 3.5);
  await pointAndClick(page, page.getByRole('button', { name: 'Review case', exact: true }).first());
  await page.getByRole('button', { name: 'Clear the case', exact: true }).waitFor();
  await pause(page, 3);
  await pointAndClick(page, page.getByRole('tab', { name: 'Narrative' }));
  await pause(page, 5);
  await pointAndClick(page, page.getByRole('tab', { name: 'Overview' }));
  await smoothScroll(page, 0);
  const clear = page.getByRole('button', { name: 'Clear the case', exact: true });
  await clear.scrollIntoViewIfNeeded();
  await page.mouse.move(1100, 720, { steps: 12 });
  await pause(page, 2.5);
  await page.evaluate(() => { document.getElementById('recording-pointer').style.visibility = 'hidden'; });
  await page.screenshot({ path: path.join(workDir, 'poster.png') });
  await page.evaluate(() => { document.getElementById('recording-pointer').style.visibility = 'visible'; });
  const cleared = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/clearance'));
  await pointAndClick(page, clear);
  if ((await cleared).status() !== 200) throw new Error('The case was not cleared.');
  await page.getByText('Nothing is waiting for you.').waitFor();
  await pause(page, 3);
  await pointAndClick(page, page.getByRole('link', { name: 'See all cases' }).or(page.getByRole('button', { name: 'See all cases' })).first());
  await pause(page, 2);
  await pointAndClick(page, page.getByText('200297').first());
  await page.getByText('Cleared').first().waitFor();
  await pause(page, 5);
  const video = page.video();
  await context.close();
  return { file: await video.path(), blankSeconds };
}

function ffmpeg(args) {
  const result = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
}

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_PATH || undefined,
});
try {
  const parts = [await reviewerPart(browser), await supervisorPart(browser)];
  const trimmed = parts.map(({ file, blankSeconds }, index) => {
    const out = path.join(workDir, `part-${index}.mp4`);
    ffmpeg(['-ss', blankSeconds.toFixed(2), '-i', file, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30',
      '-pix_fmt', 'yuv420p', '-r', '25', out]);
    return out;
  });
  const list = path.join(workDir, 'parts.txt');
  writeFileSync(list, trimmed.map((file) => `file '${file}'`).join('\n'));
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', VIDEO]);
  ffmpeg(['-i', path.join(workDir, 'poster.png'), '-q:v', '4', POSTER]);
  console.log(`Wrote ${path.relative(process.cwd(), VIDEO)} and its poster.`);
} finally {
  await browser.close();
  if (!process.env.KEEP_RECORDING_FILES) rmSync(workDir, { recursive: true, force: true });
  else console.log(`Recording files kept in ${workDir}: ${readdirSync(workDir).join(', ')}`);
}
