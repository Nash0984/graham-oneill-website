import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';

const PAGES = { ...PORTFOLIO_METADATA.pages, '(not found)': PORTFOLIO_METADATA.notFound };

test('every page has a unique, non-empty title and description', () => {
  const entries = Object.entries(PAGES);
  const titles = entries.map(([, page]) => page.title.trim());
  const descriptions = entries.map(([, page]) => page.description.trim());
  const missing = entries
    .filter(([, page]) => !page.title.trim() || !page.description.trim())
    .map(([route]) => route);

  assert.deepEqual(missing, []);
  assert.equal(new Set(titles).size, entries.length, 'page titles should distinguish their routes');
  assert.equal(new Set(descriptions).size, entries.length, 'page descriptions should describe their own routes');
});

test('the offline form checker includes a non-empty page description', () => {
  const source = readFileSync(
    new URL('../src/tools/medical-exemption-form-checker/offline-page.ts', import.meta.url),
    'utf8',
  );
  const description = /<meta name="description" content="([^"]*)">/.exec(source)?.[1];

  assert.ok(description?.trim(), 'the offline page has a description');
});
