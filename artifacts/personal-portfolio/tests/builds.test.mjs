import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BUILDS } from '../src/data/builds.ts';

test('software examples exclude the portfolio, company versions and platform labels', () => {
  for (const build of BUILDS) {
    assert.doesNotMatch(JSON.stringify(build), /replit|personal portfolio|this-portfolio/i);
    if (build.href) {
      const url = new URL(build.href);
      assert.equal(url.protocol, 'https:');
      assert.doesNotMatch(url.hostname, /(^|\.)appliedpolicysystems\.com$/i);
    }
  }
});

test('software inventory lists the four reviewed projects with commit-pinned sources', () => {
  assert.deepEqual(BUILDS.map((b) => b.id), ['jawn', 'vita', 'qc', 'snap']);
  for (const build of BUILDS) {
    assert.ok(build.sources.length > 0);
    for (const s of [...build.sources, ...(build.href ? [{ href: build.href }] : [])]) {
      const url = new URL(s.href);
      assert.equal(url.hostname, 'github.com');
      assert.match(url.pathname, /^\/Nash0984\/[^/]+\/blob\/[0-9a-f]{40}\//);
    }
    assert.ok(build.boundary.length > 0, `${build.id} states its limits`);
  }
});

test('software copy keeps claim boundaries and avoids absolute guarantees', () => {
  const text = JSON.stringify(BUILDS) + readFileSync(new URL('../src/components/software-demos.tsx', import.meta.url), 'utf8');
  assert.match(text, /not an IRS-authorized e-file service/);
  assert.match(text, /not eligibility determination/);
  assert.match(text, /No empirical accuracy or performance claims/);
  assert.match(text, /hand-weighted heuristic/);
  assert.match(text, /not one verified route/);
  assert.match(text, /not a SNAP benefit estimate/);
  assert.doesNotMatch(text, /no double transmissions|never sending|in production|live service/i);
});

test('home and work both present the software, with the empty-state guard kept', () => {
  const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
  const work = readFileSync(new URL('../src/pages/work.tsx', import.meta.url), 'utf8');
  assert.match(home, /BUILDS\.length > 0 &&/);
  assert.match(home, /<SoftwareAtlas \/>/);
  assert.match(work, /id="software"/);
  assert.match(work, /<SoftwareAtlas \/>/);
  assert.match(work, /filterCases\(CASES, topic, q\)/);
});

test('homepage keeps approved copy while adding software', () => {
  const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
  assert.match(home, /I make <em>complex public programs<\/em> easier to use—and easier to run\./);
  assert.match(home, /Families often deal with tax filing and public benefits through separate offices/);
  assert.match(home, /I also write code/);
  assert.match(home, /to turn policy into practical tools/);
  assert.match(home, /Making public services simpler to reach, use, and deliver/);
  assert.match(home, /Let’s talk about what you’re working on/);
  assert.doesNotMatch(home, /Working on benefits at tax time/);
  const footer = readFileSync(new URL('../src/components/layout.tsx', import.meta.url), 'utf8');
  assert.match(footer, /I make complex public programs easier to use—and easier to run/);
});
