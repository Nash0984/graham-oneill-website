import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the sitemap lists every public page and robots.txt points to it', () => {
  const sitemap = read('../public/sitemap.xml');
  const listed = [...sitemap.matchAll(/<loc>https:\/\/grahamoneill\.com(\/[^<]*)<\/loc>/g)].map(([, path]) => path);
  assert.deepEqual(listed.sort(), Object.keys(PORTFOLIO_METADATA.pages).sort());
  assert.match(read('../public/robots.txt'), /^Sitemap: https:\/\/grahamoneill\.com\/sitemap\.xml$/m);
});

test('the page template carries valid Person structured data with no personal email', () => {
  const html = read('../index.html');
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'index.html should include JSON-LD');
  const person = JSON.parse(match[1]);
  assert.equal(person['@type'], 'Person');
  assert.equal(person.url, 'https://grahamoneill.com/');
  assert.doesNotMatch(match[1], /@gmail\.com|graham@appliedpolicysystems\.com/);
});

test('every page asks browsers to keep using HTTPS for six months', () => {
  assert.match(read('../public/_headers'), /^\/\*\n  Strict-Transport-Security: max-age=15552000$/m);
});

test('private repositories are listed without links until they are made public', async () => {
  const { BUILDS, CODE_IS_PUBLIC } = await import('../src/data/builds.ts');
  const atlas = read('../src/components/software-atlas.tsx');
  assert.equal(CODE_IS_PUBLIC, false);
  assert.ok(BUILDS.every((build) => build.sources.length > 0));
  assert.match(atlas, /available on request through my <Link href="\/contact">contact page<\/Link>/);
});

test('interactive artifact stays separate from the script-free legacy site', () => {
  const appHeaders = read('../public/_headers');
  const legacyHeaders = read('../../../apps/staticGFO/static/_headers');

  assert.match(appHeaders, /script-src 'self'/);
  assert.doesNotMatch(appHeaders, /script-src[^;]*unsafe-inline/);
  assert.match(legacyHeaders, /script-src 'none'/);
});
