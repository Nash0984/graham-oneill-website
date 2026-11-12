import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CASES } from '../src/data/cases.ts';
import { META } from '../src/data/site.ts';

const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
const work = readFileSync(new URL('../src/pages/work.tsx', import.meta.url), 'utf8');
const writing = readFileSync(new URL('../src/pages/writing.tsx', import.meta.url), 'utf8');
const guide = readFileSync(new URL('../../../docs/website-voice.md', import.meta.url), 'utf8');

test('portfolio narrative uses first person and keeps the approved positioning', () => {
  assert.match(home, /I make <em>complex public programs<\/em> easier to use—and easier to run\./);
  assert.match(home, /I also write code/);
  assert.match(home, /tax\s+preparation, VITA administration, tax-benefit screening and predictive analytics/);
  assert.match(work, /Each identifies my\s+role, reports what changed and links to a source/);
  assert.match(writing, /reports I wrote or edited, research I co-authored/);
  assert.ok(CASES.every((study) => study.did.every((action) => action.startsWith('I '))));
  assert.ok(Object.values(META).slice(0, 5).every(({ description }) => /\bI\b|\bme\b/.test(description)));
});

test('portfolio copy keeps public evidence and contribution limits visible', () => {
  assert.ok(CASES.every((study) => study.source.href.startsWith('https://')));
  const virtualReturns = CASES.find((study) => study.id === 'virtual');
  assert.match(virtualReturns.source.label, /partnership only; timing and count are author-reported/);
  assert.match(guide, /a partnership source does not necessarily verify a reported count/);
});
