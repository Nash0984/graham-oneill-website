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

/** Throws with every still found. */
export function assertNoStills(mp4, cards) {
  const stills = findStills(mp4, cards);
  if (stills.length) {
    throw new Error(`The video holds a still longer than ${MAX_STILL} seconds outside the cards:\n${stills
      .map((span) => `  ${span.from.toFixed(2)} to ${span.to.toFixed(2)} s (${(span.to - span.from).toFixed(2)} s)`).join('\n')}`);
  }
}
