// Fails when a tool video shows files that changed after it was recorded, or is older than the age limit.
// Re-record with: pnpm run build && pnpm run serve (another terminal), then pnpm run videos:record.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staleReasons } from './record-tool-videos/freshness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (name) => JSON.parse(readFileSync(path.join(here, 'record-tool-videos', name), 'utf8'));
const sources = read('video-sources.json');
const recordings = read('recordings.json').videos;
const problems = [];

const unmatched = Object.keys(sources.videos).filter((name) => !recordings[name]).concat(
  Object.keys(recordings).filter((name) => !sources.videos[name]),
);
if (unmatched.length) problems.push(`In only one of video-sources.json and recordings.json: ${unmatched.join(', ')}`);

for (const name of Object.keys(sources.videos).filter((n) => recordings[n])) {
  const { recordedFrom, recordedOn } = recordings[name];
  let changed;
  try {
    changed = execFileSync('git', ['diff', '--name-only', recordedFrom, 'HEAD'], { cwd: here, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    problems.push(`${name}: cannot compare with recording commit ${recordedFrom}. Fetch full history (git fetch --unshallow) and run again.`);
    continue;
  }
  const reasons = staleReasons({ video: name, changed, recordedOn, today: new Date().toISOString().slice(0, 10), sources });
  if (reasons.length) {
    const shown = reasons.slice(0, 8).map((reason) => `    ${reason}`);
    if (reasons.length > 8) shown.push(`    ...and ${reasons.length - 8} more`);
    problems.push(`${name} is STALE (recorded ${recordedOn} from ${recordedFrom.slice(0, 8)}):\n${shown.join('\n')}`);
  }
}

if (!problems.length) {
  console.log(`All ${Object.keys(recordings).length} tool videos are current.`);
} else {
  const bar = '!'.repeat(72);
  console.error(`${bar}\nTOOL VIDEOS ARE OUT OF DATE\n${bar}\n${problems.join('\n\n')}`);
  console.error('\nRe-record with: pnpm run build, pnpm run serve in another terminal, then pnpm run videos:record. Commit recordings.json and copy the videos to Nash0984/apsllccode.');
  console.error(bar);
  process.exitCode = 1;
}
