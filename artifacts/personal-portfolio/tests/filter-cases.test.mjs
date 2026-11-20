import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CASES } from '../src/data/cases.ts';
import { filterCases } from '../src/data/filter-cases.ts';

test('interactive artifact stays separate from the script-free legacy site', () => {
  const appHeaders = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const legacyHeaders = readFileSync(
    new URL('../../../apps/staticGFO/static/_headers', import.meta.url),
    'utf8',
  );

  assert.match(appHeaders, /script-src 'self'/);
  assert.doesNotMatch(appHeaders, /script-src[^;]*unsafe-inline/);
  assert.match(legacyHeaders, /script-src 'none'/);
});

test('topic filters return the matching case studies', () => {
  assert.deepEqual(filterCases(CASES, 'all', '').map((item) => item.id), [
    'sunbucks',
    'navigators',
    'yei',
    'virtual',
    'chop',
  ]);
  assert.deepEqual(filterCases(CASES, 'benefits', '').map((item) => item.id), [
    'sunbucks',
    'navigators',
  ]);
  assert.deepEqual(filterCases(CASES, 'tax', '').map((item) => item.id), [
    'navigators',
    'yei',
    'virtual',
    'chop',
  ]);
  assert.deepEqual(filterCases(CASES, 'digital', '').map((item) => item.id), [
    'virtual',
  ]);
});

test('search is case-insensitive, trims whitespace, and covers outcomes and sources', () => {
  assert.deepEqual(
    filterCases(CASES, 'all', '  170,700 HOUSEHOLDS ').map((item) => item.id),
    ['sunbucks'],
  );
  assert.deepEqual(
    filterCases(CASES, 'all', 'NEJM Catalyst').map((item) => item.id),
    ['chop'],
  );
});

test('topic and text search combine, and nonmatching input returns no cases', () => {
  assert.deepEqual(
    filterCases(CASES, 'tax', 'Philadelphia').map((item) => item.id),
    ['yei', 'virtual', 'chop'],
  );
  assert.deepEqual(filterCases(CASES, 'benefits', 'Philadelphia'), []);
  assert.deepEqual(filterCases(CASES, 'all', '<img src=x onerror=alert(1)>'), []);
});

test('unsupported topics do not broaden results', () => {
  assert.deepEqual(filterCases(CASES, 'unknown', '').map((item) => item.id), []);
});
