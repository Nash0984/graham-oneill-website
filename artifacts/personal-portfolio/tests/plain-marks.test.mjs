import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// The owner keeps site text free of accented letters and typographic marks: curly quotes and
// apostrophes, en and em dashes, ellipses, middle dots, bullets, arrows and the minus sign.
// This test fails when one comes back. The folders below stay out of scope on purpose:
//   src/tools  is shared with the Applied Policy Systems site and changes in both repos together.
//   src/data/tool-videos.ts and public/videos belong to the video recordings.
//   src/assets holds the link-preview image source, which needs a re-render when it changes.
//   The files the four tool videos depend on (see scripts/record-tool-videos/video-sources.json) stay out
//   until the videos are re-recorded, because any edit to them fails the video freshness check.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const repo = path.resolve(root, '..', '..');
const scanned = [
  path.join(root, 'src'),
  path.join(root, 'index.html'),
  path.join(repo, 'lib', 'website-claims', 'src'),
  path.join(repo, 'lib', 'website-metadata', 'src'),
];
const skipped = [
  path.join(root, 'src', 'tools'),
  path.join(root, 'src', 'assets'),
  path.join(root, 'src', 'data', 'tool-videos.ts'),
  path.join(root, 'src', 'components', 'layout.tsx'),
  path.join(root, 'src', 'pages', 'tools.tsx'),
  path.join(root, 'src', 'pages', 'benefits-by-immigration-status.tsx'),
  path.join(root, 'src', 'pages', 'snap-medical-exemption-form-checker.tsx'),
  path.join(root, 'src', 'pages', 'plain-language-public-benefits-glossary.tsx'),
  path.join(root, 'src', 'pages', 'tax-credits-and-benefits-screening.tsx'),
  path.join(root, 'src', 'pages', 'tax-credits-and-benefits-screening-household.tsx'),
  path.join(root, 'src', 'pages', 'tax-credits-and-benefits-screening-results.tsx'),
];
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.html', '.css']);
const marks = /[À-ɏ–—‘’“”•…·→−]/u;

function files(entry) {
  if (skipped.some((skip) => entry === skip || entry.startsWith(skip + path.sep))) return [];
  const stat = fs.statSync(entry);
  if (stat.isFile()) return extensions.has(path.extname(entry)) ? [entry] : [];
  return fs.readdirSync(entry).flatMap((name) => files(path.join(entry, name)));
}

test('site text has no accented letters or typographic marks', () => {
  const found = [];
  for (const file of scanned.filter((entry) => fs.existsSync(entry)).flatMap(files)) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
      const hit = line.match(marks);
      if (hit) found.push(`${path.relative(repo, file)}:${index + 1} has U+${hit[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`);
    });
  }
  assert.deepEqual(found, [], `Replace each mark with plain ASCII:\n${found.join('\n')}`);
});
