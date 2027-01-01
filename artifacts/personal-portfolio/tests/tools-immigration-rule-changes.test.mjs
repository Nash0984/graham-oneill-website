// The immigration tool keeps up with rules that move: a rule that starts on a later day changes the answer on that day, a
// proposed, paused or draft rule never changes one, and each change is shown for what it is. The changes shown beside the
// answers are checked against the answers themselves, so the two cannot drift apart.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { IMMIGRATION_RULES, federalAnswerOn, nextAnswerIn, nextAnswerOn, tablesOn, versionOn, withHeldRules } from '../src/tools/benefits-by-immigration-status/rules-release.js';
import { CHANGE_KINDS, changeBesideAnswer, changesFor, commentsLine, whereItStands } from '../src/tools/benefits-by-immigration-status/rule-changes.js';

const readJson = (name) => JSON.parse(readFileSync(new URL(`../src/tools/benefits-by-immigration-status/${name}.json`, import.meta.url), 'utf8'));
const crosswalk = readJson('crosswalk');
const released = readJson('rules');
const held = readJson('rules-held-here').rules;
const { changes, asOf } = readJson('rule-changes');
const apply = readJson('where-to-apply');
const TODAY = '2026-12-26';
const statusIds = crosswalk.statuses.map((status) => status.id);
const answerOn = (program, status, day) => federalAnswerOn(program, status, day)?.answer;
const changeById = (id) => changes.find((change) => change.id === id);
const answersOn = (day, records) => [...tablesOn(day, records).federal].map(([key, entry]) => `${key}=${entry.answer}`).sort();
const DAYS = [TODAY, '2027-01-01', '2027-02-23', '2027-07-01', '2030-06-15'];

/** A rule with one answer now and one that starts later, in the release's own form. */
const version = (from, answer, status = 'active', to = undefined) => ({ effective: { from, ...(to && { to }) }, status, logic: { cases: [{ when: { args: [{ fact: 'immigration_status' }, 'lpr'] }, then: answer, legal_basis: [] }] } });
const rule = (...versions) => ({ id: 'immigration.snap.status-answer', versions });

test('a rule that starts on a later day changes the answer on that day and not before', () => {
  const later = [rule(version('2026-01-01', 'W', 'active', '2027-03-31'), version('2027-04-01', 'N'))];
  const on = (day) => tablesOn(day, later).federal.get('snap/lpr').answer;
  assert.equal(on('2027-03-31'), 'W');
  assert.equal(on('2027-04-01'), 'N');
  assert.deepEqual(nextAnswerIn(later[0], 'lpr', TODAY), { date: '2027-04-01', answer: 'N' });
  assert.equal(nextAnswerIn(later[0], 'lpr', '2027-04-01'), undefined, 'nothing is coming once it has started');
  // The same on the real rules: the Marketplace credit ends for refugees, and Medicare opens to entrants, on January 1, 2027.
  assert.equal(answerOn('ptc', 'ref', '2026-12-31'), 'E');
  assert.equal(answerOn('ptc', 'ref', '2027-01-01'), 'N');
  assert.deepEqual(nextAnswerOn('ptc', 'ref', TODAY), { date: '2027-01-01', answer: 'N' });
  assert.deepEqual(nextAnswerOn('mcr', 'che', TODAY), { date: '2027-01-01', answer: 'Y' });
  assert.equal(nextAnswerOn('ptc', 'lpr', TODAY), undefined, 'a green card holder keeps the credit');
});

test('a draft, proposed or paused version never answers, whatever its dates say', () => {
  for (const status of ['draft', 'proposed', 'paused', 'stayed', undefined]) {
    const record = rule({ ...version('2020-01-01', 'N'), status }, version('2026-01-01', 'Y'));
    assert.equal(versionOn(record, TODAY).logic.cases[0].then, 'Y', String(status));
    assert.equal(nextAnswerIn(rule(version('2026-01-01', 'Y'), { ...version('2027-02-22', 'N'), status }), 'lpr', TODAY), undefined, `${status} is not announced as coming`);
    // Every rule the tool reads, with a version in front that would close the program to everyone.
    const closed = IMMIGRATION_RULES.map((entry) => ({ ...entry, versions: [...entry.versions.slice(0, 1).map((first) => ({ ...first, status, effective: { from: '2020-01-01' }, logic: first.logic.cases ? { ...first.logic, cases: first.logic.cases.map((one) => ({ ...one, then: 'N' })) } : first.logic })), ...entry.versions] }));
    for (const day of DAYS) assert.deepEqual(answersOn(day, closed), answersOn(day), `${status} on ${day}`);
  }
});

test('child care is the proposal in the wild: its answers are the same before the comments close, after, and years on', () => {
  const proposal = changeById('child-care-proposal');
  assert.equal(proposal.kind, 'proposed');
  assert.equal(whereItStands(proposal, TODAY), 'Proposed December 22, 2026, not in force');
  assert.equal(whereItStands(proposal, '2027-06-01'), 'Proposed December 22, 2026, not in force', 'time alone does not put a proposal in force');
  assert.equal(commentsLine(proposal, TODAY), 'Comments close February 22, 2027.');
  assert.equal(commentsLine(proposal, '2027-02-23'), 'Comments closed February 22, 2027.');
  // Written into the rule itself as a proposed version, it still opens and closes nothing.
  const [record] = held;
  const [now] = record.versions;
  const withProposal = [{ ...record, versions: [{ ...now, status: 'proposed', effective: { from: '2027-02-22' }, logic: { ...now.logic, cases: now.logic.cases.map((entry) => ({ ...entry, then: 'W' })) } }, now] }];
  for (const day of DAYS) assert.deepEqual(answersOn(day, withProposal), answersOn(TODAY, [record]), day);
});

test('the housing rule a court paused shows as paused, and the housing answers stay the ones from before it', () => {
  const paused = changeById('housing-rule-paused');
  assert.equal(whereItStands(paused, TODAY), 'Paused by a court December 11, 2026');
  assert.match(paused.line, /older rules still apply/);
  assert.equal(changeBesideAnswer(changesFor(changes, 'hud', 'lpr'), { group: 'now', words: 'Yes' }, TODAY).id, 'housing-rule-paused');
  assert.equal(answerOn('hud', 'lpr', TODAY), 'Y');
});

test('a change in force agrees with the answer it explains, from its own day', () => {
  const expected = { 'snap-closed': 'N', 'snap-no-wait': 'Y', 'medicaid-closed': 'S', 'medicare-closed': 'N', 'medicare-buy-in': 'Y', 'marketplace-credit-ends': 'N', 'marketplace-daca': 'N', 'refunds-closed': 'N' };
  const inForce = changes.filter((change) => change.kind === 'in-force');
  assert.deepEqual(inForce.map((change) => change.id).sort(), Object.keys(expected).sort());
  for (const change of inForce) {
    const from = change.date > TODAY ? change.date : TODAY;
    for (const status of change.statuses) {
      assert.equal(answerOn(change.program, status, from), expected[change.id], `${change.id} ${status}`);
      if (change.date <= TODAY) continue;
      // A change still to come is the next one in the dated rules, on the same day.
      assert.deepEqual(nextAnswerOn(change.program, status, TODAY), { date: change.date, answer: expected[change.id] }, `${change.id} ${status}`);
      assert.match(whereItStands(change, TODAY), /^Starts /);
      assert.match(whereItStands(change, change.date), /^In force since /);
    }
  }
  // And every change the dated federal rules hold has a line that explains it.
  for (const program of crosswalk.programs) for (const status of statusIds) {
    const next = nextAnswerOn(program.id, status, TODAY);
    if (next) assert.ok(changesFor(changes, program.id, status).some((change) => change.date === next.date), `${program.id} ${status} changes ${next.date} with no line`);
  }
});

test('a change in force reads right before and after its day, so its words never count down to it', () => {
  for (const change of changes.filter(({ kind }) => kind === 'in-force')) {
    assert.doesNotMatch(`${change.line} ${change.detail}`, /\b(until then|will start|starts soon)\b/i, change.id);
  }
});

test('every change names real programs and statuses, says where it stands, links sources and gives no answer', () => {
  assert.equal(asOf, crosswalk.asOf);
  assert.equal(new Set(changes.map((change) => change.id)).size, changes.length);
  for (const change of changes) {
    assert.ok(crosswalk.programs.some((program) => program.id === change.program), change.id);
    if (change.statuses !== 'all') change.statuses.forEach((status) => assert.ok(statusIds.includes(status), `${change.id} ${status}`));
    assert.ok(CHANGE_KINDS.includes(change.kind), change.id);
    assert.ok(change.kind === 'in-force' || change.date <= asOf, `${change.id} has already happened`);
    assert.equal(change.kind === 'proposed', 'commentsClose' in change, `${change.id}: only a proposal takes comments`);
    assert.equal('answer' in change, false, change.id);
    assert.ok(change.line.length <= 150, `${change.id} is one short line`);
    assert.doesNotMatch(`${change.line}${change.detail}`, /[^\x20-\x7e]/u, change.id);
    assert.ok(change.sources.length > 0, change.id);
    for (const source of change.sources) {
      assert.match(new URL(source.url).hostname, /(\.gov|courtlistener\.com)$/, `${change.id} ${source.label}`);
      assert.match(source.checkedOn, /^\d{4}-\d{2}-\d{2}$/, source.label);
    }
  }
});

test('beside an answer: one change, not the ones kept under Why, not a day the words already give, and only a change in force beside a no', () => {
  const beside = (program, status, answered) => changeBesideAnswer(changesFor(changes, program, status), answered, TODAY)?.id;
  assert.equal(beside('snap', 'ref', { group: 'no', words: 'No' }), 'snap-closed');
  assert.equal(beside('snap', 'lpr', { group: 'after-the-wait', words: 'After the five-year wait' }), undefined);
  assert.equal(beside('ptc', 'ref', { group: 'now', words: 'Yes for 2026, ends in 2027' }), undefined);
  assert.equal(beside('ccdf', 'lpr', { group: 'now', words: 'Yes' }), 'child-care-proposal');
  assert.equal(beside('ccdf', 'none', { group: 'no', words: 'No' }), undefined);
  assert.equal(beside('hud', 'che', { group: 'now', words: 'Yes' }), 'housing-opinion-closed');
  assert.equal(beside('liheap', 'lpr', { group: 'now', words: 'Yes' }), undefined);
});

test('child care has an answer and a quoted source for all 23 statuses, held here only until a release has it', () => {
  assert.deepEqual(held.map((entry) => entry.id), ['immigration.ccdf.status-answer']);
  // When this fails, the pinned release has the rule: take it out of rules-held-here.json.
  held.forEach((entry) => assert.equal(released.some((record) => record.id === entry.id), false, entry.id));
  assert.deepEqual(withHeldRules([{ id: 'a', from: 'release' }], [{ id: 'a', from: 'here' }, { id: 'b', from: 'here' }]), [{ id: 'a', from: 'release' }, { id: 'b', from: 'here' }]);
  const answers = Object.fromEntries(statusIds.map((status) => [status, answerOn('ccdf', status, TODAY)]));
  assert.equal(Object.values(answers).filter(Boolean).length, 23);
  // 8 U.S.C. 1641 decides both, so child care and LIHEAP open to the same statuses.
  for (const status of statusIds) {
    assert.equal(answers[status], answerOn('liheap', status, TODAY), status);
    const { basis } = federalAnswerOn('ccdf', status, TODAY);
    assert.ok(basis.some((source) => source.label === '45 CFR 98.20(c)' && /only the citizenship and immigration status of the child/.test(source.quote)), status);
    assert.ok(basis.length >= 2 && basis.every((source) => source.quote), status);
  }
  assert.match(crosswalk.programs.find((program) => program.id === 'ccdf').goesBy, /child's status/);
});

test('every program says where to apply, and the jurisdictions with one application name it', () => {
  assert.deepEqual(Object.keys(apply.programs).sort(), crosswalk.programs.map((program) => program.id).sort());
  Object.entries(apply.programs).forEach(([id, link]) => assert.match(new URL(link.url).hostname, /\.gov$/, id));
  // A jurisdiction with no entry here keeps each program's own federal finder.
  const listed = readJson('jurisdiction-rules').jurisdictions.map((place) => place.id);
  Object.keys(apply.places).forEach((id) => assert.ok(listed.includes(id), id));
  ['ca', 'dc', 'nm', 'ny', 'nyc', 'pa', 'phl', 'tx', 'va'].forEach((id) => assert.ok(apply.places[id], id));
  Object.entries(apply.places).forEach(([id, place]) => {
    assert.match(new URL(place.url).hostname, /(\.gov|^benefitscal\.com|^www\.yourtexasbenefits\.com)$/, id);
    place.programs.forEach((program) => assert.ok(['snap', 'mcd', 'tanf'].includes(program), `${id} ${program}`));
  });
  // The green card warning is for people who may still ask for one, not for refugees, asylees, T, U or VAWA cases, whom the law exempts.
  ['ref', 'asy', 't', 'u', 'vawa'].forEach((status) => assert.equal(apply.publicCharge.statuses.includes(status), false, status));
  apply.publicCharge.statuses.forEach((status) => assert.ok(statusIds.includes(status), status));
});
