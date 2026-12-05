import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// The owner keeps site text free of accented letters and typographic marks: curly quotes and
// apostrophes, en and em dashes, ellipses, middle dots, bullets, arrows, section signs and the minus
// sign. This test fails on any character outside ASCII in site text, video captions and the link-preview
// image source, so a mark that returns is caught. One folder stays out of scope: src/tools/rules-engine is
// copied unchanged from Nash0984/qc_platform at the commit in src/tools/shared-files.json. The link-preview
// PNG is rendered from src/assets/og-image.svg, so change both together.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const repo = path.resolve(root, '..', '..');
const scanned = [
  path.join(root, 'src'),
  path.join(root, 'index.html'),
  path.join(root, 'public'),
  path.join(repo, 'lib', 'website-claims', 'src'),
  path.join(repo, 'lib', 'website-metadata', 'src'),
];
const skipped = [path.join(root, 'src', 'tools', 'rules-engine')];
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.html', '.css', '.svg', '.vtt', '.txt', '.xml']);
const marks = /[^\x00-\x7f]/u;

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
