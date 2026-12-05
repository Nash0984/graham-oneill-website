import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { APS_GUIDE, PIECES, piecePath } from '../src/data/ai-and-benefits-pieces.ts';
import { CASES } from '../src/data/cases.ts';
import { AI_AND_BENEFITS } from '../src/data/writing.ts';
import { META, PORTFOLIO_METADATA } from '../src/data/site.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const pieceSource = (slug) => read(`../src/pages/ai-and-benefits/${slug}.tsx`);

// Dec 5, 2026: Graham approved one plan for both sites. These four pieces live here, under Writing; the firm's
// four guides live on the Applied Policy Systems site; each site links to the other's instead of copying.
test('each AI and benefits piece has its own page, route, link preview and sitemap entry', () => {
  const app = read('../src/App.tsx');
  const sitemap = read('../public/sitemap.xml');
  assert.deepEqual(PIECES.map(({ slug }) => slug), [
    'where-ai-touches-a-benefits-case',
    'five-questions-before-an-ai-tool-touches-a-benefits-case',
    'missing-is-not-no',
    'did-the-error-rate-move-or-did-the-ruler',
  ]);
  for (const { slug, title } of PIECES) {
    const path = piecePath(slug);
    assert.match(app, new RegExp(`'${path}': `), `${path} is routed`);
    assert.match(sitemap, new RegExp(`<loc>https://grahamoneill.com${path}</loc>`), `${path} is in the sitemap`);
    assert.equal(PORTFOLIO_METADATA.pages[path].title, `${title} | Graham O’Neill`);
    assert.match(pieceSource(slug), new RegExp(`slug="${slug}"`), `${slug} page renders its own piece`);
  }
  assert.ok(Object.values(META).filter(({ title }) => PIECES.some((p) => p.title === title)).length === PIECES.length);
});

// Dec 5, 2026: Graham asked that the pieces not sit bare at the top of Writing, which is also the service page,
// and that each carry the date of the work behind it, not one December 2026 date for all.
test('Writing places the AI and benefits pieces after publications, with an introduction, each dated by its own work', () => {
  const writing = read('../src/pages/writing.tsx');
  assert.ok(writing.indexOf("id: 'publications'") < writing.indexOf("id: 'ai-and-benefits'"), 'publications come first');
  assert.match(writing, /intro:\s+'Short pieces on this site about using AI in SNAP and Medicaid casework/);
  assert.doesNotMatch(writing, /Start with my pieces on AI and benefits/);
  assert.deepEqual(AI_AND_BENEFITS.map(({ href }) => href), PIECES.map(({ slug }) => piecePath(slug)));
  assert.ok(AI_AND_BENEFITS.every(({ meta }) => /· Author · Based on /.test(meta)));
  assert.deepEqual(PIECES.map(({ basedOn }) => basedOn.date), ['December 2025', 'October 2026', 'December 2025', 'May 2026']);
  assert.doesNotMatch(JSON.stringify(AI_AND_BENEFITS), /December 2026/);
});

test('every piece cites primary sources over HTTPS and keeps the site rules', () => {
  for (const { slug } of PIECES) {
    const source = pieceSource(slug);
    assert.match(source, /sources=\{\[/, `${slug} lists its sources`);
    // Primary sources only: eCFR, the U.S. Code and the agencies' own pages, never a secondary copy of the law.
    assert.doesNotMatch(source, /law\.cornell\.edu|http:\/\//, `${slug} links a secondary or insecure copy`);
    assert.doesNotMatch(source, /Maryland|synthetic|\bdemos?\b|[—–]/i, `${slug} breaks a site rule`);
    assert.doesNotMatch(source, /@[\w-]+\.\w+/, `${slug} names an email address`);
  }
  const data = read('../src/data/ai-and-benefits-pieces.ts');
  for (const [, url] of data.matchAll(/'(https?:\/\/[^']+)'/g)) assert.ok(url.startsWith('https://'), url);
  for (const [, url] of data.matchAll(/`(https?:\/\/[^`$]+)/g)) assert.ok(url.startsWith('https://'), url);
});

test('Missing is not no keeps CMS’s words apart from my design rule', () => {
  const source = pieceSource('missing-is-not-no');
  assert.match(source, /may not be used to determine ineligibility for the\s+exclusion based on medical frailty/);
  assert.match(source, /It’s preamble text, not a line in the regulation\s+itself\. Everything past this point is my design rule, not a CMS requirement\./);
});

test('Work examples 04, 05 and 10 link to the pieces and the firm’s vendor guide', () => {
  const reading = (id) => CASES.find((c) => c.id === id).reading.map(({ href }) => href);
  assert.equal(CASES.findIndex((c) => c.id === 'payment-accuracy'), 3);
  assert.equal(CASES.findIndex((c) => c.id === 'ai-rules'), 4);
  assert.equal(CASES.findIndex((c) => c.id === 'yei'), 9);
  assert.deepEqual(reading('payment-accuracy'), [piecePath('did-the-error-rate-move-or-did-the-ruler')]);
  assert.deepEqual(reading('ai-rules'), [
    piecePath('where-ai-touches-a-benefits-case'),
    piecePath('five-questions-before-an-ai-tool-touches-a-benefits-case'),
    piecePath('missing-is-not-no'),
  ]);
  assert.deepEqual(reading('yei'), [APS_GUIDE.vendorQuestions.href]);
  assert.equal(CASES.filter((c) => c.reading).length, 3);
});

test('Tools rows list the same firm guides as the Applied Policy Systems Tools page, plus my pieces', () => {
  const tools = read('../src/pages/tools.tsx');
  // The APS Tools page (apsllccode PR 137) lists: screening and the form checker, "verify what the rules require";
  // the Living Policy Manual, guardrails; QC Platform, guardrails and access metrics.
  assert.match(tools, /\['tool-screening', \[APS_GUIDE\.verifyFromData\]\]/);
  assert.match(tools, /\['tool-form-checker', \[readingFor\('missing-is-not-no'\), APS_GUIDE\.verifyFromData\]\]/);
  assert.match(tools, /\['tool-policy-manual', \[readingFor\('five-questions-before-an-ai-tool-touches-a-benefits-case'\), APS_GUIDE\.guardrails\]\]/);
  assert.match(tools, /APS_GUIDE\.guardrails,\n\s+APS_GUIDE\.accessMetrics,/);
  assert.match(tools, /data-testid="link-tools-blueprint"/);
  for (const guide of Object.values(APS_GUIDE)) {
    assert.ok(guide.href.startsWith('https://appliedpolicysystems.com/guides/'), guide.href);
  }
});
