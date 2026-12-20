import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { PIN_TOOLS, parsePinArguments, pinnedCommits } from './rules-loading/pin-rules.mjs';

const COMMIT = 'a'.repeat(40);

test('the pin command takes one release commit and pins both tools, or the one named', () => {
  assert.deepEqual(parsePinArguments([COMMIT]), { commit: COMMIT, tools: ['screening', 'immigration'] });
  assert.deepEqual(parsePinArguments(['--', COMMIT, '--tool', 'immigration']), { commit: COMMIT, tools: ['immigration'] });
  assert.deepEqual(parsePinArguments(['--tool', 'screening', COMMIT]), { commit: COMMIT, tools: ['screening'] });
});

test('the pin command refuses a missing, short, extra or unknown argument, so it can never ask for the newest release', () => {
  for (const argv of [[], ['latest'], ['abc123'], [COMMIT, COMMIT], [COMMIT, '--tool', 'navigator'], [COMMIT, '--tool']]) {
    assert.throws(() => parsePinArguments(argv), Error, JSON.stringify(argv));
  }
});

test('every pinned tool has a pin script that exists and a release.json holding a commit', () => {
  for (const [name, tool] of Object.entries(PIN_TOOLS)) {
    assert.ok(fs.existsSync(new URL(`./rules-loading/${tool.script}`, import.meta.url)), `${name} pin script`);
    assert.match(pinnedCommits()[name], /^[0-9a-f]{40}$/u, `${name} commit`);
  }
});
