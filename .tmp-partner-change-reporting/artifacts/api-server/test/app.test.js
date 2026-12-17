// End-to-end tests of the Express API server against in-memory Postgres (PGlite).
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../src/app.ts';
import {closeZ3Pool, prewarmZ3Pool} from '../src/eligibility/z3-engine.js';
import {
  resolveDatabaseUrl,
  shouldStartPeriodicDatabaseJobs,
} from '../src/partner-api.js';
import {DEMO_PARTNERS} from '../src/partner-reporting/store.js';
import {
  signRequest,
  signRecord,
} from '../src/partner-reporting/partner-signatures.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {signerFor} from './partner-request.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
} from './agency-fixture.js';

setBreachRangeLookup(async () => '');
const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
const AGENCY_HOST = DEFAULT_TEST_AGENCY.hostname;
let server, base, port;
let q;
const eastside = signerFor(
  DEMO_PARTNERS.find(p => p.name.startsWith('Eastside')).privateKey,
);

function httpRequest(reqPath, {method = 'GET', headers = {}, body} = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: {host: AGENCY_HOST, ...headers},
      },
      res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            status: res.statusCode,
            headers: {
              get(name) {
                const value = res.headers[name.toLowerCase()];
                return Array.isArray(value) ? value[0] : (value ?? null);
              },
            },
            async text() {
              return text;
            },
            async json() {
              return JSON.parse(text);
            },
          });
        });
      },
    );
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function signedPost(reqPath, record, extra = {}) {
  const body = JSON.stringify({
    record,
    signature: signRecord(record, eastside.privateKey),
    ...extra,
  });
  const targetUri = `http://${AGENCY_HOST}${reqPath}`;
  const headers = signRequest({
    method: 'POST',
    targetUri,
    body,
    privateKey: eastside.privateKey,
    keyid: eastside.keyid,
  });
  return httpRequest(reqPath, {
    method: 'POST',
    headers: {'content-type': 'application/json', ...headers},
    body,
  });
}

const report = {
  clientCaseId: 'C-1001',
  activityTypeCode: 'WEX',
  hoursCertified: 40,
  activityStartDate: '2026-11-01',
  activityEndDate: '2026-11-30',
  certifyingOfficialName: 'A. Rivera',
  certifyingOfficialTitle: 'Manager',
};

before(async () => {
  await prewarmZ3Pool();
  const pg = new PGlite();
  q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  await provisionTestAgency(q);
  await provisionAgencyAdmin(q, {
    agencyKey: DEFAULT_TEST_AGENCY.agencyKey,
    username: 'owner',
    displayName: 'Agency Owner',
    password: 'river lantern copper meadow',
  });
  const app = createApp({query: q, env});
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  port = server.address().port;
  base = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await closeZ3Pool();
});

test('GET /api/healthz reports ok when the schema is ready', async () => {
  const res = await fetch(`${base}/api/healthz`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {status: 'ok'});
});

test('GET /openapi.json serves the 3.1.0 spec and reflects forwarded origin headers', async () => {
  const res = await fetch(`${base}/openapi.json`, {
    headers: {'x-forwarded-proto': 'https', 'x-forwarded-host': 'example.test'},
  });
  assert.equal(res.status, 200);
  const spec = await res.json();
  assert.equal(spec.openapi, '3.1.0');
  assert.match(JSON.stringify(spec), /https:\/\/example\.test/);
});

test('OPTIONS preflight returns CORS headers and an empty body', async () => {
  const res = await fetch(`${base}/v1/activity-certifications`, {
    method: 'OPTIONS',
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(await res.text(), '');
});

test('a signed partner report is accepted with no-store cache headers', async () => {
  const res = await signedPost('/v1/activity-certifications', report);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal((await res.json()).success, true);
});

test('malformed JSON gets a 4xx, not a 500', async () => {
  const res = await fetch(`${base}/v1/activity-certifications`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: '{not json',
  });
  assert.ok(res.status >= 400 && res.status < 500, `status ${res.status}`);
});

test('only the last x-forwarded-for address counts, so a forged first entry cannot dodge the rate limit', async () => {
  const hit = xff =>
    httpRequest('/v1/activity-certifications', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-forwarded-for': xff},
      body: '{}',
    });
  let last;
  for (let i = 0; i < 101; i++) last = await hit(`10.0.0.${i % 200}, 2.2.2.2`);
  assert.equal(last.status, 429);
  assert.equal((await hit('6.6.6.6, 2.2.2.2')).status, 429);
  assert.notEqual((await hit('6.6.6.6, 3.3.3.3')).status, 429);
});

test('a request body over 1 MB gets 413 with CORS headers', async () => {
  const res = await fetch(`${base}/v1/activity-certifications`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({pad: 'x'.repeat(2 * 1024 * 1024)}),
  });
  assert.equal(res.status, 413);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

test('a body just under 1 MB is still read', async () => {
  const res = await signedPost('/v1/activity-certifications', report, {
    pad: 'x'.repeat(900 * 1024),
  });
  assert.notEqual(res.status, 413);
});

test('staff sign-in sets its HttpOnly cookie through Express, and checkpoint returns 404 without signing key', async () => {
  const signIn = await httpRequest('/v1/staff/sign-in', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({
      username: 'owner',
      password: 'river lantern copper meadow',
    }),
  });
  assert.equal(signIn.status, 200);
  const cookie = signIn.headers.get('set-cookie');
  assert.match(
    cookie,
    /^staff_session=[A-Za-z0-9_-]{43}; HttpOnly; Secure; SameSite=Strict/,
  );
  const session = await httpRequest('/v1/staff/session', {
    headers: {cookie: cookie.split(';')[0]},
  });
  assert.equal((await session.json()).user.username, 'owner');
  const checkpoint = await httpRequest('/v1/audit-log/checkpoint');
  assert.equal(checkpoint.status, 404);
});

test('resolveDatabaseUrl prefers NEON_DATABASE_URL and falls back to DATABASE_URL outside recording staging', () => {
  assert.equal(
    resolveDatabaseUrl({
      NEON_DATABASE_URL: 'postgres://neon',
      DATABASE_URL: 'postgres://fallback',
    }),
    'postgres://neon',
  );
  assert.equal(
    resolveDatabaseUrl({DATABASE_URL: 'postgres://fallback'}),
    'postgres://fallback',
  );
  assert.equal(resolveDatabaseUrl({}), '');
});

test('recording staging disables periodic database jobs while normal services keep them enabled', () => {
  assert.equal(
    shouldStartPeriodicDatabaseJobs({RECORDING_ENVIRONMENT: 'staging'}),
    false,
  );
  assert.equal(
    shouldStartPeriodicDatabaseJobs({RECORDING_ENVIRONMENT: 'production'}),
    true,
  );
  assert.equal(shouldStartPeriodicDatabaseJobs({}), true);
});

test('recording staging uses only its separate database and confirms identical normal targets are refused', () => {
  assert.equal(
    resolveDatabaseUrl({
      RECORDING_ENVIRONMENT: 'staging',
      RECORDING_DATABASE_URL: 'postgres://staging.db.example/recording',
      DATABASE_URL: 'postgres://dev.db.example/app',
      NEON_DATABASE_URL: 'postgres://prod.db.example/app',
    }),
    'postgres://staging.db.example/recording',
  );
  assert.equal(
    resolveDatabaseUrl({
      RECORDING_ENVIRONMENT: 'staging',
      RECORDING_DATABASE_URL: 'postgres://recording.db.example/app',
      NEON_DATABASE_URL: 'postgresql://other-user@recording.db.example/app',
    }),
    '',
  );
  assert.equal(
    resolveDatabaseUrl({
      RECORDING_ENVIRONMENT: 'staging',
      RECORDING_DATABASE_URL: 'https://staging.db.example/recording',
    }),
    '',
  );
  assert.equal(
    resolveDatabaseUrl({
      RECORDING_ENVIRONMENT: 'staging',
      DATABASE_URL: 'postgres://dev:secret@dev.db.example/app',
    }),
    '',
  );
});

test('production mode serves built static UI with anti-framing and content-type headers, and /openapi.json works without a database', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pcr-static-'));
  await fs.writeFile(
    path.join(tmpDir, 'index.html'),
    '<!doctype html><title>Console</title>',
  );
  await fs.writeFile(
    path.join(tmpDir, 'consent.html'),
    '<!doctype html><title>Consent</title>',
  );

  const prodApp = createApp({serveStatic: true, staticDir: tmpDir, env: {}});
  const prodServer = prodApp.listen(0, '127.0.0.1');
  await new Promise(resolve => prodServer.once('listening', resolve));
  const prodBase = `http://127.0.0.1:${prodServer.address().port}`;

  try {
    const rootRes = await fetch(`${prodBase}/`);
    assert.equal(rootRes.status, 200);
    assert.match(await rootRes.text(), /<title>Console<\/title>/);
    assert.equal(
      rootRes.headers.get('content-security-policy'),
      "frame-ancestors 'none'",
    );
    assert.equal(rootRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(rootRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(rootRes.headers.get('referrer-policy'), 'no-referrer');

    const consentRes = await fetch(`${prodBase}/consent.html`);
    assert.equal(consentRes.status, 200);
    assert.match(await consentRes.text(), /<title>Consent<\/title>/);
    assert.equal(consentRes.headers.get('x-frame-options'), 'DENY');

    const consentAliasRes = await fetch(`${prodBase}/consent`);
    assert.equal(consentAliasRes.status, 200);
    assert.match(await consentAliasRes.text(), /<title>Consent<\/title>/);

    const spaRouteRes = await fetch(`${prodBase}/staff/queue`);
    assert.equal(spaRouteRes.status, 200);
    assert.match(await spaRouteRes.text(), /<title>Console<\/title>/);
    assert.equal(spaRouteRes.headers.get('x-frame-options'), 'DENY');

    const missingAssetRes = await fetch(`${prodBase}/assets/does-not-exist.js`);
    assert.equal(missingAssetRes.status, 404);

    const openapiRes = await fetch(`${prodBase}/openapi.json`);
    assert.equal(openapiRes.status, 200);
    assert.equal((await openapiRes.json()).openapi, '3.1.0');

    const healthRes = await fetch(`${prodBase}/api/healthz`);
    assert.equal(healthRes.status, 503);
    assert.deepEqual(await healthRes.json(), {status: 'unavailable'});
  } finally {
    await new Promise(resolve => prodServer.close(resolve));
    await fs.rm(tmpDir, {recursive: true, force: true});
  }
});

test(
  'closing an in-flight staff user request aborts its database read',
  async () => {
    let staffReadStarted;
    const started = new Promise(resolve => {
      staffReadStarted = resolve;
    });
    let databaseWorkStopped;
    const stopped = new Promise(resolve => {
      databaseWorkStopped = resolve;
    });
    let queriesAfterCancellation = 0;
    const abortedError = () => {
      const error = new Error('Request cancelled.');
      error.name = 'AbortError';
      return error;
    };
    const cancellableQuery = Object.assign(
      (text, params = []) => q(text, params),
      {
        tx: statements => q.tx(statements),
        withAbortSignal(signal) {
          const waitForDatabaseRead = async sql => {
            if (
              !sql.startsWith(
                'select * from staff_users where agency_key is not distinct from',
              )
            )
              return;
            staffReadStarted();
            await new Promise((resolve, reject) => {
              signal.addEventListener(
                'abort',
                () => {
                  databaseWorkStopped();
                  reject(abortedError());
                },
                {once: true},
              );
            });
          };
          const ensureActive = () => {
            if (!signal.aborted) return;
            queriesAfterCancellation += 1;
            throw abortedError();
          };
          const requestQuery = Object.assign(
            async (text, params = []) => {
              ensureActive();
              await waitForDatabaseRead(text);
              ensureActive();
              return q(text, params);
            },
            {
              async tx(statements) {
                ensureActive();
                await waitForDatabaseRead(statements.at(-1)?.[0] || '');
                ensureActive();
                return q.tx(statements);
              },
            },
          );
          requestQuery.withAbortSignal = nextSignal =>
            cancellableQuery.withAbortSignal(nextSignal);
          return requestQuery;
        },
      },
    );
    const cancellableServer = createApp({
      query: cancellableQuery,
      env,
      serveStatic: false,
    }).listen(0, '127.0.0.1');
    await new Promise(resolve => cancellableServer.once('listening', resolve));

    try {
      const signedIn = await httpRequest('/v1/staff/sign-in', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          username: 'owner',
          password: 'river lantern copper meadow',
        }),
      });
      assert.equal(signedIn.status, 200);
      const cookie = signedIn.headers.get('set-cookie').split(';')[0];
      let responseStatus;
      const request = http.request(
        {
          host: '127.0.0.1',
          port: cancellableServer.address().port,
          path: '/v1/staff/users',
          headers: {host: AGENCY_HOST, cookie},
        },
        response => {
          responseStatus = response.statusCode;
          response.resume();
        },
      );
      const disconnected = new Promise(resolve => {
        request.once('error', resolve);
        request.once('close', resolve);
      });
      const responseEnded = new Promise(resolve => {
        request.once('response', response => response.once('end', resolve));
      });
      request.end();
      let timeout;
      const reachedRead = await Promise.race([
        started.then(() => true),
        responseEnded.then(() => false),
        new Promise(resolve => {
          timeout = setTimeout(() => resolve(null), 8_000);
        }),
      ]).finally(() => clearTimeout(timeout));
      assert.equal(
        reachedRead,
        true,
        `staff user read did not start (HTTP ${responseStatus})`,
      );
      request.destroy();
      await disconnected;
      await stopped;

      assert.equal(
        queriesAfterCancellation,
        0,
        'the handler must not start another database query after disconnect',
      );
    } finally {
      await new Promise(resolve => cancellableServer.close(resolve));
    }
  },
  {timeout: 15_000},
);
