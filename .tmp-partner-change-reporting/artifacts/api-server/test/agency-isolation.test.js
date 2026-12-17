import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {DEFAULT_THEME_ID} from '@workspace/design-tokens';
import {migrateSchema} from '../src/partner-reporting/schema-migrations.js';
import {ensureOwnerSetupCode} from '../src/partner-reporting/owner-setup-code.js';
import {
  createAgencyScopedQuery,
  verifyAgencyDomain,
} from '../src/eligibility/agency-isolation.js';
import {getAgencyScopeOptions} from '../src/eligibility/shared-rule-store.js';
import {dispatchPartnerApi} from '../src/partner-api.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';
import {closeZ3Pool} from '../src/eligibility/z3-engine.js';

setBreachRangeLookup(async () => '');

test('agency role isolates cases, permits local case IDs, and cannot mutate shared rules', async () => {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });

  try {
    await migrateSchema(q);
    await q(
      `insert into agency_tenants
         (agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, created_by)
       values
         ('agency-one', 'Agency One', 'US-PA', array['SNAP'], 'uswds', 'test'),
         ('agency-two', 'Agency Two', 'US-PA', array['SNAP'], 'cfa', 'test')`,
    );
    await q(
      `insert into shared_rule_releases
         (release_tag, repository, commit_sha, tag_sha, rule_count, program_count,
          jurisdiction_count, fact_count, programs_catalog, jurisdictions_catalog, facts_catalog, is_active)
       values ('v-test', 'test/rules', 'commit', 'tag', 1, 1, 1, 0, '[]', '[]', '[]', true)`,
    );
    await q(
      `insert into shared_rule_records
         (release_tag, rule_id, jurisdiction, program, record, content_sha256)
       values ('v-test', 'snap.test', 'US-PA', 'SNAP', $1::jsonb, $2)`,
      [
        JSON.stringify({
          format: 'rule-record/1',
          id: 'snap.test',
          versions: [{effectiveFrom: '2026-01-01', logic: {always: true}}],
        }),
        'a'.repeat(64),
      ],
    );

    const scopeOptions = await getAgencyScopeOptions(q);
    assert.equal(scopeOptions.releaseTag, 'v-test');
    assert.deepEqual(scopeOptions.programsByJurisdiction['US-PA'], ['SNAP']);

    const agencyRole = await q(
      `select rolcanlogin, rolsuper, rolbypassrls, rolinherit
       from pg_roles where rolname = 'agency_tenant_runtime'`,
    );
    assert.deepEqual(agencyRole[0], {
      rolcanlogin: false,
      rolsuper: false,
      rolbypassrls: false,
      rolinherit: false,
    });

    const agencyOne = createAgencyScopedQuery(q, 'agency-one');
    const agencyTwo = createAgencyScopedQuery(q, 'agency-two');
    await agencyOne(
      "insert into tracked_cases (case_id, jurisdiction) values ('CASE-SHARED', 'US-PA')",
    );
    await agencyTwo(
      "insert into tracked_cases (case_id, jurisdiction) values ('CASE-SHARED', 'US-PA')",
    );
    const context = await agencyTwo(
      `select current_user as database_role, session_user as login_role,
              current_setting('app.agency_key', true) as agency_key`,
    );
    assert.deepEqual(context, [
      {
        database_role: 'agency_tenant_runtime',
        login_role: 'postgres',
        agency_key: 'agency-two',
      },
    ]);
    const secondAgencyCases = await agencyTwo(
      'select agency_key, case_id from tracked_cases order by case_id',
    );
    assert.deepEqual(secondAgencyCases, [
      {agency_key: 'agency-two', case_id: 'CASE-SHARED'},
    ]);

    await assert.rejects(
      agencyTwo(`insert into tracked_cases (agency_key, case_id, jurisdiction)
        values ('agency-one', 'CASE-CROSS', 'US-PA')`),
      error => error.code === '42501',
    );
    const visibleAgencies = await agencyTwo(
      'select agency_key from agency_tenants order by agency_key',
    );
    assert.deepEqual(visibleAgencies, [{agency_key: 'agency-two'}]);

    await assert.rejects(
      agencyTwo(
        'update shared_rule_records set content_sha256 = $1 where rule_id = $2',
        ['b'.repeat(64), 'snap.test'],
      ),
      error => error.code === '42501',
    );
    const resetContext = await q(
      "select current_user as database_role, current_setting('app.agency_key', true) as agency_key",
    );
    assert.equal(resetContext[0].database_role, 'postgres');
    assert.ok(
      resetContext[0].agency_key === null || resetContext[0].agency_key === '',
    );
    const rls = await q(
      `select relname, relrowsecurity, relforcerowsecurity
       from pg_class
       where relname in ('agency_tenants', 'tracked_cases', 'audit_log')
       order by relname`,
    );
    assert.equal(rls.length, 3);
    assert.ok(
      rls.every(table => table.relrowsecurity && table.relforcerowsecurity),
    );
  } finally {
    await pg.close();
  }
});

test('agency provisioning, domain verification, and explicit scopes preserve isolated access', async () => {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });

  const platformEnv = {
    PUBLIC_ORIGIN: 'https://admin.example.test',
  };
  const agencyEnv = {
    PUBLIC_ORIGIN: 'https://pa.example.test',
    AGENCY_KEY: 'pa-dhs',
  };
  const countyEnv = {
    PUBLIC_ORIGIN: 'https://county.example.test',
    AGENCY_KEY: 'pa-county',
  };

  async function dispatchHttp(
    method,
    path,
    {headers = {}, body = null, env = agencyEnv} = {},
  ) {
    let status = null;
    let payload = null;
    const responseHeaders = {};
    const res = {
      status(code) {
        status = code;
        return this;
      },
      set(k, v) {
        if (k && typeof k === 'object') {
          for (const [hk, hv] of Object.entries(k))
            responseHeaders[hk.toLowerCase()] = hv;
        } else {
          responseHeaders[String(k).toLowerCase()] = v;
        }
        return this;
      },
      type() {
        return this;
      },
      send(data) {
        payload =
          typeof data === 'string' && data.startsWith('{')
            ? JSON.parse(data)
            : data;
        return this;
      },
      json(data) {
        payload = data;
        return this;
      },
    };
    const rawBody =
      body === null
        ? Buffer.alloc(0)
        : Buffer.from(JSON.stringify(body), 'utf8');
    await dispatchPartnerApi(
      {method, path, headers, body: rawBody},
      res,
      '127.0.0.1',
      {env, query: q},
    );
    return {status, body: payload, headers: responseHeaders};
  }

  try {
    await migrateSchema(q);
    const platformOwnerSetupCode = (await ensureOwnerSetupCode(q)).code;

    // Seed a legacy unassigned case to prove it stays invisible to all agencies.
    await q(
      "insert into tracked_cases (case_id, jurisdiction) values ('LEGACY-UNASSIGNED', 'US-PA')",
    );

    // Seed settled audit rows first so checkpointIfDue has settled entries to sign when
    // verifying GET /v1/staff/audit under agency RLS.
    await q(
      `insert into audit_log (at, actor, action, detail)
       values (now() - interval '2 minutes', 'system', 'SETTLED_BOOT_1', '{}'::jsonb),
              (now() - interval '2 minutes', 'system', 'SETTLED_BOOT_2', '{}'::jsonb)`,
    );

    // Seed an active shared rule release using lowercase jurisdiction 'us-pa' to verify
    // lookups normalize shape/case while stored agency records keep a consistent uppercase style.
    const sharedQuote =
      '7 CFR 273.9(a)(1): Gross monthly income limit shall be 200 percent of federal poverty level.';
    const sharedQuoteSha = crypto
      .createHash('sha256')
      .update(sharedQuote, 'utf8')
      .digest('hex');
    const sharedRule = {
      format: 'rule-record/1',
      id: 'snap.gross_income_limit',
      jurisdiction: 'us-pa',
      program: 'snap',
      kind: 'test',
      unit: 'bool',
      inputs: [{fact: 'gross_income_dollars', unit: 'dollars'}],
      versions: [
        {
          effective: {from: '2026-01-01', to: '2026-12-31'},
          status: 'active',
          legal_basis: [
            {
              citation: '7 CFR 273.9(a)(1)',
              quote: sharedQuote,
              quote_sha256: sharedQuoteSha,
            },
          ],
          evidence: {tier: 0},
          logic: {
            expr: {op: 'le', args: [{fact: 'gross_income_dollars'}, 2000]},
          },
        },
      ],
    };
    await q(
      `insert into shared_rule_releases
         (release_tag, repository, commit_sha, tag_sha, rule_count, program_count,
          jurisdiction_count, fact_count, programs_catalog, jurisdictions_catalog, facts_catalog, is_active)
       values ('v-e2e', 'test/rules', 'commit', 'tag', 1, 1, 1, 1, '[]', '[]', '[]', true)`,
    );
    await q(
      `insert into shared_rule_records
         (release_tag, rule_id, jurisdiction, program, record, content_sha256)
       values ('v-e2e', 'snap.gross_income_limit', 'US-PA', 'SNAP', $1::jsonb, $2)`,
      [
        JSON.stringify(sharedRule),
        crypto
          .createHash('sha256')
          .update(JSON.stringify(sharedRule), 'utf8')
          .digest('hex'),
      ],
    );

    // 1. Platform owner setup and agency provisioning (passing lowercase 'us_pa' and 'snap').
    const platformOwner = await dispatchHttp('POST', '/v1/staff/owner-setup', {
      env: platformEnv,
      body: {
        code: platformOwnerSetupCode,
        username: 'platform.owner',
        displayName: 'Platform Owner',
        password: 'river lantern copper meadow quartz',
      },
    });
    assert.equal(platformOwner.status, 201, JSON.stringify(platformOwner.body));
    const platformCookie = platformOwner.headers['set-cookie'].split(';')[0];

    const createdPa = await dispatchHttp(
      'POST',
      '/v1/platform-health/agencies',
      {
        env: platformEnv,
        headers: {cookie: platformCookie},
        body: {
          agencyKey: 'pa-dhs',
          displayName: 'Pennsylvania DHS',
          jurisdictionCode: 'us_pa',
          enabledPrograms: ['snap'],
          themeId: 'editorial',
          initialAdmin: {username: 'pa.admin', displayName: 'PA Admin'},
        },
      },
    );
    assert.equal(createdPa.status, 201, JSON.stringify(createdPa.body));
    assert.equal(createdPa.body.agency.jurisdictionCode, 'US-PA');
    assert.deepEqual(createdPa.body.agency.enabledPrograms, ['SNAP']);
    assert.equal(createdPa.body.agency.themeId, 'editorial');
    const paTempPassword = createdPa.body.initialAdmin.temporaryPassword;

    const createdPa2 = await dispatchHttp(
      'POST',
      '/v1/platform-health/agencies',
      {
        env: platformEnv,
        headers: {cookie: platformCookie},
        body: {
          agencyKey: 'pa-county',
          displayName: 'Allegheny County DHS',
          jurisdictionCode: 'us-pa',
          enabledPrograms: ['SNAP'],
          themeId: 'uswds',
          initialAdmin: {username: 'county.admin', displayName: 'County Admin'},
        },
      },
    );
    assert.equal(createdPa2.status, 201, JSON.stringify(createdPa2.body));

    // 2. Register domains and verify via DNS TXT challenge.
    const addDomain1 = await dispatchHttp(
      'POST',
      '/v1/platform-health/agencies/pa-dhs/domains',
      {
        env: platformEnv,
        headers: {cookie: platformCookie},
        body: {hostname: 'pa.example.test'},
      },
    );
    assert.equal(addDomain1.status, 201);
    const token1 = addDomain1.body.domain.verificationToken;

    // A preview without a configured agency gets the global theme, not a domain lookup.
    const unconfiguredTheme = await dispatchHttp('GET', '/v1/design-theme', {
      env: platformEnv,
      headers: {host: 'unverified.example.test'},
    });
    assert.equal(unconfiguredTheme.status, 200);
    assert.equal(unconfiguredTheme.body.success, true);
    assert.equal(unconfiguredTheme.body.themeId, DEFAULT_THEME_ID);
    assert.equal(unconfiguredTheme.body.agencyKey, undefined);
    const referenceData = await dispatchHttp('GET', '/v1/reference-data', {
      env: platformEnv,
      headers: {host: 'unverified.example.test'},
    });
    assert.equal(referenceData.status, 200);
    assert.equal(referenceData.body.success, true);
    const unconfiguredBranding = await dispatchHttp(
      'GET',
      '/v1/agency/branding',
      {
        env: platformEnv,
        headers: {host: 'unverified.example.test'},
      },
    );
    assert.equal(unconfiguredBranding.status, 503);
    const unconfiguredAgencyData = await dispatchHttp(
      'GET',
      '/v1/cases/CASE-SHARED/compliance',
      {
        env: platformEnv,
        headers: {host: 'unverified.example.test'},
      },
    );
    assert.equal(unconfiguredAgencyData.status, 503);

    // A configured agency scope is independent of the request Host header.
    const branding1 = await dispatchHttp('GET', '/v1/agency/branding', {
      headers: {host: 'county.example.test'},
    });
    assert.equal(branding1.status, 200);
    assert.equal(branding1.body.displayName, 'Pennsylvania DHS');
    assert.equal(branding1.body.themeId, 'editorial');
    const configuredTheme = await dispatchHttp('GET', '/v1/design-theme', {
      headers: {host: 'unverified.example.test'},
    });
    assert.equal(configuredTheme.status, 200);
    assert.equal(configuredTheme.body.themeId, 'editorial');
    assert.equal(configuredTheme.body.agencyKey, 'pa-dhs');
    const missingConfiguredScope = await dispatchHttp(
      'GET',
      '/v1/design-theme',
      {
        env: {...platformEnv, AGENCY_KEY: 'missing-agency'},
        headers: {host: 'unverified.example.test'},
      },
    );
    assert.equal(missingConfiguredScope.status, 503);

    // Verify domain1 with mock DNS TXT lookup.
    const verified1 = await verifyAgencyDomain(
      q,
      'pa-dhs',
      'pa.example.test',
      {id: 1, username: 'platform.owner'},
      async host => (host === addDomain1.body.domain.txtName ? [[token1]] : []),
    );
    assert.ok(verified1.verifiedAt, JSON.stringify(verified1));

    const addDomain2 = await dispatchHttp(
      'POST',
      '/v1/platform-health/agencies/pa-county/domains',
      {
        env: platformEnv,
        headers: {cookie: platformCookie},
        body: {hostname: 'county.example.test'},
      },
    );
    assert.equal(addDomain2.status, 201);
    const verified2 = await verifyAgencyDomain(
      q,
      'pa-county',
      'county.example.test',
      {id: 1, username: 'platform.owner'},
      async host =>
        host === addDomain2.body.domain.txtName
          ? [[addDomain2.body.domain.verificationToken]]
          : [],
    );
    assert.ok(verified2.verifiedAt, JSON.stringify(verified2));

    // 3. Explicit agency scopes return isolated branding independent of Host.
    const branding2 = await dispatchHttp('GET', '/v1/agency/branding', {
      env: countyEnv,
      headers: {host: 'pa.example.test'},
    });
    assert.equal(branding2.status, 200);
    assert.equal(branding2.body.displayName, 'Allegheny County DHS');
    assert.equal(branding2.body.themeId, 'uswds');

    // 4. PA Admin signs in, changes temporary password, lists shared rules, and creates an override.
    const firstSignIn = await dispatchHttp('POST', '/v1/staff/sign-in', {
      headers: {host: 'pa.example.test'},
      body: {username: 'pa.admin', password: paTempPassword},
    });
    assert.equal(firstSignIn.status, 200);
    const paCookie = firstSignIn.headers['set-cookie'].split(';')[0];
    const pwChange = await dispatchHttp('POST', '/v1/staff/password', {
      headers: {host: 'pa.example.test', cookie: paCookie},
      body: {
        currentPassword: paTempPassword,
        newPassword: 'cedar orchard lantern river stone',
      },
    });
    assert.equal(pwChange.status, 200);

    // Agency admin lists shared rules even though shared_rule_records stored lowercase 'us-pa'.
    const sharedList = await dispatchHttp(
      'GET',
      '/v1/staff/shared-rules/catalog',
      {
        headers: {host: 'pa.example.test', cookie: paCookie},
      },
    );
    assert.equal(sharedList.status, 200, JSON.stringify(sharedList.body));
    assert.equal(sharedList.body.records.length, 1);
    assert.equal(sharedList.body.records[0].ruleId, 'snap.gross_income_limit');

    // Freeform agency rule-override endpoints are not exposed.
    const overrideAttempt = await dispatchHttp(
      'PUT',
      '/v1/staff/shared-rules/overrides',
      {
        headers: {host: 'pa.example.test', cookie: paCookie},
        body: {
          ruleId: 'snap.gross_income_limit',
          jurisdiction: 'us-pa',
          record: sharedRule,
        },
      },
    );
    assert.equal(overrideAttempt.status, 404);

    // Evaluate against verified shared rules using lowercase 'us-pa' on pa-dhs and uppercase 'US-PA' on pa-county.
    const evalPa = await dispatchHttp(
      'POST',
      '/v1/staff/shared-rules/evaluate',
      {
        headers: {host: 'pa.example.test', cookie: paCookie},
        body: {
          ruleId: 'snap.gross_income_limit',
          jurisdiction: 'us-pa',
          effectiveOn: '2026-06-01',
          facts: {gross_income_dollars: 1800},
        },
      },
    );
    assert.equal(evalPa.status, 200, JSON.stringify(evalPa.body));
    assert.equal(
      evalPa.body.ruleSources['snap.gross_income_limit'],
      'shared_release',
    );
    assert.equal(evalPa.body.evaluation.status, 'resolved');
    assert.equal(evalPa.body.evaluation.value, true);

    const countySignIn = await dispatchHttp('POST', '/v1/staff/sign-in', {
      env: countyEnv,
      headers: {host: 'county.example.test'},
      body: {
        username: 'county.admin',
        password: createdPa2.body.initialAdmin.temporaryPassword,
      },
    });
    assert.equal(countySignIn.status, 200);
    const countyCookie = countySignIn.headers['set-cookie'].split(';')[0];
    assert.equal(
      (
        await dispatchHttp('POST', '/v1/staff/password', {
          env: countyEnv,
          headers: {host: 'county.example.test', cookie: countyCookie},
          body: {
            currentPassword: createdPa2.body.initialAdmin.temporaryPassword,
            newPassword: 'harbor meadow lantern silver pine',
          },
        })
      ).status,
      200,
    );

    const evalCounty = await dispatchHttp(
      'POST',
      '/v1/staff/shared-rules/evaluate',
      {
        env: countyEnv,
        headers: {host: 'county.example.test', cookie: countyCookie},
        body: {
          ruleId: 'snap.gross_income_limit',
          jurisdiction: 'US-PA',
          effectiveOn: '2026-06-01',
          facts: {gross_income_dollars: 2300},
        },
      },
    );
    assert.equal(evalCounty.status, 200, JSON.stringify(evalCounty.body));
    assert.equal(
      evalCounty.body.ruleSources['snap.gross_income_limit'],
      'shared_release',
    );
    assert.equal(evalCounty.body.evaluation.status, 'resolved');
    assert.equal(evalCounty.body.evaluation.value, false);

    // Multi-agency GET /v1/staff/audit with checkpoint signing enabled:
    // checkpoints sign and verify against the global audit_log without failing under agency RLS,
    // while each agency sees only its own audit entries.
    const {privateKey} = crypto.generateKeyPairSync('ed25519');
    const signingKeyPem = privateKey
      .export({type: 'pkcs8', format: 'pem'})
      .toString();
    const auditEnv = {
      AUDIT_CHECKPOINT_SIGNING_KEY: signingKeyPem,
      AGENCY_KEY: 'pa-dhs',
    };
    const paAudit = await dispatchHttp('GET', '/v1/staff/audit', {
      env: auditEnv,
      headers: {host: 'pa.example.test', cookie: paCookie},
    });
    assert.equal(paAudit.status, 200, JSON.stringify(paAudit.body));
    assert.equal(paAudit.body.check.checkpointMatches, true);
    assert.deepEqual(paAudit.body.check.changedEntryIds, []);
    assert.ok(paAudit.body.entries.length > 0);
    assert.ok(
      paAudit.body.entries.every(
        entry => !String(entry.actor).includes('county.admin'),
      ),
    );

    const countyAudit = await dispatchHttp('GET', '/v1/staff/audit', {
      env: {...auditEnv, AGENCY_KEY: 'pa-county'},
      headers: {host: 'county.example.test', cookie: countyCookie},
    });
    assert.equal(countyAudit.status, 200, JSON.stringify(countyAudit.body));
    assert.equal(countyAudit.body.check.checkpointMatches, true);
    assert.deepEqual(countyAudit.body.check.changedEntryIds, []);
    assert.ok(countyAudit.body.entries.length > 0);
    assert.ok(
      countyAudit.body.entries.every(
        entry => !String(entry.actor).includes('pa.admin'),
      ),
    );

    // Database CHECK constraints reject non-standard lowercase or underscored jurisdiction/program codes.
    await assert.rejects(
      q(
        `insert into shared_rule_records
           (release_tag, rule_id, jurisdiction, program, record, content_sha256)
         values ('v-e2e', 'snap.bad_jurisdiction', 'us-pa', 'SNAP', '{}'::jsonb, $1)`,
        ['b'.repeat(64)],
      ),
      /shared_rule_records_jurisdiction_format_check/,
    );
    await assert.rejects(
      q(
        `insert into shared_rule_records
           (release_tag, rule_id, jurisdiction, program, record, content_sha256)
         values ('v-e2e', 'snap.bad_program', 'US-PA', 'snap', '{}'::jsonb, $1)`,
        ['c'.repeat(64)],
      ),
      /shared_rule_records_program_format_check/,
    );

    // Legacy unassigned case remains invisible to agency queries.
    const paScoped = createAgencyScopedQuery(q, 'pa-dhs');
    const paCases = await paScoped('select case_id from tracked_cases');
    assert.deepEqual(paCases, []);
  } finally {
    await pg.close();
    await closeZ3Pool();
  }
});
