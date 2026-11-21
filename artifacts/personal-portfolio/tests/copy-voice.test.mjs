import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CASES } from '../src/data/cases.ts';
import { PUBLICATIONS, TALKS } from '../src/data/writing.ts';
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
  assert.match(home, /preparing returns, running volunteer tax sites,\s+screening for benefits/);
  assert.doesNotMatch(home, /className="actions stagger"/);
  assert.match(work, /separate what I did from what teams and partners delivered/);
  assert.match(writing, /Each entry identifies my role/);
  assert.ok(CASES.every((study) => study.did.every((action) => action.startsWith('I '))));
  for (const page of ['home', 'work', 'writing', 'resume', 'contact']) {
    assert.match(META[page].description, /\b(?:I|me|my)\b/i, `${page} metadata should describe Graham's work in first person`);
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
  assert.match(resume, /Read my <Link href="\/work">case studies and software notes<\/Link>/);
  assert.match(contact, /I’m glad to hear about roles, collaborations or questions/);
  assert.match(contact, /Please don’t send tax returns or sensitive household information/);
});

test('public VITA references distinguish an acknowledgment from webinar hosting', () => {
  const outreach = PUBLICATIONS.filter(({ title }) => title === 'Examining Outreach Strategies for VITA Programs');
  assert.equal(outreach.length, 1);
  assert.match(outreach[0].meta, /Justin Chu, author; Graham O’Neill, acknowledged contributor/);
  assert.doesNotMatch(outreach[0].meta, /co-author/i);
  assert.equal(new URL(outreach[0].href).hostname, 'prosperitynow.org');

  const selfPreparation = [...PUBLICATIONS, ...TALKS].filter(({ title }) => title.includes('Scaling VITA Services with Self-Preparation'));
  assert.equal(selfPreparation.length, 1);
  assert.match(selfPreparation[0].meta, /Prosperity Now webinar.*Host/);
  assert.equal(selfPreparation[0].href, 'https://www.youtube.com/watch?v=ZBdgMOqs_J8');
});

test('portfolio home metadata agrees before and after the app loads', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const key of ['description', 'og:description', 'twitter:description']) {
    const description = html.match(new RegExp(`(?:property|name)="${key}" content="([^"]+)"`))?.[1];
    assert.equal(description, META.home.description);
  }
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
