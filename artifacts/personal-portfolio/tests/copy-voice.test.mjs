import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES } from '../src/data/cases.ts';
import { PUBLICATIONS, TALKS } from '../src/data/publications.ts';
import { BOARDS } from '../src/data/boards.ts';
import { FEATURED_CASE_IDS, HOW_I_LEAD } from '../src/data/home.ts';
import { EMAIL, META, PORTFOLIO_METADATA } from '../src/data/site.ts';
import { getClaim } from '@workspace/website-claims';

const home = readFileSync(new URL('../src/pages/home.tsx', import.meta.url), 'utf8');
const work = readFileSync(new URL('../src/pages/work.tsx', import.meta.url), 'utf8');
const publications = readFileSync(new URL('../src/pages/publications.tsx', import.meta.url), 'utf8');
const resume = readFileSync(new URL('../src/pages/resume.tsx', import.meta.url), 'utf8');
const contact = readFileSync(new URL('../src/pages/contact.tsx', import.meta.url), 'utf8');
const guide = readFileSync(new URL('../../../docs/website-voice.md', import.meta.url), 'utf8');

/** Every text file under these paths, which are relative to the portfolio's own folder. */
function textFiles(paths) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = paths.flatMap((path) => {
    const full = join(root, path);
    return statSync(full).isDirectory() ? readdirSync(full, { recursive: true }).map((name) => join(full, name)) : [full];
  });
  return files.filter((path) => !path.includes('/node_modules/') && (/\.(?:tsx?|m?js|json|html|css|md|txt|vtt|xml|svg)$/.test(path) || /\/_(?:headers|redirects)$/.test(path)));
}

test('portfolio narrative uses first person and keeps the approved positioning', () => {
  assert.match(home, /I make <em>public benefits<\/em> and tax programs easier to use and run\./);
  // The November 2026 plan names the tools and the rules they follow; "I also write code" was retired with it.
  assert.match(home, /I also build software/);
  // Nov 27, 2026: Graham asked that the site lead with program leadership, with software as a supporting skill.
  assert.match(home, /led public programs and the teams and partners behind them/);
  assert.ok(home.indexOf('lead-title') < home.indexOf('featured-title'), 'How I lead comes before the featured cases');
  // Nov 29, 2026: Graham flagged "15" standing apart from "navigators" on Home. Each figure reads as one phrase.
  const figure = home.slice(home.indexOf('stat-figure'), home.indexOf('</h3>', home.indexOf('stat-figure')));
  assert.ok(figure.indexOf('c.figure.num') < figure.indexOf('c.figure.label') && figure.indexOf('c.figure.label') < figure.indexOf('c.title'),
    'each Home card shows its number, then the words for it, then the title');
  // Nov 29, 2026: Graham asked that the line say "tax and benefit navigators".
  const cases = readFileSync(new URL('../src/data/cases.ts', import.meta.url), 'utf8');
  assert.match(cases, /label: `tax and benefit navigators in /);
  for (const file of ['../src/data/resume-data.json', '../src/data/resume-evidence.json']) {
    assert.match(readFileSync(new URL(file, import.meta.url), 'utf8'), /\{\{claim:results\.navigator-count\}\} tax and benefit navigators/);
  }
  assert.doesNotMatch(home, /<SoftwareAtlas \/>/);
  for (const id of FEATURED_CASE_IDS) assert.ok(CASES.some((c) => c.id === id), `featured case ${id} exists on Work`);
  assert.doesNotMatch(home, /className="actions stagger"/);
  assert.match(work, /Each example separates what I did from what teams and partners delivered/);
  assert.match(publications, /Each entry identifies my role/);
  // Dec 5, 2026: Graham said "I" was used way too many times. "What I did" heads each list, so its lines start with a verb, the resume convention.
  assert.ok(CASES.every((study) => study.did.every((action) => /^[A-Z][a-z]+ /.test(action) && !/^I /.test(action))));
  for (const page of ['home', 'work', 'publications', 'resume', 'contact']) {
    assert.match(META[page].description, /\b(?:I|me|my)\b/i, `${page} metadata should describe Graham's work in first person`);
  }
});

test('portfolio metadata keeps neutral labels and page-specific descriptions', () => {
  assert.equal(META.notFound.title, 'Page not found');
  assert.doesNotMatch(META.notFound.description, /\bI\b|\bme\b/);
  assert.ok(Object.values(META).every(({ title }) => typeof title === 'string' && title.length > 0));

  assert.match(META.notFound.description, /page you asked for is not on this site/i);

  const descriptions = Object.values(META).map(({ description }) => description);
  assert.equal(new Set(descriptions).size, descriptions.length, 'each page should have its own description');
});

test('portfolio resume and contact narrative keep Graham\'s first-person voice', () => {
  assert.match(resume, /<Link href="\/work">Selected work<\/Link> covers the decisions behind these roles/);
  assert.match(resume, /the <Link href="\/tools">tools<\/Link> are ready to try/);
  assert.match(contact, /I'm glad to hear about direct full-time leadership roles, scoped Q1 and Q2 contract sprints, or Standing Strategic Partner advisory work/);
  assert.match(contact, /Scoped Q1\/Q2 contract sprints or sprint-to-permanency/);
  assert.match(contact, /Standing Strategic Partner advisory continuity/);
  assert.match(contact, /Applied Policy Systems LLC/);
  assert.match(contact, /Please don't send tax returns or sensitive household information/);
});

test('public VITA references distinguish an acknowledgment from webinar hosting', () => {
  const outreach = PUBLICATIONS.filter(({ title }) => title === 'Examining Outreach Strategies for VITA Programs');
  assert.equal(outreach.length, 1);
  assert.match(outreach[0].meta, /Justin Chu, author; Graham O'Neill, acknowledged contributor/);
  assert.doesNotMatch(outreach[0].meta, /co-author/i);
  assert.equal(new URL(outreach[0].href).hostname, 'prosperitynow.org');

  const selfPreparation = [...PUBLICATIONS, ...TALKS].filter(({ title }) => title.includes('Scaling VITA Services with Self-Preparation'));
  assert.equal(selfPreparation.length, 1);
  assert.match(selfPreparation[0].meta, /Prosperity Now webinar.*Host/);
  assert.equal(selfPreparation[0].href, 'https://www.youtube.com/watch?v=ZBdgMOqs_J8');

  const childTaxCredit = TALKS.filter(({ title }) => title.startsWith('All You Need to Know About the Child Tax Credit'));
  assert.equal(childTaxCredit.length, 1);
  assert.match(childTaxCredit[0].meta, /January 19, 2023\. Speaker on free tax sites for Prosperity Now/);
});

test('the portfolio page list preserves distinct metadata descriptions', () => {
  const descriptions = Object.values(PORTFOLIO_METADATA.pages).map(({ description }) => description);
  assert.deepEqual(descriptions, ['home', 'work', 'tools', 'taxCreditsAndBenefitsScreening', 'benefitsByImmigrationStatus', 'medicalExemptionFormChecker', 'plainLanguagePublicBenefitsGlossary', 'benefitCliffExplorer', 'denialCureAndHearing', 'crossEnrollmentPathwayPlanner', 'medicaidTimeline', 'sourceChanges', 'rulesApiGuide', 'whereAiTouchesABenefitsCase', 'missingIsNotNo', 'didTheErrorRateMove', 'filingSeason2027AndTd10064', 'preReleaseTaxAndBenefitsContinuity', 'electronicTaxAdministrationAndFedStateData', 'checksToWriteIntoAVendorContract', 'testCasesForMissingWages', 'internationalLessons', 'snapCostShifts', 'crossProgramScreeningWall', 'taxChangesAtIntake', 'medicaidToAcaChurn', 'tasActLowIncome', 'sharedRulesAndOutreach', 'publications', 'resume', 'contact', 'accessibility', 'privacy'].map((page) => META[page].description));
  assert.equal(PORTFOLIO_METADATA.notFound.description, META.notFound.description);
});

test('portfolio copy keeps public evidence and contribution limits visible', () => {
  // A case without a public record shows no source line; every source shown must be a public HTTPS link.
  assert.ok(CASES.every((study) => [study.source, study.secondSource].every((source) => !source || source.href.startsWith('https://'))));
  assert.ok(CASES.every((study) => !study.secondSource || study.source), 'a second source follows a first');
  // Dec 26, 2026: the public report counts Campaign for Working Families' returns, so the outcome names it, not me.
  const reentry = CASES.find((study) => study.id === 'reentry');
  assert.match(reentry.outcome, /Campaign for Working Families completed more than 400 stimulus-only returns/);
  assert.match(reentry.secondSource.href, /files\.codeforamerica\.org\/2022\/03\//);
  // Nov 30, 2026: a source label is the source's name; what the source does and does not confirm stays in the claim register.
  const virtualReturns = CASES.find((study) => study.id === 'virtual');
  assert.equal(virtualReturns.source.label, 'GetYourRefund archived partner list');
  assert.ok(CASES.every((study) => !study.source || !/owner-reported|partnership only/i.test(study.source.label)));
  assert.equal(getClaim('results.virtual-return-count').status, 'user_reported');
  assert.match(getClaim('results.virtual-return-count').sources[1].scope, /partnership only/i);
  assert.match(guide, /a partnership source does not necessarily verify a reported count/);
});

test('portfolio shows only the public contact address', () => {
  const resumeData = JSON.parse(readFileSync(new URL('../src/data/resume-data.json', import.meta.url), 'utf8'));
  assert.equal(EMAIL, 'contact@grahamoneill.com');
  assert.equal(resumeData.contact.email, EMAIL);
  // Government offices the consent forms and the glossary name, and a made-up address in a code comment.
  const others = new Set(['complaints@tigta.treas.gov', 'DPW-BMS@dphss.guam.gov', 'juntaadjudicativa@familia.pr.gov', 'mail@agency.gov']);
  for (const path of textFiles(['src', 'public', 'index.html', '../../lib'])) {
    for (const [address] of readFileSync(path, 'utf8').matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi)) {
      assert.ok(address === EMAIL || others.has(address), `${path} shows ${address}`);
    }
  }
});

test('portfolio source spells Resume without accent marks', () => {
  // Owner rule: the sites write "Resume", never the accented spelling.
  for (const path of textFiles(['src', 'public', 'index.html', 'scripts', '../../lib'])) {
    assert.doesNotMatch(readFileSync(path, 'utf8'), /r\u00e9sum\u00e9/i, `${path} spells Resume with accents`);
  }
});

test('Work lists the case studies most recent first as one plain list', () => {
  assert.deepEqual(CASES.map(({ id }) => id), [
    'rules-and-tools',
    'tax-and-benefits',
    'sunbucks',
    'renewals',
    'payment-accuracy',
    'ai-rules',
    'national',
    'reentry',
    'chop',
    'virtual',
    'yei',
  ]);
  assert.doesNotMatch(work, /filterCases|case-search|radio-filter|result-count|CASE_GROUPS|className="jump"/);
  const caseCard = readFileSync(new URL('../src/components/case-card.tsx', import.meta.url), 'utf8');
  assert.match(caseCard, /<details className="case-more"/, 'each example uses native disclosure so cards stay scannable');
  // How I lead has one home, on Home; Work links there.
  assert.match(home, /id="lead-title">How I lead</);
  assert.match(HOW_I_LEAD[0].body, /one named owner/);
  assert.doesNotMatch(work, /id="lead-title"|MORE_WORK/);
  assert.match(work, /href="\/#lead-title"/);
  const resumePage = readFileSync(new URL('../src/pages/resume.tsx', import.meta.url), 'utf8');
  assert.match(resumePage, /role\.bullets\.length > 0 &&/, 'a role without bullets renders no empty list');
});

test('copy uses the owner\'s words for audiences, titles and the network', () => {
  // Owner rules: "agency" or "jurisdiction", never "state" as the general idea; "product teams", not "tech teams".
  assert.match(contact, /<h2>Who I work with<\/h2>/);
  assert.match(contact, /agencies, nonprofits, funders and product teams/);
  const copy = JSON.stringify({ CASES, HOW_I_LEAD, home, work, contact });
  assert.doesNotMatch(copy, /\bstate (?:agencies|benefits office|cash match|approved)|tech teams|state-match|unlocked|charged with/i);
  // Dec 6, 2026: the network lives once, in the Prosperity Now role on Resume, and not in the boards list.
  assert.ok(!BOARDS.some(({ title }) => /Taxpayer Opportunity|Roundtable/.test(title)));
  const yei = CASES.find(({ id }) => id === 'yei');
  assert.match(yei.figure.label, /in federal refunds and \$7\.2 million in prep fees saved/);
  assert.match(HOW_I_LEAD[2].body, /Code for America since 2020/);
});

test('payment accuracy is one case among many and claims no error-rate result', () => {
  const pages = JSON.stringify({ CASES, HOW_I_LEAD, home, work });
  assert.equal(CASES.filter(({ title }) => /payment accuracy/i.test(title)).length, 1);
  assert.doesNotMatch(pages, /reduced the (?:payment )?error rate|error rate (?:fell|dropped)/i);
  const payment = CASES.find(({ id }) => id === 'payment-accuracy');
  // Nov 30, 2026: the outcome names what was measured, with no story of leaving.
  assert.match(payment.outcome, /I set measures that move sooner/);
  assert.doesNotMatch(pages, /can't claim|still in progress|another bureau|same call/);
});

test('Work and Publications keep each figure in the source\'s own wording', () => {
  // Nov 30, 2026 review: one style per figure; sentences that quote a source use its figure.
  const sunbucks = CASES.find(({ id }) => id === 'sunbucks');
  assert.match(sunbucks.outcome, /delivered more than 170,700 texts/);
  assert.match(sunbucks.outcome, /about \$5\.5 million in estimated federal food assistance/);
  assert.doesNotMatch(JSON.stringify(sunbucks), /six months|same call|texted 170,700 households/);
  const yei = CASES.find(({ id }) => id === 'yei');
  assert.equal(yei.figure.num, '$36 million');
  assert.doesNotMatch(JSON.stringify({ CASES, HOW_I_LEAD }), /\$36M/);
  assert.match(CASES.find(({ id }) => id === 'reentry').outcome, /^The result is an interagency partnership/);
  // One sentence ties the Code for America work together across cases.
  assert.match(HOW_I_LEAD[2].body, /Code for America since 2020, on GetYourRefund, the IRS Direct File briefing/);
  const lagToLeap = PUBLICATIONS.find(({ title }) => title === 'From Lag to Leap');
  assert.match(lagToLeap.meta, /Tax Policy Strategist at Prosperity Now/);
  const board = BOARDS.find(({ title }) => /Taxpayers First/.test(title));
  assert.equal(board.meta, 'Member since 2023');
  assert.equal(new URL(board.extra.href).hostname, 'www.ntu.org');
});

test('Tools lists the Tax and Benefits Policy Navigator at its public address and states its limits', () => {
  // Nov 30, 2026: Graham added his live policy system to Tools. It opens on its own free host.
  // Dec 5, 2026: Graham renamed it from the Living Policy Manual to the Tax and Benefits Policy System.
  // Dec 6, 2026: renamed again, to the Tax and Benefits Policy Navigator. Its hosted address keeps the older name.
  // Dec 12, 2026: Graham moved its hosting from Render to Vercel.
  // Dec 17, 2026: updated to the live Railway deployment after the Vercel deployment was removed.
  // Dec 19, 2026: the navigator answers at navigator.appliedpolicysystems.com, the address the APS site uses.
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const links = readFileSync(new URL('../src/data/tool-links.ts', import.meta.url), 'utf8');
  assert.match(links, /policyNavigator: 'https:\/\/navigator\.appliedpolicysystems\.com',/);
  assert.match(tools, /linkId: 'policyNavigator',/);
  assert.match(tools, /name: 'Tax and Benefits Policy Navigator',/);
  assert.match(tools, /action: 'Open the policy navigator',/);
  assert.match(tools, /testId: 'link-tool-policy-navigator-run'/);
  // Old links to /tools#tool-policy-system and /tools#tool-policy-manual still land on the renamed row.
  assert.match(tools, /id: 'tool-policy-navigator',\n\s+formerIds: \['tool-policy-system', 'tool-policy-manual'\],/);
  assert.match(tools, /tool\.formerIds\?\.map\(\(formerId\) => <span key=\{formerId\} id=\{formerId\} \/>\)/);
  assert.match(tools, /Each agency decides eligibility\./);
  // Dec 11, 2026: the "read-only" and "10 jurisdictions" claims came out. The navigator's README names staff
  // sign-in and rule-change drafting, and its jurisdiction count was not verified, so the row gives the count its own screener shows.
  assert.doesNotMatch(tools, /read-only|10 jurisdictions/);
  // Dec 19, 2026: the navigator runs on a paid Railway plan, so the note no longer calls it a free host.
  assert.match(tools, /The first\s+page can take a moment to load\./);
  assert.doesNotMatch(tools, /free host/);
  assert.doesNotMatch(tools, /\bdemos?\b|synthetic|Maryland/i);
  // Dec 12, 2026: version 5.0 combined 2.0.0 and 4.4.0. Its code loads 61 jurisdictions and a
  // 45-tool MCP server, and its chat page sends a question to an outside AI company only with that question's consent.
  // Dec 18, 2026: its policy chapters carry 44 program labels; "Cross Program" and "State Median Income" are not
  // programs, so the site says 42 (Graham's call).
  // Dec 19, 2026: Graham chose 40, the count the navigator's own screener and its video show.
  assert.match(tools, /across 40 programs and 61 jurisdictions/);
  assert.doesNotMatch(tools, /42 programs/);
  assert.doesNotMatch(tools, /44 programs/);
  assert.doesNotMatch(tools, /14 programs/);
  assert.match(tools, /REST API and MCP server let other software and\s+AI assistants ask the same questions/);
  // Dec 25, 2026: its home page says no outside AI model is set up and answers come from the stored rule text.
  assert.match(tools, /Every answer comes from\s+the stored rule text/);
  assert.match(META.tools.description, /benefit and tax rules, forms, notices and cases/);
});

test('Tools lists partner change reporting at its public address and names no JAWN', () => {
  // Dec 6, 2026: Graham asked to add partner change reporting to both sites ("Add it to both sites").
  // Dec 8, 2026: the link moved to the app's own address on appliedpolicysystems.com (commit 00904d5).
  // The repository is private, so Tools links the running app and never the repo.
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  // Dec 12, 2026: tool addresses are build settings (src/data/tool-links.ts), not constants in the page.
  const links = readFileSync(new URL('../src/data/tool-links.ts', import.meta.url), 'utf8');
  // Dec 19, 2026: cpvp.appliedpolicysystems.com has no DNS record; the tool answers at verify.appliedpolicysystems.com.
  assert.match(links, /partnerReporting: 'https:\/\/verify\.appliedpolicysystems\.com\/apply',/);
  assert.doesNotMatch(links, /cpvp\./);
  assert.match(tools, /linkId: 'partnerReporting',/);
  // Dec 19, 2026: Graham approved the name "Community partner reporting system" and the button "Open the partner
  // reporting system", so the name ends in the kind of tool like the others on Tools. The id and anchor stay the same.
  assert.match(tools, /name: 'Community Partner Reporting System',/);
  assert.match(tools, /action: 'Open the partner reporting system',/);
  assert.doesNotMatch(tools, /Partner change reporting|Open partner change reporting/);
  assert.match(tools, /testId: 'link-tool-partner-change-reporting-run'/);
  assert.match(tools, /Staff sign in to work reports/);
  // Dec 27, 2026: the VITA practice site adds a fifth addressed system; Policy Navigator, Roundtable, partner reporting and QC also have configured addresses.
  assert.match(tools, /const OWN_SITE = 'Opens on its own site\.';/);
  const partnerRow = tools.slice(tools.indexOf("id: 'tool-partner-change-reporting'"), tools.indexOf("id: 'tool-qc-review'"));
  assert.match(partnerRow, /where: OWN_SITE,/);
  // Dec 25, 2026: "Just describe the software. Don't hedge about stuff is what I meant" (Graham).
  assert.doesNotMatch(partnerRow, /designed to|not ready to file|nothing is filed|\bwould\b/);
  assert.doesNotMatch(partnerRow, /free host|quiet spell|may take a minute/);
  // Dec 19, 2026: the note uses the app's own link names (Apply for benefits, API directory) and spells out VITA.
  assert.match(partnerRow, /volunteer tax help \(VITA\), from preparing a return through quality review to a preview/);
  assert.match(partnerRow, /never real personal or taxpayer information/);
  // Dec 12, 2026: the app has a public Apply for benefits page (one screening into one application, no sign-in; which
  // programs it offers depends on where the person lives), a public API directory, and staff ex parte renewals that
  // default to Medicaid. The row names all three (Graham's Dec 6 rule that copy about a tool stays current with it).
  // Dec 26, 2026: the public Apply page checks six federal programs for a made-up agency and shows the 7-day SNAP rule.
  assert.match(partnerRow, /Households apply for six programs at once, including SNAP, Medicaid, WIC and heating help/);
  assert.match(partnerRow, /whether SNAP can come within 7 days/);
  assert.doesNotMatch(partnerRow, /tax credits|Philadelphia/);
  assert.doesNotMatch(partnerRow, /\b41\b/);
  assert.match(partnerRow, /Anyone can try the application with a made-up agency, and nothing typed there is saved/);
  assert.match(partnerRow, /review Medicaid records before asking for more/);
  assert.doesNotMatch(partnerRow, /Maryland|\bfiled with\b/);
  const ownSiteRows = tools.match(/where: OWN_SITE,/g) ?? [];
  assert.equal(ownSiteRows.length, 5, 'the five tools with configured addresses share one own-site line');
  // Both retired Vercel copies are gone; no vercel.app addresses remain in tool-links.ts.
  assert.doesNotMatch(tools, /github\.com\/Nash0984\/partner-change-reporting|partner-change-reporting[\w-]*\.vercel\.app/);
  assert.doesNotMatch(links, /https:\/\/[\w.-]+\.vercel\.app/);
  assert.doesNotMatch(tools, /https:\/\/[\w.-]+\.(vercel\.app|onrender\.com|appliedpolicysystems\.com)/);
  assert.doesNotMatch(tools, /\bJAWN\b|\btenant\b/i);
  const blueprint = readFileSync(new URL('../src/pages/notes/where-ai-touches-a-benefits-case.tsx', import.meta.url), 'utf8');
  assert.match(blueprint, /<li>Report changes and renew: the Community Partner Reporting System<\/li>/);
});

test('Tools gives every tool a plain purpose line, and the form checker centers on the least paperwork', () => {
  // Dec 5, 2026: Graham asked that each tool on Tools say what problem it solves and how it lowers the burden,
  // starting with the Medical Exemption Form Checker.
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const rows = tools.match(/^ {4}id: 'tool-/gm) ?? [];
  const purposes = tools.match(/^ {4}purpose: '(?:[^'\\]|\\.)+',$/gm) ?? [];
  assert.equal(purposes.length, rows.length, 'one purpose line for each tool');
  assert.match(tools, /<p className="tools-purpose">\{tool\.purpose\}<\/p>/);
  assert.match(tools, /any earned income tax credit where they live/);
  assert.match(tools, /Agency quality control reviewers, supervisors and payment accuracy teams/);
  assert.match(tools, /Shows the federal minimum and offers a model form and short letter/);
  assert.match(META.medicalExemptionFormChecker.description, /needs a SNAP or Medicaid medical exemption form/);
});

test('Tools states the limits of the screening and immigration rows from their rule files', () => {
  // Dec 11, 2026: audit. jurisdiction-rules.json says its 9 jurisdictions change answers "for Medicaid and CHIP,
  // SNAP and TANF only", and the screening page lists SNAP standard utility allowances under "Leaves out".
  // Dec 12, 2026: the screening reads each jurisdiction's utility allowance where the shared rules hold it, so the
  // row says so, and the page's "Leaves out" names only the allowances the rules do not hold.
  const screening = readFileSync(new URL('../src/pages/tax-credits-and-benefits-screening.tsx', import.meta.url), 'utf8');
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const rules = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/jurisdiction-rules.json', import.meta.url), 'utf8'));
  // Dec 26, 2026 and Jan 1, 2027: 35 more hold one rule each, on Medicaid and CHIP for green card holders.
  assert.deepEqual([rules.jurisdictions.filter((place) => !place.onlyRead).length, rules.jurisdictions.filter((place) => place.onlyRead).length], [9, 35]);
  assert.match(rules.about, /for Medicaid and CHIP, SNAP and TANF only/);
  // Dec 19, 2026: 7 of the 9 hold rules of their own; New York City and Philadelphia only follow their state.
  assert.match(tools, /against rules for 19 federal programs after H\.R\. 1 \(July 4, 2025\) and T\.D\. 10064 \(December 23, 2026\), Treasury\\'s tax credit rule\. Seven jurisdictions add their own Medicaid and CHIP rules, and some add SNAP or TANF rules\. In 35 more, it says which green card holders get Medicaid or CHIP with no five-year wait\. New York City follows New York rules, and Philadelphia follows Pennsylvania rules\./);
  assert.match(screening, /SNAP utility allowances the shared rules do not hold,/);
  // Dec 26, 2026: the shared rules hold Alaska's and Hawaii's SNAP figures and a TANF income test for the 50 States and DC.
  assert.match(screening, /SNAP for the 50 States and DC, .* with Alaska's and Hawaii's own figures/);
  assert.match(screening, /TANF income limits for the 50 States and DC, by county in Pennsylvania/);
  assert.doesNotMatch(tools, /leaves out utility allowances/);
});

test('Tools links QC Platform and describes example records and authorized sign-in', () => {
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const links = readFileSync(new URL('../src/data/tool-links.ts', import.meta.url), 'utf8');
  assert.match(links, /qcPlatform: 'https:\/\/qc\.appliedpolicysystems\.com',/);
  assert.match(tools, /linkId: 'qcPlatform',/);
  assert.match(tools, /testId: 'link-tool-qc-platform-run'/);
  // Dec 11, 2026: the row shows the apsllccode name. "QC" is an acronym the naming guidance avoids; ids,
  // addresses, test ids and video files keep their QC names.
  assert.match(tools, /name: 'Benefits Quality Control System',/);
  assert.doesNotMatch(tools, /name: 'QC Platform'/);
  assert.match(tools, /id: 'tool-qc-review',/);
  assert.match(tools, /walkthroughs show the Benefits Quality Control System with practice cases/);
  // Dec 19, 2026: the button names the tool as its heading does (Graham approved "Open the quality control system").
  assert.match(tools, /action: 'Open the quality control system',/);
  assert.doesNotMatch(tools, /action: 'Open QC Platform'/);
  assert.match(tools, /create a practice account or sign in with an\s+authorized staff account/);
  const qcRow = tools.slice(tools.indexOf("id: 'tool-qc-review'"));
  assert.match(qcRow, /where: OWN_SITE,/);
  assert.doesNotMatch(tools, /Sign in as a QC reviewer|Example State/);
  assert.doesNotMatch(tools, /\bJAWN\b|synthetic|Maryland/i);
});

test('the tax and benefits visit explains cross-enrollment and distinguishes the other tools', () => {
  const page = readFileSync(new URL('../src/pages/tax-credits-and-benefits-screening.tsx', import.meta.url), 'utf8');
  const blueprint = readFileSync(new URL('../src/pages/notes/where-ai-touches-a-benefits-case.tsx', import.meta.url), 'utf8');
  assert.equal(META.taxCreditsAndBenefitsScreening.title, 'Tax Help and Benefits in One Visit');
  assert.match(page, /That connected approach is called\s+cross-enrollment/);
  assert.match(page, /consent to use/);
  assert.match(page, /consent to disclose/);
  assert.match(page, /does not affect tax preparation/);
  assert.match(page, /loads program rules online but sends no answers/);
  assert.match(page, /How it differs from my other tools/);
  // Dec 12, 2026: Graham meant every other tool on the site. Each Tools row after the screener gets one line,
  // in Tools page order, linked to its row.
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const rowIds = [...tools.matchAll(/^ {4}id: '(tool-[a-z-]+)'/gm)].map(([, id]) => id).filter((id) => id !== 'tool-screening');
  const listed = page.slice(page.indexOf('const OTHER_TOOLS'), page.indexOf('];', page.indexOf('const OTHER_TOOLS')));
  assert.deepEqual([...listed.matchAll(/id: '(tool-[a-z-]+)'/g)].map(([, id]) => id), rowIds);
  // Each line shows the same name as its Tools row, whether the name is written out or read from META.
  const named = (source) => Object.fromEntries([...source.matchAll(/id: '(tool-[a-z-]+)',(?:\s*formerIds: \[[^\]]*\],)?\s*name: (?:'([^']+)'|META\.(\w+)\.title)/g)]
    .map(([, id, text, key]) => [id, text ?? META[key].title]));
  const rowNames = named(tools);
  assert.deepEqual(named(listed), Object.fromEntries(rowIds.map((id) => [id, rowNames[id]])));
  assert.ok(page.includes('href={`/tools#${tool.id}`}'), 'each line links to its Tools row');
  for (const source of [page, blueprint, JSON.stringify(META)]) assert.doesNotMatch(source, /tax credits and SNAP screening/i);
});

test('January 2, 2027 career guardrails and zero-dash policy hold across pages and claims', () => {
  const resumeData = readFileSync(new URL('../src/data/resume-data.json', import.meta.url), 'utf8');
  const publishedBundle = JSON.stringify({ CASES, HOW_I_LEAD, PUBLICATIONS, BOARDS, resumeData });
  assert.doesNotMatch(publishedBundle, /Free Tax Preparation Roundtable|taxroundtable\.groups\.io/i);

  const reentry = CASES.find(({ id }) => id === 'reentry');
  assert.match(reentry.did.join(' '), /House Bill 224 and Senate Bill 97/);
  assert.match(reentry.did.join(' '), /withdrawn in February 2026/);
  assert.match(reentry.outcome, /withdrew House Bill 224 and Senate Bill 97 in February 2026/);
  assert.match(HOW_I_LEAD[3].body, /HB 224 and SB 97, withdrawn in February 2026/);
  assert.match(resumeData, /HB 224 and SB 97, withdrawn in February 2026/);

  const briefs = PUBLICATIONS.find(({ title }) => title === 'Innovations to Improve Access & Build a More Equitable Tax System');
  assert.ok(briefs, '2023 Innovation Briefs entry exists');
  assert.ok(briefs.meta.includes('Conceived the series, chose six ideas, and recruited the authors; the authors wrote the briefs.'));

  assert.ok(getClaim('career.nkcdc-board').display.includes('July 2015 to August 2018'));
  const nkcdcBoard = BOARDS.find(({ title }) => title === 'New Kensington Community Development Corporation');
  assert.ok(nkcdcBoard && nkcdcBoard.meta.includes('July 2015 to August 2018'));

  for (const file of textFiles([
    'src/pages',
    'src/components',
    'src/data',
    'index.html',
    'scripts/generate-resume-files.ts',
    'scripts/resume-evidence-report.mjs',
    'scripts/check-resume-evidence.mjs',
    '../../lib',
  ])) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /[\u2013\u2014]|&mdash;|&ndash;/i, `${file} contains an em or en dash`);
  }
});
