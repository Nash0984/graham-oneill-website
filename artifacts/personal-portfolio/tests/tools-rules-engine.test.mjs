// The tools run jawn_the_younger's rules engine, copied unchanged into src/tools/rules-engine/jawn-the-younger.
// appliedpolicysystems.com and grahamoneill.com carry byte-identical copies of everything under src/tools, so a
// sample case gives the same answer on both sites. These tests fail when a copy drifts from the manifest.
// The engine's own tests run from the package test command (src/tools/rules-engine/jawn-the-younger/tests).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const TOOLS = fileURLToPath(new URL('../src/tools/', import.meta.url));
const MANIFEST = JSON.parse(readFileSync(join(TOOLS, 'shared-files.json'), 'utf8'));

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const listFiles = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => (
  entry.isDirectory() ? listFiles(join(directory, entry.name)) : [join(directory, entry.name)]
));

test('every file under src/tools matches the shared manifest both sites carry', () => {
  const onDisk = listFiles(TOOLS).map((path) => relative(TOOLS, path).split('\\').join('/')).filter((path) => path !== 'shared-files.json').sort();
  assert.deepEqual(onDisk, Object.keys(MANIFEST.files).sort(), 'add or remove a shared file on both sites and in the manifest');
  for (const [path, hash] of Object.entries(MANIFEST.files)) {
    assert.equal(sha256(join(TOOLS, path)), hash, `${path} differs from the shared copy; change it on both sites`);
  }
});

test('the copied engine names its source repository and commit', () => {
  assert.equal(MANIFEST.source.repository, 'Nash0984/jawn_the_younger');
  assert.match(MANIFEST.source.commit, /^[0-9a-f]{40}$/);
});
