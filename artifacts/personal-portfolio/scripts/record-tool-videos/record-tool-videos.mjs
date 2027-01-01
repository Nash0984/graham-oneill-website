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
//
// A video marked `film: true` is made the new way: 1920 by 1080 screencast footage and a step log (recorder.mjs), a
// camera, captions, pointer and cards added in Remotion (film/), and a check that no still outlasts 2 seconds. Add
// --reuse to plan and render again from the last recording of that video, and --stills to render a few frames of
// each beat instead of the whole video.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveExecutable } from '../../../../scripts/resolve-executable.mjs';
import { assertNoStills, assertPlainVideo } from './check-film.mjs';
import { planFilm } from './plan-film.mjs';
import { renderFilm, renderStills } from './render-film.mjs';
import { startFilm } from './recorder.mjs';
import { saveVideo, startRecording } from './recording.mjs';
import { video as screening } from './tax-credits-and-benefits-screening.mjs';
import { video as immigration } from './benefits-by-immigration-status.mjs';
import { video as formChecker } from './medical-exemption-form-checker.mjs';
import { video as glossary } from './plain-language-public-benefits-glossary.mjs';
import { video as navigator } from './tax-and-benefits-policy-navigator.mjs';
import { video as taxPrepNavigator } from './free-tax-prep-navigator.mjs';
import { video as vitaPractice } from './vita-tax-preparation.mjs';

/** Longest a video should run before the recording warns, and the length it may never pass. Viewers of a product walkthrough give it 1 to 3 minutes. */
export const TARGET_SECONDS = 150;
export const MAX_SECONDS = 180;

export const VIDEOS = [screening, immigration, formChecker, glossary, navigator, taxPrepNavigator, vitaPractice];

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../public/videos');
const siteUrl = (process.env.SITE_URL || 'http://127.0.0.1:4173').replace(/\/$/u, '');

/** Checks a planned film's length the same way for both recorders. */
function assertLength(name, seconds) {
  if (seconds > MAX_SECONDS) throw new Error(`${name} runs ${seconds.toFixed(0)} seconds, over the ${MAX_SECONDS} second limit. Cut steps or split it into two videos.`);
  if (seconds > TARGET_SECONDS) throw new Error(`${name} runs ${seconds.toFixed(0)} seconds, over the ${TARGET_SECONDS} second target. Cut steps or split it.`);
}

/** The first, a settled and the last frame of each beat: the title card, each camera move and the end card. */
function beatFrames(props) {
  const frames = new Set([0, props.titleCard ? props.titleCard.frames - props.dissolveFrames - 2 : 0, props.footage.from + props.dissolveFrames + 6]);
  for (const move of props.camera.filter((entry) => entry.ease !== 'linear')) frames.add(props.footage.from + move.from + move.frames + 4);
  if (props.endCard) { frames.add(props.endCard.from + props.dissolveFrames + 4); frames.add(props.durationInFrames - 2); }
  return [...frames].filter((frame) => frame >= 0 && frame < props.durationInFrames).sort((a, b) => a - b);
}

async function recordFilm(video, { reuse, stills }) {
  const work = path.join(os.tmpdir(), `tool-film-${video.name}`);
  const footage = path.join(work, 'footage.mp4');
  const logFile = path.join(work, 'recording.json');
  let recording;
  if (reuse) {
    if (!existsSync(logFile) || !existsSync(footage)) throw new Error(`No earlier recording of ${video.name} in ${work}; record it once without --reuse.`);
    recording = JSON.parse(readFileSync(logFile, 'utf8'));
  } else {
    const recorder = await startFilm(chromium, work);
    const goto = recorder.page.goto.bind(recorder.page);
    recorder.page.goto = (url, options) => goto(url.startsWith('/') ? `${siteUrl}${url}` : url, options);
    await video.run(recorder);
    recording = await recorder.finish(footage);
    writeFileSync(logFile, JSON.stringify(recording, null, 1));
  }
  const plan = planFilm(recording);
  writeFileSync(path.join(work, 'film-plan.json'), JSON.stringify({ timeline: plan.timeline, props: plan.props, problems: plan.problems }, null, 1));
  if (plan.problems.length) throw new Error(`${video.name} breaks the narration rules:\n  ${plan.problems.join('\n  ')}`);
  // Check the length first, so a video that is too long never replaces the committed files.
  assertLength(video.name, plan.timeline.total);
  const props = { ...plan.props, footageSrc: 'footage.mp4' };
  if (stills) {
    const written = await renderStills({ props, footagePath: footage, frames: beatFrames(props), outDir: path.join(work, 'stills'), workDir: work });
    console.log(`${video.name}: ${written.length} frames in ${path.join(work, 'stills')}`);
    return;
  }
  const rendered = path.join(work, 'film.mp4');
  await renderFilm({ props, footagePath: footage, outPath: rendered, workDir: work });
  assertNoStills(rendered, plan.cards);
  assertPlainVideo(rendered);
  mkdirSync(outDir, { recursive: true });
  const mp4 = path.join(outDir, `${video.name}.mp4`);
  const run = (args) => {
    const result = spawnSync(resolveExecutable('ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
    if (result.status !== 0) throw new Error(`ffmpeg failed: ffmpeg ${args.join(' ')}`);
  };
  run(['-i', rendered, '-c', 'copy', '-movflags', '+faststart', mp4]);
  run(['-ss', plan.posterAt.toFixed(3), '-i', mp4, '-frames:v', '1', '-q:v', '3', path.join(outDir, `${video.name}-poster.jpg`)]);
  writeFileSync(path.join(outDir, `${video.name}.vtt`), plan.vtt);
  writeFileSync(path.join(outDir, `${video.name}.txt`), plan.text);
  console.log(`${video.name}: ${plan.timeline.total.toFixed(0)} seconds, ${path.relative(process.cwd(), mp4)}`);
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
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const flags = process.argv.slice(2).filter((arg) => arg.startsWith('--') && arg !== '--');
  const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const unknown = wanted.filter((name) => !VIDEOS.some((video) => video.name === name));
  if (unknown.length) throw new Error(`No video named ${unknown.join(', ')}`);
  for (const video of VIDEOS.filter((v) => !wanted.length || wanted.includes(v.name))) {
    if (video.film) await recordFilm(video, { reuse: flags.includes('--reuse'), stills: flags.includes('--stills') });
    else await record(video);
  }
}
