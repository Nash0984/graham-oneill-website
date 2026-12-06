import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Each quoted source passage in the copied QC rule files stores the SHA-256 of its text in `snippetHash`.
// qc_platform refuses to load a rule whose passage no longer matches its hash (server/rules/integrity.ts).
// This repo copies the two rule files but not that check, so this test runs the same comparison here and
// fails when an edit to a snippet, such as a typography change, leaves its hash behind.
const here = path.dirname(fileURLToPath(import.meta.url));
const rulesDir = path.resolve(here, '..', 'src', 'tools', 'rules-engine', 'qc-platform', 'settings', 'rules');

function* sources(value) {
  if (Array.isArray(value)) for (const item of value) yield* sources(item);
  else if (value && typeof value === 'object') {
    if ('snippet' in value || 'snippetHash' in value) yield value;
    for (const item of Object.values(value)) yield* sources(item);
  }
}

test('every quoted rule passage matches its recorded SHA-256 hash', () => {
  const problems = [];
  let checked = 0;
  for (const name of readdirSync(rulesDir).filter((file) => file.endsWith('.json')).sort()) {
    const data = JSON.parse(readFileSync(path.join(rulesDir, name), 'utf8'));
    for (const source of sources(data)) {
      checked += 1;
      if (source.snippetHash && !source.snippet) problems.push(`${name}: a snippetHash has no snippet`);
      else if (source.snippet && source.snippetHash && createHash('sha256').update(source.snippet, 'utf8').digest('hex') !== source.snippetHash) {
        problems.push(`${name}: "${source.snippet.slice(0, 60)}" does not match its recorded hash`);
      }
    }
  }
  assert.ok(checked > 0, 'found no quoted passages to check');
  assert.deepEqual(problems, [], `Recompute snippetHash after changing a snippet:\n${problems.join('\n')}`);
});
