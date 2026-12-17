import assert from 'node:assert/strict';
import {once} from 'node:events';
import crypto from 'node:crypto';
import {after, before, test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../src/app.ts';
import {migrateSchema} from '../src/partner-reporting/schema-migrations.js';
import {ensureOwnerSetupCode} from '../src/partner-reporting/owner-setup-code.js';
import {
  computeRetentionExpiry,
  listRetentionPolicies,
} from '../src/platform-health/retention-policy.js';
import {purgeExpiredHealthData} from '../src/platform-health/routes.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';

const env = {};
let ownerSetupCode;
const ownerPassword = 'river lantern copper meadow';
let db;
let query;
let server;
let baseUrl;
let adminCookie;
let token;

setBreachRangeLookup(async () => '00000000000000000000000000000000000:0');

async function request(
  path,
  {method = 'GET', body, cookie, authorization} = {},
) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  if (authorization) headers.authorization = authorization;
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function currentMinute() {
  const date = new Date();
  date.setUTCSeconds(0, 0);
  return date.toISOString();
}

before(async () => {
  db = new PGlite();
  query = async (text, params = []) => (await db.query(text, params)).rows;
  query.tx = statements =>
    db.transaction(async tx => {
      const output = [];
      for (const [text, params] of statements) {
        output.push((await tx.query(text, params)).rows);
      }
      return output;
    });
  await migrateSchema(query);
  ownerSetupCode = (await ensureOwnerSetupCode(query)).code;
  const app = createApp({query, env, serveStatic: false});
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server)
    await new Promise((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    );
  if (db) await db.close();
});

test('unified owner setup creates a server-backed platform admin session with platform health access', async () => {
  const statusBefore = await request('/v1/staff/owner-setup/status');
  assert.equal(statusBefore.status, 200);
  assert.deepEqual(await statusBefore.json(), {
    success: true,
    ownerExists: false,
  });

  const result = await request('/v1/staff/owner-setup', {
    method: 'POST',
    body: {
      code: ownerSetupCode,
      username: 'platform-owner',
      displayName: 'Platform Owner',
      password: ownerPassword,
    },
  });
  assert.equal(result.status, 201, await result.clone().text());
  const payload = await result.json();
  assert.equal(payload.user.role, 'platform_admin');
  adminCookie = result.headers.get('set-cookie').split(';')[0];

  const session = await request('/v1/staff/session', {cookie: adminCookie});
  assert.equal(session.status, 200);
  assert.equal((await session.json()).user.role, 'platform_admin');
});

test('retention coverage enumerates programs without creating deployment defaults', async () => {
  const result = await request('/v1/platform-health/retention', {
    cookie: adminCookie,
  });
  assert.equal(result.status, 200);
  const body = await result.json();
  assert.equal(body.coverage.total, 41);
  assert.equal(body.programs.length, 41);
  assert.ok(
    body.programs.some(
      program =>
        program.programCode === 'SNAP' &&
        program.status === 'verified' &&
        program.authorityType === 'binding_law',
    ),
  );
  assert.ok(
    body.programs.some(
      program =>
        program.programCode === 'WIC' &&
        program.authority === '7 CFR 246.25(a)(2)' &&
        program.authorityType === 'binding_law',
    ),
  );
  assert.ok(
    body.programs.some(
      program =>
        program.programCode === 'CA_CALEITC' &&
        program.authorityType === 'agency_guidance',
    ),
  );
  assert.ok(
    body.programs.some(
      program =>
        program.programCode === 'SSI' &&
        program.status === 'schedule_unverified' &&
        program.authorityType === 'unverified',
    ),
  );
  assert.ok(
    body.programs.every(program => program.deploymentSchedules.length === 0),
  );
  assert.equal(listRetentionPolicies().length, 41);
});

test('platform admins register deployments without storing their ingest token in clear text', async () => {
  token = crypto.randomBytes(32).toString('base64url');
  const result = await request('/v1/platform-health/deployments', {
    method: 'POST',
    cookie: adminCookie,
    body: {
      id: 'phila-benefits',
      displayName: 'Philadelphia Benefits API',
      programCodes: ['SNAP', 'SSI'],
      ingestToken: token,
    },
  });
  assert.equal(result.status, 201);
  assert.equal(JSON.stringify(await result.json()).includes(token), false);
  const stored = await query(
    'select ingest_secret_hash from platform_deployments where id = $1',
    ['phila-benefits'],
  );
  assert.equal(
    stored[0].ingest_secret_hash,
    crypto.createHash('sha256').update(token).digest('hex'),
  );
});

test('service events require a verified period and reject extra identifiers', async () => {
  const schedule = {
    recordScope: 'Agency-defined program health checks',
    authorityType: 'agency_guidance',
    authorityReference: 'Agency records schedule, section 4',
    sourceUrl: null,
    clockType: 'month_of_origin',
    retentionMonths: 36,
    applyToExisting: false,
  };
  const rejectedUnverified = await request(
    '/v1/platform-health/deployments/phila-benefits/programs/SNAP/retention',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {...schedule, authorityType: 'unverified'},
    },
  );
  assert.equal(rejectedUnverified.status, 422);
  const configured = await request(
    '/v1/platform-health/deployments/phila-benefits/programs/SNAP/retention',
    {method: 'PUT', cookie: adminCookie, body: schedule},
  );
  assert.equal(configured.status, 200, await configured.clone().text());

  const activePeriod = await request(
    '/v1/platform-health/periods/phila-benefits/SNAP/2026-12',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        periodStartDate: '2026-12-01',
        periodEndDate: null,
        status: 'active',
        retentionAnchorDate: null,
        scopeConfirmed: true,
        holdActive: false,
        holdReasonCode: null,
      },
    },
  );
  assert.equal(activePeriod.status, 200);

  const timestamp = currentMinute();
  const event = {
    programCode: 'SNAP',
    periodKey: '2026-12',
    bucketStart: timestamp,
    routeGroup: 'other',
    method: 'GET',
    statusClass: 2,
    requestCount: 1,
    errorCount: 0,
    durationTotalMs: 8,
    durationMaxMs: 8,
  };
  const accepted = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: event,
  });
  assert.equal(accepted.status, 202, await accepted.clone().text());

  const duplicate = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: event,
  });
  assert.equal(duplicate.status, 202);
  assert.equal(
    (
      await query('select count(*)::int as count from platform_health_buckets')
    )[0].count,
    1,
  );

  const beforeExpiry = (
    await query(
      "select expires_at from platform_health_buckets where program_code = 'SNAP'",
    )
  )[0].expires_at;
  const changedSchedule = {
    ...schedule,
    retentionMonths: 48,
    applyToExisting: false,
  };
  const confirmation = await request(
    '/v1/platform-health/deployments/phila-benefits/programs/SNAP/retention',
    {method: 'PUT', cookie: adminCookie, body: changedSchedule},
  );
  assert.equal(confirmation.status, 409);
  assert.equal(
    (await confirmation.json()).requiresExistingDataConfirmation,
    true,
  );
  const appliedChange = await request(
    '/v1/platform-health/deployments/phila-benefits/programs/SNAP/retention',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {...changedSchedule, applyToExisting: true},
    },
  );
  assert.equal(appliedChange.status, 200, await appliedChange.clone().text());
  assert.equal((await appliedChange.json()).updatedExistingChecks, 1);
  const afterExpiry = (
    await query(
      "select expires_at from platform_health_buckets where program_code = 'SNAP'",
    )
  )[0].expires_at;
  assert.ok(new Date(afterExpiry).getTime() > new Date(beforeExpiry).getTime());

  await query(
    "update platform_health_buckets set expires_at = now() - interval '1 day' where program_code = 'SNAP'",
  );
  const expiredBeforeHold = (
    await query(
      "select expires_at from platform_health_buckets where program_code = 'SNAP'",
    )
  )[0].expires_at;
  const heldPeriod = await request(
    '/v1/platform-health/periods/phila-benefits/SNAP/2026-12',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        periodStartDate: '2026-12-01',
        periodEndDate: null,
        status: 'active',
        retentionAnchorDate: null,
        scopeConfirmed: true,
        holdActive: true,
        holdReasonCode: 'audit',
      },
    },
  );
  assert.equal(heldPeriod.status, 200);
  const expiredDuringHold = (
    await query(
      "select expires_at from platform_health_buckets where program_code = 'SNAP'",
    )
  )[0].expires_at;
  assert.equal(
    new Date(expiredDuringHold).getTime(),
    new Date(expiredBeforeHold).getTime(),
  );
  assert.equal(await purgeExpiredHealthData(query), 0);
  assert.equal(
    (
      await query(
        "select count(*)::int as count from platform_health_buckets where program_code = 'SNAP'",
      )
    )[0].count,
    1,
  );

  const releasedPeriod = await request(
    '/v1/platform-health/periods/phila-benefits/SNAP/2026-12',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        periodStartDate: '2026-12-01',
        periodEndDate: null,
        status: 'active',
        retentionAnchorDate: null,
        scopeConfirmed: true,
        holdActive: false,
        holdReasonCode: null,
      },
    },
  );
  assert.equal(releasedPeriod.status, 200);
  const expiredAfterRelease = (
    await query(
      "select expires_at from platform_health_buckets where program_code = 'SNAP'",
    )
  )[0].expires_at;
  assert.equal(
    new Date(expiredAfterRelease).getTime(),
    new Date(expiredBeforeHold).getTime(),
  );
  assert.equal(await purgeExpiredHealthData(query), 1);
  assert.equal(
    (
      await query(
        "select count(*)::int as count from platform_health_buckets where program_code = 'SNAP'",
      )
    )[0].count,
    0,
  );

  const reaccepted = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: event,
  });
  assert.equal(reaccepted.status, 202);

  const auditResponse = await request('/v1/platform-health/audit', {
    cookie: adminCookie,
  });
  assert.equal(auditResponse.status, 200);
  const auditBody = await auditResponse.json();
  assert.ok(
    auditBody.entries.length > 0 &&
      typeof auditBody.entries[0].entryHash === 'string' &&
      auditBody.entries[0].entryHash.length > 0,
  );

  const extra = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: {...event, caseId: 'C-1234'},
  });
  assert.equal(extra.status, 422);

  const unverified = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: {...event, programCode: 'SSI', periodKey: '2026-12'},
  });
  assert.equal(unverified.status, 409);

  const configuredUnknown = await request(
    '/v1/platform-health/deployments/phila-benefits/programs/SSI/retention',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        ...schedule,
        recordScope: 'Agency-defined SSI health checks',
        authorityReference: 'Agency schedule, SSI section',
        clockType: 'event_date',
        retentionMonths: 24,
      },
    },
  );
  assert.equal(configuredUnknown.status, 200);
  const unknownPeriod = await request(
    '/v1/platform-health/periods/phila-benefits/SSI/2026-12',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        periodStartDate: '2026-12-01',
        periodEndDate: null,
        status: 'active',
        retentionAnchorDate: null,
        scopeConfirmed: true,
        holdActive: false,
        holdReasonCode: null,
      },
    },
  );
  assert.equal(unknownPeriod.status, 200);
  const configuredUnknownEvent = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: {...event, programCode: 'SSI'},
  });
  assert.equal(configuredUnknownEvent.status, 202);

  await query(
    `update platform_program_retention_schedules set authority_type = 'unverified'
     where deployment_id = 'phila-benefits' and program_code = 'SSI'`,
  );
  const blockedLegacy = await request('/v1/platform-health/ingest', {
    method: 'POST',
    authorization: `Bearer ${token}`,
    body: {...event, programCode: 'SSI'},
  });
  assert.equal(blockedLegacy.status, 409);
  const reclassified = await request(
    '/v1/platform-health/deployments/phila-benefits/programs/SSI/retention',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        ...schedule,
        recordScope: 'Agency-defined SSI health checks',
        authorityType: 'procurement_or_contract',
        authorityReference: 'Agency schedule, SSI section',
        clockType: 'event_date',
        retentionMonths: 24,
        applyToExisting: true,
      },
    },
  );
  assert.equal(reclassified.status, 200);
});

test('the same program can use different schedules across agency deployments', async () => {
  const secondToken = crypto.randomBytes(32).toString('base64url');
  const created = await request('/v1/platform-health/deployments', {
    method: 'POST',
    cookie: adminCookie,
    body: {
      id: 'maryland-benefits',
      displayName: 'Maryland Benefits API',
      programCodes: ['SNAP'],
      ingestToken: secondToken,
    },
  });
  assert.equal(created.status, 201);
  const configured = await request(
    '/v1/platform-health/deployments/maryland-benefits/programs/SNAP/retention',
    {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        recordScope: 'Maryland agency-defined SNAP health checks',
        authorityType: 'binding_law',
        authorityReference: 'Maryland schedule section 8',
        sourceUrl: null,
        clockType: 'event_date',
        retentionMonths: 12,
        applyToExisting: false,
      },
    },
  );
  assert.equal(configured.status, 200);
  const result = await request('/v1/platform-health/retention', {
    cookie: adminCookie,
  });
  const body = await result.json();
  const snapSchedules = body.programs.find(
    program => program.programCode === 'SNAP',
  ).deploymentSchedules;
  assert.equal(
    snapSchedules.find(schedule => schedule.deploymentId === 'phila-benefits')
      .retentionMonths,
    48,
  );
  assert.equal(
    snapSchedules.find(
      schedule => schedule.deploymentId === 'maryland-benefits',
    ).retentionMonths,
    12,
  );
});

test('operator accounts can read cross-agency health but cannot change settings', async () => {
  const created = await request('/v1/staff/users', {
    method: 'POST',
    cookie: adminCookie,
    body: {
      username: 'health-operator',
      displayName: 'Health Operator',
      role: 'platform_operator',
    },
  });
  assert.equal(created.status, 201);
  const operator = await created.json();
  const programAccess = await request(
    '/v1/staff/users/health-operator/program-access',
    {
      method: 'POST',
      cookie: adminCookie,
      body: {programs: ['snap']},
    },
  );
  assert.equal(programAccess.status, 422);
  const assignmentCount = await query(
    `select count(*)::int as count from staff_program_assignments a
     join staff_users u on u.id = a.user_id where u.username = 'health-operator'`,
  );
  assert.equal(assignmentCount[0].count, 0);
  const signIn = await request('/v1/staff/sign-in', {
    method: 'POST',
    body: {
      username: 'health-operator',
      password: operator.temporaryPassword,
    },
  });
  assert.equal(signIn.status, 200);
  const temporaryCookie = signIn.headers.get('set-cookie').split(';')[0];
  const changed = await request('/v1/staff/password', {
    method: 'POST',
    cookie: temporaryCookie,
    body: {
      currentPassword: operator.temporaryPassword,
      newPassword: 'harbor meadow copper lantern',
    },
  });
  assert.equal(changed.status, 200);
  const operatorSignIn = await request('/v1/staff/sign-in', {
    method: 'POST',
    body: {
      username: 'health-operator',
      password: 'harbor meadow copper lantern',
    },
  });
  assert.equal(operatorSignIn.status, 200);
  const operatorCookie = operatorSignIn.headers.get('set-cookie').split(';')[0];

  const overview = await request('/v1/platform-health/overview?window=1h', {
    cookie: operatorCookie,
  });
  assert.equal(overview.status, 200);
  const overviewBody = await overview.json();
  assert.equal(overviewBody.totals.checks, 2);
  assert.equal(overviewBody.totals.errors, 0);

  const settings = await request('/v1/platform-health/settings', {
    method: 'PUT',
    cookie: operatorCookie,
    body: {errorRatePercent: 10, errorWindowMinutes: 10, staleAfterMinutes: 20},
  });
  assert.equal(settings.status, 403);
});

test("retention expiry uses each deployment's configured clock and duration", () => {
  assert.equal(
    computeRetentionExpiry(
      'SNAP',
      '2024-01-15T12:00:00.000Z',
      {
        status: 'active',
        scopeConfirmed: true,
      },
      {
        authorityType: 'binding_law',
        clockType: 'month_of_origin',
        retentionMonths: 36,
        recordScope: 'Agency-defined program records',
      },
    ),
    '2027-02-01T00:00:00.000Z',
  );
  assert.equal(
    computeRetentionExpiry(
      'SSI',
      '2024-01-15T12:00:00.000Z',
      {
        status: 'closed',
        periodEndDate: '2024-12-31',
        scopeConfirmed: true,
      },
      {
        authorityType: 'agency_guidance',
        clockType: 'period_end',
        retentionMonths: 24,
        recordScope: 'Agency-defined program records',
      },
    ),
    '2027-01-01T00:00:00.000Z',
  );
  assert.equal(
    computeRetentionExpiry(
      'SNAP',
      '2024-01-15T12:00:00.000Z',
      {
        status: 'active',
        scopeConfirmed: true,
      },
      {
        authorityType: 'unverified',
        clockType: 'month_of_origin',
        retentionMonths: 36,
        recordScope: 'Agency-defined program records',
      },
    ),
    null,
  );
});
