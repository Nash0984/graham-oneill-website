import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { assessmentText, evaluatePathway } from '../src/tools/cross-enrollment-pathway-planner/evaluate-pathway.ts';
import { ARCHITECTURES, ORIGINS, PRESETS, TARGETS } from '../src/tools/cross-enrollment-pathway-planner/pathway-options.ts';
import { simulate } from '../src/tools/cross-enrollment-pathway-planner/simulator.ts';
import { BENCHMARKS, benchmarksFor } from '../src/tools/cross-enrollment-pathway-planner/conversion-tiers.ts';
import { loadDone, saveDone, TASKS } from '../src/tools/cross-enrollment-pathway-planner/readiness.ts';

const status = (origin, target, architecture) => evaluatePathway({ origin, target, architecture }).status;

test('each preset reaches its verified status', () => {
  assert.deepEqual(PRESETS.map((preset) => evaluatePathway(preset).status), ['cleared', 'consent', 'blocked', 'state-fields']);
});

test('a shared database is blocked from every origin to every target', () => {
  for (const origin of ORIGINS) for (const target of TARGETS) assert.equal(status(origin.id, target.id, 'shared'), 'blocked');
});

test('only the listed combinations are cleared, and the rest ask for legal review', () => {
  const allowed = [];
  for (const o of ORIGINS) for (const t of TARGETS) for (const a of ARCHITECTURES) {
    const found = status(o.id, t.id, a.id);
    if (found !== 'review' && found !== 'blocked') allowed.push(`${o.id}>${t.id}>${a.id}`);
  }
  assert.equal(allowed.length, 11);
  assert.equal(status('irs-account', 'credits', 'same-agency'), 'account-only');
  assert.equal(status('irs-account', 'snap', 'outreach'), 'review');
  assert.equal(status('revenue', 'credits', 'outreach'), 'review');
});

test('the copied assessment carries the status and the court case', () => {
  const text = assessmentText(PRESETS[0]);
  assert.match(text, /Legal status: Cleared inside the wall/);
  assert.match(text, /Taylor v\. Kennedy/);
});

test('the simulator applies the fitted slopes to the rate change', () => {
  const result = simulate({ baseline: 48, target: 65, volume: 200_000, snapReuse: false });
  assert.equal(result.gainPoints, 17);
  assert.equal(result.addedExParte, 34_000);
  assert.ok(Math.abs(result.disenrollmentPoints - -4.607) < 1e-9);
  assert.equal(result.disenrollments, -9214);
  assert.equal(result.proceduralTerminations, -4454);
});

test('income reuse adds 7 points and the rate stops at 99', () => {
  assert.equal(simulate({ baseline: 48, target: 65, volume: 25_000, snapReuse: true }).effectiveRate, 72);
  assert.equal(simulate({ baseline: 48, target: 98, volume: 25_000, snapReuse: true }).effectiveRate, 99);
  assert.ok(simulate({ baseline: 90, target: 10, volume: 25_000, snapReuse: false }).disenrollments > 0);
});

test('every tier has a benchmark', () => {
  for (const tier of ['async', 'assisted', 'automated']) assert.ok(benchmarksFor(tier).length > 0, tier);
  assert.equal(benchmarksFor('all').length, BENCHMARKS.length);
});

test('checklist ticks survive a blocked or damaged store', () => {
  const blocked = () => { throw new Error('blocked'); };
  assert.deepEqual(loadDone(blocked), []);
  assert.doesNotThrow(() => saveDone(['taylor'], blocked));
  assert.deepEqual(loadDone(() => ({ getItem: () => '{bad' })), []);
  assert.deepEqual(loadDone(() => ({ getItem: () => '["taylor","unknown"]' })), ['taylor']);
  assert.equal(TASKS.length, 10);
});

test('the planner files are plain ASCII, make no requests and name no State', () => {
  const dir = new URL('../src/tools/cross-enrollment-pathway-planner/', import.meta.url);
  const pages = new URL('../src/pages/', import.meta.url);
  const files = [
    ...readdirSync(dir).map((name) => new URL(name, dir)),
    ...readdirSync(pages).filter((name) => name.startsWith('cross-enrollment-pathway-planner')).map((name) => new URL(name, pages)),
  ];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    assert.match(text, /^[\t\n\x20-\x7E]*$/, `${file} is not plain ASCII`);
    assert.doesNotMatch(text, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|dangerouslySetInnerHTML|style=\{/, String(file));
    // Source addresses may name the publisher; the words on screen may not name a State.
    assert.doesNotMatch(text.replace(/https:\/\/[^"'\s]+/g, ''), /Maryland|Pennsylvania|Massachusetts|Virginia|Texas/i, String(file));
  }
});
