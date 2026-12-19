// The quality gate on a finished video: no frame may stay unchanged for more than 2 seconds outside the title and end
// cards. A still means the viewer waits on nothing; the film moves the camera in slowly through every hold instead.
import { spawnSync } from 'node:child_process';
import { resolveExecutable } from '../../../../scripts/resolve-executable.mjs';
import { MAX_STILL, parseFreezes, stillsOutsideCards } from './plan-film.mjs';

/** Noise floor for "unchanged": the slow zoom moves the picture by a few pixels a second, which is above this. */
const NOISE = process.env.FREEZE_NOISE || '-50dB';

/** Runs ffmpeg's freezedetect over the video and returns the stills longer than MAX_STILL seconds outside the cards. */
export function findStills(mp4, cards) {
  const result = spawnSync(resolveExecutable('ffmpeg'), ['-hide_banner', '-nostats', '-i', mp4, '-an', '-vf', `freezedetect=n=${NOISE}:d=${MAX_STILL}`, '-f', 'null', '-'], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`ffmpeg freezedetect failed: ${result.stderr}`);
  return stillsOutsideCards(parseFreezes(result.stderr), cards);
}

/** Whether ffprobe's pixel format and colour tags describe the plain limited-range BT.709 video every browser decodes the same way. */
export function isPlainVideo({ pix_fmt: format, color_range: range, color_space: space }) {
  return format === 'yuv420p' && range === 'tv' && space === 'bt709';
}

/** Throws unless the finished video is limited-range BT.709 yuv420p; a full-range (yuvj420p) file shows blown-out colours in Chromium. */
export function assertPlainVideo(mp4) {
  const result = spawnSync(resolveExecutable('ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt,color_range,color_space', '-of', 'json', mp4], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`ffprobe failed: ${result.stderr}`);
  const stream = JSON.parse(result.stdout).streams?.[0] ?? {};
  if (!isPlainVideo(stream)) throw new Error(`The video is ${stream.pix_fmt}, range ${stream.color_range}, space ${stream.color_space}; it must be yuv420p, tv, bt709.`);
}

/** Throws with every still found. */
export function assertNoStills(mp4, cards) {
  const stills = findStills(mp4, cards);
  if (stills.length) {
    throw new Error(`The video holds a still longer than ${MAX_STILL} seconds outside the cards:\n${stills
      .map((span) => `  ${span.from.toFixed(2)} to ${span.to.toFixed(2)} s (${(span.to - span.from).toFixed(2)} s)`).join('\n')}`);
  }
}
