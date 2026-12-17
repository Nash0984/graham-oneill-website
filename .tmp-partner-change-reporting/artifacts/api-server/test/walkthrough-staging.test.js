import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {resetDemo} from '../src/partner-reporting/store.js';
import {resolveDatabaseUrl} from '../src/database-url.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {
  cleanupWalkthrough,
  provisionWalkthrough,
  readConfiguration,
} from '../scripts/walkthrough-staging.mjs';

setBreachRangeLookup(async () => '');

const caseIds = [
  'WALKTHROUGH-SNAP-01',
  'WALKTHROUGH-MEDICAID-01',
  'WALKTHROUGH-REFUSED-01',
];
const scriptPath = fileURLToPath(
  new URL('../scripts/walkthrough-staging.mjs', import.meta.url),
);
const coldStartEnabled = process.env.RECORDING_COLD_START === '1';
const endpointPollIntervalMs = 15_000;
const endpointStateTimeoutMs = 15 * 60_000;

function config(outDir) {
  return {
    baseUrl: 'https://staging.example.test',
    caseIds,
    partnerName: 'Walkthrough Partner',
    jurisdiction: 'US-PA-PHILADELPHIA',
    consentDays: 90,
    caseworker: {
      username: 'walkthrough.caseworker',
      displayName: 'Walkthrough Caseworker',
      password: 'river meadow lantern copper orchard',
    },
    admin: {
      username: 'walkthrough.admin',
      displayName: 'Walkthrough Administrator',
      password: 'cedar meadow silver harbor orchard',
    },
    outDir,
  };
}

function database() {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  return {pg, q};
}

test('setup and cleanup require an explicit staging environment and a secure staging URL', () => {
  assert.throws(
    () => readConfiguration('setup', {RECORDING_ENVIRONMENT: 'production'}),
    /NON_STAGING_ENVIRONMENT/,
  );
  assert.throws(
    () =>
      readConfiguration('cleanup', {
        RECORDING_ENVIRONMENT: 'staging',
        RECORDING_DATABASE_URL: 'postgres://staging.db.example/recording',
      }),
    /MISSING_REQUIRED_ENV/,
  );
  assert.throws(
    () =>
      readConfiguration('cleanup', {
        RECORDING_ENVIRONMENT: 'staging',
        BASE_URL: 'https://staging.example.test',
        RECORDING_CASE_SNAP: caseIds[0],
        RECORDING_CASE_MEDICAID: caseIds[1],
        RECORDING_CASE_REFUSED: caseIds[2],
        RECORDING_PARTNER_NAME: 'Walkthrough Partner',
        RECORDING_JURISDICTION: 'US-PA-PHILADELPHIA',
        RECORDING_CASEWORKER_USER: 'walkthrough.caseworker',
        RECORDING_ADMIN_USER: 'walkthrough.admin',
      }),
    /MISSING_OR_UNSAFE_RECORDING_DATABASE/,
  );

  const env = {
    RECORDING_ENVIRONMENT: 'staging',
    RECORDING_DATABASE_URL: 'postgres://staging.db.example/recording',
    BASE_URL: 'https://staging.example.test',
    RECORDING_CASE_SNAP: caseIds[0],
    RECORDING_CASE_MEDICAID: caseIds[1],
    RECORDING_CASE_REFUSED: caseIds[2],
    RECORDING_PARTNER_NAME: 'Walkthrough Partner',
    RECORDING_JURISDICTION: 'US-PA-PHILADELPHIA',
    RECORDING_CASEWORKER_USER: 'walkthrough.caseworker',
    RECORDING_ADMIN_USER: 'walkthrough.admin',
  };
  assert.deepEqual(readConfiguration('cleanup', env).caseIds, caseIds);
  assert.throws(
    () =>
      readConfiguration('cleanup', {
        ...env,
        BASE_URL: 'http://staging.example.test',
      }),
    /INSECURE_BASE_URL/,
  );
});

test('both CLI commands stop before setup when staging is not explicitly selected', () => {
  for (const action of ['setup', 'cleanup']) {
    const result = spawnSync(process.execPath, [scriptPath, action], {
      encoding: 'utf8',
      env: {PATH: process.env.PATH, RECORDING_ENVIRONMENT: 'production'},
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /RECORDING GUARD BLOCKED/);
    assert.match(result.stderr, /NON_STAGING_ENVIRONMENT/);
  }
});

test('setup provisions only walkthrough fixtures and cleanup returns and disables them', async () => {
  const {pg, q} = database();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'walkthrough-cleanup-'));
  try {
    await resetDemo(q);
    await q(
      "insert into partners (name, dsa_active, partner_type, status) values ($1, true, 'employer', 'approved')",
      ['Walkthrough Partner'],
    );

    const setupConfig = config(outDir);
    await provisionWalkthrough(q, setupConfig);
    await provisionWalkthrough(q, setupConfig);

    assert.equal(
      (
        await q(
          'select case_id from tracked_cases where case_id = any($1::text[])',
          [caseIds],
        )
      ).length,
      3,
    );
    assert.equal(
      (
        await q(
          `select id from partner_consents
         where case_id = any($1::text[]) and status = 'active' and current_date between starts_on and ends_on`,
          [caseIds],
        )
      ).length,
      1,
    );
    assert.equal(
      (
        await q(
          `select id from partner_consents
         where case_id = any($1::text[]) and status = 'active' and current_date between starts_on and ends_on`,
          [[caseIds[1], caseIds[2]]],
        )
      ).length,
      0,
    );
    assert.equal(
      (
        await q(
          "select username from staff_users where username like 'walkthrough.%'",
        )
      ).length,
      2,
    );
    assert.deepEqual(
      (
        await q(
          `select a.program from staff_program_assignments a join staff_users u on u.id = a.user_id
         where u.username = 'walkthrough.caseworker' order by a.program`,
        )
      ).map(row => row.program),
      ['snap'],
    );
    assert.deepEqual(
      (
        await q(
          `select a.program from staff_program_assignments a join staff_users u on u.id = a.user_id
         where u.username = 'walkthrough.admin' order by a.program`,
        )
      ).map(row => row.program),
      ['medicaid', 'snap'],
    );

    const partner = (
      await q('select id from partners where name = $1', [
        'Walkthrough Partner',
      ])
    )[0];
    await q(
      `insert into submissions (partner_id, kind, case_id, body, hours, citation, status)
       values ($1, 'activity', $2, '{}'::jsonb, 0, 'test', 'pending'),
              ($1, 'activity', 'C-1001', '{}'::jsonb, 0, 'test', 'pending')`,
      [partner.id, caseIds[0]],
    );
    fs.writeFileSync(path.join(outDir, 'report-id.txt'), 'S-1');
    fs.writeFileSync(path.join(outDir, 'person-code.txt'), 'sensitive handoff');
    fs.writeFileSync(path.join(outDir, 'keep.txt'), 'unrelated');

    const result = await cleanupWalkthrough(q, setupConfig);
    assert.equal(result.revokedConsents, 1);
    assert.equal(result.returnedReports, 1);
    assert.equal(result.disabledAccounts, 2);
    assert.deepEqual(result.removedHandoffFiles.sort(), [
      'person-code.txt',
      'report-id.txt',
    ]);
    assert.equal(fs.existsSync(path.join(outDir, 'keep.txt')), true);
    assert.equal(
      (
        await q('select status from submissions where case_id = $1', [
          caseIds[0],
        ])
      )[0].status,
      'returned',
    );
    assert.equal(
      (await q("select status from submissions where case_id = 'C-1001'"))[0]
        .status,
      'pending',
    );
    assert.equal(
      (
        await q(
          "select count(*)::int as n from staff_users where disabled_at is not null and username like 'walkthrough.%'",
        )
      )[0].n,
      2,
    );
  } finally {
    fs.rmSync(outDir, {recursive: true, force: true});
    await pg.close();
  }
});

test('staging health reports only the configured environment, not connection details', async () => {
  const response = await handle(
    {method: 'GET', path: '/v1/health', headers: {}, ip: '127.0.0.1'},
    async () => [{n: 3}],
    {RECORDING_ENVIRONMENT: 'staging'},
  );
  assert.equal(response.body.recordingEnvironment, 'staging');
  assert.equal('databaseUrl' in response.body, false);
});

function coldStartConfiguration(env = process.env) {
  if (env.RECORDING_ENVIRONMENT !== 'staging')
    throw new Error(
      'Cold-start measurement requires RECORDING_ENVIRONMENT=staging.',
    );
  if (env.RECORDING_COLD_START !== '1')
    throw new Error('Set RECORDING_COLD_START=1 to opt in to this check.');

  const baseUrl = new URL(env.BASE_URL || '');
  if (
    baseUrl.protocol !== 'https:' ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.pathname !== '/' ||
    baseUrl.search ||
    baseUrl.hash
  )
    throw new Error(
      'BASE_URL must be a secure staging origin without credentials.',
    );

  const databaseUrl = new URL(env.RECORDING_DATABASE_URL || '');
  if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol))
    throw new Error(
      'RECORDING_DATABASE_URL must be the dedicated staging database.',
    );
  if (resolveDatabaseUrl(env) !== env.RECORDING_DATABASE_URL.trim())
    throw new Error(
      'RECORDING_DATABASE_URL must be separate from the normal application database.',
    );

  const projectId = env.NEON_PROJECT_ID || '';
  const endpointId = env.NEON_ENDPOINT_ID || '';
  if (!/^[a-z0-9-]{1,60}$/.test(projectId))
    throw new Error(
      'NEON_PROJECT_ID must identify the dedicated staging project.',
    );
  if (!/^ep-[a-z0-9-]{1,60}$/.test(endpointId))
    throw new Error(
      'NEON_ENDPOINT_ID must identify the dedicated staging endpoint.',
    );
  if (!env.NEON_API_KEY)
    throw new Error('Set NEON_API_KEY as a staging service secret.');

  return {
    baseUrl: baseUrl.origin,
    databaseHost: databaseUrl.hostname.toLowerCase(),
    projectId,
    endpointId,
    apiKey: env.NEON_API_KEY,
  };
}

async function readNeonEndpoint(config, fetchImpl = fetch) {
  const response = await fetchImpl(
    `https://console.neon.tech/api/v2/projects/${encodeURIComponent(config.projectId)}/endpoints/${encodeURIComponent(config.endpointId)}`,
    {
      headers: {Authorization: `Bearer ${config.apiKey}`},
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Neon endpoint status request failed with HTTP ${response.status}.`,
    );
  }

  const endpoint = (await response.json()).endpoint;
  if (endpoint?.id !== config.endpointId)
    throw new Error(
      'Neon returned a different compute endpoint than configured.',
    );
  const endpointHosts = [endpoint.host, ...Object.values(endpoint.hosts || {})]
    .filter(host => typeof host === 'string')
    .map(host => host.toLowerCase());
  if (!endpointHosts.includes(config.databaseHost))
    throw new Error(
      'RECORDING_DATABASE_URL does not point to the configured Neon endpoint.',
    );
  return endpoint;
}

async function waitForNeonIdle(
  config,
  {
    fetchImpl = fetch,
    timeoutMs = endpointStateTimeoutMs,
    pollIntervalMs = endpointPollIntervalMs,
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  } = {},
) {
  const startedAt = Date.now();
  const deadline = startedAt + timeoutMs;
  let endpoint;
  do {
    endpoint = await readNeonEndpoint(config, fetchImpl);
    if (endpoint.current_state === 'idle') {
      return {endpoint, waitMs: Date.now() - startedAt};
    }
    if (Date.now() >= deadline) break;
    await sleep(pollIntervalMs);
  } while (Date.now() < deadline);

  throw new Error(
    `Neon endpoint did not become idle within ${timeoutMs / 60_000} minutes (last state: ${endpoint?.current_state || 'unknown'}).`,
  );
}

test('cold-start probe requires staging and a separate recording database', () => {
  const env = {
    RECORDING_ENVIRONMENT: 'staging',
    RECORDING_COLD_START: '1',
    BASE_URL: 'https://staging.example.test',
    RECORDING_DATABASE_URL:
      'postgres://recording@recording.neon.tech/recording',
    DATABASE_URL: 'postgres://app@production.neon.tech/app',
    NEON_PROJECT_ID: 'recording-project',
    NEON_ENDPOINT_ID: 'ep-recording-endpoint',
    NEON_API_KEY: 'test-key',
  };

  assert.equal(coldStartConfiguration(env).endpointId, 'ep-recording-endpoint');
  assert.throws(
    () => coldStartConfiguration({...env, RECORDING_ENVIRONMENT: 'production'}),
    /RECORDING_ENVIRONMENT=staging/,
  );
  assert.throws(
    () =>
      coldStartConfiguration({
        ...env,
        RECORDING_DATABASE_URL: env.DATABASE_URL,
      }),
    /separate from the normal application database/,
  );
});

test('cold-start probe waits for the configured Neon endpoint to become idle', async () => {
  let reads = 0;
  const config = {
    apiKey: 'test-key',
    databaseHost: 'recording.neon.tech',
    endpointId: 'ep-recording-endpoint',
    projectId: 'recording-project',
  };
  const result = await waitForNeonIdle(config, {
    timeoutMs: 1_000,
    pollIntervalMs: 0,
    sleep: async () => {},
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      const currentState = reads++ === 0 ? 'active' : 'idle';
      return new Response(
        JSON.stringify({
          endpoint: {
            id: config.endpointId,
            host: config.databaseHost,
            current_state: currentState,
          },
        }),
        {status: 200},
      );
    },
  });

  assert.equal(reads, 2);
  assert.equal(result.endpoint.current_state, 'idle');
});

test(
  'opt-in staging cold-start wakes the idle recording endpoint and lets it idle again',
  {skip: !coldStartEnabled},
  async () => {
    const config = coldStartConfiguration();

    const idleBefore = await waitForNeonIdle(config);
    const startedAt = performance.now();
    const response = await fetch(`${config.baseUrl}/v1/health`, {
      headers: {accept: 'application/json'},
      signal: AbortSignal.timeout(120_000),
    });
    const health = await response.json();
    const coldStartDurationMs = Math.round(performance.now() - startedAt);

    assert.equal(response.status, 200, 'staging health request must succeed');
    assert.equal(health.success, true, 'health response must report success');
    assert.equal(
      health.database,
      'connected',
      'health response must report a connected database',
    );
    assert.equal(
      health.recordingEnvironment,
      'staging',
      'health response must identify recording staging',
    );

    const idleAfter = await waitForNeonIdle(config);
    console.log(
      JSON.stringify({
        coldStartDurationMs,
        endpointIdleBefore: true,
        endpointIdleBeforeWaitMs: idleBefore.waitMs,
        endpointIdleAfter: true,
        endpointIdleAfterWaitMs: idleAfter.waitMs,
      }),
    );
  },
);
