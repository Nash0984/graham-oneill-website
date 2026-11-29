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
  const text = JSON.stringify(BUILDS);
  assert.match(text, /not an IRS-authorized e-file service/);
  assert.match(text, /not eligibility determination/);
  assert.match(text, /No empirical accuracy or performance claims/);
  assert.match(text, /hand-weighted heuristic/);
  assert.doesNotMatch(text, /no double transmissions|never sending|in production|live service/i);
});

test('the tools run on Tools and the software has its own page', () => {
  const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
  const work = readFileSync(new URL('../src/pages/work.tsx', import.meta.url), 'utf8');
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const software = readFileSync(new URL('../src/pages/software.tsx', import.meta.url), 'utf8');
  assert.match(home, /href="\/tools"/);
  // Nov 29, 2026: Graham asked that the Tools page hold only tools a visitor can run ("Build all of it").
  for (const path of ['tax-credits-and-benefits-screening', 'multi-program-screen', 'snap-payment-accuracy-check', 'state-cost-share']) {
    assert.match(tools, new RegExp(`href: '/tools/${path}'`));
  }
  assert.match(tools, /href="\/software"/);
  assert.match(software, /BUILDS\.map/);
  assert.doesNotMatch(tools + work + home, /SoftwareAtlas|id="software"/);
  // Older links to /work#software and /tools#software follow the software to its page.
  assert.match(work, /navigate\('\/software', \{ replace: true \}\)/);
  assert.match(tools, /navigate\('\/software', \{ replace: true \}\)/);
});

test('JAWN and the QC platform point to the tools that run their code', () => {
  const byId = Object.fromEntries(BUILDS.map((build) => [build.id, build]));
  assert.deepEqual(byId.jawn.tools.map((tool) => tool.href), ['/tools/multi-program-screen']);
  assert.ok(byId.qc.tools.some((tool) => tool.href === '/tools/snap-payment-accuracy-check'));
  assert.equal(byId.vita.tools, undefined);
  assert.equal(byId.snap.tools, undefined);
  // Each project with no tool here says why it does not run on the site.
  assert.ok(BUILDS.every((build) => Boolean(build.tools) !== Boolean(build.notHereBecause)));
});

test('homepage keeps the approved headline and paths to work, resume and contact', () => {
  const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
  assert.match(home, /I make <em>complex public programs<\/em> easier to use—and easier to run\./);
  assert.match(home, /I also build software/);
  for (const path of ['/work', '/resume', '/contact']) {
    assert.ok(home.includes(`href="${path}"`), `homepage links to ${path}`);
  }
  assert.doesNotMatch(home, /Working on benefits at tax time/);
  const footer = readFileSync(new URL('../src/components/layout.tsx', import.meta.url), 'utf8');
  assert.match(footer, /I make complex public programs easier to use—and easier to run/);
});
