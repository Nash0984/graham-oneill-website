import crypto from 'node:crypto';
import {createAgencyScopedQuery} from '../src/eligibility/agency-isolation.js';
import {PROGRAM_CATALOG} from '../src/eligibility/program-catalog.js';
import {handle} from '../src/partner-reporting/routes.js';
import {hashPassword} from '../src/partner-reporting/staff-accounts.js';
import {ensureSchema, resetDemo} from '../src/partner-reporting/store.js';

export const DEFAULT_TEST_AGENCY = {
  agencyKey: 'test-agency',
  displayName: 'Test Benefits Agency',
  hostname: 'agency.example.test',
  jurisdictionCode: 'US',
  themeId: 'uswds',
};

export async function provisionTestAgency(q, options = {}) {
  const agencyKey = options.agencyKey || DEFAULT_TEST_AGENCY.agencyKey;
  const displayName = options.displayName || DEFAULT_TEST_AGENCY.displayName;
  const hostname = options.hostname || DEFAULT_TEST_AGENCY.hostname;
  const jurisdictionCode =
    options.jurisdictionCode || DEFAULT_TEST_AGENCY.jurisdictionCode;
  const themeId = options.themeId || DEFAULT_TEST_AGENCY.themeId;
  const enabledPrograms =
    options.enabledPrograms || PROGRAM_CATALOG.map(program => program.code);

  await ensureSchema(q);
  await q(
    `insert into agency_tenants
       (agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, status, created_by)
     values ($1, $2, $3, $4::text[], $5, 'active', 'test-fixture')
     on conflict (agency_key) do update set
       display_name = excluded.display_name,
       jurisdiction_code = excluded.jurisdiction_code,
       enabled_programs = excluded.enabled_programs,
       theme_id = excluded.theme_id,
       status = 'active',
       updated_at = now()`,
    [agencyKey, displayName, jurisdictionCode, enabledPrograms, themeId],
  );
  await q(
    `insert into agency_domains (hostname, agency_key, verification_token, verified_at, created_by)
     values ($1, $2, $3, now(), 'test-fixture')
     on conflict (hostname) do update set
       agency_key = excluded.agency_key,
       verified_at = now()`,
    [hostname, agencyKey, crypto.randomBytes(32).toString('base64url')],
  );

  const agencyQuery = createAgencyScopedQuery(q, agencyKey);
  if (options.seedDemo !== false) {
    await resetDemo(q, agencyQuery);
  }
  return {agencyKey, hostname, agencyQuery};
}

export async function provisionAgencyAdmin(
  q,
  {
    agencyKey = DEFAULT_TEST_AGENCY.agencyKey,
    username = 'owner',
    displayName = 'Agency Admin',
    password = 'river lantern copper meadow',
    programs = ['snap', 'medicaid'],
    isOwner = true,
    mustChangePassword = false,
  } = {},
) {
  const passwordHash = await hashPassword(password);
  const rows = await q(
    `insert into staff_users
       (agency_key, username, display_name, role, password_hash, is_owner, must_change_password)
     values ($1, $2, $3, 'admin', $4, $5, $6)
     returning id, username`,
    [
      agencyKey,
      username,
      displayName,
      passwordHash,
      isOwner,
      mustChangePassword,
    ],
  );
  const userId = rows[0].id;
  for (const program of programs) {
    await q(
      `insert into staff_program_assignments (agency_key, user_id, program)
       values ($1, $2, $3) on conflict do nothing`,
      [agencyKey, userId, program],
    );
  }
  return {userId, username, password};
}

export async function signInAgencyAdmin(
  agencyQuery,
  env,
  {
    agencyKey = DEFAULT_TEST_AGENCY.agencyKey,
    username = 'owner',
    password = 'river lantern copper meadow',
    ip = '127.0.0.1',
  } = {},
) {
  const res = await handle(
    {
      method: 'POST',
      path: '/v1/staff/sign-in',
      body: {username, password},
      rawBody: JSON.stringify({username, password}),
      headers: {},
      ip,
      agencyKey,
    },
    agencyQuery,
    {...env, AGENCY_KEY: agencyKey},
  );
  if (res.status !== 200) {
    throw new Error(
      `Test admin sign-in failed (${res.status}): ${JSON.stringify(res.body)}`,
    );
  }
  const cookie = res.headers['Set-Cookie'].split(';')[0];
  return {cookie, headers: {cookie}, user: res.body.user};
}
