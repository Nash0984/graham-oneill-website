// Records one walkthrough video per tool from the built site and writes public/videos/<tool>.mp4,
// <tool>-poster.jpg and <tool>.vtt.
//
//   pnpm run build && pnpm run serve      (in another terminal)
//   pnpm run videos:record                (every tool)
//   pnpm run videos:record -- benefits-by-immigration-status
//
// SITE_URL changes where the site is read from (default http://127.0.0.1:4173). NAVIGATOR_URL is a copy of the
// Tax and Benefits Policy Navigator for its video, which the Tools page links on its own host.
// Video needs Playwright's ffmpeg: `pnpm exec playwright install chromium ffmpeg`.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveVideo, startRecording } from './recording.mjs';
import { sourceHashes } from './freshness.mjs';
import { video as screening } from './tax-credits-and-benefits-screening.mjs';
import { video as immigration } from './benefits-by-immigration-status.mjs';
import { video as formChecker } from './medical-exemption-form-checker.mjs';
import { video as glossary } from './plain-language-public-benefits-glossary.mjs';
import { video as navigator } from './tax-and-benefits-policy-navigator.mjs';

/** Longest a video should run before the recording warns, and the length it may never pass. Viewers of a product walkthrough give it 1 to 3 minutes. */
export const TARGET_SECONDS = 150;
export const MAX_SECONDS = 180;

export const VIDEOS = [screening, immigration, formChecker, glossary, navigator];

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../public/videos');
const siteUrl = (process.env.SITE_URL || 'http://127.0.0.1:4173').replace(/\/$/u, '');

/** Notes the commit, day and hash of every file a video shows, for scripts/check-video-freshness.mjs. */
function noteRecording(name) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const file = path.join(here, 'recordings.json');
  const record = JSON.parse(readFileSync(file, 'utf8'));
  const sources = JSON.parse(readFileSync(path.join(here, 'video-sources.json'), 'utf8'));
  const root = git('rev-parse', '--show-toplevel');
  const files = sourceHashes({ root, tracked: git('-C', root, 'ls-files').split('\n').filter(Boolean), sources, video: name });
  record.videos[name] = { recordedFrom: git('rev-parse', 'HEAD'), recordedOn: new Date().toISOString().slice(0, 10), files };
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
}

async function record(video) {
  const recorder = await startRecording(chromium, path.join(os.tmpdir(), `tool-video-${video.name}`));
  const goto = recorder.page.goto.bind(recorder.page);
  recorder.page.goto = (url, options) => goto(url.startsWith('/') ? `${siteUrl}${url}` : url, options);
  await video.run(recorder);
  const recording = await recorder.finish();
  // Check the length first, so a video that is too long never replaces the committed files.
  if (recording.endSeconds > MAX_SECONDS) throw new Error(`${video.name} runs ${recording.endSeconds.toFixed(0)} seconds, over the ${MAX_SECONDS} second limit. Cut steps or split it into two videos.`);
  if (recording.endSeconds > TARGET_SECONDS) throw new Error(`${video.name} runs ${recording.endSeconds.toFixed(0)} seconds, over the ${TARGET_SECONDS} second target. Cut steps or split it.`);
  const saved = saveVideo(recording, outDir, video.name);
  console.log(`${video.name}: ${saved.seconds.toFixed(0)} seconds, ${path.relative(process.cwd(), saved.mp4)}`);
  noteRecording(video.name);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2).filter((arg) => arg !== '--');
  const unknown = wanted.filter((name) => !VIDEOS.some((video) => video.name === name));
  if (unknown.length) throw new Error(`No video named ${unknown.join(', ')}`);
  for (const video of VIDEOS.filter((v) => !wanted.length || wanted.includes(v.name))) await record(video);
}
