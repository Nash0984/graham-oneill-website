// The tool video freshness rule: which changed files and which ages make a video stale, and that the source list,
// the recording record and the videos shown on the site name the same tools.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOOL_VIDEOS } from '../src/data/tool-videos.ts';
import { matchingFiles, staleReasons } from '../scripts/record-tool-videos/freshness.mjs';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/record-tool-videos');
const readJson = (name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
const sample = { maxAgeDays: 90, shared: ['src/index.css'], videos: { tool: ['src/tools/tool/*', 'src/pages/tool*'] } };
const stale = (changed, recordedOn = '2026-12-05', today = '2026-12-06') =>
  staleReasons({ video: 'tool', changed, recordedOn, today, sources: sample });

test('a changed file the video shows makes it stale, and only that file is listed', () => {
  assert.deepEqual(stale(['src/pages/tool.tsx', 'src/pages/other.tsx']), ['changed: src/pages/tool.tsx']);
});

test('shared files and nested folders match; `*` crosses folders', () => {
  assert.deepEqual(matchingFiles(['src/index.css', 'src/tools/tool/a/b.json', 'src/tools/other/x.json'], [...sample.shared, ...sample.videos.tool]), [
    'src/index.css',
    'src/tools/tool/a/b.json',
  ]);
});

test('a change to a file the video does not show leaves it current', () => {
  assert.deepEqual(stale(['src/pages/other.tsx', 'README.md']), []);
});

test('90 days old passes and 91 days old fails', () => {
  assert.deepEqual(stale([], '2026-01-01', '2026-04-01'), []);
  assert.deepEqual(stale([], '2026-01-01', '2026-04-02'), ['recorded 91 days ago, over the 90 day limit']);
});

test('the source list, the recording record and the site name the same tool videos', () => {
  const names = Object.keys(TOOL_VIDEOS).sort();
  assert.deepEqual(Object.keys(readJson('video-sources.json').videos).sort(), names);
  assert.deepEqual(Object.keys(readJson('recordings.json').videos).sort(), names);
});
