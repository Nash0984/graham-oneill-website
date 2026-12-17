import {handle} from './partner-reporting/routes.js';
import {checkOwnerBootstrapState} from './partner-reporting/staff-accounts.js';
import {
  describeOwnerSetupAtStartup,
  ensureOwnerSetupCode,
} from './partner-reporting/owner-setup-code.js';
import {resolveDatabaseUrl} from './database-url.js';
import {startPlatformHealthMaintenance} from './platform-health/routes.js';

import {createPgQuery} from './pg-client.js';

import {
  createAgencyScopedQuery,
  isAgencyTenancySchemaReady,
  resolveAgencyForKey,
} from './eligibility/agency-isolation.js';

export {
  resolveDatabaseUrl,
  shouldStartPeriodicDatabaseJobs,
} from './database-url.js';
export {checkOwnerBootstrapState};

// At start: makes the one-time owner setup code when no owner exists, and says what the operator needs to know.
// Returns { level, message, extra? } to log, or null. A database without the code table yet is reported, not fatal.
export async function prepareOwnerSetup(query, env = {}) {
  const envCodeSet =
    typeof env.OWNER_SETUP_CODE === 'string' && env.OWNER_SETUP_CODE !== '';
  try {
    const {ownerExists} = await checkOwnerBootstrapState(query);
    const issued = await ensureOwnerSetupCode(query);
    return describeOwnerSetupAtStartup({ownerExists, issued, envCodeSet});
  } catch (err) {
    if (err && err.code === '42P01')
      return {
        level: 'warn',
        message:
          'No owner setup code could be made: the database needs its latest schema update (migration 0017_partner_mobile_accounts).',
      };
    throw err;
  }
}

const MAX_REQUEST_BYTES = 1024 * 1024;

let cachedConnectionString;
let cachedQuery;

export function getPostgresQuery(connectionString) {
  if (!connectionString) {
    throw new Error('Neither NEON_DATABASE_URL nor DATABASE_URL is configured');
  }

  if (!cachedQuery || cachedConnectionString !== connectionString) {
    cachedConnectionString = connectionString;
    cachedQuery = createPgQuery(connectionString);
  }

  return cachedQuery;
}

export {startPlatformHealthMaintenance};

function firstHeaderValue(value) {
  if (Array.isArray(value)) return firstHeaderValue(value[0]);
  if (typeof value !== 'string') return '';
  return value.split(',')[0]?.trim() || '';
}

function resolvePublicOrigin(req, configuredOrigin) {
  if (configuredOrigin) return configuredOrigin.replace(/\/+$/, '');

  const rawProto =
    firstHeaderValue(req.headers['x-forwarded-proto']) ||
    req.protocol ||
    'http';
  const proto = rawProto === 'https' ? 'https' : 'http';
  const host =
    firstHeaderValue(req.headers['x-forwarded-host']) ||
    firstHeaderValue(req.headers.host);
  return host ? `${proto}://${host}` : undefined;
}

export async function checkDatabaseReadiness(options = {}) {
  const runtimeEnv = options.env || process.env;
  const dbUrl = resolveDatabaseUrl(runtimeEnv);
  const query = options.query || (dbUrl ? getPostgresQuery(dbUrl) : null);
  if (!query) return false;

  try {
    const rows = await query(
      `select
        to_regclass('public.agency_records') as agency_records,
        to_regclass('public.audit_checkpoints') as audit_checkpoints,
        to_regclass('public.audit_log') as audit_log,
        to_regclass('public.case_contact_preferences') as case_contact_preferences,
        to_regclass('public.case_correspondence') as case_correspondence,
        to_regclass('public.case_program_status') as case_program_status,
        to_regclass('public.client_notices') as client_notices,
        to_regclass('public.ledger_rows') as ledger_rows,
        to_regclass('public.notice_deliveries') as notice_deliveries,
        to_regclass('public.partner_consents') as partner_consents,
        to_regclass('public.partner_keys') as partner_keys,
        to_regclass('public.partners') as partners,
        to_regclass('public.policy_rule_packages') as policy_rule_packages,
        to_regclass('public.policy_rule_publication_lock') as policy_rule_publication_lock,
        to_regclass('public.policy_rule_sources') as policy_rule_sources,
        to_regclass('public.policy_rule_validations') as policy_rule_validations,
        to_regclass('public.person_access') as person_access,
        to_regclass('public.person_codes') as person_codes,
        to_regclass('public.person_sessions') as person_sessions,
        to_regclass('public.platform_deployments') as platform_deployments,
        to_regclass('public.platform_health_alerts') as platform_health_alerts,
        to_regclass('public.platform_health_buckets') as platform_health_buckets,
        to_regclass('public.platform_health_settings') as platform_health_settings,
        to_regclass('public.platform_program_retention_schedules') as platform_program_retention_schedules,
        to_regclass('public.platform_retention_periods') as platform_retention_periods,
        to_regclass('public.rate_hits') as rate_hits,
        to_regclass('public.seen_request_ids') as seen_request_ids,
        to_regclass('public.staff_program_assignments') as staff_program_assignments,
        to_regclass('public.staff_sessions') as staff_sessions,
        to_regclass('public.staff_users') as staff_users,
        to_regclass('public.submissions') as submissions,
        to_regclass('public.tracked_cases') as tracked_cases`,
    );

    return Boolean(rows[0]) && Object.values(rows[0]).every(Boolean);
  } catch {
    return false;
  }
}

export async function dispatchPartnerApi(req, res, clientIp, options = {}) {
  const runtimeEnv = options.env || process.env;
  const dbUrl = resolveDatabaseUrl(runtimeEnv);
  const unscopedQuery =
    options.query || (dbUrl ? getPostgresQuery(dbUrl) : null);
  const query =
    options.signal && typeof unscopedQuery?.withAbortSignal === 'function'
      ? unscopedQuery.withAbortSignal(options.signal)
      : unscopedQuery;
  const requiresDatabase =
    req.method !== 'OPTIONS' &&
    !(req.method === 'GET' && req.path === '/openapi.json');
  if (!query && requiresDatabase) {
    return res.status(503).set('Cache-Control', 'no-store').json({
      success: false,
      error: 'The reporting service is not configured.',
    });
  }
  const routeAllowsPlatformScope =
    req.method === 'OPTIONS' ||
    req.path.startsWith('/v1/platform-health/') ||
    req.path === '/v1/staff/owner-setup' ||
    req.path === '/v1/staff/owner-setup/status' ||
    req.path === '/v1/staff/users' ||
    req.path.startsWith('/v1/staff/users/') ||
    req.path === '/v1/staff/sign-in' ||
    req.path === '/v1/staff/sign-out' ||
    req.path === '/v1/staff/session' ||
    req.path === '/v1/staff/password' ||
    (req.method === 'GET' &&
      (req.path === '/openapi.json' ||
        req.path === '/v1/health' ||
        req.path === '/v1/reference-data' ||
        req.path === '/v1/design-theme')) ||
    (req.method === 'POST' && req.path === '/v1/design-theme');
  const configuredAgencyKey =
    typeof runtimeEnv.AGENCY_KEY === 'string' && runtimeEnv.AGENCY_KEY.length
      ? runtimeEnv.AGENCY_KEY
      : null;
  const isPublicBrandingRead =
    req.method === 'GET' && req.path === '/v1/design-theme';
  if (!routeAllowsPlatformScope && !configuredAgencyKey) {
    return res.status(503).set('Cache-Control', 'no-store').json({
      success: false,
      error: 'An agency scope is not configured for this service.',
    });
  }
  let agencySchemaReady = true;
  if (configuredAgencyKey && query) {
    agencySchemaReady = await isAgencyTenancySchemaReady(query);
    if (
      !agencySchemaReady &&
      (!routeAllowsPlatformScope || isPublicBrandingRead)
    ) {
      return res.status(503).set('Cache-Control', 'no-store').json({
        success: false,
        error: 'Agency scope is not available.',
      });
    }
  }
  const agency =
    query && configuredAgencyKey && agencySchemaReady
      ? await resolveAgencyForKey(query, configuredAgencyKey)
      : null;
  if (configuredAgencyKey && isPublicBrandingRead && !agency) {
    return res.status(503).set('Cache-Control', 'no-store').json({
      success: false,
      error: 'The configured agency scope is unavailable.',
    });
  }
  if (!routeAllowsPlatformScope && !agency) {
    return res.status(503).set('Cache-Control', 'no-store').json({
      success: false,
      error: 'An agency scope is not configured for this service.',
    });
  }
  const agencyQuery = agency
    ? createAgencyScopedQuery(query, agency.agency_key)
    : query;
  const rawBody =
    req.method === 'GET' || !Buffer.isBuffer(req.body)
      ? Buffer.alloc(0)
      : req.body;
  let body = null;
  if (rawBody.length) {
    try {
      body = JSON.parse(rawBody.toString('utf8'));
    } catch {
      body = null;
    }
  }

  const out = await handle(
    {
      method: req.method,
      path: req.path,
      signal: options.signal,
      query: req.query || {},
      headers: req.headers,
      body,
      rawBody,
      ip: clientIp,
      agencyKey: agency?.agency_key || null,
      platformHealthMode: !agency,
    },
    agencyQuery,
    {
      NODE_ENV: runtimeEnv.NODE_ENV,
      RECORDING_ENVIRONMENT: runtimeEnv.RECORDING_ENVIRONMENT,
      RECORDING_DATABASE_URL: runtimeEnv.RECORDING_DATABASE_URL,
      AUDIT_CHECKPOINT_SIGNING_KEY: runtimeEnv.AUDIT_CHECKPOINT_SIGNING_KEY,
      PUBLIC_ORIGIN: resolvePublicOrigin(req, runtimeEnv.PUBLIC_ORIGIN),
      TELNYX_API_KEY: runtimeEnv.TELNYX_API_KEY,
      TELNYX_FROM_NUMBER: runtimeEnv.TELNYX_FROM_NUMBER,
      TELNYX_MESSAGING_PROFILE_ID: runtimeEnv.TELNYX_MESSAGING_PROFILE_ID,
      TELNYX_PUBLIC_KEY: runtimeEnv.TELNYX_PUBLIC_KEY,
      TELNYX_EMAIL_FROM_ADDRESS: runtimeEnv.TELNYX_EMAIL_FROM_ADDRESS,
      TELNYX_EMAIL_REPLY_TO: runtimeEnv.TELNYX_EMAIL_REPLY_TO,
      TELNYX_EMAIL_INBOX_ID: runtimeEnv.TELNYX_EMAIL_INBOX_ID,
      CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1:
        runtimeEnv.CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1,
      LOB_API_KEY: runtimeEnv.LOB_API_KEY,
      LOB_WEBHOOK_SECRET: runtimeEnv.LOB_WEBHOOK_SECRET,
      LOB_FROM_NAME: runtimeEnv.LOB_FROM_NAME,
      LOB_FROM_ADDRESS_LINE1: runtimeEnv.LOB_FROM_ADDRESS_LINE1,
      LOB_FROM_ADDRESS_LINE2: runtimeEnv.LOB_FROM_ADDRESS_LINE2,
      LOB_FROM_CITY: runtimeEnv.LOB_FROM_CITY,
      LOB_FROM_STATE: runtimeEnv.LOB_FROM_STATE,
      LOB_FROM_ZIP: runtimeEnv.LOB_FROM_ZIP,
      IRS_VITA_EFIN: runtimeEnv.IRS_VITA_EFIN,
      IRS_MEF_SOFTWARE_ID: runtimeEnv.IRS_MEF_SOFTWARE_ID,
      AGENCY_KEY: agency?.agency_key || null,
      AUDIT_CHECKPOINT_QUERY: query,
    },
  );

  if (options.signal?.aborted || res.destroyed) return;

  const headers = {
    'Cache-Control': 'no-store',
    ...(out.headers || {}),
  };
  res.status(out.status).set(headers);

  if (out.text !== undefined) {
    return res.type('text/plain; charset=utf-8').send(out.text);
  }
  if (out.body === null) {
    return res.end();
  }
  return res.type('application/json').send(JSON.stringify(out.body));
}

export {MAX_REQUEST_BYTES};
