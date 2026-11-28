import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { createHandler, createLineSplitter, MAX_LINE_BYTES } from '../src/mcp/server.js';

const START = fileURLToPath(new URL('../src/mcp/start.js', import.meta.url));
const handler = createHandler({ clock: () => new Date(2026, 0, 15) }); // fixed clock: 2026-01-15, fiscal year 2026

let nextId = 1;
const request = (method, params) => handler.handleMessage({ jsonrpc: '2.0', id: nextId++, method, params });
// The SNAP calculation tools now require a jurisdiction. These tests are about other behaviour, so they ask for
// Maryland unless a test gives its own; tests/jurisdictionRequired.test.js covers the missing and refused cases.
const NEEDS_JURISDICTION = new Set(['snap_limits', 'snap_benefit', 'abawd_status']);
const withJurisdiction = (name, args) => (NEEDS_JURISDICTION.has(name) && args && typeof args === 'object' && !Array.isArray(args)
  && !Object.hasOwn(args, 'jurisdiction') ? { jurisdiction: 'MD', ...args } : args);
const call = (name, args) => request('tools/call', { name, arguments: withJurisdiction(name, args) }).result;

test('initialize returns the protocol version, tools capability and server info', () => {
  const { result } = request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  assert.equal(result.protocolVersion, '2025-06-18');
  assert.deepEqual(result.capabilities, { tools: {} });
  assert.equal(result.serverInfo.name, 'cited-rules');
});

test('notifications/initialized gets no reply', () => {
  assert.equal(handler.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.equal(handler.handleLine('{"jsonrpc":"2.0","method":"notifications/initialized"}'), null);
});

test('ping returns an empty result', () => {
  assert.deepEqual(request('ping').result, {});
});

test('tools/list names the six tools with input schemas', () => {
  const { tools } = request('tools/list').result;
  assert.deepEqual(tools.map((tool) => tool.name), ['snap_limits', 'snap_benefit', 'abawd_rules', 'abawd_status', 'medicaid_community_engagement_status', 'list_rule_sets']);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, 'object');
    assert.ok(tool.description.length > 20);
  }
});

test('snap_limits: size 1 on a fiscal year 2026 date matches the rule file', () => {
  const result = call('snap_limits', { householdSize: 1, date: '2026-01-15' });
  assert.equal(result.isError, false);
  const data = result.structuredContent;
  assert.equal(data.ruleSetId, 'snap-fy2026-48-states-dc');
  assert.equal(data.grossMonthlyIncomeLimit, 1696);
  assert.equal(data.netMonthlyIncomeLimit, 1305);
  assert.equal(data.maximumAllotment, 298);
  assert.equal(data.standardDeduction, 209);
  assert.ok(data.citations.some((c) => c.citation === '7 CFR 273.9(a)(1)'));
  assert.match(result.content[0].text, /\$1696/);
});

test('snap_limits: fiscal year 2027 date and size 9 use the right table and increments', () => {
  assert.equal(call('snap_limits', { householdSize: 1, date: '2026-10-01' }).structuredContent.grossMonthlyIncomeLimit, 1729);
  assert.equal(call('snap_limits', { householdSize: 1, date: '2026-10-01' }).structuredContent.maximumAllotment, 306);
  const nine = call('snap_limits', { householdSize: 9, date: '2026-01-15' }).structuredContent;
  assert.equal(nine.grossMonthlyIncomeLimit, 5867 + 596);
  assert.equal(nine.netMonthlyIncomeLimit, 4513 + 459);
  assert.equal(nine.maximumAllotment, 2007); // the calculation test gives a nine person household $2,007
  assert.equal(nine.standardDeduction, 299);
});

test('snap_limits: household sizes use the dated increments and cap', () => {
  const fy2026 = call('snap_limits', { householdSize: 18, date: '2026-09-30' }).structuredContent;
  const fy2027 = call('snap_limits', { householdSize: 18, date: '2026-10-01' }).structuredContent;
  const larger = call('snap_limits', { householdSize: 30, date: '2026-10-01' }).structuredContent;
  assert.equal(fy2026.maximumAllotment, 3777); // Pub. L. 119-21 sec. 10101 cap, effective 2025-10-01
  assert.equal(fy2027.maximumAllotment, 3887);
  assert.equal(larger.maximumAllotment, 3887);
  assert.ok(fy2027.citations.some((citation) => citation.item === 'maximumAllotment'
    && citation.citation.includes('Fiscal Year 2027')));
});

test('snap_limits: date defaults to today from the injected clock', () => {
  const result = call('snap_limits', { householdSize: 4 });
  assert.equal(result.structuredContent.date, '2026-01-15');
  assert.equal(result.structuredContent.maximumAllotment, 994);
  const later = createHandler({ clock: () => new Date(2026, 10, 9) });
  const reply = later.handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'snap_limits', arguments: { householdSize: 1, jurisdiction: 'MD' } } });
  assert.equal(reply.result.structuredContent.ruleSetId, 'snap-fy2027-48-states-dc');
});

test('snap_limits: a date outside every rule set is refused', () => {
  for (const date of ['2025-09-30', '2027-10-01']) {
    const result = call('snap_limits', { householdSize: 1, date });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /I cannot confirm that: no rule set covers this date/);
    assert.deepEqual(result.structuredContent.citations, []);
  }
});

test('snap_limits: bad household size and bad date are refused', () => {
  for (const householdSize of [0, -1, 2.5, '3', null, undefined]) {
    const result = call('snap_limits', { householdSize });
    assert.equal(result.isError, true, `size ${String(householdSize)}`);
    assert.match(result.content[0].text, /householdSize/);
  }
  for (const date of ['2026-02-30', '01/15/2026', '2026-1-5', 20260115]) {
    assert.equal(call('snap_limits', { householdSize: 1, date }).isError, true, String(date));
  }
  assert.equal(call('snap_limits', { householdSize: 1, path: '../../etc/passwd' }).isError, true);
});

test('snap_benefit: matches the calculation tests (one person, wages $1,200, first month)', () => {
  const result = call('snap_benefit', { householdSize: 1, earnedIncome: 1200, initialMonth: true, date: '2026-01-15' });
  assert.equal(result.isError, false);
  const data = result.structuredContent;
  assert.equal(data.benefit, 72);
  assert.equal(data.netIncome, 751);
  assert.equal(data.householdShare, 226);
  assert.equal(data.outcome, 'benefit');
  assert.equal(data.ruleSetId, 'snap-fy2026-48-states-dc');
  assert.ok(data.steps.length >= 6);
  for (const step of data.steps) assert.ok(step.cite, step.title);
  assert.ok(data.steps.some((step) => step.cite.includes('Fiscal Year 2026')));
  assert.ok(data.assumptions.some((a) => a.startsWith('shelterCosts')));
});

test('snap_benefit: evaluates income above the former fixed input ceiling against policy', () => {
  const result = call('snap_benefit', { householdSize: 1, earnedIncome: 1000001 });
  assert.equal(result.isError, false);
  assert.equal(result.structuredContent.outcome, 'not_eligible_gross');
});

test('snap_benefit: fiscal year 2027 and elderly or disabled cases match the calculation tests', () => {
  assert.equal(call('snap_benefit', { householdSize: 1, earnedIncome: 1200, initialMonth: true, date: '2026-11-03' }).structuredContent.benefit, 83);
  const elderly = call('snap_benefit', { householdSize: 1, hasElderlyOrDisabledMember: true, unearnedIncome: 1000, medicalExpenses: 135, shelterCosts: 800, initialMonth: true, date: '2026-01-15' });
  assert.equal(elderly.structuredContent.benefit, 226);
  assert.equal(elderly.structuredContent.netIncome, 237);
  const over = call('snap_benefit', { householdSize: 1, earnedIncome: 1950, initialMonth: true, date: '2026-01-15' });
  assert.equal(over.structuredContent.outcome, 'not_eligible_gross');
  assert.equal(over.structuredContent.benefit, 0);
});

test('snap_benefit: bad facts and uncovered dates are refused', () => {
  const bad = [
    { householdSize: 0 },
    { householdSize: 1, earnedIncome: -1 },
    { householdSize: 1, earnedIncome: 12.5 },
    { householdSize: 1, earnedIncome: '100' },
    { householdSize: 1, initialMonth: 'yes' },
    { householdSize: 1, bogus: 1 },
  ];
  for (const args of bad) assert.equal(call('snap_benefit', args).isError, true, JSON.stringify(args));
  const early = call('snap_benefit', { householdSize: 1, date: '2020-01-01' });
  assert.equal(early.isError, true);
  assert.match(early.content[0].text, /I cannot confirm that/);
});

test('abawd_rules: every exemption now carries a verified citation', () => {
  const result = call('abawd_rules', { topic: 'exemptions' });
  assert.equal(result.isError, false);
  const data = result.structuredContent;
  assert.equal(data.ruleSetId, 'abawd-pl119-21');
  assert.equal(data.exemptions.length, 10); // unemployment compensation, TANF work and 30 hours a week added 2026-11-27
  assert.ok(data.exemptions.every((entry) => entry.citation));
  assert.deepEqual(data.exemptions.filter((entry) => !entry.verified).map((entry) => entry.code), []);
  assert.match(result.content[0].text, /indian: .*1603\(28\).*citation verified/);
});

test('abawd_rules: dependent child, hours and removed exemptions', () => {
  const child = call('abawd_rules', { topic: 'dependent_child' }).structuredContent;
  assert.equal(child.dependentChild.underAge, 14);
  assert.equal(child.dependentChild.citation, '7 U.S.C. 2015(o)(3)(C), as amended by Pub. L. 119-21 sec. 10102(a)');
  const hours = call('abawd_rules', { topic: 'hours' });
  assert.equal(hours.structuredContent.hourActivities.length, 3);
  assert.equal(hours.structuredContent.figures.monthlyHoursRequired.value, 80);
  assert.match(hours.content[0].text, /Required hours: 80 a month \(7 CFR 273\.24\(a\)\(1\)\(i\)/);
  const removed = call('abawd_rules', { topic: 'removed_exemptions' }).structuredContent;
  assert.deepEqual(removed.removedExemptions.map((entry) => entry.code), ['homeless', 'veteran', 'former_foster_youth']);
  assert.ok(removed.removedExemptions.every((entry) => entry.verified && /sec\. 10102/.test(entry.removedBy)));
});

test('abawd_rules: the age band is answered with its open conflict, and unknown topics are refused', () => {
  const result = call('abawd_rules', { topic: 'age' });
  assert.equal(result.isError, false);
  assert.equal(result.structuredContent.figures.ageRange.verified, false);
  assert.match(result.content[0].text, /18 through 64 \(7 U\.S\.C\. 2015\(o\)\(3\)\(A\); FNS memo 2025-10-03, citation not yet verified\)/);
  assert.match(result.content[0].text, /over 65/);
  assert.equal(call('abawd_rules', { topic: 'nonsense' }).isError, true);
});

test('list_rule_sets returns ids, dates and sources', () => {
  const data = call('list_rule_sets', {}).structuredContent;
  assert.deepEqual(data.ruleSets.map((r) => r.id), ['snap-fy2026-48-states-dc', 'snap-fy2027-48-states-dc', 'abawd-pl119-21', 'medicaid-community-engagement-pl119-21']);
  assert.deepEqual(data.ruleSets[0].effective, { from: '2025-10-01', to: '2026-09-30' });
  assert.ok(data.ruleSets.every((r) => r.sources.length > 0));
});

test('medicaid_community_engagement_status: $650 of income meets a Nebraska month with 60 hours', () => {
  const result = call('medicaid_community_engagement_status', {
    jurisdiction: 'NE', checkType: 'applicant', applicationMonth: '2026-08', age: 30, seasonalWorker: false,
    months: [{ month: '2026-07', workHours: 60, communityServiceHours: 0, workProgramHours: 0, educationHours: 0, halfTimeEducation: false, monthlyIncomeCents: 65000 }],
  });
  assert.equal(result.isError, false);
  assert.equal(result.structuredContent.status, 'met');
  assert.match(result.content[0].text, /435\.552\(a\)\(6\)/);
  assert.match(result.content[0].text, /2026-05-01/);
});

test('medicaid_community_engagement_status: missing facts give unknown and bad input is refused', () => {
  const unknown = call('medicaid_community_engagement_status', { jurisdiction: 'MD', checkType: 'applicant', applicationMonth: '2027-02', months: [{ month: '2027-01', workHours: 20 }] });
  assert.equal(unknown.structuredContent.status, 'unknown');
  assert.equal(call('medicaid_community_engagement_status', { jurisdiction: 'MD', checkType: 'applicant' }).isError, true);
  assert.equal(call('medicaid_community_engagement_status', { jurisdiction: 'MD', checkType: 'applicant', applicationMonth: '2027-02', bogus: 1 }).isError, true);
});

test('every tool result carries citations and ruleSetId, including refusals', () => {
  const calls = [
    ['snap_limits', { householdSize: 2, date: '2026-01-15' }],
    ['snap_limits', { householdSize: 2, date: '1999-01-01' }],
    ['snap_limits', { householdSize: 99 }],
    ['snap_benefit', { householdSize: 3, earnedIncome: 2000, date: '2026-01-15' }],
    ['snap_benefit', { householdSize: 0 }],
    ['abawd_rules', {}],
    ['abawd_rules', { topic: 'age' }],
    ['list_rule_sets', {}],
  ];
  for (const [name, args] of calls) {
    const { structuredContent, content, isError } = call(name, args);
    assert.ok(Array.isArray(structuredContent.citations), `${name} citations`);
    assert.ok('ruleSetId' in structuredContent, `${name} ruleSetId`);
    assert.equal(content[0].type, 'text');
    if (!isError) assert.ok(structuredContent.citations.length > 0, `${name} has at least one citation`);
  }
});

test('unknown tool is a JSON-RPC error', () => {
  const reply = request('tools/call', { name: 'delete_everything', arguments: {} });
  assert.equal(reply.error.code, -32602);
  assert.match(reply.error.message, /Unknown tool/);
  assert.equal(request('tools/call', {}).error.code, -32602);
});

test('unknown method is a JSON-RPC error, and an unknown notification is silent', () => {
  const reply = request('resources/list');
  assert.equal(reply.error.code, -32601);
  assert.equal(handler.handleMessage({ jsonrpc: '2.0', method: 'resources/list' }), null);
});

test('malformed JSON, batches and non-objects get JSON-RPC errors', () => {
  assert.equal(JSON.parse(handler.handleLine('{not json')).error.code, -32700);
  assert.equal(JSON.parse(handler.handleLine('[{"jsonrpc":"2.0","id":1,"method":"ping"}]')).error.code, -32600);
  assert.equal(JSON.parse(handler.handleLine('42')).error.code, -32600);
  assert.equal(JSON.parse(handler.handleLine('{"jsonrpc":"2.0","id":1}')).error.code, -32600);
  assert.equal(JSON.parse(handler.handleLine('{"jsonrpc":"1.0","id":1,"method":"ping"}')).error.code, -32600);
  assert.equal(JSON.parse(handler.handleLine('{"jsonrpc":"2.0","id":{},"method":"ping"}')).error.code, -32600);
  assert.equal(handler.handleLine('   '), null);
});

test('a line over 64 KiB is refused, and the splitter recovers on the next line', () => {
  const big = `{"jsonrpc":"2.0","id":1,"method":"ping","params":{"x":"${'a'.repeat(MAX_LINE_BYTES)}"}}`;
  assert.equal(JSON.parse(handler.handleLine(big)).error.code, -32600);
  const lines = [];
  let tooLong = 0;
  const splitter = createLineSplitter({ onLine: (line) => lines.push(line), onTooLong: () => (tooLong += 1) });
  splitter.push(Buffer.from('a'.repeat(MAX_LINE_BYTES + 10)));
  splitter.push(Buffer.from('b'.repeat(500)));
  splitter.push(Buffer.from('\nok\n'));
  splitter.push(Buffer.from('tail'));
  splitter.end();
  assert.equal(tooLong, 1);
  assert.deepEqual(lines, ['ok', 'tail']);
});

// Child process: the real stdio entry point.
function runSession(inputLines, { close = true } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [START], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', () => resolve({ stdout, stderr, replies: stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line)) }));
    child.stdin.write(inputLines.join('\n') + '\n');
    if (close) child.stdin.end();
  });
}

test('stdio process: initialize, tools/list and tools/call over newline-delimited JSON', async () => {
  const { replies, stdout, stderr } = await runSession([
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } }),
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'snap_limits', arguments: { householdSize: 1, date: '2026-01-15', jurisdiction: 'MD' } } }),
    '{broken',
    JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'nope' }),
    JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'ping' }),
  ]);
  assert.equal(replies.length, 6); // the notification gets no reply
  assert.equal(replies[0].id, 1);
  assert.equal(replies[0].result.protocolVersion, '2025-06-18');
  assert.equal(replies[1].result.tools.length, 6);
  assert.equal(replies[2].result.structuredContent.maximumAllotment, 298);
  assert.equal(replies[3].error.code, -32700);
  assert.equal(replies[4].error.code, -32601);
  assert.deepEqual(replies[5].result, {});
  assert.ok(stdout.split('\n').filter(Boolean).every((line) => line.startsWith('{')), 'stdout holds only JSON');
  assert.match(stderr, /ready/);
});

test('stdio process: an oversize line gets an error and the session continues', async () => {
  const huge = 'x'.repeat(MAX_LINE_BYTES + 1000);
  const { replies } = await runSession([huge, JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'ping' })]);
  assert.equal(replies[0].error.code, -32600);
  assert.equal(replies[1].id, 9);
});

test('abawd_status: meets, falls short, exempt, and ignores a removed exemption', () => {
  const result = call('abawd_status', {
    age: 30,
    months: [
      { month: '2026-03', hours: 80 },
      { month: '2026-01', hours: 20 },
      { month: '2026-02', hours: 0, exemptions: ['pregnant'] },
      { month: '2026-04', hours: 10, exemptions: ['veteran'] },
    ],
  });
  assert.equal(result.isError, false);
  const data = result.structuredContent;
  assert.deepEqual(data.months.map((m) => [m.month, m.status]), [['2026-01', 'short'], ['2026-02', 'exempt'], ['2026-03', 'met'], ['2026-04', 'short']]);
  assert.equal(data.shortMonths, 2);
  assert.equal(data.months[3].ignoredRemoved[0].code, 'veteran');
  assert.ok(data.citations.some((c) => c.item === 'monthlyHoursRequired' && c.citation.includes('273.24')));
  assert.ok(data.citations.some((c) => c.item === 'exemptions.pregnant'));
});

test('abawd_status: age outside the band means not subject, and age 65 raises the open question', () => {
  const young = call('abawd_status', { age: 17, months: [{ month: '2026-01', hours: 0 }] }).structuredContent;
  assert.equal(young.months[0].status, 'not_subject');
  assert.equal(young.citations[0].verified, false);
  const sixtyFive = call('abawd_status', { age: 65, months: [{ month: '2026-01' }] }).structuredContent;
  assert.equal(sixtyFive.months[0].status, 'not_subject');
  assert.ok(sixtyFive.notes.some((note) => note.includes('open question')));
});

test('abawd_status: refuses bad input without guessing', () => {
  for (const args of [{}, { months: [] }, { months: [{ month: '2026-13' }] }, { months: [{ month: '2026-01' }, { month: '2026-01' }] }, { months: [{ month: '2026-01', exemptions: ['astronaut'] }] }, { months: [{ month: '2026-01', hours: 1.5 }] }, { months: [{ month: '2026-01' }], extra: 1 }]) {
    const result = call('abawd_status', args);
    assert.equal(result.isError, true, JSON.stringify(args));
    assert.match(result.content[0].text, /Invalid input/);
  }
});

test('abawd_status: months more than 36 months apart are refused, so short months are never counted across periods', () => {
  const result = call('abawd_status', { age: 40, months: [{ month: '2020-01' }, { month: '2023-02' }, { month: '2026-11' }] });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /36-month period/);
  const fixed = call('abawd_status', { age: 40, periodStart: '2024-01', months: [{ month: '2027-01' }] });
  assert.equal(fixed.isError, true, 'a fixed clock period runs 2024-01 to 2026-12');
  assert.match(fixed.content[0].text, /2024-01 to 2026-12/);
});

test('abawd_status: the 2025 law applies only from 2025-07-04; earlier months use the Fiscal Responsibility Act rules', () => {
  const data = call('abawd_status', {
    age: 40,
    months: [
      { month: '2024-03', exemptions: ['veteran'] },
      { month: '2025-08', exemptions: ['veteran'] },
    ],
  }).structuredContent;
  assert.deepEqual(data.months.map((m) => [m.month, m.status, m.ruleSetId]), [
    ['2024-03', 'exempt', 'abawd-pl118-5'],
    ['2025-08', 'short', 'abawd-pl119-21'],
  ]);
  assert.equal(data.months[1].ignoredRemoved[0].code, 'veteran');
});

test('abawd_status: the age band follows each month (52 until 2024-09, 54 until 2025-07-03, 64 after)', () => {
  const data = call('abawd_status', { age: 53, months: [{ month: '2024-09' }, { month: '2024-10' }, { month: '2025-08' }] }).structuredContent;
  assert.deepEqual(data.months.map((m) => m.status), ['not_subject', 'short', 'short']);
  const sixty = call('abawd_status', { age: 60, months: [{ month: '2024-03' }, { month: '2025-08' }] }).structuredContent;
  assert.deepEqual(sixty.months.map((m) => m.status), ['not_subject', 'short']);
});

test('abawd_status: a birth month gives the age month by month', () => {
  const data = call('abawd_status', { birthMonth: '1961-03', months: [{ month: '2026-02' }, { month: '2026-03' }] }).structuredContent;
  assert.deepEqual(data.months.map((m) => [m.status, m.age]), [['short', 64], ['not_subject', 65]]);
  assert.equal(call('abawd_status', { age: 40, birthMonth: '1961-03', months: [{ month: '2026-02' }] }).isError, true);
});

test('abawd_status: a month before 2023-09-01 has no rule file and is unknown', () => {
  const data = call('abawd_status', { age: 40, months: [{ month: '2023-08', hours: 0 }, { month: '2023-09', hours: 0 }] }).structuredContent;
  assert.deepEqual(data.months.map((m) => m.status), ['unknown', 'short']);
  assert.equal(data.unknownMonths, 1);
});

test('abawd_status: unemployment compensation, TANF work, 30 hours a week and workfare count', () => {
  const data = call('abawd_status', {
    age: 40,
    months: [
      { month: '2026-01', exemptions: ['unemployment_compensation'] },
      { month: '2026-02', exemptions: ['tanf_work_compliance'] },
      { month: '2026-03', exemptions: ['employed_30_hours'] },
      { month: '2026-04', hours: 0, workfareCompliant: true },
    ],
  }).structuredContent;
  assert.deepEqual(data.months.map((m) => m.status), ['exempt', 'exempt', 'exempt', 'met']);
  assert.ok(data.citations.some((c) => c.citation.includes('273.24(a)(1)(iv)')));
  assert.equal(data.shortMonths, 0);
});

test('abawd_status: an exemption that is not in force that month is ignored with a note, not an error', () => {
  const data = call('abawd_status', { age: 40, months: [{ month: '2024-05', exemptions: ['indian'] }] }).structuredContent;
  assert.equal(data.months[0].status, 'short');
  assert.equal(data.months[0].notInForce[0], 'indian');
});

test('abawd_status refuses a birth month after a listed month', () => {
  const result = call('abawd_status', { birthMonth: '2026-06', months: [{ month: '2026-01' }] });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /birthMonth 2026-06 is after the listed month 2026-01/);
});
