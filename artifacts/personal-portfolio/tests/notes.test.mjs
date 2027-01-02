import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { APS_GUIDE, NOTES, notePath } from '../src/data/notes.ts';
import { CASES } from '../src/data/cases.ts';
import { PUBLICATIONS, TALKS } from '../src/data/publications.ts';
import { BOARDS } from '../src/data/boards.ts';
import { NAV } from '../src/data/site.ts';
import { META, PORTFOLIO_METADATA } from '../src/data/site.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const noteSource = (slug) => read(`../src/pages/notes/${slug}.tsx`);

// Dec 5, 2026: Graham approved one plan for both sites. These four notes live here; the firm's four guides
// live on the Applied Policy Systems site. These pages link to those guides; the APS site doesn't link back.
test('each note has its own page, route, link preview and sitemap entry, and old addresses redirect', () => {
  const app = read('../src/App.tsx');
  const sitemap = read('../public/sitemap.xml');
  assert.deepEqual(NOTES.map(({ slug }) => slug), [
    'where-ai-touches-a-benefits-case',
    'missing-is-not-no',
    'did-the-error-rate-move-or-did-the-ruler',
    'filing-season-2027-and-td-10064',
    'pre-release-tax-and-benefits-continuity',
    'electronic-tax-administration-and-fed-state-data',
    'checks-to-write-into-a-vendor-contract',
    'test-cases-for-missing-wages-in-snap-and-medicaid',
    'international-lessons-on-benefits-ai-and-data-security',
    'snap-cost-shifts-sampling-noise-and-asset-tests',
    'cross-program-screening-inside-tax-privacy-rules',
    '2026-tax-changes-at-benefit-intake',
    'medicaid-to-aca-churn-and-2027-ptc-rules',
    'taxpayer-assistance-and-service-act-for-low-income-filers',
    'shared-rules-infrastructure-and-benefits-outreach',
  ]);
  for (const { slug, title } of NOTES) {
    const path = notePath(slug);
    assert.match(app, new RegExp(`'${path}': `), `${path} is routed`);
    assert.match(sitemap, new RegExp(`<loc>https://grahamoneill.com${path}</loc>`), `${path} is in the sitemap`);
    assert.equal(PORTFOLIO_METADATA.pages[path].title, `${title} | Graham O'Neill`);
    assert.match(noteSource(slug), new RegExp(`slug="${slug}"`), `${slug} page renders its own piece`);
  }
  assert.ok(Object.values(META).filter(({ title }) => NOTES.some((p) => p.title === title)).length === NOTES.length);
  const redirects = read('../public/_redirects');
  for (const { slug } of NOTES) {
    for (const old of ['writing', 'articles']) {
      assert.match(redirects, new RegExp(`^/${old}/${slug} /notes/${slug} 301$`, 'm'), `/${old}/${slug} redirects`);
      assert.match(redirects, new RegExp(`^/${old}/${slug}/ /notes/${slug} 301$`, 'm'), `/${old}/${slug}/ redirects`);
    }
  }
  for (const [oldSlug, target] of [
    ['five-questions-before-an-ai-tool-touches-a-benefits-case', '/notes/where-ai-touches-a-benefits-case'],
    ['ai-oversight-and-review-capacity-in-tax-filing', '/notes/electronic-tax-administration-and-fed-state-data'],
    ['ai-oversight-and-shared-infrastructure-in-tax-filing', '/notes/electronic-tax-administration-and-fed-state-data'],
    ['screen-inside-the-wall-consent-at-the-handoff', '/notes/cross-program-screening-inside-tax-privacy-rules'],
    ['when-a-benefits-system-goes-down', '/notes/international-lessons-on-benefits-ai-and-data-security'],
    ['snap-paperwork-and-fair-hearing-rights', '/tools/denial-cure-and-fair-hearing-calculator'],
    ['snap-paperwork-error-rates-and-fair-hearing-rights', '/tools/denial-cure-and-fair-hearing-calculator'],
  ]) {
    assert.match(redirects, new RegExp(`^/notes/${oldSlug} ${target} 301$`, 'm'), `/notes/${oldSlug} redirects`);
    assert.match(redirects, new RegExp(`^/notes/${oldSlug}/ ${target} 301$`, 'm'), `/notes/${oldSlug}/ redirects`);
    assert.match(app, new RegExp(`\\['/notes/${oldSlug}', '${target}'\\]`), `App.tsx redirects /notes/${oldSlug}`);
    assert.match(app, new RegExp(`\\['/notes/${oldSlug}/', '${target}'\\]`), `App.tsx redirects /notes/${oldSlug}/`);
  }
});

// Dec 5, 2026: Graham asked that each note carry the date of the work behind it.
// Dec 6, 2026: he asked that his own writing not sit in two tabs, then that work others published stay apart from
// what he wrote here ("things that are published versus things that I've just written"), with no tab or heading
// called Articles or Writing. He tapped Build it on one Publications tab: Published by others, Talks and media, and
// Notes on this site. The boards moved to Resume, so each appears on one page.
test('Publications keeps published work apart from notes, the boards are on Resume, and each note is dated by its own work', async () => {
  const { RELATED_NOTES } = await import('../src/data/notes.ts');
  assert.deepEqual(NAV.map(({ href }) => href), ['/', '/work', '/tools', '/publications', '/resume', '/contact']);
  assert.deepEqual(NAV.find(({ key }) => key === 'publications').also, ['/notes']);
  assert.doesNotMatch(JSON.stringify(NAV), /Articles|Writing/);
  const page = read('../src/pages/publications.tsx');
  assert.match(page, /<h1>Publications<\/h1>/);
  const order = ["id: 'published'", "id: 'talks'", "id: 'notes'"].map((id) => page.indexOf(id));
  assert.ok(order.every((at, index) => at > 0 && (index === 0 || at > order[index - 1])), 'published, talks, then notes');
  assert.match(page, /title: 'Published by others'/);
  assert.match(page, /title: 'Notes on this site'/);
  assert.doesNotMatch(page, /BOARDS|COMMITTEES|Articles|>Writing</);
  const resume = read('../src/pages/resume.tsx');
  assert.match(resume, /<EntryList items=\{BOARDS\} id="boards" \/>/);
  assert.doesNotMatch(resume, /resume\.service/, 'the boards show once on Resume, from one list');
  assert.deepEqual(BOARDS.map(({ title }) => title), [
    'IRS Electronic Tax Administration Advisory Committee',
    'National Taxpayers Union Foundation, Taxpayers First advisory board',
    'Code for America, GetCTC and GetYourRefund advisory board',
    'Cash Working Group',
    'New Kensington Community Development Corporation',
  ]);
  for (const old of ['/articles', '/writing']) assert.equal(PORTFOLIO_METADATA.pages[old], undefined);
  const redirects = read('../public/_redirects');
  assert.match(redirects, /^\/writing \/publications 301$/m);
  assert.match(redirects, /^\/writing\/ \/publications 301$/m);
  assert.match(redirects, /^\/articles \/publications#notes 301$/m);
  assert.match(redirects, /^\/articles\/ \/publications#notes 301$/m);
  assert.doesNotMatch(read('../public/sitemap.xml'), /grahamoneill\.com\/(?:articles|writing)/);
  assert.match(read('../src/pages/notes/note-parts.tsx'), /<Link href="\/publications#notes">Publications<\/Link>/);
  assert.ok([...PUBLICATIONS, ...BOARDS, ...TALKS].every(({ href }) => !href?.startsWith('/')));
  assert.deepEqual(NOTES.map(({ basedOn }) => basedOn.date), ['December 2025', 'December 2025', 'May 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'December 2026', 'January 2027']);
  const validSlugs = new Set(NOTES.map(({ slug }) => slug));
  for (const { slug } of NOTES) {
    const related = RELATED_NOTES[slug];
    assert.ok(Array.isArray(related) && related.length >= 3 && related.length <= 4, `${slug} lists 3-4 related notes`);
    for (const target of related) {
      assert.ok(validSlugs.has(target) && target !== slug, `${slug} related note ${target} is valid and distinct`);
    }
  }
});

test('every piece cites primary sources over HTTPS and keeps the site rules', () => {
  for (const { slug } of NOTES) {
    const source = noteSource(slug);
    assert.match(source, /sources=\{\[/, `${slug} lists its sources`);
    // Primary sources only: eCFR, the U.S. Code and the agencies' own pages, never a secondary copy of the law.
    assert.doesNotMatch(source, /law\.cornell\.edu|http:\/\//, `${slug} links a secondary or insecure copy`);
    assert.doesNotMatch(source, /Maryland|synthetic|\bdemos?\b|[\u2014\u2013]/i, `${slug} breaks a site rule`);
    assert.doesNotMatch(source, /@[\w-]+\.\w+/, `${slug} names an email address`);
  }
  const data = read('../src/data/notes.ts');
  for (const [, url] of data.matchAll(/'(https?:\/\/[^']+)'/g)) assert.ok(url.startsWith('https://'), url);
  for (const [, url] of data.matchAll(/`(https?:\/\/[^`$]+)/g)) assert.ok(url.startsWith('https://'), url);
});

// Dec 26, 2026: the December 23 executive order on SNAP directs USDA to propose rules (secs. 5(a) and 5(c)). It
// changes no requirement by itself, so the note says what it directs and that today's verification rule stands.
test('the pre-release note says what the SNAP executive order directs and that it changes nothing yet', () => {
  const prose = noteSource('pre-release-tax-and-benefits-continuity').replace(/\s+/g, ' ');
  assert.match(prose, /executive order tells USDA to propose new rules/);
  assert.ok(prose.includes('within 90 days') && prose.includes('within 180 days'));
  assert.ok(prose.includes("The order doesn't change what a person has to prove today."));
  assert.equal(prose.match(/SOURCES\.snapIntegrityOrder/g)?.length, 2, 'cited in the text and in the sources');
});

test('the error rate note says the small errors get reported but not counted', () => {
  const prose = noteSource('did-the-error-rate-move-or-did-the-ruler').replace(/\s+/g, ' ');
  assert.ok(prose.includes('By September 30, 2030, USDA has to report them for fiscal years 2027 through 2029'));
  assert.ok(prose.includes("They still won't count toward the rate"));
});

test('Missing is not no keeps CMS\'s words apart from my design rule', () => {
  const source = noteSource('missing-is-not-no');
  assert.match(source, /may not be used to determine ineligibility for the\s+exclusion based on medical frailty/);
  assert.match(source, /It's preamble text, not a line in the regulation\s+itself\. Everything past this point is my design rule, not a CMS requirement\./);
});

test('Work examples link to matching notes, tools and firm guides', () => {
  const reading = (id) => CASES.find((c) => c.id === id).reading.map(({ href }) => href);
  assert.equal(CASES.findIndex((c) => c.id === 'rules-and-tools'), 0);
  assert.equal(CASES.findIndex((c) => c.id === 'payment-accuracy'), 4);
  assert.equal(CASES.findIndex((c) => c.id === 'ai-rules'), 5);
  assert.equal(CASES.findIndex((c) => c.id === 'yei'), 10);
  assert.deepEqual(reading('rules-and-tools'), [notePath('shared-rules-infrastructure-and-benefits-outreach')]);
  assert.deepEqual(reading('payment-accuracy'), [
    notePath('did-the-error-rate-move-or-did-the-ruler'),
    notePath('snap-cost-shifts-sampling-noise-and-asset-tests'),
    APS_GUIDE.snapFy2027Triage.href,
  ]);
  assert.deepEqual(reading('ai-rules'), [
    notePath('where-ai-touches-a-benefits-case'),
    notePath('missing-is-not-no'),
    notePath('checks-to-write-into-a-vendor-contract'),
    APS_GUIDE.guardrails.href,
  ]);
  assert.deepEqual(reading('yei'), [APS_GUIDE.guardrails.href]);
  assert.ok(CASES.filter((c) => c.tools?.length).length === 11, 'every case links related tools or repositories');
  assert.ok(CASES.filter((c) => c.reading?.length).length >= 9, 'policy cases link related notes or guides');
});

test('Tools uses its own related-reading list for firm guides and my pieces', () => {
  const tools = read('../src/pages/tools.tsx');
  assert.match(tools, /const READING = new Map<string, Reading\[\]>/);
  assert.match(tools, /readingFor\('where-ai-touches-a-benefits-case'\)/);
  assert.match(tools, /APS_GUIDE\.(verifyFromData|guardrails|snapFy2027Triage|medicaidCommunityEngagement)/);
  assert.doesNotMatch(tools, /same tool lists on the Applied Policy Systems|same guides as/);
  assert.match(tools, /data-testid="link-tools-blueprint"/);
  for (const guide of Object.values(APS_GUIDE)) {
    assert.ok(guide.href.startsWith('https://appliedpolicysystems.com/guides/'), guide.href);
  }
});

// Dec 25, 2026: Graham asked for the vendor contract checks on both sites. The facts and rule links match the firm's
// guide, and each rule was read at its source that day. H.R. 11270, sec. 4112 is a pilot in "not more than 5 States".
test('the vendor contract note has eight checks, a matching checklist, and marks advice and the pilot', () => {
  const source = noteSource('checks-to-write-into-a-vendor-contract');
  const prose = source.replace(/\s+/g, ' ');
  assert.deepEqual([...source.matchAll(/name="(\d)\. /g)].map(([, number]) => Number(number)), [1, 2, 3, 4, 5, 6, 7, 8]);
  const checklist = source.slice(source.indexOf('const CHECKLIST'), source.indexOf('\n];'));
  assert.equal(checklist.match(/^ {2}\[$/gm)?.length, 8, 'eight checklist rows');
  assert.equal(source.match(/<Rule>/g)?.length, 8, 'every check shows its rule');
  assert.equal(source.match(/<GoodPractice>/g)?.length, 5, 'advice is labeled in five checks');
  assert.equal(checklist.match(/is good practice\./g)?.length, 5, 'the checklist labels the same five');
  assert.ok(prose.includes('Only in a new SNAP pilot: ') && prose.includes('pilots in up to 5 States'));
  assert.ok(prose.includes('leave its terms out of the contract'));
  assert.ok(prose.includes("cfr42('435.559', '(a)')") && prose.includes('through December 31, 2028 at the latest'));
  assert.ok(prose.includes('"need not act if the household reports a change for another public assistance program in which it is participating"'));
  // 7 CFR 273.10(c)(2)(i): SNAP multiplies weekly pay by 4.3. The example appears in the check and in the checklist.
  const dollars = (text) => Number(text.replaceAll(',', ''));
  const examples = [...source.matchAll(/Enter \$([\d,]+) a week\. At ([\d.]+), SNAP counts \$([\d,]+) a month\./g)];
  assert.equal(examples.length, 2, 'the pay example in the check and in the checklist');
  for (const [, week, multiplier, month] of examples) {
    assert.equal(multiplier, '4.3');
    assert.equal(dollars(month), Math.round(dollars(week) * 4.3), 'the pay example adds up');
  }
  const [, wrongMonth, leftOut] = /multiplies by 4 gets \$([\d,]+) and leaves out \$([\d,]+)\./.exec(source);
  const [, week, , month] = examples[0];
  assert.deepEqual([dollars(wrongMonth), dollars(leftOut)], [dollars(week) * 4, dollars(month) - dollars(week) * 4]);
  // Left out on purpose: the federal rules do not support these multipliers or a step that blocks wage checks.
  assert.doesNotMatch(source, /4\.333|2\.167/);
  assert.ok(source.includes('APS_GUIDE.recipientSecurity.href'), 'links the 17 requirements guide');
  assert.ok(APS_GUIDE.recipientSecurity.href.endsWith('/recipient-security-vendor-continuity-and-fair-ai'));
  assert.ok(APS_GUIDE.snapFy2027Triage.href.endsWith('/snap-fy2027-admin-match-and-error-rate-triage'));
  assert.ok(APS_GUIDE.medicaidCommunityEngagement.href.endsWith('/medicaid-community-engagement-operational-readiness'));
});

// Dec 26, 2026: Graham asked for this field note in plain 7-bit ASCII, with one link at most to the firm's guides.
// Each figure was read at its source that day.
test('the field note on lessons from abroad is plain ASCII, links the firm\'s guides once and keeps its checked facts', () => {
  const slug = 'international-lessons-on-benefits-ai-and-data-security';
  const source = noteSource(slug);
  const entry = NOTES.find((item) => item.slug === slug);
  for (const text of [source, entry.title, entry.summary, entry.basedOn.material, META.internationalLessons.description]) {
    assert.match(text, /^[\t\n\x20-\x7E]*$/);
  }
  assert.equal((source.match(/APS_GUIDE\.|appliedpolicysystems\.com/g) ?? []).length, 1);
  assert.ok(source.includes('APS_GUIDE.recipientSecurity'));
  const prose = source.replace(/\s+/g, ' ');
  for (const fact of [
    'between July 1, 2018 and December 9, 2026',
    'over 30 other states were targeted',
    'payments started again on December 21',
    'about 80% of its 150,000 public officers had used it',
    'up to 6,000 people',
    "the proposed rule text doesn't include that deadline. Comments closed December 22, 2026.",
    '"without requiring, where possible, the applicable individual to submit additional information"',
    "Services Australia's myGov",
    'Social Security Administration also cut off',
    '$1.551 billion in 10-year theft reduction',
    '$291.3 million in agency administrative costs',
    '$159.3 million in household costs',
  ]) assert.ok(prose.includes(fact), fact);
});

test('the merged December 2026 notes are plain ASCII and keep their sourced facts and caveats', () => {
  const checks = [
    [
      'electronic-tax-administration-and-fed-state-data',
      'electronicTaxAdministrationAndFedStateData',
      [
        "It isn't a position of the committee or the IRS.",
        'TIGTA Report 2025-308-020',
        '(May 9, 2025)',
        '$11.2 billion',
        '$12.3 billion',
        '53% between FY 2023 and FY 2024',
        '36.7% (103 of 281)',
        '0 for 13',
        '0 for 4',
        'H.R. 11373',
      ],
    ],
    [
      'snap-cost-shifts-sampling-noise-and-asset-tests',
      'snapCostShifts',
      [
        '$2.602 billion',
        'In my 5,000-draw simulation',
        'nearly 9 in 10 simulated years',
        'missing DC data and unreported non-fraud claims in Rhode Island',
        '170,234 claims (44.4% by count)',
        '0.46%',
        '8.16%',
        'descriptive group comparisons, not proof of cause',
        '0.20 to 0.56 percentage points',
      ],
    ],
  ];
  for (const [slug, metaKey, facts] of checks) {
    const source = noteSource(slug);
    const entry = NOTES.find((item) => item.slug === slug);
    for (const text of [source, entry.title, entry.summary, entry.basedOn.material, META[metaKey].description]) {
      assert.match(text, /^[\t\n\x20-\x7E]*$/, `${slug} must be pure 7-bit ASCII`);
    }
    const prose = source.replace(/\s+/g, ' ');
    for (const fact of facts) {
      assert.ok(prose.includes(fact), `${slug} missing: ${fact}`);
    }
  }
  const etaac = noteSource('electronic-tax-administration-and-fed-state-data');
  assert.doesNotMatch(etaac, /257,000|August 2025|<code>ComputedCreditAmt<\/code>/);
  const td = noteSource('filing-season-2027-and-td-10064').replace(/\s+/g, ' ');
  assert.ok(td.includes('26 U.S.C. 6695(g)'));
  assert.ok(td.includes('separate the computed federal credit amount'));
  assert.doesNotMatch(td, /<code>ComputedCreditAmt<\/code>|<code>PRWORARefundableAmt<\/code>/);
  const blueprint = noteSource('where-ai-touches-a-benefits-case').replace(/\s+/g, ' ');
  assert.ok(blueprint.includes('id="five-evaluation-criteria"'));
  assert.ok(blueprint.includes('29 CFR 1607.4(D)'));
});

test('the cross-program screening note is plain ASCII, jurisdiction-neutral, and keeps both merged notes\' verified citations and caveats', () => {
  const slug = 'cross-program-screening-inside-tax-privacy-rules';
  const source = noteSource(slug);
  const entry = NOTES.find((item) => item.slug === slug);
  for (const text of [source, entry.title, entry.summary, entry.basedOn.material, META.crossProgramScreeningWall.description]) {
    assert.match(text, /^[\t\n\x20-\x7E]*$/, `${slug} must be pure 7-bit ASCII`);
  }
  const prose = source.replace(/\s+/g, ' ');
  for (const fact of [
    '26 U.S.C. 7216',
    '26 U.S.C. 6713',
    '$100,000',
    '$50,000',
    '42 U.S.C. 602(a)(1)(A)(iv)',
    '42 CFR 431.306',
    '26 U.S.C. 6103',
    'State Plan authority',
    '43 states and the District of Columbia',
    'descriptive, not proof of cause',
    'no statistically significant difference',
    'NOSUPERUSER',
    'destroy',
    "claimText('results.sunbucks-households')",
    "claimText('results.sunbucks-enrolled')",
    "claimText('results.sunbucks-benefits')",
    'T.D. 10056',
    'T.D. 10064',
    'Adoption Tax Credit',
    'Schedule 3-A',
    '7 CFR 272.1(c)',
    'Publication 1075',
    'CP09',
    'CP27',
    'Public Law 119-21, sec. 70204',
    'current-month income',
    '7 CFR 273.10(c)',
    '42 CFR 435.603(h)',
  ]) {
    assert.ok(prose.includes(fact), `${slug} missing: ${fact}`);
  }
  assert.doesNotMatch(prose, /44 states|permanent Section 1902\(e\)\(14\)\(A\)|zero penalty|Bottom Line Up Front|pre-validated offer|SOURCES\.irc530a|role="region"/i);
});

test('the shared rules infrastructure and benefits outreach note is plain ASCII with verified citations', () => {
  const slug = 'shared-rules-infrastructure-and-benefits-outreach';
  const source = noteSource(slug);
  const entry = NOTES.find((item) => item.slug === slug);
  for (const text of [source, entry.title, entry.summary, entry.basedOn.material, META.sharedRulesAndOutreach.description]) {
    assert.match(text, /^[\t\n\x20-\x7E]*$/, `${slug} must be pure 7-bit ASCII`);
  }
  const prose = source.replace(/\s+/g, ' ');
  for (const fact of [
    '42 CFR 435.916(a)(2)',
    '7 CFR 273.2(f)(5)(i)',
    '42 CFR 435.952(c)',
    '7 CFR 273.2(f)(9)(iv)',
    '26 U.S.C. 6103',
    'IRS Publication 1075',
    '26 U.S.C. 7216',
    '26 CFR 301.7216-3',
    'P.L. 119-21, sec. 10106',
    'H.R. 11270, sec. 4102',
    '7 CFR 273.13',
    '7 CFR 273.15',
    '42 CFR 431.211',
  ]) {
    assert.ok(prose.includes(fact), `${slug} missing: ${fact}`);
  }
});



