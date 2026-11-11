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

test('an empty application inventory does not publish an empty showcase', () => {
  const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
  assert.match(home, /BUILDS\.length > 0 &&/);
});

test('homepage describes hands-on coding without inventing software examples', () => {
  const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
  assert.match(home, /I also write code/);
  assert.match(home, /tax and benefit rules into usable software/);
  assert.match(home, /Let’s talk about what you’re working on/);
  assert.doesNotMatch(home, /Working on benefits at tax time/);
});
