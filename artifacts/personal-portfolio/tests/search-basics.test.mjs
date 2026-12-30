import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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

test('every page asks browsers to keep using HTTPS for one year, sets COOP and CORP, and caches hashed assets immutably', () => {
  const html = read('../index.html');
  assert.match(html, /<meta name="text-scale" content="scale" \/>/);
  const headers = read('../public/_headers');
  assert.match(headers, /^\/\*\n  Strict-Transport-Security: max-age=31536000$/m);
  assert.match(headers, /^  Cross-Origin-Opener-Policy: same-origin-allow-popups$/m);
  assert.match(headers, /^  Cross-Origin-Resource-Policy: same-origin$/m);
  assert.match(headers, /^\/graham-oneill\.\*\n  Cache-Control: public, max-age=86400\n  Cross-Origin-Resource-Policy: cross-origin$/m);
  assert.match(headers, /^\/og-image\.png\n  Cache-Control: public, max-age=86400\n  Cross-Origin-Resource-Policy: cross-origin$/m);
  assert.match(headers, /^\/assets\/\*\n  Cache-Control: public, max-age=31536000, immutable$/m);
});

test('the app allows only its own scripts and Cloudflare Web Analytics, never inline scripts', () => {
  const appHeaders = read('../public/_headers');

  assert.match(appHeaders, /script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
  assert.match(appHeaders, /connect-src[^;]*https:\/\/cloudflareinsights\.com/);
  const pagePolicy = appHeaders.split('\n').find((line) => line.includes("default-src 'self'"));
  assert.match(pagePolicy, /base-uri 'none';/);
  assert.doesNotMatch(appHeaders, /base-uri 'self'/);
  assert.doesNotMatch(appHeaders, /script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(pagePolicy, /style-src[^;]*unsafe-inline/);
});

test('an offline copy that runs its own scripts is saved, not opened, since a page here may not run them', () => {
  const headers = read('../public/_headers');
  const withScripts = readdirSync(new URL('../public/downloads/', import.meta.url))
    .filter((name) => name.endsWith('.html') && /<script/i.test(read(`../public/downloads/${name}`)));
  assert.ok(withScripts.includes('plain-language-public-benefits-glossary.html'));
  withScripts.forEach((name) => {
    const rule = `/downloads/${name.replace(/\.html$/, '')}*\n  Content-Disposition: attachment; filename="${name}"\n`;
    assert.ok(headers.includes(rule), `${name} is not sent as a file to save`);
  });
});
