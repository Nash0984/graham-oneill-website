import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PORTFOLIO_METADATA } from '../src/data/site.ts';

/** Search results cut descriptions at about 160 characters. */
const MAX_DESCRIPTION_LENGTH = 160;
/** A shorter description tells a search result too little. */
const MIN_DESCRIPTION_LENGTH = 70;
/** Search results cut titles by pixel width, at roughly 60 characters. Longer than this is rarely shown whole. */
const MAX_TITLE_LENGTH = 75;

test('every page description fits in 160 characters', () => {
  const pages = { ...PORTFOLIO_METADATA.pages, '(not found)': PORTFOLIO_METADATA.notFound };
  const tooLong = Object.entries(pages)
    .filter(([, { description }]) => description.length > MAX_DESCRIPTION_LENGTH)
    .map(([route, { description }]) => `${route}: ${description.length}`);
  assert.deepEqual(tooLong, []);
});

test('every page description has at least 70 characters', () => {
  const pages = { ...PORTFOLIO_METADATA.pages, '(not found)': PORTFOLIO_METADATA.notFound };
  const tooShort = Object.entries(pages)
    .filter(([, { description }]) => description.length < MIN_DESCRIPTION_LENGTH)
    .map(([route, { description }]) => `${route}: ${description.length}`);
  assert.deepEqual(tooShort, []);
});

test('every page title fits in 75 characters', () => {
  const pages = { ...PORTFOLIO_METADATA.pages, '(not found)': PORTFOLIO_METADATA.notFound };
  const tooLong = Object.entries(pages)
    .filter(([, { title }]) => title.length > MAX_TITLE_LENGTH)
    .map(([route, { title }]) => `${route}: ${title.length}`);
  assert.deepEqual(tooLong, []);
});

test('the offline form checker description fits in 160 characters', () => {
  const source = readFileSync(new URL('../src/tools/snap-medical-exemption-form-checker/offline-page.ts', import.meta.url), 'utf8');
  const description = /<meta name="description" content="([^"]*)">/.exec(source)?.[1];
  assert.ok(description, 'the offline page has a description');
  assert.ok(description.length <= MAX_DESCRIPTION_LENGTH, `offline page: ${description.length}`);
});
