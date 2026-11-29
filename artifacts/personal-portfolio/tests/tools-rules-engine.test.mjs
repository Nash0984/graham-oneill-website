// The tools run qc_platform's review code and JAWN's screening calculator, copied unchanged into src/tools/rules-engine. These tests fail when a
// file under src/tools drifts from the manifest, so a copied file cannot change without the manifest saying so.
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

test('every file under src/tools matches the manifest', () => {
  const onDisk = listFiles(TOOLS).map((path) => relative(TOOLS, path).split('\\').join('/')).filter((path) => path !== 'shared-files.json').sort();
  assert.deepEqual(onDisk, Object.keys(MANIFEST.files).sort(), 'add or remove the file in the manifest too');
  for (const [path, hash] of Object.entries(MANIFEST.files)) {
    assert.equal(sha256(join(TOOLS, path)), hash, `${path} differs from the manifest; rebuild the manifest after a deliberate change`);
  }
});

test('the copied engine names its source repository and commit', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(MANIFEST.sources).map(([folder, source]) => [folder, source.repository])),
    { 'rules-engine/qc-platform': 'Nash0984/qc_platform', 'rules-engine/jawn': 'Nash0984/jawnarch' },
  );
  for (const source of Object.values(MANIFEST.sources)) assert.match(source.commit, /^[0-9a-f]{40}$/);
});
