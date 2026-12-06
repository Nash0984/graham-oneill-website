import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { APS_GUIDE, ARTICLES, articlePath } from '../src/data/articles.ts';
import { CASES } from '../src/data/cases.ts';
import { COMMITTEES, PUBLICATIONS, TALKS } from '../src/data/writing.ts';
import { NAV } from '../src/data/site.ts';
import { META, PORTFOLIO_METADATA } from '../src/data/site.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const articleSource = (slug) => read(`../src/pages/articles/${slug}.tsx`);

// Dec 5, 2026: Graham approved one plan for both sites. These four articles live here; the firm's four guides
// live on the Applied Policy Systems site. These pages link to those guides; the APS site doesn't link back.
test('each article has its own page, route, link preview and sitemap entry, and old addresses redirect', () => {
  const app = read('../src/App.tsx');
  const sitemap = read('../public/sitemap.xml');
  assert.deepEqual(ARTICLES.map(({ slug }) => slug), [
    'where-ai-touches-a-benefits-case',
    'five-questions-before-an-ai-tool-touches-a-benefits-case',
    'missing-is-not-no',
    'did-the-error-rate-move-or-did-the-ruler',
  ]);
  for (const { slug, title } of ARTICLES) {
    const path = articlePath(slug);
    assert.match(app, new RegExp(`'${path}': `), `${path} is routed`);
    assert.match(sitemap, new RegExp(`<loc>https://grahamoneill.com${path}</loc>`), `${path} is in the sitemap`);
    assert.equal(PORTFOLIO_METADATA.pages[path].title, `${title} | Graham O'Neill`);
    assert.match(articleSource(slug), new RegExp(`slug="${slug}"`), `${slug} page renders its own piece`);
  }
  assert.ok(Object.values(META).filter(({ title }) => ARTICLES.some((p) => p.title === title)).length === ARTICLES.length);
  const redirects = read('../public/_redirects');
  for (const { slug } of ARTICLES) {
    assert.match(redirects, new RegExp(`^/writing/${slug} /articles/${slug} 301$`, 'm'), `/writing/${slug} redirects`);
  }
});

// Dec 5, 2026: Graham asked that each article carry the date of the work behind it.
// Dec 6, 2026: he asked that everything he has written sit in one place ("we can't have things that I've written
// in two sections"), so the articles are the first section of Writing, with no tab of their own. Each article keeps
// its own address, the Writing tab stays current on it, and the old list address lands on the section.
test('the articles are the first section of Writing, with no tab of their own, and each is dated by its own work', () => {
  assert.deepEqual(NAV.map(({ href }) => href), ['/', '/work', '/tools', '/writing', '/resume', '/contact']);
  assert.deepEqual(NAV.find(({ key }) => key === 'writing').also, ['/articles']);
  const writing = read('../src/pages/writing.tsx');
  assert.ok(writing.indexOf("id: 'articles'") < writing.indexOf("id: 'publications'"), 'Articles is the first section');
  assert.match(writing, /<ArticleList \/>/);
  assert.equal(PORTFOLIO_METADATA.pages['/articles'], undefined, 'the old list page has no metadata of its own');
  const redirects = read('../public/_redirects');
  assert.match(redirects, /^\/articles \/writing#articles 301$/m);
  assert.match(redirects, /^\/articles\/ \/writing#articles 301$/m);
  assert.doesNotMatch(read('../public/sitemap.xml'), /<loc>https:\/\/grahamoneill\.com\/articles<\/loc>/);
  assert.match(read('../src/pages/articles/article-parts.tsx'), /<Link href="\/writing#articles">Writing<\/Link>/);
  assert.ok([...PUBLICATIONS, ...COMMITTEES, ...TALKS].every(({ href }) => !href?.startsWith('/articles')));
  assert.deepEqual(ARTICLES.map(({ basedOn }) => basedOn.date), ['December 2025', 'October 2026', 'December 2025', 'May 2026']);
  assert.doesNotMatch(JSON.stringify(ARTICLES), /December 2026/);
});

test('every piece cites primary sources over HTTPS and keeps the site rules', () => {
  for (const { slug } of ARTICLES) {
    const source = articleSource(slug);
    assert.match(source, /sources=\{\[/, `${slug} lists its sources`);
    // Primary sources only: eCFR, the U.S. Code and the agencies' own pages, never a secondary copy of the law.
    assert.doesNotMatch(source, /law\.cornell\.edu|http:\/\//, `${slug} links a secondary or insecure copy`);
    assert.doesNotMatch(source, /Maryland|synthetic|\bdemos?\b|[\u2014\u2013]/i, `${slug} breaks a site rule`);
    assert.doesNotMatch(source, /@[\w-]+\.\w+/, `${slug} names an email address`);
  }
  const data = read('../src/data/articles.ts');
  for (const [, url] of data.matchAll(/'(https?:\/\/[^']+)'/g)) assert.ok(url.startsWith('https://'), url);
  for (const [, url] of data.matchAll(/`(https?:\/\/[^`$]+)/g)) assert.ok(url.startsWith('https://'), url);
});

test('Missing is not no keeps CMS\'s words apart from my design rule', () => {
  const source = articleSource('missing-is-not-no');
  assert.match(source, /may not be used to determine ineligibility for the\s+exclusion based on medical frailty/);
  assert.match(source, /It's preamble text, not a line in the regulation\s+itself\. Everything past this point is my design rule, not a CMS requirement\./);
});

test('Work examples 04, 05 and 10 link to the pieces and the firm\'s vendor guide', () => {
  const reading = (id) => CASES.find((c) => c.id === id).reading.map(({ href }) => href);
  assert.equal(CASES.findIndex((c) => c.id === 'payment-accuracy'), 3);
  assert.equal(CASES.findIndex((c) => c.id === 'ai-rules'), 4);
  assert.equal(CASES.findIndex((c) => c.id === 'yei'), 9);
  assert.deepEqual(reading('payment-accuracy'), [articlePath('did-the-error-rate-move-or-did-the-ruler')]);
  assert.deepEqual(reading('ai-rules'), [
    articlePath('where-ai-touches-a-benefits-case'),
    articlePath('five-questions-before-an-ai-tool-touches-a-benefits-case'),
    articlePath('missing-is-not-no'),
  ]);
  assert.deepEqual(reading('yei'), [APS_GUIDE.vendorQuestions.href]);
  assert.equal(CASES.filter((c) => c.reading).length, 3);
});

test('Tools rows list the same firm guides as the Applied Policy Systems Tools page, plus my pieces', () => {
  const tools = read('../src/pages/tools.tsx');
  // The APS Tools page (apsllccode PR 137) lists: screening and the form checker, "verify what the rules require";
  // the Tax and Benefits Policy Navigator, guardrails; QC Platform, guardrails and access metrics.
  assert.match(tools, /\['tool-screening', \[APS_GUIDE\.verifyFromData\]\]/);
  assert.match(tools, /\['tool-form-checker', \[readingFor\('missing-is-not-no'\), APS_GUIDE\.verifyFromData\]\]/);
  assert.match(tools, /\['tool-policy-navigator', \[readingFor\('five-questions-before-an-ai-tool-touches-a-benefits-case'\), APS_GUIDE\.guardrails\]\]/);
  assert.match(tools, /APS_GUIDE\.guardrails,\n\s+APS_GUIDE\.accessMetrics,/);
  assert.match(tools, /data-testid="link-tools-blueprint"/);
  for (const guide of Object.values(APS_GUIDE)) {
    assert.ok(guide.href.startsWith('https://appliedpolicysystems.com/guides/'), guide.href);
  }
});
