// The site builds on GitHub and Cloudflare. These tests fail if a Replit file or package is committed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);

test('no Replit workspace file is committed', () => {
  const replit = /(^|\/)(\.replit|\.replitignore|replit\.md|replit\.nix)$|(^|\/)\.replit-artifact\//i;
  assert.deepEqual(tracked.filter((file) => replit.test(file)), []);
});

test('no manifest or lockfile names a @replit package', () => {
  const manifests = tracked.filter((file) => /(^|\/)(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml)$/.test(file));
  assert.ok(manifests.includes('package.json') && manifests.includes('pnpm-lock.yaml'));
  assert.deepEqual(manifests.filter((file) => readFileSync(`${root}/${file}`, 'utf8').includes('@replit/')), []);
});
