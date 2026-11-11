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
  assert.match(home, /I make <em>complex public programs<\/em> easier to use—and easier to run\./);
  assert.match(home, /Tax filing and public benefits are part of the same family experience/);
  assert.match(home, /I also write code/);
  assert.match(home, /turning policy into practical tools people can use/);
  assert.match(home, /Making public services simpler to reach, use, and deliver/);
  assert.match(home, /Let’s talk about what you’re working on/);
  assert.doesNotMatch(home, /Working on benefits at tax time/);
  const footer = readFileSync(new URL('../src/components/layout.tsx', import.meta.url), 'utf8');
  assert.match(footer, /makes complex public programs easier to use—and easier to run/);
});
