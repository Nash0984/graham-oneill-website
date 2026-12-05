// Fails when a tool video shows files that differ from the copy it was recorded from, or is older than the age limit.
// Re-record with: pnpm run build && pnpm run serve (another terminal), then pnpm run videos:record.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceHashes, staleReasons } from './record-tool-videos/freshness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: here, encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const tracked = git('-C', root, 'ls-files').split('\n').filter(Boolean);
const read = (name) => JSON.parse(readFileSync(path.join(here, 'record-tool-videos', name), 'utf8'));
const sources = read('video-sources.json');
const recordings = read('recordings.json').videos;
const problems = [];

const unmatched = Object.keys(sources.videos).filter((name) => !recordings[name]).concat(
  Object.keys(recordings).filter((name) => !sources.videos[name]),
);
if (unmatched.length) problems.push(`In only one of video-sources.json and recordings.json: ${unmatched.join(', ')}`);

for (const name of Object.keys(sources.videos).filter((n) => recordings[n])) {
  const { recordedFrom, recordedOn, files } = recordings[name];
  const current = sourceHashes({ root, tracked, sources, video: name });
  if (!Object.keys(current).length || !Object.keys(files ?? {}).length) {
    problems.push(`${name}: no source files matched video-sources.json, or none were recorded, so freshness cannot be checked.`);
    continue;
  }
  const reasons = staleReasons({
    recorded: files,
    current,
    recordedOn,
    today: new Date().toISOString().slice(0, 10),
    maxAgeDays: sources.maxAgeDays,
  });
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
