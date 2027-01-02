import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { followingRenewal, stateTimeline, timeline } from '../src/tools/medicaid-timeline/timeline.ts';

const base = { person: 'enrollee', category: 'expansion', mode: 'january', renewalMonth: 7 };

test('the following renewal is six months after the 2027 renewal month', () => {
  assert.equal(followingRenewal(1), 'July 2027');
  assert.equal(followingRenewal(6), 'December 2027');
  assert.equal(followingRenewal(7), 'January 2028');
  assert.equal(followingRenewal(12), 'June 2028');
  assert.throws(() => followingRenewal(13), RangeError);
});

test('expansion adults get 1 month of retroactive coverage and everyone else 2', () => {
  assert.match(timeline(base).retroactive, /^1 month /);
  assert.match(timeline({ ...base, category: 'other' }).retroactive, /^2 months /);
});

test('other categories have no community engagement check and no new 6-month rule', () => {
  const result = timeline({ ...base, category: 'other' });
  assert.match(result.checksStart, /does not apply/);
  assert.match(result.renewals, /does not apply/);
});

test('hold harmless protects renewals started through June 30, 2027 and no later ones', () => {
  const at = (renewalMonth) => timeline({ ...base, mode: 'hold-harmless', renewalMonth }).coverageCanEnd;
  assert.match(at(7), /does not end coverage at that renewal/);
  assert.match(at(8), /either side of June 30/);
  assert.match(at(9), /coverage can end at that renewal/);
  assert.match(timeline({ ...base, person: 'applicant', mode: 'hold-harmless' }).coverageCanEnd, /on or after July 1, 2027 can be/);
});

test('verified state timeline records cover good-faith delays, early SPAs, non-expansion, and agency choice', () => {
  assert.equal(stateTimeline('AK').startsOn, 'July 1, 2027');
  assert.match(timeline({ ...base, mode: 'good-faith', stateCode: 'AK' }).checksStart, /July 1, 2027/);
  assert.equal(stateTimeline('AZ').startsOn, 'April 1, 2027 at the earliest');
  assert.match(timeline({ ...base, mode: 'good-faith', stateCode: 'AZ' }).checksStart, /April 1, 2027/);
  assert.equal(stateTimeline('VA').startsOn, 'March 1, 2027');
  assert.match(timeline({ ...base, mode: 'good-faith', stateCode: 'VA' }).coverageCanEnd, /hold-harmless protection.*June 30, 2027/);
  assert.equal(stateTimeline('NE').startsOn, 'May 1, 2026');
  assert.match(timeline({ ...base, mode: 'early', stateCode: 'NE' }).checksStart, /May 1, 2026/);
  assert.equal(stateTimeline('MT').startsOn, 'July 1, 2026');
  assert.match(timeline({ ...base, mode: 'early', stateCode: 'MT' }).checksStart, /July 1, 2026/);
  assert.equal(stateTimeline('TX').rule, 'non-expansion');
  assert.match(timeline({ ...base, stateCode: 'TX' }).checksStart, /has not adopted ACA adult Medicaid expansion/);
  assert.match(timeline({ ...base, stateCode: 'GA' }).checksStart, /Georgia Pathways to Coverage/);
  assert.equal(stateTimeline('PA').rule, 'choose-agency-mode');
});

test('no page or tool says the Medicaid work rule is still to come', () => {
  const pages = ['pages/medical-exemption-form-checker.tsx', 'pages/tax-credits-and-benefits-screening-coverage.tsx', 'pages/notes/checks-to-write-into-a-vendor-contract.tsx', 'tools/medicaid-timeline/timeline.ts', 'tools/medical-exemption-form-checker/form-checks.json', 'tools/plain-language-public-benefits-glossary/schema/bindings.json', 'tools/plain-language-public-benefits-glossary/schema/parameters.json'];
  for (const page of pages) {
    const text = readFileSync(new URL(`../src/${page}`, import.meta.url), 'utf8').replace(/\s+/gu, ' ');
    assert.doesNotMatch(text, /starts by January 1, 2027|Agencies start by January|must start no later than|Checks can start before|work requirement takes effect/u, page);
  }
});

test('early renewal months warn that the renewal may have started in 2026', () => {
  assert.match(timeline({ ...base, renewalMonth: 2 }).checksStart, /may have started in 2026/);
  assert.doesNotMatch(timeline({ ...base, renewalMonth: 4 }).checksStart, /2026/);
});

test('every end-of-coverage answer for an expansion adult names the notice and the 30 days', () => {
  for (const person of ['applicant', 'enrollee']) {
    for (const mode of ['january', 'hold-harmless', 'good-faith', 'early']) {
      assert.match(timeline({ ...base, person, mode }).coverageCanEnd, /notice and 30 calendar days/);
    }
  }
});

test('the checker sends nothing and keeps nothing', () => {
  for (const file of ['../src/pages/medicaid-timeline.tsx', '../src/tools/medicaid-timeline/timeline.ts', '../src/tools/medicaid-timeline/state-timelines.json']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|document\.cookie/);
    assert.match(source, /^[\t\n\x20-\x7E]*$/, `${file} is plain ASCII`);
  }
});
