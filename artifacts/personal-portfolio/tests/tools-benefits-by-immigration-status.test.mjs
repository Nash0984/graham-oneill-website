import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, statSync } from 'node:fs';

const crosswalk = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/crosswalk.json', import.meta.url), 'utf8'));
const page = readFileSync(new URL('../src/pages/benefits-by-immigration-status.tsx', import.meta.url), 'utf8');
const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

test('every status has one answer for every program, from the key', () => {
  assert.equal(crosswalk.programs.length, 18);
  assert.equal(crosswalk.statuses.length, 23);
  const codes = new Set(Object.keys(crosswalk.answers));
  for (const status of crosswalk.statuses) {
    assert.equal(status.answers.length, crosswalk.programs.length, `${status.id} answers`);
    for (const code of status.answers) assert.ok(codes.has(code), `${status.id} uses unknown answer ${code}`);
    assert.ok(status.documents.length > 0, `${status.id} names what to look for`);
  }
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

test('answers that rest on the 2025 and 2026 changes stay as checked on December 19, 2026', () => {
  const at = (statusId, programId) => {
    const status = crosswalk.statuses.find((entry) => entry.id === statusId);
    return status.answers[crosswalk.programs.findIndex((program) => program.id === programId)];
  };
  assert.equal(crosswalk.asOf, '2026-12-19');
  assert.equal(at('ref', 'snap'), 'N', 'refugees without a green card lost SNAP (P.L. 119-21, sec. 10108)');
  assert.equal(at('lprh', 'snap'), 'Y', 'LPRs who were refugees have no wait');
  assert.equal(at('lpr', 'snap'), 'W');
  assert.equal(at('ref', 'ptc'), 'E', 'the Marketplace credit ends for refugees in 2027');
  assert.equal(at('tps', 'l8'), 'S', 'the proposed rule treats a joint filer as qualified when the other spouse is');
  assert.equal(at('t', 'l8'), 'U', 'the proposed rule for trafficking survivors is not settled');
  assert.equal(at('hp', 'rca'), 'N', 'ORR DCL 26-05: refugee aid counts 12 months from an eligibility date in 2026 or later, after the parole windows closed');
  assert.equal(at('ce', 'mcd'), 'S', 'the Washington order covers every qualified noncitizen on SSI');
  assert.equal(at('ce', 'hud'), 'Y', 'a statutory note to 42 U.S.C. 1436a covers conditional entrants');
  for (const id of ['emc', 'wic', 'meals', 'hs']) {
    assert.ok(crosswalk.statuses.every((status) => status.answers[crosswalk.programs.findIndex((program) => program.id === id)] === 'Y'), `${id} has no status test`);
  }
});

test('the page labels the proposed rule, credits the USCIS samples and is listed on Tools and the sitemap', () => {
  assert.match(page, /proposed IRS rule, not a final/);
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
      const range = /^([A-Z])\d$/.exec(code);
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
  assert.equal(jurisdictionRules.asOf, '2026-12-19');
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
  assert.deepEqual(names, ['California', 'District of Columbia', 'New Mexico', 'New York', 'New York City', 'Pennsylvania', 'Philadelphia', 'Texas', 'Virginia']);
  assert.deepEqual(jurisdictionRules.leftOut.map((place) => place.name), ['Puerto Rico']);
  for (const place of jurisdictionRules.jurisdictions) {
    if (place.follows) {
      assert.ok(jurisdictionRules.jurisdictions.some((other) => other.id === place.follows && other.rules), `${place.name} follows a jurisdiction with rules`);
      continue;
    }
    const seen = new Set();
    for (const entry of [...place.rules, ...place.notConfirmed]) {
      assert.ok(jurisdictionRules.programs.includes(entry.program), `${place.name} changes only ${jurisdictionRules.programs}`);
      for (const id of entry.statuses) {
        assert.ok(statusIds.has(id), `${place.name} names status ${id}`);
        assert.ok(!seen.has(`${entry.program}/${id}`), `${place.name} answers ${entry.program} for ${id} once`);
        seen.add(`${entry.program}/${id}`);
      }
    }
    for (const rule of place.rules) {
      assert.ok(codes.has(rule.answer), `${place.name} ${rule.program} uses a known answer`);
      assert.ok(rule.word && rule.rule && rule.sources.length > 0, `${place.name} ${rule.program} has words, a rule and a source`);
    }
    for (const open of place.notConfirmed) assert.ok(open.reason.length > 20, `${place.name} says why ${open.program} is not confirmed`);
    for (const same of place.matchesFederal ?? []) {
      assert.ok(jurisdictionRules.programs.includes(same.program), `${place.name} matches federal ${same.program}`);
      assert.ok(!place.rules.some((rule) => rule.program === same.program), `${place.name} ${same.program} is either the same as federal or changed, not both`);
      assert.ok(same.reason.length > 20 && same.sources.length > 0, `${place.name} says why ${same.program} matches the federal rule`);
    }
  }
  assert.doesNotMatch(JSON.stringify(jurisdictionRules), /Maryland|synthetic/i);
});

test('jurisdiction answers that rest on 2025 and 2026 notices stay as read on December 5, 2026', () => {
  const rule = (placeId, program, status) => jurisdictionRules.jurisdictions.find((place) => place.id === placeId).rules.find((entry) => entry.program === program && entry.statuses.includes(status));
  assert.equal(rule('ca', 'mcd', 'ref').answer, 'E', 'California pays for refugees\' Medi-Cal until June 30, 2027');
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
  assert.equal(rule('ca', 'snap', 'par').answer, 'S', 'CDSS ACIN I-29-26: adult parolees in the five-year wait get CFAP');
  assert.equal(rule('ca', 'snap', 'hp'), undefined, 'CDSS ACIN I-29-26: Afghan and Ukrainian parolees who lost CalFresh do not get CFAP');
  assert.equal(rule('nm', 'tanf', 'lpr').answer, 'Y', '8.102.410.10(E)(8) NMAC: state-funded TANF during the five-year wait');
  assert.equal(rule('ny', 'tanf', 'pasy').answer, 'Y', 'GIS 23 TA/DC039: asylum applicants with or without a work permit');
  for (const id of ['dc', 'va']) {
    assert.ok(jurisdictionRules.jurisdictions.find((place) => place.id === id).matchesFederal.some((entry) => entry.program === 'tanf'), `${id} TANF follows the federal rule`);
  }
  assert.equal(jurisdictionRules.jurisdictions.flatMap((place) => place.notConfirmed ?? []).length, 0, 'every jurisdiction rule is settled by a source');
});

test('work permit code A02 belongs to the lawful temporary resident status only, and its answers follow the rules read on 19 December 2026', () => {
  const owners = crosswalk.statuses.filter((status) => status.codes.includes('A02')).map((status) => status.id);
  assert.deepEqual(owners, ['ltr']);
  const row = crosswalk.statuses.find((status) => status.id === 'ltr');
  const byProgram = Object.fromEntries(crosswalk.programs.map((program, index) => [program.id, row.answers[index]]));
  // 8 U.S.C. 1255a(h) bars SNAP, TANF and Medicaid for five years, and 8 U.S.C. 1641(b) leaves temporary residents out of the qualified alien list.
  for (const id of ['snap', 'tanf', 'ssi', 'rca', 'liheap', 'mcr', 'fsa']) assert.equal(byProgram[id], 'N', `${id} is closed to a temporary resident`);
  // 42 U.S.C. 1436a(a)(6) lists temporary residents under 8 U.S.C. 1255a for housing, and 45 CFR 155.20 counts them as lawfully present.
  assert.equal(byProgram.hud, 'Y');
  assert.equal(byProgram.ptc, 'E');
  for (const id of ['snap', 'tanf', 'mcd']) {
    assert.ok(crosswalk.programs.find((program) => program.id === id).sources.some((source) => source.label === '8 U.S.C. 1255a(h)'), `${id} cites 8 U.S.C. 1255a(h)`);
  }
});

test('the federal table and the state and city rules were both read again on 19 December 2026', () => {
  assert.equal(crosswalk.asOf, '2026-12-19');
  assert.deepEqual(crosswalk.statuses.filter((status) => status.checkedOn).map((status) => status.id), [], 'one day covers the table');
  assert.equal(jurisdictionRules.asOf, '2026-12-19');
});

test('a person with no lawful status reads the same for unemployment, the Earned Income Credit and the Child Tax Credit, because a C18 work permit can meet each test', () => {
  const none = crosswalk.statuses.find((status) => status.id === 'none');
  const answerFor = (id) => none.answers[crosswalk.programs.findIndex((program) => program.id === id)];
  assert.deepEqual(['ui', 'eitc', 'ctc'].map(answerFor), ['S', 'S', 'S']);
});

const { answerOn } = await import('../src/tools/benefits-by-immigration-status/effective.ts');

test('an answer that the law changes on a set day flips on that day and not before', () => {
  const changes = [{ from: '2027-01-01', program: 'mcr', statuses: ['che', 'cofa'], answer: 'Y' }];
  assert.equal(answerOn('S', 'che', 'mcr', '2026-12-31', changes), 'S');
  assert.equal(answerOn('S', 'che', 'mcr', '2027-01-01', changes), 'Y');
  assert.equal(answerOn('S', 'cofa', 'mcr', '2030-06-15', changes), 'Y');
  assert.equal(answerOn('N', 'ref', 'mcr', '2027-01-01', changes), 'N', 'another status keeps its answer');
  assert.equal(answerOn('S', 'che', 'snap', '2027-01-01', changes), 'S', 'another program keeps its answer');
  const later = [...changes, { from: '2028-01-01', program: 'mcr', statuses: ['che'], answer: 'N' }];
  assert.equal(answerOn('S', 'che', 'mcr', '2028-01-01', later), 'N', 'the newest change that has begun wins');
});

test('the Medicare change names real statuses and programs, a real day and a known answer', () => {
  assert.deepEqual(crosswalk.effective.map((change) => [change.program, change.from, change.statuses.join(',')]), [['mcr', '2027-01-01', 'che,cofa']]);
  const statusIds = new Set(crosswalk.statuses.map((status) => status.id));
  const programIds = new Set(crosswalk.programs.map((program) => program.id));
  for (const change of crosswalk.effective) {
    assert.match(change.from, /^\d{4}-\d{2}-\d{2}$/u);
    assert.ok(programIds.has(change.program), `${change.program} is a program`);
    for (const id of change.statuses) assert.ok(statusIds.has(id), `${id} is a status`);
    assert.ok(change.answer in crosswalk.answers, `${change.answer} is an answer`);
  }
});
