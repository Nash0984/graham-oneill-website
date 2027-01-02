import assert from 'node:assert/strict';
import test from 'node:test';
import crypto from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

const crosswalk = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/crosswalk.json', import.meta.url), 'utf8'));
const jurisdictionRulesText = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/jurisdiction-rules.json', import.meta.url), 'utf8'));
const release = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/release.json', import.meta.url), 'utf8'));
const bundled = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/rules.json', import.meta.url), 'utf8'));
const { tablesOn, federalAnswerOn, placeRulesOn, opensAfterTheWait, versionOn, IMMIGRATION_RULES, RULES_SOURCE } = await import('../src/tools/benefits-by-immigration-status/rules-release.js');
const { answerInWords, hasNoStatusTest, whoItDependsOn, ANSWER_GROUPS } = await import('../src/tools/benefits-by-immigration-status/answer-in-words.js');
const { readStartDay, waitEndsOn, waitIsOver } = await import('../src/tools/benefits-by-immigration-status/five-year-wait.js');
const TODAY = '2026-12-25';
const answerAt = (programId, statusId, date = TODAY) => federalAnswerOn(programId, statusId, date)?.answer;
const page = readFileSync(new URL('../src/pages/benefits-by-immigration-status.tsx', import.meta.url), 'utf8');
const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

test('every status has one answer for every program, from the key, on every day the rules cover', () => {
  assert.equal(crosswalk.programs.length, 19);
  assert.equal(crosswalk.statuses.length, 23);
  const codes = new Set(Object.keys(crosswalk.answers));
  for (const date of [TODAY, '2026-12-31', '2027-01-01', '2030-06-15']) {
    for (const status of crosswalk.statuses) {
      for (const program of crosswalk.programs) {
        const code = answerAt(program.id, status.id, date);
        assert.ok(codes.has(code), `${status.id} ${program.id} on ${date} has a known answer from the rules, not ${code}`);
      }
    }
  }
  for (const status of crosswalk.statuses) assert.ok(status.documents.length > 0, `${status.id} names what to look for`);
  const grouped = crosswalk.groups.flatMap((group) => group.programs);
  assert.deepEqual(grouped, crosswalk.programs.map((program) => program.id), 'groups list the programs in table order');
});

test('every program links its rule to a primary source', () => {
  for (const program of crosswalk.programs) {
    assert.ok(program.rule.length > 0, `${program.id} rule`);
    assert.ok(program.sources.length > 0, `${program.id} sources`);
    for (const source of program.sources) {
      const url = new URL(source.url);
      assert.equal(url.protocol, 'https:', `${program.id} ${source.label}`);
      assert.match(url.hostname, /(\.gov|law\.cornell\.edu|courtlistener\.com)$/, `${program.id} ${source.label} is a primary source`);
    }
  }
});

test('answers that rest on the 2025 and 2026 changes stay as checked on December 26, 2026', () => {
  assert.equal(crosswalk.asOf, '2026-12-26');
  assert.equal(answerAt('snap', 'ref'), 'N', 'refugees without a green card lost SNAP (P.L. 119-21, sec. 10108)');
  assert.equal(answerAt('snap', 'lprh'), 'Y', 'LPRs who were refugees have no wait');
  assert.equal(answerAt('snap', 'lpr'), 'W');
  assert.equal(answerAt('ptc', 'ref'), 'E', 'the Marketplace credit ends for refugees in 2027');
  assert.equal(answerAt('l8', 'tps'), 'N', 'T.D. 10064 closes the credit refund to temporary protected status holders');
  assert.equal(answerAt('l8', 't'), 'Y', 'trafficking survivors are covered under T.D. 10064 and 22 U.S.C. 7105');
  assert.equal(answerAt('l8', 'vawa'), 'S', '8 U.S.C. 1641(c) needs a substantial connection to the need and an abuser out of the household');
  // 8 U.S.C. 1641(b)(5) names withholding under INA 241(b)(3) only, and 42 U.S.C. 1436a(a)(5) does the same for housing.
  for (const id of ['l8', 'tanf', 'ssi', 'liheap', 'hud']) assert.equal(answerAt(id, 'cat'), 'U', `${id}: no text read settles protection under the Convention Against Torture`);
  assert.equal(answerAt('rca', 'hp'), 'S', 'Pub. L. 117-128 and 117-43 cover some Afghan and Ukrainian parolees, spouses and children; main-window parolees are past 12 months');
  assert.equal(answerAt('mcd', 'ce'), 'S', 'the Washington order covers every qualified noncitizen on SSI');
  assert.equal(answerAt('mcd', 'siv'), 'Y', 'Pub. L. 110-181 sec. 1244(g) and Pub. L. 111-8 sec. 602(b)(8): special immigrants get benefits to the same extent as refugees');
  assert.equal(answerAt('mcd', 'am'), 'S', 'Amerasians: release a4259959 (PR 97) changed Medicaid from Y to S');
  assert.equal(answerAt('hud', 'ce'), 'Y', 'a statutory note to 42 U.S.C. 1436a covers conditional entrants');
  assert.equal(answerAt('hud', 'ltr'), 'C', 'the statute says yes and the January 2026 HUD letter says no');
  assert.equal(answerAt('hud', 't'), 'U', 'HUD has not settled trafficking survivors');
  assert.equal(answerAt('ptc', 'cat'), 'S');
  assert.equal(answerAt('ptc', 'pasy'), 'S');
  assert.equal(answerAt('wic', 'lpr'), 'Y');
  assert.equal(answerAt('wic', 'nim'), 'S', '7 CFR 246.7(c)(3) lets a state limit WIC for people without a qualifying status');
  assert.equal(answerAt('tanf', 'hp'), 'S');
  assert.equal(answerAt('tanf', 'ce'), 'S');
  for (const id of ['emc', 'meals', 'hs']) {
    assert.ok(crosswalk.statuses.every((status) => answerAt(id, status.id) === 'Y'), `${id} has no status test`);
  }
});

test('the page names the final tax credit rule, credits the USCIS samples and is listed on Tools and the sitemap', () => {
  assert.match(page, /T\.D\. 10064/);
  assert.match(page, /Nothing you type is sent\./, 'the start screen says nothing is sent, as the other tools do');
  assert.match(page, /Handbook for Employers \(M-274\), section 13\.1/);
  assert.match(page, /not legal advice or a benefits decision/);
  assert.match(tools, /href: '\/tools\/benefits-by-immigration-status'/);
  assert.match(sitemap, /tools\/benefits-by-immigration-status/);
  assert.ok(statSync(new URL('../src/tools/benefits-by-immigration-status/sample-documents.jpg', import.meta.url)).size < 200_000);
  assert.doesNotMatch(JSON.stringify(crosswalk) + page, /Maryland|synthetic/i);
});

test('the codes a visitor can type are the ones each status tells them to look for', () => {
  for (const status of crosswalk.statuses) {
    for (const code of [...status.codes, ...status.codeFamilies]) {
      // A run of I-94 classes such as U1 to U5 is written as a range.
      const range = /^([A-Z]+)\d$/.exec(code);
      assert.ok(status.documents.includes(code) || (range && status.documents.includes(`${range[1]}1 to ${range[1]}`)), `${status.id} lists ${code} in what to look for`);
    }
  }
  const codeOwners = (code) => crosswalk.statuses.filter((status) => status.codes.includes(code)).map((status) => status.id);
  assert.deepEqual(codeOwners('C11'), ['par', 'hp'], 'C11 fits two statuses, so the page asks which');
  assert.deepEqual(codeOwners('A05'), ['asy']);
  // Only these codes sit on two statuses' cards; the page asks which one the person has.
  const shared = [...new Set(crosswalk.statuses.flatMap((status) => status.codes))].filter((code) => codeOwners(code).length > 1).sort();
  assert.deepEqual(shared, ['A10', 'C11', 'C18']);
  const families = crosswalk.statuses.flatMap((status) => status.codeFamilies);
  assert.equal(new Set(families).size, families.length, 'each green card code family belongs to one status');
  assert.ok(crosswalk.statuses.find((status) => status.id === 'che').codes.every((code) => !/^C[UH]6$/.test(code)), 'CU6 and CH6 are green card codes, so they read as green card holders');
  assert.ok(crosswalk.statuses.every((status) => !/^LPR\b/.test(status.name)), 'status names spell out green card holder');
});

const jurisdictionRules = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/jurisdiction-rules.json', import.meta.url), 'utf8'));
// PA DHS serves its own eligibility handbooks only over http on this host; every other source must be https.
const HTTP_ONLY_AGENCY_HOSTS = new Set(['services.dpw.state.pa.us']);
const ruleSources = (place) => [...place.rules.flatMap((rule) => rule.sources), ...(place.matchesFederal ?? []).flatMap((entry) => entry.sources)];

test('every jurisdiction answer quotes a government source with the day it was read', () => {
  assert.equal(jurisdictionRules.asOf, '2027-01-01');
  const sources = [...jurisdictionRules.federalOptions, ...jurisdictionRules.jurisdictions.filter((place) => place.rules).flatMap(ruleSources)];
  assert.ok(sources.length > 20);
  for (const source of sources) {
    // A government page that has since gone dead is cited by its Internet Archive copy; the original address inside it
    // is the one checked. Dec 19, 2026: DHCS took down its July 2025 immigration categories table.
    const archived = source.url.startsWith('https://web.archive.org/web/') ? source.url.replace(/^https:\/\/web\.archive\.org\/web\/\d{14}\//, '') : null;
    if (archived) assert.notEqual(archived, source.url, `${source.label} archive address names its snapshot time and original page`);
    const url = new URL(archived ?? source.url);
    assert.ok(url.protocol === 'https:' || HTTP_ONLY_AGENCY_HOSTS.has(url.hostname), `${source.label} uses https`);
    assert.match(url.hostname, /(\.gov|\.state\.pa\.us|law\.cornell\.edu)$/, `${source.label} is a government or official law host`);
    assert.ok(source.quote.trim().length > 20, `${source.label} has the source's own words`);
    assert.match(source.read, /^\d{4}-\d{2}-\d{2}$/, `${source.label} has the day it was read`);
    assert.ok(source.read <= jurisdictionRules.asOf, `${source.label} was read by the as-of date`);
  }
  for (const source of jurisdictionRules.federalOptions) {
    assert.ok(/law\.cornell\.edu|ssa\.gov/.test(source.url), `${source.label} is the federal statute`);
  }
});

test('jurisdiction rules name real statuses, change only Medicaid, SNAP and TANF, and never answer twice', () => {
  const statusIds = new Set(crosswalk.statuses.map((status) => status.id));
  const codes = new Set(Object.keys(crosswalk.answers));
  const names = jurisdictionRules.jurisdictions.map((place) => place.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), 'the list is in alphabetical order');
  // The jurisdictions the release answers in all three programs, and two cities that follow their state. For the rest it answers only
  // Medicaid for green card holders, and the page says so.
  assert.deepEqual(jurisdictionRules.jurisdictions.filter((place) => !place.onlyRead).map((place) => place.name), ['California', 'District of Columbia', 'New Mexico', 'New York', 'New York City', 'Pennsylvania', 'Philadelphia', 'Texas', 'Virginia']);
  const partly = jurisdictionRules.jurisdictions.filter((place) => place.onlyRead);
  assert.equal(partly.length, 35);
  for (const place of partly) assert.deepEqual([place.onlyRead, place.rules.map((rule) => rule.id)], ['Medicaid and CHIP for green card holders', [`immigration.mcd.status-answer-lpr.${place.id}`]], place.name);
  assert.deepEqual(jurisdictionRules.leftOut.map((place) => place.name), ['American Samoa', 'The Northern Mariana Islands', 'Puerto Rico', 'The U.S. Virgin Islands']);
  // No rule of the release goes unseen: each one's jurisdiction is listed or left out with a reason.
  const listed = new Set(jurisdictionRules.jurisdictions.map((place) => place.id));
  assert.deepEqual([...tablesOn(TODAY).places.keys()].filter((id) => !listed.has(id)).sort(), ['as', 'mp', 'vi']);
  for (const place of jurisdictionRules.jurisdictions) {
    if (place.follows) {
      assert.ok(jurisdictionRules.jurisdictions.some((other) => other.id === place.follows && other.rules), `${place.name} follows a jurisdiction with rules`);
      continue;
    }
    const seen = new Set();
    const live = tablesOn(TODAY).places.get(place.id) ?? [];
    assert.deepEqual(place.rules.map((entry) => entry.id).sort(), live.map((entry) => entry.id).sort(), `${place.name} has page words for each rule of the release and no other`);
    const rules = placeRulesOn(place.id, place.rules, TODAY).map(({ rule, text }) => ({ ...text, ...rule }));
    assert.equal(rules.length, live.length, `${place.name} joins each answer of the release to its own words`);
    for (const entry of [...rules, ...place.notConfirmed]) {
      assert.ok(jurisdictionRules.programs.includes(entry.program), `${place.name} changes only ${jurisdictionRules.programs}`);
      for (const id of entry.statuses) {
        assert.ok(statusIds.has(id), `${place.name} names status ${id}`);
        assert.ok(!seen.has(`${entry.program}/${id}`), `${place.name} answers ${entry.program} for ${id} once`);
        seen.add(`${entry.program}/${id}`);
      }
    }
    for (const rule of rules) {
      assert.ok(codes.has(rule.answer), `${place.name} ${rule.program} uses a known answer`);
      assert.ok(rule.word && rule.rule, `${place.name} ${rule.program} has words and a rule`);
      assert.ok(rule.id.startsWith(`immigration.${rule.program}.`) && rule.id.endsWith(`.${place.id}`), `${rule.id} belongs to ${place.name} and ${rule.program}`);
    }
    for (const open of place.notConfirmed) assert.ok(open.reason.length > 20, `${place.name} says why ${open.program} is not confirmed`);
    for (const same of place.matchesFederal ?? []) {
      assert.ok(jurisdictionRules.programs.includes(same.program), `${place.name} matches federal ${same.program}`);
      assert.ok(!rules.some((rule) => rule.program === same.program), `${place.name} ${same.program} is either the same as federal or changed, not both`);
      assert.ok(same.reason.length > 20 && same.sources.length > 0, `${place.name} says why ${same.program} matches the federal rule`);
    }
  }
  assert.doesNotMatch(JSON.stringify(jurisdictionRules.jurisdictions.filter((place) => place.id !== 'md')), /Maryland|synthetic/i, 'Maryland is on the list and never an example');
});

test('the count after the five-year wait includes programs a jurisdiction opens early to some people, but not Texas, which asks for 40 work quarters too', () => {
  const opening = (placeId, status = 'lpr') => crosswalk.programs.map((program) => program.id).filter((program) => {
    const live = (tablesOn(TODAY).places.get(placeId) ?? []).find((entry) => entry.program === program && entry.statuses.includes(status));
    const text = live && jurisdictionRulesText.jurisdictions.find((place) => place.id === placeId).rules.find((entry) => entry.id === live.id);
    return opensAfterTheWait(answerAt(program, status), live && { ...live, ...text });
  });
  // PA Ops Memo 26-09-01: a green card holder gets federal Medical Assistance after the five years. Virginia dropped its
  // 40 work quarters for green card holders on April 1, 2021 (Virginia State Plan Amendment 21-0005).
  for (const id of ['pa', 'va']) for (const program of ['snap', 'mcd']) assert.ok(opening(id).includes(program), `${program} opens in ${id} after the wait`);
  assert.ok(!opening('pa').includes('tanf'), 'Pennsylvania pays for cash assistance during the wait, so it is already counted as a yes');
  assert.ok(opening('tx').includes('snap'));
  for (const program of ['mcd', 'tanf']) assert.ok(!opening('tx').includes(program), `Texas ${program} asks for 40 work quarters even after the wait`);
  // North Dakota's manual (510-03-35-58) and South Carolina's notice of August 31, 2026 ask for 40 quarters too.
  for (const id of ['ms', 'nd', 'sc', 'sd']) assert.ok(!opening(id).includes('mcd'), `${id} Medicaid asks for 40 work quarters even after the wait`);
  assert.ok(opening('tx', 'par').includes('tanf'), 'Texas asks parolees for the five years and no work quarters');
  assert.ok(['snap', 'mcd', 'tanf'].every((program) => opening('').includes(program)), 'with no place, the federal answer decides');
  const flagged = jurisdictionRulesText.jurisdictions.flatMap((place) => (place.rules ?? []).filter((rule) => rule.opensAfterWait).map((rule) => rule.id));
  // Listed by hand, so a place gets the flag only after someone checks that five years are enough there.
  const FIVE_YEARS_ARE_ENOUGH = ['ar', 'co', 'ct', 'de', 'fl', 'ga', 'hi', 'ia', 'il', 'ky', 'la', 'ma', 'md', 'me', 'mi', 'mn', 'mt', 'nc', 'ne', 'nh', 'nj', 'nm', 'nv', 'oh', 'or', 'pa', 'ri', 'ut', 'va', 'vt', 'wa', 'wi', 'wv'];
  assert.deepEqual(flagged.sort(), FIVE_YEARS_ARE_ENOUGH.map((id) => `immigration.mcd.status-answer-lpr.${id}`));
  assert.ok(!opening('wy').includes('mcd'), 'no page read says whether Wyoming asks for work quarters');
});

test('jurisdiction answers that rest on 2025 and 2026 notices stay as read by December 25, 2026', () => {
  const rule = (placeId, program, status) => {
    const joined = placeRulesOn(placeId, jurisdictionRulesText.jurisdictions.find((place) => place.id === placeId).rules, TODAY).find((entry) => entry.rule.program === program && entry.rule.statuses.includes(status));
    return joined && { ...joined.rule, ...joined.text };
  };
  assert.equal(rule('ca', 'mcd', 'ref').answer, 'E', 'California pays for refugees\' Medi-Cal until June 30, 2027');
  for (const id of ['asy', 'par', 't', 'vawa', 'wh', 'ce', 'hp']) assert.equal(rule('ca', 'mcd', id).answer, 'E', `Cal. Welf. & Inst. Code 14007.5(c): California pays for ${id} Medi-Cal until June 30, 2027`);
  for (const id of ['wh', 'hp']) assert.match(rule('ca', 'mcd', id).word, /^Full Medi-Cal until June 30, 2027/, `${id} words hold before and after the day California's law changes`);
  assert.match(rule('ca', 'mcd', 'wh').rule, /chart says .* pay a premium; this page follows the law/);
  assert.equal(rule('ca', 'snap', 'lpr').answer, 'Y', 'CFAP covers green card holders in the five-year wait');
  assert.equal(rule('ca', 'snap', 'ref'), undefined, 'refugees who lost CalFresh under H.R. 1 do not get CFAP');
  assert.equal(rule('ny', 'mcd', 'daca').answer, 'Y', 'New York pays for Medicaid for DACA recipients');
  assert.equal(rule('tx', 'mcd', 'lpr').answer, 'S', 'Texas requires 40 quarters of adult green card holders');
  assert.equal(rule('va', 'mcd', 'none').answer, 'S', 'FAMIS Prenatal covers pregnancy whatever the status');
  // Dec 19, 2026: DMAS-40 Appendix 1 gives green card holders in the wait full benefit under 19 and when pregnant,
  // and M0220.314 counts conditional entrants and 245A temporary residents as lawfully residing.
  assert.match(rule('va', 'mcd', 'lpr').word, /under 19 and pregnant/);
  for (const id of ['ce', 'ltr']) assert.equal(rule('va', 'mcd', id).answer, 'S', `Virginia covers ${id} children under 19 and pregnant people`);
  // Ops Memo 26-09-01: lawfully present includes green card holders, so under-21s and pregnant people keep federal MA.
  assert.match(rule('pa', 'mcd', 'lpr').rule, /under 21, or pregnant or in the 12 months after a pregnancy, keep federal Medical Assistance/);
  assert.equal(rule('dc', 'mcd', 'none').answer, 'Y', 'the DC Health Care Alliance covers residents who cannot get Medicaid');
  assert.equal(rule('ca', 'mcd', 'daca').answer, 'Y', 'the 2026 Medi-Cal enrollment freeze leaves out DACA recipients');
  // Dec 26, 2026: one California rule gives two answers, each with its own words (DHCS status table and chart).
  for (const id of ['tps', 'pasy', 'nim', 'cat']) assert.deepEqual([rule('ca', 'mcd', id).answer, rule('ca', 'mcd', id).word], ['S', 'People under 21, pregnant people and adults enrolled before 2026'], id);
  for (const id of ['u', 'padj']) assert.deepEqual([rule('ca', 'mcd', id).answer, rule('ca', 'mcd', id).word], ['Y', 'Yes, full Medi-Cal'], id);
  assert.equal(rule('ca', 'snap', 'par').answer, 'S', 'CDSS ACIN I-29-26: adult parolees in the five-year wait get CFAP');
  assert.equal(rule('ca', 'snap', 'hp'), undefined, 'CDSS ACIN I-29-26: Afghan and Ukrainian parolees who lost CalFresh do not get CFAP');
  assert.equal(rule('nm', 'tanf', 'lpr').answer, 'Y', '8.102.410.10(E)(8) NMAC: state-funded TANF during the five-year wait');
  assert.equal(rule('ny', 'tanf', 'pasy').answer, 'Y', 'GIS 23 TA/DC039: asylum applicants with or without a work permit');
  for (const id of ['dc', 'va']) {
    assert.ok(jurisdictionRulesText.jurisdictions.find((place) => place.id === id).matchesFederal.some((entry) => entry.program === 'tanf'), `${id} TANF follows the federal rule`);
  }
  assert.equal(jurisdictionRulesText.jurisdictions.flatMap((place) => place.notConfirmed ?? []).length, 0, 'every jurisdiction rule is settled by a source');
});

test('work permit code A02 belongs to the lawful temporary resident status only, and its answers follow the rules read on 19 December 2026', () => {
  const owners = crosswalk.statuses.filter((status) => status.codes.includes('A02')).map((status) => status.id);
  assert.deepEqual(owners, ['ltr']);
  const byProgram = Object.fromEntries(crosswalk.programs.map((program) => [program.id, answerAt(program.id, 'ltr')]));
  // 8 U.S.C. 1255a(h) bars SNAP, TANF and Medicaid for five years, and 8 U.S.C. 1641(b) leaves temporary residents out of the qualified alien list.
  for (const id of ['snap', 'tanf', 'ssi', 'rca', 'liheap', 'mcr', 'fsa']) assert.equal(byProgram[id], 'N', `${id} is closed to a temporary resident`);
  // 42 U.S.C. 1436a(a)(6) lists temporary residents under 8 U.S.C. 1255a for housing, and 45 CFR 155.20 counts them as lawfully present.
  assert.equal(byProgram.hud, 'C', 'the statute lists temporary residents and the January 2026 HUD letter does not');
  assert.equal(byProgram.ptc, 'E');
  for (const id of ['snap', 'tanf', 'mcd']) {
    assert.ok(crosswalk.programs.find((program) => program.id === id).sources.some((source) => source.label === '8 U.S.C. 1255a(h)'), `${id} cites 8 U.S.C. 1255a(h)`);
  }
});

test('the federal table is as of December 26, 2026 and the state and city rules are as of January 1, 2027', () => {
  assert.equal(crosswalk.asOf, '2026-12-26');
  assert.equal(crosswalk.sourcesCheckedOn, '2026-12-23');
  for (const source of crosswalk.programs.filter((program) => program.id !== 'ccdf').flatMap((program) => program.sources)) {
    const readAgain = /2026-26208|1641/u.test(source.url);
    // HUD's page on the court order and the two plain pages on work credits were added on December 26, 2026.
    const readLater = /EN-05-10072|medicare-costs|hud-partners/u.test(source.url);
    const own = readLater ? '2026-12-26' : readAgain ? '2026-12-25' : undefined;
    assert.equal(source.checkedOn, own, `${source.label} carries its own day only when it was read again`);
  }
  // The day shown for a release's quotes is never later than the page's own day.
  const lastRead = (place) => IMMIGRATION_RULES.filter((rule) => (place ? /\.status-answer-/u : /\.status-answer$/u).test(rule.id)).flatMap((rule) => rule.versions.flatMap((version) => version.logic.cases.flatMap((entry) => entry.legal_basis.map((item) => item.retrieved_at)))).sort().at(-1);
  assert.equal(lastRead(false), crosswalk.asOf);
  assert.equal(lastRead(true), jurisdictionRules.asOf);
  assert.deepEqual(crosswalk.statuses.filter((status) => status.checkedOn).map((status) => status.id), [], 'one day covers the table');
});

test('a person with no lawful status reads the same for unemployment, the Earned Income Credit and the Child Tax Credit, because a C18 work permit can meet each test', () => {
  assert.deepEqual(['ui', 'eitc', 'ctc'].map((id) => answerAt(id, 'none')), ['S', 'S', 'S']);
});

test('an answer that the law changes on a set day flips on that day and not before', () => {
  assert.equal(answerAt('mcr', 'che', '2026-12-31'), 'S');
  assert.equal(answerAt('mcr', 'che', '2027-01-01'), 'Y');
  assert.equal(answerAt('mcr', 'cofa', '2026-12-31'), 'S');
  assert.equal(answerAt('mcr', 'cofa', '2030-06-15'), 'Y');
  assert.equal(answerAt('mcr', 'ref', '2027-01-01'), 'N', 'another status keeps its answer');
  assert.equal(answerAt('snap', 'che', '2027-01-01'), answerAt('snap', 'che', '2026-12-31'), 'another program keeps its answer');
});

test('Medicare opens to every kind of green card holder after five years, because work credits are the only way around the wait', () => {
  // 42 U.S.C. 1395o(a)(2)(B) and 42 CFR 406.20(b)(2)(ii). The quote sits beside the answer, and the page names the credits.
  for (const day of ['2026-12-31', '2027-01-01']) {
    assert.deepEqual(['lpr', 'lprh', 'siv', 'am'].map((id) => answerAt('mcr', id, day)), ['W', 'W', 'W', 'W'], day);
  }
  assert.match(crosswalk.programs.find((program) => program.id === 'mcr').rule, /five years of living in the United States first, unless they have enough Social Security work credits/);
});

test('from January 1, 2027 the Marketplace credit is open only to green card holders, Cuban and Haitian entrants and COFA citizens', () => {
  // 26 U.S.C. 36B(e)(2), as amended by Pub. L. 119-21 sec. 71301.
  const open = crosswalk.statuses.filter((status) => answerAt('ptc', status.id, '2027-01-01') !== 'N').map((status) => status.id);
  assert.deepEqual(open, ['lpr', 'lprh', 'che', 'cofa', 'siv', 'am']);
  assert.equal(answerAt('ptc', 'ref', '2026-12-31'), 'E');
});

test('the Medicare, Marketplace credit, T.D. 10064 and California Medi-Cal rules have versions that end the day before the next begins', () => {
  const medicare = IMMIGRATION_RULES.find((rule) => rule.id === 'immigration.mcr.status-answer');
  assert.deepEqual(medicare.versions.map((version) => [version.effective.from, version.effective.to]), [['2026-12-19', '2026-12-31'], ['2027-01-01', undefined]]);
  assert.equal(versionOn(medicare, '2026-12-31').effective.from, '2026-12-19');
  assert.equal(versionOn(medicare, '2027-01-01').effective.from, '2027-01-01');
  const l8 = IMMIGRATION_RULES.find((rule) => rule.id === 'immigration.l8.status-answer');
  assert.deepEqual(l8.versions.map((version) => [version.effective.from, version.effective.to]), [['2026-12-23', undefined]], 'the August 2026 proposal is gone');
  const dated = IMMIGRATION_RULES.filter((rule) => rule.versions.length > 1).map((rule) => rule.id);
  assert.deepEqual(dated, ['immigration.mcd.status-answer-am.ca', 'immigration.mcd.status-answer-hp.ca', 'immigration.mcd.status-answer-ref-and-6-more.ca', 'immigration.mcd.status-answer-tps-and-5-more.ca', 'immigration.mcr.status-answer', 'immigration.ptc.status-answer']);
  for (const id of dated.slice(1, 3)) {
    const california = (date) => tablesOn(date).places.get('ca').find((rule) => rule.id === id).answer;
    assert.equal(california('2027-06-30'), 'E', id);
    assert.equal(california('2027-07-01'), 'S', `${id}: people on SSI keep full Medi-Cal`);
  }
});

test('the tool loads the rules of the pinned release: 103 rules, each with the SHA-256 the pin records', () => {
  assert.equal(release.commit, 'c11c49ca5a0b1c4fec2210df5255674b7296d47b');
  assert.equal(release.manifestSha256, '4cf28562bc41aa3d9dba6043af9421f808886c87a083bbe0a5e9bf7260217696');
  assert.deepEqual(release.prefixes, ['immigration']);
  assert.equal(RULES_SOURCE, 'bundled copy', 'the tests read the bundled copy');
  assert.doesNotMatch(readFileSync(new URL('../src/tools/benefits-by-immigration-status/rules.json', import.meta.url), 'utf8'), /[^\x00-\x7f]/u, 'the bundled file is plain ASCII, its marks written as escapes that parse back to the pinned text');
  assert.equal(bundled.length, 103);
  assert.equal(bundled.filter((rule) => /\.status-answer$/u.test(rule.id)).length, 18, 'one federal rule per program');
  assert.equal(bundled.filter((rule) => /\.status-answer-[a-z0-9-]+\.[a-z]{2}$/u.test(rule.id)).length, 84, 'the jurisdiction rules');
  assert.deepEqual(bundled.filter((rule) => !/\.status-answer/u.test(rule.id)).map((rule) => rule.id), ['immigration.veteran-and-active-duty-exception'], 'a test the page does not run');
  assert.deepEqual(Object.keys(release.runningSha256).sort(), bundled.map((rule) => rule.id).sort());
  for (const rule of bundled) assert.equal(crypto.createHash('sha256').update(JSON.stringify(rule)).digest('hex'), release.runningSha256[rule.id], `${rule.id} is the pinned rule`);
  assert.deepEqual(IMMIGRATION_RULES.slice(0, bundled.length), bundled);
  assert.deepEqual(IMMIGRATION_RULES.slice(bundled.length).map((rule) => rule.id), ['immigration.ccdf.status-answer'], 'the one rule held here until a release has it');
});

test('every federal rule gives each of the 23 statuses an answer and a source with a link, and every case names its status once', () => {
  const statusIds = new Set(crosswalk.statuses.map((status) => status.id));
  for (const program of crosswalk.programs) {
    const rule = IMMIGRATION_RULES.find((entry) => entry.id === `immigration.${program.id}.status-answer`);
    assert.ok(rule, `${program.id} has a rule`);
    for (const version of rule.versions) {
      const named = version.logic.cases.map((entry) => entry.when.args[1]);
      assert.deepEqual([...named].sort(), [...statusIds].sort(), `${rule.id} version ${version.effective.from} covers each status once`);
    }
    for (const status of crosswalk.statuses) {
      const basis = federalAnswerOn(program.id, status.id, TODAY).basis;
      assert.ok(basis.length > 0, `${program.id} ${status.id} cites a source`);
      for (const source of basis) assert.match(source.url, /^https:\/\//u, `${program.id} ${status.id} source links over https`);
    }
  }
});

test('every answer, federal and jurisdiction, carries a quote from the law behind it', () => {
  const t = tablesOn(TODAY);
  for (const [key, entry] of t.federal) assert.ok(entry.basis.some((source) => source.quote), `${key} has a quote`);
  for (const rules of t.places.values()) for (const rule of rules) assert.ok(rule.sources.some((source) => source.quote), `${rule.id} has a quote`);
  for (const record of bundled.filter((rule) => /\.status-answer/u.test(rule.id))) for (const version of record.versions) for (const entry of version.logic.cases) assert.ok(entry.legal_basis?.some((item) => item.quote), `${record.id} ${entry.when.args[1]} has its own quote in the running view`);
});

test('for each jurisdiction with one answer of its own, the page words name the same people as the rule', () => {
  const partly = jurisdictionRulesText.jurisdictions.filter((place) => place.onlyRead);
  for (const { id, name, rules: [text] } of partly) {
    const record = bundled.find((rule) => rule.id === text.id);
    // The row of CMS's list names who is covered under Medicaid, and "*" there means children up to 19 and not 21.
    const cmsQuote = record.versions[0].logic.cases[0].legal_basis.map((item) => item.quote).find((quote) => quote?.startsWith('|'));
    if (!cmsQuote) {
      assert.equal(text.word, 'After five years, only with 40 work quarters', name);
      assert.match(text.rule, /40 qualifying quarters of work/u, name);
      continue;
    }
    const row = cmsQuote.split('|').map((cell) => cell.trim()).filter(Boolean).at(-1);
    const children = /Children/u.test(row) ? `Children under ${row.endsWith('*') ? 19 : 21}` : '';
    const pregnant = /[Pp]regnant/u.test(row);
    const words = children ? `${children}${pregnant ? ' and pregnant people' : ''}` : 'Pregnant people';
    assert.ok(text.word === words || text.word.startsWith(`${words}, or `) || text.word.startsWith(`${words} now.`), `${name}: "${text.word}" and CMS's row "${row}"`);
    assert.equal(/under (19|21)/u.exec(text.rule)?.[1], /\d+/u.exec(children)?.[0], `${name} rule names the same age`);
    assert.equal(/pregnant/u.test(text.rule), pregnant, `${name} rule names pregnant people when the option covers them`);
  }
});

test('Texas stops cash help and adult Medicaid some years after entry, and the words say when', () => {
  for (const id of ['lprh', 'ref', 'asy', 'wh', 'che', 'am', 'siv', 't']) assert.deepEqual(wordsAt('tanf', id, { placeId: 'tx' }), { group: 'depends', words: 'For the first five years after entry, or four years for a trafficking survivor', later: null, waitOver: false }, id);
  for (const id of ['lprh', 'che', 'siv']) assert.equal(wordsAt('mcd', id, { placeId: 'tx' }).words, 'Children, and adults for the first seven years after entry', id);
  assert.equal(wordsAt('tanf', 'cofa', { placeId: 'tx' }).group, 'not-settled');
  assert.equal(wordsAt('tanf', 'u', { placeId: 'ca' }).group, 'now');
});

test('a source this page read itself is marked, and the page shows it after the release\'s own', () => {
  const own = jurisdictionRulesText.jurisdictions.flatMap((place) => (place.rules ?? []).flatMap((rule) => rule.sources.filter((source) => source.notInRelease).map((source) => [place.id, new URL(source.url).hostname])));
  assert.deepEqual(own, [['nd', 'www.nd.gov'], ['sc', 'www.scdhhs.gov']]);
  const page = readFileSync(new URL('../src/pages/benefits-by-immigration-status.tsx', import.meta.url), 'utf8');
  assert.match(page, /return \[\.\.\.shown, \.\.\.held\.filter\(\(source\) => source\.notInRelease\)\]/u);
});

test('a quote from a table reads as words, with no bars or footnote marks', () => {
  const quotes = [...tablesOn(TODAY).places.values()].flat().flatMap((rule) => rule.sources.map((source) => source.quote ?? ''));
  assert.ok(quotes.includes('Washington: Children; Children and pregnant women'));
  assert.ok(quotes.includes('North Dakota: Pregnant women'));
  for (const quote of quotes) assert.doesNotMatch(quote, /\||\*\*/u, quote);
});

test('every quote the page shows is plain ASCII with no zero-width marks', () => {
  const t = tablesOn(TODAY);
  const quoted = [...t.federal.values()].flatMap((entry) => entry.basis).concat([...t.places.values()].flat().flatMap((rule) => rule.sources));
  assert.ok(quoted.filter((source) => source.quote).length > 200);
  for (const source of quoted) assert.doesNotMatch(`${source.label}${source.quote ?? ''}`, /[^\x00-\x7f]/u, `${source.label} is plain ASCII`);
});

test('the browser takes the pack from the API only when every rule matches the pin, and otherwise the bundled copy', async () => {
  const { recordsFromApi, recordsFromBundledAsset, loadPinned } = await import('../src/tools/benefit-and-tax-rules/pinned-pack.js');
  const hash = (text) => crypto.createHash('sha256').update(text).digest('hex');
  const packOf = (records) => ({ release: { commit: release.commit, manifestSha256: release.manifestSha256 }, rules: records.map((record) => ({ id: record.id, sha256: hash(JSON.stringify(record)), record })) });
  const answering = (body, status = 200) => { const asked = []; return { asked, fetchRules: async (url) => { asked.push(url); return new Response(JSON.stringify(body), { status }); } }; };
  const bundleUrl = '/assets/immigration-rules.json';
  const bundleFetch = async (url, options) => {
    assert.equal(url, bundleUrl);
    assert.equal(options.credentials, 'same-origin');
    return new Response(JSON.stringify(bundled), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const options = (fetchRules) => ({
    release,
    inBrowser: true,
    fetchRules,
    fromApi: recordsFromApi,
    bundled: () => recordsFromBundledAsset(bundleUrl, bundleFetch),
    empty: [],
  });
  const quiet = { warn: console.warn, error: console.error };
  console.warn = () => {}; console.error = () => {};
  try {
    assert.deepEqual(await recordsFromBundledAsset(bundleUrl, bundleFetch), bundled);
    await assert.rejects(recordsFromBundledAsset(bundleUrl, async () => new Response('missing', { status: 404 })), /404/u);
    await assert.rejects(recordsFromBundledAsset(bundleUrl, async () => new Response('{}', { status: 200 })), /not a list/u);
    const good = answering(packOf(bundled));
    const fromApi = await loadPinned(options(good.fetchRules));
    assert.equal(fromApi.source, 'rules API');
    assert.deepEqual(fromApi.files, bundled);
    assert.equal(good.asked[0], `${release.api}/v1/releases/${release.commit}/pack?prefixes=immigration&view=running`, 'the request names only the release and the prefix');
    const changed = structuredClone(bundled);
    changed[0].versions[0].logic.cases[0].then = changed[0].versions[0].logic.cases[0].then === 'Y' ? 'N' : 'Y';
    const tampered = await loadPinned(options(answering({ ...packOf(bundled), rules: packOf(bundled).rules.map((rule, i) => (i === 0 ? { ...rule, record: changed[0] } : rule)) }).fetchRules));
    assert.equal(tampered.source, 'bundled copy', 'a rule that does not match its pinned hash is refused');
    const fewer = await loadPinned(options(answering(packOf(bundled.slice(1))).fetchRules));
    assert.equal(fewer.source, 'bundled copy', 'a pack missing a pinned rule is refused');
    const otherRelease = await loadPinned(options(answering({ ...packOf(bundled), release: { commit: 'f'.repeat(40), manifestSha256: release.manifestSha256 } }).fetchRules));
    assert.equal(otherRelease.source, 'bundled copy', 'a pack from another release is refused');
    const down = await loadPinned(options(answering({}, 503).fetchRules));
    assert.equal(down.source, 'bundled copy');
    const neither = await loadPinned({ ...options(answering({}, 503).fetchRules), bundled: async () => { throw new Error('gone'); } });
    assert.deepEqual([neither.source, neither.files], [null, []], 'with neither, nothing loads and the page says so');
    const server = await loadPinned({
      ...options(undefined),
      inBrowser: false,
      fromApi: async () => { throw new Error('not asked'); },
      bundled: async () => bundled,
    });
    assert.equal(server.source, 'bundled copy', 'outside a browser the bundled copy is read');
  } finally {
    Object.assign(console, quiet);
  }
});

/** An answer as the page words it, for a status and program where a person lives. */
function wordsAt(programId, statusId, { placeId = '', startDay, today = TODAY } = {}) {
  const live = (tablesOn(today).places.get(placeId) ?? []).find((entry) => entry.program === programId && entry.statuses.includes(statusId));
  const text = live && jurisdictionRulesText.jurisdictions.find((place) => place.id === placeId).rules.find((entry) => entry.id === live.id);
  return answerInWords({ crosswalk, programId, statusId, federal: answerAt(programId, statusId, today), place: live && { ...live, ...text }, startDay, today });
}

test('the page never scores a person: no count of programs or statuses leads an answer', () => {
  assert.doesNotMatch(page, /\{PROGRAMS\.length\}\s*<\/span>|status-figure|of \{STATUSES\.length\}/u);
  assert.match(page, /LEAD_PROGRAMS/u, 'food, health and cash help lead in words');
});

test('the five-year wait ends on the same day five years on, and March 1 for a wait that starts on February 29', () => {
  assert.equal(waitEndsOn('2025-03-03'), '2030-03-03');
  assert.equal(waitEndsOn('2024-02-29'), '2029-03-01');
  assert.equal(waitEndsOn('2019-12-31'), '2024-12-31');
  assert.equal(waitIsOver('2021-12-26', '2026-12-25'), false, 'the day before');
  assert.equal(waitIsOver('2021-12-25', '2026-12-25'), true, 'the day itself');
});

test('the date question reads a card\'s two-digit year, and says what to fix', () => {
  const read = (month, day, year) => readStartDay({ month, day, year }, TODAY);
  assert.equal(read('10', '25', '20').day, '2020-10-25', 'as USCIS prints it on the sample card');
  assert.equal(read(' 3', '3 ', '2025').day, '2025-03-03');
  assert.equal(read('7', '4', '98').day, '1998-07-04', 'a two-digit year after this one is in the last century');
  assert.equal(read('12', '25', '26').day, '2026-12-25', 'today is allowed');
  assert.equal(read('10', '26', '32').error, 'The date must be today or in the past', 'the sample card\'s expiry date is not read as 1932');
  assert.equal(read('10', '26', '37').day, '1937-10-26');
  assert.deepEqual(read('', '', ''), { empty: true });
  assert.deepEqual(read('10', '', ''), { error: 'The date must include a day and a year', field: 'day' });
  assert.equal(read('13', '1', '2020').field, 'month');
  assert.equal(read('2', '30', '2020').error, 'The day must be a number from 1 to 29 for that month');
  assert.equal(read('2', '29', '2021').field, 'day');
  assert.equal(read('1', '1', '202').field, 'year');
  assert.equal(read('1', '1', '0020').field, 'year');
  assert.equal(read('1', 'x', '2020').field, 'day');
  assert.equal(read('12', '26', '2026').error, 'The date must be today or in the past');
});

test('every answer falls in one group, and every "depends" answer says who it depends on, on every day the rules cover', () => {
  for (const day of [TODAY, '2026-12-31', '2027-01-01', '2030-06-15']) {
    for (const placeId of ['', ...jurisdictionRulesText.jurisdictions.filter((place) => place.rules).map((place) => place.id)]) {
      for (const status of crosswalk.statuses) {
        for (const program of crosswalk.programs) {
          const { group, words } = wordsAt(program.id, status.id, { placeId, today: day });
          assert.ok(ANSWER_GROUPS.includes(group), `${status.id} ${program.id} ${placeId} on ${day}`);
          if (group === 'depends') assert.notEqual(words, crosswalk.answers.S.word, `${status.id} ${program.id} ${placeId} on ${day} names who`);
        }
      }
    }
  }
  const seen = new Set();
  for (const entry of crosswalk.whoItDependsOn) {
    for (const status of entry.statuses) {
      assert.equal(answerAt(entry.program, status), 'S', `${entry.program} ${status} still depends on the person or the place`);
      assert.ok(!seen.has(`${entry.program}/${status}`), `${entry.program} ${status} is worded once`);
      seen.add(`${entry.program}/${status}`);
    }
  }
  assert.equal(whoItDependsOn(crosswalk, 'snap', 'lpr'), undefined);
});

test('the start of the wait turns an answer into a date, then into a yes, and only where the wait is what stands in the way', () => {
  assert.deepEqual(wordsAt('snap', 'lpr'), { group: 'after-the-wait', words: 'After the five-year wait', later: null, waitOver: false });
  assert.deepEqual(wordsAt('snap', 'lpr', { startDay: '2025-03-03' }), { group: 'after-the-wait', words: 'From March 3, 2030 at the latest', later: null, waitOver: false });
  assert.deepEqual(wordsAt('snap', 'lpr', { startDay: '2021-12-25' }), { group: 'now', words: 'Yes. The five-year wait is over', later: null, waitOver: true });
  // 42 CFR 406.20(b)(2)(ii): Medicare counts five years of living in the United States, so a date alone does not settle it.
  assert.equal(wordsAt('mcr', 'lpr', { startDay: '2025-03-03' }).words, 'From March 3, 2030, if they live in the United States until then');
  assert.equal(wordsAt('mcr', 'lpr', { startDay: '2019-03-03' }).words, 'Yes, if they lived in the United States for all of the last five years');
  // Pennsylvania covers some people during the wait and everyone after it, and pays for cash help only during it.
  assert.deepEqual(wordsAt('mcd', 'lpr', { placeId: 'pa', startDay: '2025-03-03' }), { group: 'depends', words: 'Children under 21, pregnant people and some adults', later: 'Everyone else with this status: from March 3, 2030 at the latest', waitOver: false });
  assert.equal(wordsAt('mcd', 'lpr', { placeId: 'pa' }).later, 'Everyone else with this status: after the five-year wait');
  assert.equal(wordsAt('tanf', 'lpr', { placeId: 'pa', startDay: '2025-03-03' }).words, 'Yes, cash assistance paid by Pennsylvania during the wait');
  assert.equal(wordsAt('tanf', 'lpr', { placeId: 'pa', startDay: '2019-03-03' }).words, 'Yes. The five-year wait is over');
  // Texas asks for 40 work quarters even after five years, so no date opens these.
  for (const program of ['mcd', 'tanf']) assert.equal(wordsAt(program, 'lpr', { placeId: 'tx', startDay: '2010-01-01' }).group, 'depends', `Texas ${program}`);
  // A green card holder in Colorado: children and pregnant people now, everyone else on the day the wait ends (CMS, April 2, 2026).
  assert.deepEqual(wordsAt('mcd', 'lpr', { placeId: 'co', startDay: '2025-03-03' }), { group: 'depends', words: 'Children under 19 and pregnant people', later: 'Everyone else with this status: from March 3, 2030 at the latest', waitOver: false });
  assert.equal(wordsAt('mcd', 'lpr', { placeId: 'co', startDay: '2019-03-03' }).group, 'now');
  assert.equal(wordsAt('mcd', 'lpr', { placeId: 'nd', startDay: '2010-01-01' }).group, 'depends', 'North Dakota asks for 40 work quarters');
  assert.equal(wordsAt('tanf', 'par', { placeId: 'tx', startDay: '2019-03-03' }).group, 'now', 'Texas TANF opens to parolees after five years');
  // California's food help for parolees stops with the wait (CDSS ACIN I-29-26), and SNAP stays closed to them.
  assert.equal(wordsAt('snap', 'par', { placeId: 'ca', startDay: '2025-03-03' }).group, 'depends');
  assert.equal(wordsAt('snap', 'par', { placeId: 'ca', startDay: '2019-03-03' }).group, 'no');
  // A status with no wait does not change with a date.
  for (const program of crosswalk.programs) {
    assert.deepEqual(wordsAt(program.id, 'ref', { startDay: '2010-01-01' }), wordsAt(program.id, 'ref'), `${program.id} for a refugee`);
  }
});

test('each program with a five-year wait names the people it leaves out, and the three programs with no status test are marked', () => {
  // 8 U.S.C. 1612(a)(2) and 1613(b), FNS Q&A #1 (question 5), and 42 U.S.C. 426(a) for Medicare work credits.
  const waiting = crosswalk.programs.filter((program) => crosswalk.statuses.some((status) => answerAt(program.id, status.id) === 'W'));
  assert.deepEqual(waiting.map((program) => program.id), ['snap', 'tanf', 'mcd', 'mcr']);
  for (const program of crosswalk.programs) assert.equal(Boolean(program.noWaitForPeopleWho), waiting.includes(program), `${program.id}`);
  assert.match(waiting[0].noWaitForPeopleWho, /under 18.*get benefits for blindness or a disability.*40 work quarters.*military/u);
  // 8 U.S.C. 1612(b)(1) lets a state set who qualifies for TANF and Medicaid after the wait, as Texas does.
  assert.deepEqual(crosswalk.programs.filter((program) => program.statesCanAskMore).map((program) => program.id), ['tanf', 'mcd']);
  const open = crosswalk.programs.filter((program) => hasNoStatusTest(crosswalk, program.id, (id, statusId) => answerAt(id, statusId))).map((program) => program.id);
  assert.deepEqual(open, ['meals', 'emc', 'hs']);
});
