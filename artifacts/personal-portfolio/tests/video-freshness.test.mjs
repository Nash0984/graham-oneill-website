// The tool video freshness rule: which file differences and which ages make a video stale, that it works from file
// hashes alone (a shallow clone has no history), and that the source list, the record and the site name the same tools.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOOL_VIDEOS } from '../src/data/tool-videos.ts';
import { hashFiles, matchingFiles, sourceHashes, staleReasons } from '../scripts/record-tool-videos/freshness.mjs';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/record-tool-videos');
const readJson = (name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
const stale = (recorded, current, recordedOn = '2026-12-05', today = '2026-12-06') =>
  staleReasons({ recorded, current, recordedOn, today, maxAgeDays: 90 });

test('a changed, new or removed file makes a video stale, and nothing else is listed', () => {
  assert.deepEqual(stale({ a: '1', b: '1', c: '1' }, { a: '1', b: '2', d: '1' }), ['changed: b', 'new: d', 'removed: c']);
});

test('identical files leave it current', () => {
  assert.deepEqual(stale({ a: '1', b: '2' }, { b: '2', a: '1' }), []);
});

test('90 days old passes and 91 days old fails', () => {
  assert.deepEqual(stale({}, {}, '2026-01-01', '2026-04-01'), []);
  assert.deepEqual(stale({}, {}, '2026-01-01', '2026-04-02'), ['recorded 91 days ago, over the 90 day limit']);
});

test('`*` crosses folders, so nested files match', () => {
  assert.deepEqual(matchingFiles(['src/index.css', 'src/tools/tool/a/b.json', 'src/tools/other/x.json'], ['src/index.css', 'src/tools/tool/*']), [
    'src/index.css',
    'src/tools/tool/a/b.json',
  ]);
});

test('hashes come from the files on disk, with no git history needed', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'video-fresh-'));
  try {
    mkdirSync(path.join(root, 'src'));
    writeFileSync(path.join(root, 'src', 'a.css'), 'one');
    const sources = { shared: [], videos: { tool: ['src/*'] } };
    const before = sourceHashes({ root, tracked: ['src/a.css', 'README.md'], sources, video: 'tool' });
    assert.deepEqual(Object.keys(before), ['src/a.css']);
    writeFileSync(path.join(root, 'src', 'a.css'), 'two');
    const after = hashFiles(root, ['src/a.css']);
    assert.deepEqual(stale(before, after), ['changed: src/a.css']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('files on the ignore list are left out, so a manifest or download page never makes a video stale', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'video-fresh-'));
  try {
    mkdirSync(path.join(root, 'src'));
    writeFileSync(path.join(root, 'src', 'a.css'), 'one');
    writeFileSync(path.join(root, 'src', 'manifest.json'), 'one');
    const sources = { shared: [], ignore: ['src/manifest.json'], videos: { tool: ['src/*'] } };
    const hashes = sourceHashes({ root, tracked: ['src/a.css', 'src/manifest.json'], sources, video: 'tool' });
    assert.deepEqual(Object.keys(hashes), ['src/a.css']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the source list, the recording record and the site name the same tool videos', () => {
  const names = Object.keys(TOOL_VIDEOS).sort();
  assert.deepEqual(Object.keys(readJson('video-sources.json').videos).sort(), names);
  assert.deepEqual(Object.keys(readJson('recordings.json').videos).sort(), names);
});
