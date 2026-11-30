import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, statSync } from 'node:fs';

const crosswalk = JSON.parse(readFileSync(new URL('../src/tools/benefits-by-immigration-status/crosswalk.json', import.meta.url), 'utf8'));
const page = readFileSync(new URL('../src/pages/benefits-by-immigration-status.tsx', import.meta.url), 'utf8');
const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

test('every status has one answer for every program, from the key', () => {
  assert.equal(crosswalk.programs.length, 18);
  assert.equal(crosswalk.statuses.length, 22);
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

test('answers that rest on the 2025 and 2026 changes stay as checked on November 30, 2026', () => {
  const at = (statusId, programId) => {
    const status = crosswalk.statuses.find((entry) => entry.id === statusId);
    return status.answers[crosswalk.programs.findIndex((program) => program.id === programId)];
  };
  assert.equal(crosswalk.asOf, '2026-11-30');
  assert.equal(at('ref', 'snap'), 'N', 'refugees without a green card lost SNAP (P.L. 119-21, sec. 10108)');
  assert.equal(at('lprh', 'snap'), 'Y', 'LPRs who were refugees have no wait');
  assert.equal(at('lpr', 'snap'), 'W');
  assert.equal(at('ref', 'ptc'), 'E', 'the Marketplace credit ends for refugees in 2027');
  assert.equal(at('tps', 'l8'), 'N');
  assert.equal(at('t', 'l8'), 'U', 'line 8 for trafficking survivors is not settled');
  for (const id of ['emc', 'wic', 'meals', 'hs']) {
    assert.ok(crosswalk.statuses.every((status) => status.answers[crosswalk.programs.findIndex((program) => program.id === id)] === 'Y'), `${id} has no status test`);
  }
});

test('the page labels the proposed rule, credits the USCIS samples and is listed on Tools and the sitemap', () => {
  assert.match(page, /proposed IRS rule, not a final/);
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
      assert.ok(status.documents.includes(code) || (status.id === 'u' && status.documents.includes('U1 to U5')), `${status.id} lists ${code} in what to look for`);
    }
  }
  const codeOwners = (code) => crosswalk.statuses.filter((status) => status.codes.includes(code)).map((status) => status.id);
  assert.deepEqual(codeOwners('C11'), ['par', 'hp'], 'C11 fits two statuses, so the page asks which');
  assert.deepEqual(codeOwners('A05'), ['asy']);
  assert.ok(crosswalk.statuses.every((status) => !/^LPR\b/.test(status.name)), 'status names spell out green card holder');
});
