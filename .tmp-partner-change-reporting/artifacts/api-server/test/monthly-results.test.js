// Monthly results: agency data first, partner records after, the result words, and the case record export.
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {DEMO_PARTNERS} from '../src/partner-reporting/store.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {monthResult} from '../src/partner-reporting/monthly-results.js';
import {validateActivity} from '../src/partner-reporting/rules.js';
import {signerFor, partnerCall, grantConsent} from './partner-request.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

setBreachRangeLookup(async () => '');
const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'https://reports.example.gov',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
let q;
let owner;
const call = (method, path, body = null, headers = owner) =>
  handle(
    {
      method,
      path,
      body,
      rawBody: '',
      headers,
      ip: '10.20.0.1',
      agencyKey: env.AGENCY_KEY,
    },
    q,
    env,
  );

const agencyRow = o => ({
  id: 1,
  program: null,
  hours: null,
  monthly_income: null,
  exemption_code: null,
  source: 'State wage records',
  ...o,
});
const partnerRow = o => ({
  id: 1,
  kind: 'activity',
  status: 'approved',
  partner_name: 'Eastside Workforce Center',
  ...o,
});
const hoursBody = (month, hours, program) => ({
  ...(program ? {program} : {}),
  activityStartDate: `${month}-01`,
  activityEndDate: `${month}-28`,
  hoursCertified: hours,
});

test("SNAP: the agency's own hours decide first, and partner records are not needed", () => {
  const r = monthResult('snap', '2026-10', {
    agency: [agencyRow({month: '2026-10', kind: 'hours', hours: 80})],
    partner: [partnerRow({hours: 20, body: hoursBody('2026-10', 20)})],
  });
  assert.equal(r.status, 'met');
  assert.equal(r.decidedBy, 'agency hours');
  assert.deepEqual(
    r.sourcesChecked.map(s => s.source),
    ['Agency records', 'Approved partner records'],
  );
});

test('SNAP: agency and approved partner hours add up; pending reports do not count', () => {
  const r = monthResult('snap', '2026-10', {
    agency: [agencyRow({month: '2026-10', kind: 'hours', hours: 30})],
    partner: [
      partnerRow({id: 2, hours: 50, body: hoursBody('2026-10', 50)}),
      partnerRow({
        id: 3,
        status: 'pending',
        hours: 40,
        body: hoursBody('2026-10', 40),
      }),
    ],
  });
  assert.equal(r.status, 'met');
  assert.deepEqual(r.hours, {agency: 30, partners: 50, total: 80});
  assert.equal(r.pendingPartnerRecords, 1);
});

test('SNAP: job search counts only while under half the requirement (7 CFR 273.24(a)(3)(iii))', () => {
  const jss = hours =>
    partnerRow({
      hours,
      body: {...hoursBody('2026-10', hours), activityTypeCode: 'JSS'},
    });
  const wex = partnerRow({
    id: 9,
    hours: 45,
    body: {...hoursBody('2026-10', 45), activityTypeCode: 'WEX'},
  });
  assert.equal(
    monthResult('snap', '2026-10', {agency: [], partner: [jss(80)]}).status,
    'short',
  );
  const half = monthResult('snap', '2026-10', {
    agency: [],
    partner: [jss(40), wex],
  });
  assert.equal(half.status, 'short');
  assert.deepEqual(half.jobSearchNotCounted, {
    hours: 40,
    citation: '7 CFR 273.24(a)(3)(iii)',
  });
  assert.equal(
    monthResult('snap', '2026-10', {agency: [], partner: [jss(35), wex]})
      .status,
    'met',
  );
});

test('a pending exemption is counted in every month it covers', () => {
  const pendingExemption = partnerRow({
    kind: 'exemption',
    status: 'pending',
    hours: 0,
    body: {
      exemptionBasis: 'pregnant',
      appliesFrom: '2026-08-01',
      appliesThrough: null,
    },
  });
  assert.equal(
    monthResult('snap', '2026-10', {agency: [], partner: [pendingExemption]})
      .pendingPartnerRecords,
    1,
  );
});

test('SNAP: nothing found is short, and the reason says the agency checked its own data first', () => {
  const r = monthResult('snap', '2026-10', {agency: [], partner: []});
  assert.equal(r.status, 'short');
  assert.match(r.reason, /7 CFR 273\.24\(l\)/);
});

test('SNAP: an exception is exempt; a removed one is never used', () => {
  assert.equal(
    monthResult('snap', '2026-10', {
      agency: [
        agencyRow({
          month: '2026-10',
          kind: 'exemption',
          exemption_code: 'pregnant',
        }),
      ],
      partner: [],
    }).status,
    'exempt',
  );
  assert.equal(
    monthResult('snap', '2026-10', {
      agency: [
        agencyRow({
          month: '2026-10',
          kind: 'exemption',
          exemption_code: 'homeless',
        }),
      ],
      partner: [],
    }).status,
    'short',
  );
});

test('Medicaid: months before 2027 are unknown; income at 80 times the federal minimum wage meets it', () => {
  assert.equal(
    monthResult('medicaid', '2026-12', {agency: [], partner: []}).status,
    'unknown',
  );
  const income = amount => ({
    agency: [
      agencyRow({
        month: '2027-03',
        program: 'medicaid',
        kind: 'income',
        monthly_income: amount,
      }),
    ],
    partner: [],
  });
  assert.equal(monthResult('medicaid', '2027-03', income(580)).status, 'met');
  assert.equal(
    monthResult('medicaid', '2027-03', income(579.99)).status,
    'short',
  );
});

test('Medicaid: a partner exclusion is excluded, half-time school is met, and it holds only within its dates', () => {
  const exemption = (basis, from, through) =>
    partnerRow({
      kind: 'exemption',
      hours: 0,
      body: {
        program: 'medicaid',
        exemptionBasis: basis,
        appliesFrom: from,
        appliesThrough: through,
      },
    });
  assert.equal(
    monthResult('medicaid', '2027-03', {
      agency: [],
      partner: [exemption('indian', '2027-01-01', null)],
    }).status,
    'excluded',
  );
  assert.equal(
    monthResult('medicaid', '2027-03', {
      agency: [],
      partner: [exemption('half_time_education', '2027-02-01', '2027-05-31')],
    }).status,
    'met',
  );
  assert.equal(
    monthResult('medicaid', '2027-06', {
      agency: [],
      partner: [exemption('half_time_education', '2027-02-01', '2027-05-31')],
    }).status,
    'short',
  );
  assert.equal(
    monthResult('snap', '2027-03', {
      agency: [],
      partner: [exemption('indian', '2027-01-01', null)],
    }).status,
    'short',
    'a Medicaid record never decides SNAP',
  );
});

test('a report covers one month, and Medicaid community service needs a contact who can confirm the hours', () => {
  const base = {
    clientCaseId: 'C-1',
    certifyingOfficialName: 'A',
    certifyingOfficialTitle: 'B',
    hoursCertified: 10,
  };
  assert.ok(
    validateActivity({
      ...base,
      activityTypeCode: 'WEX',
      activityStartDate: '2026-10-25',
      activityEndDate: '2026-11-05',
    }).some(p => p.includes('same month')),
  );
  const cs = {
    ...base,
    program: 'medicaid',
    activityTypeCode: 'community_service',
    activityStartDate: '2027-03-01',
    activityEndDate: '2027-03-31',
  };
  assert.ok(validateActivity(cs).some(p => p.includes('confirmingContact')));
  assert.deepEqual(
    validateActivity({...cs, confirmingContact: 'J. Ortiz, 555-0100'}),
    [],
  );
});

before(async () => {
  const pg = new PGlite();
  const rawQ = async (text, params = []) => (await pg.query(text, params)).rows;
  rawQ.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
  await grantConsent(q, 'C-9100');
  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    displayName: 'Agency Owner',
    password: 'river lantern copper meadow',
  });
  owner = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'owner',
      password: 'river lantern copper meadow',
    })
  ).headers;
});

test('agency records are added with checks, then the month result and the case record show every source', async () => {
  const month = new Date().toISOString().slice(0, 7);
  assert.equal(
    (
      await call('POST', '/v1/staff/cases/C-9100/agency-records', {
        month,
        kind: 'hours',
        hours: 30,
        source: '',
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await call('POST', '/v1/staff/cases/C-9100/agency-records', {
        month,
        kind: 'income',
        program: 'snap',
        monthlyIncome: 900,
        source: 'Wages',
      })
    ).status,
    422,
  );
  const added = await call('POST', '/v1/staff/cases/C-9100/agency-records', {
    month,
    kind: 'hours',
    hours: 30,
    source: 'State wage records (SWICA)',
  });
  assert.equal(added.status, 201);

  const eastside = signerFor(
    DEMO_PARTNERS.find(p => p.name.startsWith('Eastside')).privateKey,
  );
  const sent = await partnerCall(
    q,
    env,
    eastside,
    'POST',
    '/v1/activity-certifications',
    {
      clientCaseId: 'C-9100',
      activityTypeCode: 'WEX',
      hoursCertified: 50,
      activityStartDate: `${month}-01`,
      activityEndDate: `${month}-02`,
      certifyingOfficialName: 'A',
      certifyingOfficialTitle: 'B',
    },
  );
  assert.equal(sent.status, 201);
  let snap = (await call('GET', '/v1/staff/cases/C-9100/months')).body.months
    .find(m => m.month === month)
    .results.find(r => r.program === 'snap');
  assert.equal(snap.status, 'short', 'a pending report does not count');
  assert.equal(snap.pendingPartnerRecords, 1);
  assert.equal(
    (
      await call('POST', `/v1/staff/submissions/${sent.body.id}/decision`, {
        decision: 'approve',
      })
    ).status,
    200,
  );
  snap = (await call('GET', '/v1/staff/cases/C-9100/months')).body.months
    .find(m => m.month === month)
    .results.find(r => r.program === 'snap');
  assert.equal(snap.status, 'met');
  assert.deepEqual(
    snap.sourcesChecked.map(s => s.ids),
    [[added.body.id], [sent.body.id]],
  );

  const record = await call(
    'GET',
    `/v1/staff/cases/C-9100/months/${month}/record`,
  );
  assert.equal(record.status, 200);
  assert.equal(record.body.partnerRecords[0].id, sent.body.id);
  assert.ok(
    record.body.partnerRecords[0].signature &&
      record.body.partnerRecords[0].keyFingerprint === eastside.keyid,
  );
  assert.ok(record.body.consents.length > 0);
  assert.ok(record.body.auditEntries.some(e => e.action === 'REPORT_APPROVED'));
  assert.ok(
    (await q("select 1 from audit_log where action = 'CASE_RECORD_EXPORTED'"))
      .length,
  );
  assert.equal(
    (await call('GET', '/v1/staff/cases/C-9100/months/2027-13/record')).status,
    422,
  );
});

test('staff see only their programs in results, records and agency records', async () => {
  const made = await call('POST', '/v1/staff/users', {
    username: 'snap.only',
    displayName: 'SNAP Reviewer',
    role: 'caseworker',
    programs: ['snap'],
  });
  const first = await call(
    'POST',
    '/v1/staff/sign-in',
    {username: 'snap.only', password: made.body.temporaryPassword},
    {},
  );
  const cookie = {cookie: first.headers['Set-Cookie'].split(';')[0]};
  await call(
    'POST',
    '/v1/staff/password',
    {
      currentPassword: made.body.temporaryPassword,
      newPassword: 'quiet orchard ladder stone',
    },
    cookie,
  );
  await call('POST', '/v1/staff/cases/C-9101/agency-records', {
    month: '2027-03',
    program: 'medicaid',
    kind: 'income',
    monthlyIncome: 900,
    source: 'Wages',
  });
  const months = (
    await call('GET', '/v1/staff/cases/C-9101/months', null, cookie)
  ).body;
  assert.deepEqual(months.programs, ['snap']);
  assert.ok(
    months.months.every(m => m.results.every(r => r.program === 'snap')),
  );
  assert.equal(
    (await call('GET', '/v1/staff/cases/C-9101/agency-records', null, cookie))
      .body.records.length,
    0,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/cases/C-9101/agency-records',
        {
          month: '2027-03',
          program: 'medicaid',
          kind: 'income',
          monthlyIncome: 900,
          source: 'Wages',
        },
        cookie,
      )
    ).status,
    403,
  );
  // A record with no program counts for both, so a SNAP-only worker cannot add one.
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/cases/C-9101/agency-records',
        {
          month: '2027-03',
          kind: 'exemption',
          exemptionCode: 'indian',
          source: 'Tribal enrollment',
        },
        cookie,
      )
    ).status,
    403,
  );
  // A month that holds only a Medicaid record is not shown to a SNAP-only worker.
  const lastMonth = new Date(
    Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1),
  )
    .toISOString()
    .slice(0, 7);
  await call('POST', '/v1/staff/cases/C-9102/agency-records', {
    month: lastMonth,
    program: 'medicaid',
    kind: 'income',
    monthlyIncome: 900,
    source: 'Wages',
  });
  assert.ok(
    !(
      await call('GET', '/v1/staff/cases/C-9102/months', null, cookie)
    ).body.months.some(m => m.month === lastMonth),
  );
  assert.ok(
    (await call('GET', '/v1/staff/cases/C-9102/months')).body.months.some(
      m => m.month === lastMonth,
    ),
    'the owner, who reviews both, sees it',
  );
  // The case record holds the audit entries of the agency records it lists.
  const record = await call(
    'GET',
    `/v1/staff/cases/C-9102/months/${lastMonth}/record`,
  );
  assert.ok(
    record.body.auditEntries.some(e => e.action === 'AGENCY_RECORD_ADDED'),
  );
});
