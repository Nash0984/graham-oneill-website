// Live Z3 public (no-sign-in) multi-benefit & individual-program screening,
// direct application submission, case profile handoff, PII redaction, and
// staff program-scope isolation.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {closeZ3Pool} from '../src/eligibility/z3-engine.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

let pg;
let rawQ;
let q;
const env = {
  OWNER_SETUP_CODE: crypto.randomBytes(24).toString('hex'),
  PUBLIC_ORIGIN: 'https://portal.test',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
let adminCookie;
let snapOnlyCookie;

async function call(method, path, body, cookie) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  return handle(
    {method, path, body, headers, ip: '127.0.0.1', agencyKey: env.AGENCY_KEY},
    q,
    env,
  );
}

before(async () => {
  pg = new PGlite();
  rawQ = async (text, params = []) => (await pg.query(text, params)).rows;
  rawQ.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'director',
    displayName: 'Program Director',
    password: 'correct horse battery staple app',
  });
  adminCookie = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'director',
      password: 'correct horse battery staple app',
    })
  ).cookie;

  const cw = await call(
    'POST',
    '/v1/staff/users',
    {
      username: 'snapworker',
      displayName: 'SNAP Worker',
      role: 'caseworker',
      programs: ['snap'],
    },
    adminCookie,
  );
  assert.equal(cw.status, 201);
  const signIn = await call('POST', '/v1/staff/sign-in', {
    username: 'snapworker',
    password: cw.body.temporaryPassword,
  });
  assert.equal(signIn.status, 200);
  const tempCookie = signIn.headers['Set-Cookie'].split(';')[0];
  const changePw = await call(
    'POST',
    '/v1/staff/password',
    {
      currentPassword: cw.body.temporaryPassword,
      newPassword: 'amber forest river lantern quiet',
    },
    tempCookie,
  );
  assert.equal(changePw.status, 200);
  snapOnlyCookie = tempCookie;
});

after(async () => {
  if (pg) await pg.close();
  await closeZ3Pool();
});

async function publishBenefitPackage(definition) {
  const draft = await call(
    'POST',
    '/v1/staff/vita/rule-packages',
    {definition},
    adminCookie,
  );
  assert.equal(draft.status, 201);
  const pkgId = draft.body.package.id;
  const src = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/sources`,
    {
      sourceUrl:
        'https://www.ecfr.gov/current/title-7/subtitle-B/chapter-II/subchapter-C/part-273',
      issuer: 'Federal Register / eCFR',
      title: `${definition.programCode} verified eligibility rule`,
      citation: `${definition.programCode} primary authority`,
      exactExcerpt: `Verified eligibility threshold for ${definition.programCode} in ${definition.jurisdictionCode}.`,
      effectiveFrom: definition.effectiveFrom,
      effectiveTo: definition.effectiveTo,
    },
    adminCookie,
  );
  assert.equal(src.status, 201);
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/rule-packages/${pkgId}/sources/${src.body.source.id}/review`,
        {
          status: 'verified',
          reason: 'Verified against primary statutory and regulatory text.',
        },
        adminCookie,
      )
    ).status,
    200,
  );
  const validated = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${pkgId}/validate`,
    {},
    adminCookie,
  );
  assert.equal(validated.status, 200);
  assert.equal(validated.body.validation.allPassed, true);
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/rule-packages/${pkgId}/approve`,
        {},
        adminCookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/rule-packages/${pkgId}/publish`,
        {},
        adminCookie,
      )
    ).status,
    200,
  );
}

test('public no-sign-in multi-benefit screening pauses unverified programs and runs live Z3 for published packages', async () => {
  // Without published rule packages, screening explicitly pauses unverified programs.
  const paused = await call('POST', '/v1/public/eligibility-screen', {
    profile: {
      jurisdictionCode: 'US-PA-PHL',
      householdSize: 2,
      applicantAge: 34,
      monthlyEarnedIncome: 1200,
      monthlyUnearnedIncome: 0,
      countableResources: 500,
      hasMinorChild: true,
      qualifyingChildren: 1,
      isPhiladelphiaResident: true,
      isOwnerOccupied: true,
    },
    programCodes: ['MEDICAID', 'SNAP', 'PHL_CITY_ID', 'PHL_HOMESTEAD'],
  });
  assert.equal(paused.status, 200);
  assert.equal(paused.body.evaluatedCount, 4);
  assert.equal(paused.body.eligibleCount, 0);
  for (const item of paused.body.results) {
    assert.equal(item.outcome, 'manual_review_required');
    assert.equal(item.z3Verified, false);
  }

  // Publish verified SNAP rule package -> SNAP evaluates live via Z3 while unverified programs remain paused.
  await publishBenefitPackage({
    name: 'SNAP US Baseline Test Package',
    packageKey: 'benefit.snap.us',
    family: 'benefit_eligibility',
    programCode: 'SNAP',
    jurisdictionCode: 'US',
    version: '2026.1',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    precedence: 10,
    facts: [
      {
        name: 'monthly_total_income',
        type: 'integer',
        unit: 'USD_DOLLARS',
        description: 'Monthly gross income',
      },
    ],
    outputs: [
      {
        name: 'eligible',
        type: 'boolean',
        unit: 'BOOLEAN',
        description: 'SNAP gross income eligibility',
      },
    ],
    expressions: {
      eligible: {
        op: 'lte',
        left: {op: 'fact', name: 'monthly_total_income'},
        right: {op: 'const', type: 'integer', unit: 'USD_DOLLARS', value: 2215},
      },
    },
    examples: [
      {
        name: 'Eligible household',
        facts: {monthly_total_income: 1200},
        expectedOutputs: {eligible: true},
      },
      {
        name: 'Over-income household',
        facts: {monthly_total_income: 3000},
        expectedOutputs: {eligible: false},
      },
    ],
  });

  const res = await call('POST', '/v1/public/eligibility-screen', {
    profile: {
      jurisdictionCode: 'US-PA-PHL',
      householdSize: 2,
      applicantAge: 34,
      monthlyEarnedIncome: 1200,
      monthlyUnearnedIncome: 0,
      countableResources: 500,
      hasMinorChild: true,
      qualifyingChildren: 1,
      isPhiladelphiaResident: true,
      isOwnerOccupied: true,
    },
    programCodes: ['MEDICAID', 'SNAP', 'PHL_CITY_ID', 'PHL_HOMESTEAD'],
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.evaluatedCount, 4);
  assert.equal(res.body.eligibleCount, 1);
  const snap = res.body.results.find(r => r.programCode === 'SNAP');
  assert.equal(snap.outcome, 'eligible');
  assert.equal(snap.z3Verified, true);
  assert.equal(snap.rulePackageVersion, 'benefit.snap.us@2026.1');
  for (const item of res.body.results.filter(r => r.programCode !== 'SNAP')) {
    assert.equal(item.outcome, 'manual_review_required');
    assert.equal(item.z3Verified, false);
  }
});

test('public direct application persists, syncs case profile for staff ex parte review, redacts PII in audit, and isolates staff program scope', async () => {
  // Unauthenticated access to staff applications list is refused
  const unauth = await call('GET', '/v1/staff/applications');
  assert.equal(unauth.status, 401);

  // Submit a Medicaid-only single-program public application
  const medicaidApp = await call('POST', '/v1/public/applications', {
    applicationKind: 'single_program',
    selectedPrograms: ['MEDICAID'],
    profile: {
      jurisdictionCode: 'US-PA',
      householdSize: 1,
      applicantAge: 29,
      monthlyEarnedIncome: 1100,
      monthlyUnearnedIncome: 0,
      countableResources: 200,
    },
    applicantName: 'Jordan Example',
    preferredContactMethod: 'email',
    contactValue: 'jordan@example.invalid',
    attestationAccepted: true,
    attestationSignedBy: 'Jordan Example',
  });
  assert.equal(medicaidApp.status, 201);
  assert.match(medicaidApp.body.application.id, /^BA-\d+$/);
  assert.match(medicaidApp.body.application.caseId, /^APP-\d{8}-[A-F0-9]{6}$/);

  // Submit a multi-benefit (SNAP + MEDICAID) public application
  const multiApp = await call('POST', '/v1/public/applications', {
    applicationKind: 'multi_benefit',
    selectedPrograms: ['SNAP', 'MEDICAID'],
    profile: {
      jurisdictionCode: 'US-PA-PHL',
      householdSize: 2,
      applicantAge: 34,
      monthlyEarnedIncome: 1200,
      monthlyUnearnedIncome: 0,
      countableResources: 500,
      hasMinorChild: true,
      qualifyingChildren: 1,
    },
    applicantName: 'Taylor Applicant',
    preferredContactMethod: 'phone',
    contactValue: '215-555-0199',
    attestationAccepted: true,
    attestationSignedBy: 'Taylor Applicant',
  });
  assert.equal(multiApp.status, 201);
  const multiCaseId = multiApp.body.application.caseId;

  // Admin sees both applications with all selected programs
  const adminList = await call(
    'GET',
    '/v1/staff/applications',
    null,
    adminCookie,
  );
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.applications.length, 2);

  // SNAP-only caseworker sees only the multi-benefit application, filtered to SNAP only
  const snapList = await call(
    'GET',
    '/v1/staff/applications',
    null,
    snapOnlyCookie,
  );
  assert.equal(snapList.status, 200);
  assert.equal(snapList.body.applications.length, 1);
  assert.equal(snapList.body.applications[0].caseId, multiCaseId);
  assert.deepEqual(snapList.body.applications[0].selectedPrograms, ['SNAP']);

  // Case eligibility profile was synced automatically — staff can run Z3 ex parte renewal with zero re-entry
  const exParte = await call(
    'POST',
    `/v1/staff/cases/${encodeURIComponent(multiCaseId)}/ex-parte-renewal`,
    {
      programCode: 'SNAP',
    },
    snapOnlyCookie,
  );
  assert.equal(exParte.status, 200);
  assert.equal(exParte.body.determination.outcome, 'eligible');
  assert.equal(exParte.body.determination.z3Proof.proofVerified, true);

  // Audit log must not contain applicant name or contact value
  const auditRows = await q(
    "select detail::text as detail from audit_log where action = 'PUBLIC_APPLICATION_SUBMITTED'",
  );
  assert.equal(auditRows.length, 2);
  for (const row of auditRows) {
    assert.ok(!row.detail.includes('Jordan Example'));
    assert.ok(!row.detail.includes('jordan@example.invalid'));
    assert.ok(!row.detail.includes('Taylor Applicant'));
    assert.ok(!row.detail.includes('215-555-0199'));
  }
});

test('white-label agency jurisdiction lock isolates catalog, screening, applications, and staff endpoints', async () => {
  const {agencyQuery: mdQuery} = await provisionTestAgency(rawQ, {
    agencyKey: 'maryland-dhs',
    displayName: 'Maryland DHS',
    hostname: 'md.example.test',
    jurisdictionCode: 'US-MD',
    seedDemo: false,
  });
  await provisionAgencyAdmin(rawQ, {
    agencyKey: 'maryland-dhs',
    username: 'mddirector',
    displayName: 'Maryland Director',
    password: 'correct horse battery staple md',
  });
  const mdAdmin = await signInAgencyAdmin(mdQuery, env, {
    agencyKey: 'maryland-dhs',
    username: 'mddirector',
    password: 'correct horse battery staple md',
  });
  const callMd = (method, path, body, cookie) => {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    return handle(
      {method, path, body, headers, ip: '127.0.0.1', agencyKey: 'maryland-dhs'},
      mdQuery,
      {...env, AGENCY_KEY: 'maryland-dhs'},
    );
  };

  // Catalog on a Maryland agency only exposes US-MD and excludes Philadelphia/California programs
  const catalog = await callMd('GET', '/v1/eligibility/programs');
  assert.equal(catalog.status, 200);
  assert.equal(catalog.body.instanceScope.locked, true);
  assert.equal(catalog.body.instanceScope.jurisdictionCode, 'US-MD');
  assert.equal(catalog.body.instanceScope.agencyName, 'Maryland DHS');
  assert.deepEqual(
    catalog.body.jurisdictions.map(j => j.code),
    ['US-MD'],
  );
  assert.ok(!catalog.body.programs.some(p => p.code === 'PHL_CITY_ID'));
  assert.ok(!catalog.body.programs.some(p => p.code === 'PHL_HOMESTEAD'));
  assert.ok(catalog.body.programs.some(p => p.code === 'MEDICAID'));

  // Screening for another jurisdiction (US-PA-PHL) on a Maryland agency is refused with 422
  const wrongJurisdiction = await callMd(
    'POST',
    '/v1/public/eligibility-screen',
    {
      profile: {
        jurisdictionCode: 'US-PA-PHL',
        householdSize: 1,
        applicantAge: 30,
        monthlyEarnedIncome: 1000,
        monthlyUnearnedIncome: 0,
        countableResources: 0,
      },
    },
  );
  assert.equal(wrongJurisdiction.status, 422);

  // Applying for a Philadelphia-only program on a Maryland agency is refused with 422
  const wrongProgram = await callMd('POST', '/v1/public/applications', {
    applicationKind: 'single_program',
    selectedPrograms: ['PHL_CITY_ID'],
    profile: {
      jurisdictionCode: 'US-MD',
      householdSize: 1,
      applicantAge: 30,
      monthlyEarnedIncome: 1000,
      monthlyUnearnedIncome: 0,
      countableResources: 0,
    },
    applicantName: 'Morgan Maryland',
    preferredContactMethod: 'email',
    contactValue: 'morgan@example.invalid',
    attestationAccepted: true,
    attestationSignedBy: 'Morgan Maryland',
  });
  assert.equal(wrongProgram.status, 422);

  // Agency admins and caseworkers cannot self-modify platform-managed agency scope
  const agencyScopeUpdate = await callMd(
    'PUT',
    '/v1/staff/instance-scope',
    {
      jurisdictionCode: null,
      agencyName: null,
    },
    mdAdmin.cookie,
  );
  assert.equal(agencyScopeUpdate.status, 403);

  const nonAdmin = await call(
    'PUT',
    '/v1/staff/instance-scope',
    {jurisdictionCode: null, agencyName: null},
    snapOnlyCookie,
  );
  assert.equal(nonAdmin.status, 403);
});
