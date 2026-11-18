import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CASES } from '../src/data/cases.ts';
import { EMAIL, META } from '../src/data/site.ts';

const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
const work = readFileSync(new URL('../src/pages/work.tsx', import.meta.url), 'utf8');
const writing = readFileSync(new URL('../src/pages/writing.tsx', import.meta.url), 'utf8');
const resume = readFileSync(new URL('../src/pages/resume.tsx', import.meta.url), 'utf8');
const contact = readFileSync(new URL('../src/pages/contact.tsx', import.meta.url), 'utf8');
const guide = readFileSync(new URL('../../../docs/website-voice.md', import.meta.url), 'utf8');

test('portfolio narrative uses first person and keeps the approved positioning', () => {
  assert.match(home, /I make <em>complex public programs<\/em> easier to use—and easier to run\./);
  assert.match(home, /I also write code/);
  assert.match(home, /tax\s+preparation, VITA administration, tax-benefit screening and predictive analytics/);
  assert.doesNotMatch(home, /className="actions stagger"/);
  assert.match(work, /Each identifies my\s+role, reports what changed and links to a source/);
  assert.match(writing, /reports I wrote or edited, research I co-authored/);
  assert.ok(CASES.every((study) => study.did.every((action) => action.startsWith('I '))));
  for (const page of ['home', 'work', 'writing', 'resume', 'contact']) {
    assert.match(META[page].description, /\bI\b|\bme\b/, `${page} metadata should describe Graham's work in first person`);
  }
});

test('portfolio metadata keeps neutral labels and page-specific descriptions', () => {
  assert.equal(META.notFound.title, 'Page not found');
  assert.doesNotMatch(META.notFound.description, /\bI\b|\bme\b/);
  assert.ok(Object.values(META).every(({ title }) => typeof title === 'string' && title.length > 0));

  const metaHook = readFileSync(new URL('../src/hooks/use-page-meta.ts', import.meta.url), 'utf8');
  assert.match(metaHook, /og:description', description/);
  assert.match(metaHook, /twitter:description', description/);
  assert.match(META.notFound.description, /page you asked for is not on this site/i);

  const descriptions = Object.values(META).map(({ description }) => description);
  assert.equal(new Set(descriptions).size, descriptions.length, 'each page should have its own description');
});

test('portfolio résumé and contact narrative keep Graham’s first-person voice', () => {
  assert.match(resume, /My <Link href="\/work">work portfolio<\/Link> connects that experience/);
  assert.match(contact, /I work where public policy, program operations and software meet/);
  assert.match(contact, /I’d like to hear what you’re trying to solve/);
  assert.match(contact, /Please don’t send tax returns or sensitive household information/);
});

test('portfolio copy keeps public evidence and contribution limits visible', () => {
  assert.ok(CASES.every((study) => study.source.href.startsWith('https://')));
  const virtualReturns = CASES.find((study) => study.id === 'virtual');
  assert.match(virtualReturns.source.label, /partnership only; timing and count are owner-reported/);
  assert.match(guide, /a partnership source does not necessarily verify a reported count/);
});

test('portfolio shows only the public contact address', () => {
  const resumeData = JSON.parse(readFileSync(new URL('../src/data/resume-data.json', import.meta.url), 'utf8'));
  assert.equal(EMAIL, 'contact@grahamoneill.com');
  assert.equal(resumeData.contact.email, EMAIL);
  const site = readFileSync(new URL('../src/data/site.ts', import.meta.url), 'utf8');
  for (const [name, source] of Object.entries({ home, work, writing, resume, contact, site, resumeData: JSON.stringify(resumeData) })) {
    for (const [address] of source.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) {
      assert.equal(address, EMAIL, `${name} shows ${address}`);
    }
  }
});
