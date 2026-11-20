import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean);
// Historical evidence and IDE configuration are not application dependencies.
// Scan every tracked live application, shared library, script and CI file.
const active = tracked.filter((file) =>
  /^(artifacts|apps|lib|packages|scripts|\.semaphore|\.github)\//.test(file));
const read = (file) => readFileSync(new URL(file, new URL('../', import.meta.url)), 'utf8');
const present = (file) => existsSync(new URL(file, new URL('../', import.meta.url)));
const platformPackage = /@replit\/|stripe-replit-sync/i;

test('all active manifests and the resolved workspace lockfile are platform-independent', () => {
  const manifests = ['package.json', ...active.filter((file) => file.endsWith('/package.json'))];
  for (const file of manifests) {
    const manifest = JSON.parse(read(file));
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const name of Object.keys(manifest[field] || {})) {
        assert.doesNotMatch(name, platformPackage, `${file}: ${field}`);
      }
    }
  }
  for (const file of ['pnpm-workspace.yaml', 'pnpm-lock.yaml']) {
    assert.doesNotMatch(read(file), platformPackage, file);
  }
});

test('active code, tests and CI do not require a platform CLI, SDK, identity or browser path', () => {
  const checks = [
    [/(?:from|import|require)\s*(?:\(\s*)?["']@replit\//, 'SDK import'],
    [/\b(?:execFile|exec|spawn)(?:Sync)?\(\s*["']replit["']/, 'platform CLI'],
    [/https?:\/\/(?:connectors\.replit\.com|github\.replit\.internal)/, 'platform service'],
    [/\bprocess\.env\.(?:REPLIT_[A-Z0-9_]+|REPL_ID)\b/, 'platform environment'],
    [/["']Replit-Authentication["']/, 'platform identity header'],
    [new RegExp(['/repl', '/tools/bin/'].join('')), 'platform browser path'],
  ];
  for (const file of active.filter((name) =>
    present(name) && /\.(?:[cm]?[jt]sx?|sh|ya?ml|html|s?css)$/.test(name))) {
    const content = read(file);
    for (const [pattern, reason] of checks) {
      assert.doesNotMatch(content, pattern, `${file}: ${reason}`);
    }
  }
});

test('the repository carries no Replit workspace, workflow or preview configuration', () => {
  // The tracked historical import snapshot is evidence, not live configuration.
  const platformFiles = tracked.filter((file) => !file.startsWith('.migration-backup/')).filter((file) =>
    /(?:^|\/)(?:\.replit|\.replitignore|replit\.md|replit\.nix)$/.test(file)
    || file.includes('/.replit-artifact/')
    || file === '.agents/agent_assets_metadata.toml');
  assert.deepEqual(platformFiles, []);
});
