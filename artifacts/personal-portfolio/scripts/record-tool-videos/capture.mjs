// Screen capture for the tool walkthrough videos. Playwright's screencast hands over each JPEG frame the browser
// presents, with the time it was presented. The frames go through ffmpeg once, into H.264 at a constant 30 frames a
// second, so the footage keeps the page's text sharp and the timing the log recorded. Remotion adds the captions,
// the pointer, the camera and the cards afterwards.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { resolveExecutable } from '../../../../scripts/resolve-executable.mjs';

/** The frame the footage and the finished video use. */
export const FRAME = { width: 1920, height: 1080, fps: 30 };

/**
 * The page's size in CSS pixels. Playwright caps each screencast frame at the page's CSS size, whatever the device scale
 * factor, so a 1920 by 1080 frame needs a 1920 by 1080 page. The tool pages keep a centred column at that width,
 * and the camera in the film moves in on the part a step is about.
 */
export const VIEWPORT = { width: 1920, height: 1080 };

/** JPEG quality of each screencast frame; the one lossy pass after it is the H.264 encode. */
const JPEG_QUALITY = 92;

/**
 * Starts delivering frames from a page into `dir`. Returns `stop`, which resolves to the frames written, each with
 * the time (in milliseconds since the Unix epoch) the browser presented it.
 */
export async function startCapture(page, dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = [];
  const pending = [];
  await page.screencast.start({
    quality: JPEG_QUALITY,
    size: { width: FRAME.width, height: FRAME.height },
    onFrame: ({ data, timestamp }) => {
      const file = path.join(dir, `frame-${String(frames.length).padStart(6, '0')}.jpg`);
      frames.push({ file, at: timestamp });
      pending.push(import('node:fs/promises').then((fs) => fs.writeFile(file, data)));
    },
  });
  return {
    async stop() {
      await page.screencast.stop();
      await Promise.all(pending);
      return frames;
    },
  };
}

function ffmpeg(args) {
  const result = spawnSync(resolveExecutable('ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ffmpeg ${args.join(' ')}`);
}

/**
 * Writes the ffmpeg concat list for frames shown from `startMs` to `endMs`: each frame lasts until the next one is
 * presented, the first frame is held back to `startMs` and the last runs to `endMs`.
 */
export function buildConcat(frames, startMs, endMs) {
  const usable = frames.filter((frame) => frame.at <= endMs);
  // The frame on screen at the start is the last one presented at or before it.
  let first = 0;
  while (first + 1 < usable.length && usable[first + 1].at <= startMs) first += 1;
  const shown = usable.slice(first);
  if (!shown.length) throw new Error('The screencast delivered no frames in the recorded span.');
  const lines = ['ffconcat version 1.0'];
  shown.forEach((frame, index) => {
    const from = Math.max(frame.at, startMs);
    const to = index + 1 < shown.length ? shown[index + 1].at : endMs;
    const seconds = Math.max(0.001, (to - from) / 1000);
    lines.push(`file '${frame.file.replace(/'/gu, "'\\''")}'`, `duration ${seconds.toFixed(4)}`);
  });
  // The concat demuxer ignores the last duration unless the last file is listed again.
  lines.push(`file '${shown.at(-1).file.replace(/'/gu, "'\\''")}'`);
  return `${lines.join('\n')}\n`;
}

/** Encodes the frames from `startMs` to `endMs` as 1920 by 1080 H.264 at 30 frames a second, no sound. */
export function encodeFootage(frames, startMs, endMs, listFile, mp4) {
  writeFileSync(listFile, buildConcat(frames, startMs, endMs));
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', listFile, '-vf', `fps=${FRAME.fps},scale=${FRAME.width}:${FRAME.height}:flags=lanczos,format=yuv420p`,
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-g', '15', '-keyint_min', '15', '-bf', '2', '-r', String(FRAME.fps), '-movflags', '+faststart', mp4]);
  return mp4;
}
