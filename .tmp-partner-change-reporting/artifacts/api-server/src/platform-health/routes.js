import crypto from 'node:crypto';
import {audit} from '../partner-reporting/audit-log.js';
import {currentStaff} from '../partner-reporting/staff-accounts.js';
import {PROGRAM_CATALOG} from '../eligibility/program-catalog.js';
import {THEME_OPTIONS} from '@workspace/design-tokens';
import {getAgencyScopeOptions} from '../eligibility/shared-rule-store.js';
import {
  addAgencyDomain,
  createAgency,
  isAgencyTenancySchemaReady,
  listAgencies,
  setAgencyStatus,
  updateAgency,
  verifyAgencyDomain,
} from '../eligibility/agency-isolation.js';
import {
  computeRetentionExpiry,
  getRetentionPolicy,
  isValidRetentionSchedule,
  isProgramScheduleReady,
  listRetentionPolicies,
  retentionPolicyCoverage,
  RETENTION_AUTHORITY_TYPES,
  RETENTION_CLOCK_TYPES,
} from './retention-policy.js';

const PROGRAM_CODES = new Set(PROGRAM_CATALOG.map(program => program.code));
const ROUTE_GROUPS = new Set([
  'public_application',
  'eligibility',
  'partner_report',
  'staff_work',
  'authentication',
  'other',
]);
const METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);
const HOLD_REASONS = new Set([
  'audit',
  'litigation',
  'claim',
  'investigation',
  'other',
]);
const SCHEDULE_CLOCKS = new Set(RETENTION_CLOCK_TYPES);
const SCHEDULE_AUTHORITY_TYPES = new Set(
  RETENTION_AUTHORITY_TYPES.filter(type => type !== 'unverified'),
);
const WINDOWS = new Map([
  ['1h', '1 hour'],
  ['24h', '24 hours'],
  ['7d', '7 days'],
  ['30d', '30 days'],
]);
const SAFE_ID = /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/;
const PERIOD_KEY = /^(?:\d{4}|\d{4}-\d{2}|FY\d{4}|TY\d{4})$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const SECRET_TOKEN = /^[A-Za-z0-9_-]{43,128}$/;
const HASH = value => crypto.createHash('sha256').update(value).digest('hex');
const response = (status, body) => ({status, body});

function decodeAgencyPathSegment(raw) {
  try {
    const value = decodeURIComponent(raw);
    return value.length > 0 && value.length <= 253 ? value : null;
  } catch {
    return null;
  }
}

async function handleAgencyAdministration(q, req, staff) {
  const {method, path} = req;
  if (method === 'GET' && path === '/v1/platform-health/agencies/options') {
    const scopeOptions = await getAgencyScopeOptions(q);
    if (scopeOptions.errorStatus) {
      return response(scopeOptions.errorStatus, {
        success: false,
        error: scopeOptions.error,
      });
    }
    const supportedPrograms = new Set(
      Object.values(scopeOptions.programsByJurisdiction).flat(),
    );
    return response(200, {
      success: true,
      releaseTag: scopeOptions.releaseTag,
      jurisdictions: scopeOptions.jurisdictions,
      programsByJurisdiction: scopeOptions.programsByJurisdiction,
      programs: PROGRAM_CATALOG.filter(program =>
        supportedPrograms.has(program.code),
      ).map(({code, fullName, category}) => ({code, fullName, category})),
      themes: THEME_OPTIONS,
    });
  }
  if (method === 'GET' && path === '/v1/platform-health/agencies') {
    return response(200, {success: true, agencies: await listAgencies(q)});
  }
  if (method === 'POST' && path === '/v1/platform-health/agencies') {
    if (
      !(await isAgencyTenancySchemaReady(q, {
        requireRuntimeMembership: false,
        requireBypassRls: true,
      }))
    ) {
      return response(503, {
        success: false,
        error:
          'Apply the agency tenancy migration to the shared agency database before provisioning agencies.',
      });
    }
    const result = await createAgency(q, req.body, staff);
    if (result?.errorStatus) {
      return response(result.errorStatus, {
        success: false,
        error: result.error,
        ...(result.details ? {details: result.details} : {}),
      });
    }
    return response(201, {success: true, ...result});
  }

  const domainVerification =
    method === 'POST'
      ? path.match(
          /^\/v1\/platform-health\/agencies\/([^/]+)\/domains\/([^/]+)\/verify$/,
        )
      : null;
  if (domainVerification) {
    const agencyKey = decodeAgencyPathSegment(domainVerification[1]);
    const hostname = decodeAgencyPathSegment(domainVerification[2]);
    if (!agencyKey || !hostname)
      return response(400, {
        success: false,
        error: 'Invalid agency or hostname path.',
      });
    if (req.body && (!object(req.body) || Object.keys(req.body).length > 0)) {
      return response(422, {
        success: false,
        error: 'The domain verification request does not accept a body.',
      });
    }
    const result = await verifyAgencyDomain(q, agencyKey, hostname, staff);
    if (result?.errorStatus)
      return response(result.errorStatus, {
        success: false,
        error: result.error,
      });
    return response(200, {success: true, ...result});
  }

  const domainRegistration =
    method === 'POST'
      ? path.match(/^\/v1\/platform-health\/agencies\/([^/]+)\/domains$/)
      : null;
  if (domainRegistration) {
    const agencyKey = decodeAgencyPathSegment(domainRegistration[1]);
    if (!agencyKey)
      return response(400, {success: false, error: 'Invalid agency key.'});
    if (
      !object(req.body) ||
      Object.keys(req.body).length !== 1 ||
      typeof req.body.hostname !== 'string'
    ) {
      return response(422, {
        success: false,
        error: 'Send only hostname as a string.',
      });
    }
    const result = await addAgencyDomain(
      q,
      agencyKey,
      req.body?.hostname,
      staff,
    );
    if (result?.errorStatus)
      return response(result.errorStatus, {
        success: false,
        error: result.error,
      });
    return response(201, {success: true, ...result});
  }

  const agencyStatus =
    method === 'PUT'
      ? path.match(/^\/v1\/platform-health\/agencies\/([^/]+)\/active$/)
      : null;
  if (agencyStatus) {
    const agencyKey = decodeAgencyPathSegment(agencyStatus[1]);
    if (!agencyKey)
      return response(400, {success: false, error: 'Invalid agency key.'});
    const body = req.body;
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      typeof body.active !== 'boolean'
    ) {
      return response(422, {
        success: false,
        error: 'Send only active as true or false.',
      });
    }
    const result = await setAgencyStatus(q, agencyKey, body.active, staff);
    if (result?.errorStatus)
      return response(result.errorStatus, {
        success: false,
        error: result.error,
      });
    return response(200, {success: true, ...result});
  }

  const agencyConfiguration =
    method === 'PUT'
      ? path.match(/^\/v1\/platform-health\/agencies\/([^/]+)$/)
      : null;
  if (agencyConfiguration) {
    const agencyKey = decodeAgencyPathSegment(agencyConfiguration[1]);
    if (!agencyKey)
      return response(400, {success: false, error: 'Invalid agency key.'});
    const result = await updateAgency(q, req.body, staff, agencyKey);
    if (result?.errorStatus) {
      return response(result.errorStatus, {
        success: false,
        error: result.error,
        ...(result.details ? {details: result.details} : {}),
      });
    }
    return response(200, {success: true, ...result});
  }
  return null;
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function exactKeys(value, allowed) {
  return object(value) && Object.keys(value).every(key => allowed.has(key));
}

function validDate(value) {
  if (typeof value !== 'string' || !DATE_ONLY.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function dateOnly(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'string') return value.slice(0, 10);
  return null;
}

function validPeriodKey(value) {
  if (typeof value !== 'string' || !PERIOD_KEY.test(value)) return false;
  if (/^\d{4}-\d{2}$/.test(value)) {
    const month = Number(value.slice(5, 7));
    return month >= 1 && month <= 12;
  }
  return true;
}

function validTimestamp(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(?:\.\d{3})?Z$/.test(value)
  ) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.getUTCMilliseconds() !== 0
    ? null
    : date;
}

function validBucket(bucket, now = new Date()) {
  const date = validTimestamp(bucket);
  if (!date) return null;
  const drift = now.getTime() - date.getTime();
  return drift >= -60_000 && drift <= 24 * 60 * 60 * 1000 ? date : null;
}

function actor(staff) {
  return `platform-user:${staff.id}`;
}

function staffRoleAllowed(staff) {
  return (
    staff?.role === 'admin' ||
    staff?.role === 'platform_operator' ||
    staff?.role === 'platform_admin'
  );
}

function adminAllowed(staff) {
  return staff?.role === 'admin' || staff?.role === 'platform_admin';
}

function safeDeployment(row) {
  return {
    id: row.id,
    displayName: row.display_name,
    programCodes: row.program_codes,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function safePeriod(row) {
  return {
    deploymentId: row.deployment_id,
    programCode: row.program_code,
    periodKey: row.period_key,
    periodStartDate: row.period_start_date,
    periodEndDate: row.period_end_date,
    status: row.status,
    retentionAnchorDate: row.retention_anchor_date,
    scopeConfirmed: row.scope_confirmed,
    holdActive: row.hold_active,
    holdReasonCode: row.hold_reason_code,
    updatedAt: row.updated_at,
  };
}

function safeRetentionSchedule(row) {
  return {
    deploymentId: row.deployment_id,
    programCode: row.program_code,
    recordScope: row.record_scope,
    authorityType: row.authority_type,
    authorityReference: row.authority_reference,
    sourceUrl: row.source_url,
    clockType: row.clock_type,
    retentionMonths: row.retention_months,
    updatedAt: row.updated_at,
  };
}

function schedulePath(path) {
  const match = path.match(
    /^\/v1\/platform-health\/deployments\/([^/]+)\/programs\/([^/]+)\/retention$/,
  );
  if (!match) return null;
  try {
    return match.slice(1).map(decodeURIComponent);
  } catch {
    return null;
  }
}

function parseIngestBody(body) {
  const allowed = new Set([
    'programCode',
    'periodKey',
    'bucketStart',
    'routeGroup',
    'method',
    'statusClass',
    'requestCount',
    'errorCount',
    'durationTotalMs',
    'durationMaxMs',
  ]);
  if (!exactKeys(body, allowed) || Object.keys(body).length !== allowed.size)
    return null;
  if (
    typeof body.programCode !== 'string' ||
    !PROGRAM_CODES.has(body.programCode) ||
    !validPeriodKey(body.periodKey) ||
    typeof body.routeGroup !== 'string' ||
    !ROUTE_GROUPS.has(body.routeGroup) ||
    typeof body.method !== 'string' ||
    !METHODS.has(body.method) ||
    ![2, 3, 4, 5].includes(body.statusClass) ||
    !Number.isSafeInteger(body.requestCount) ||
    body.requestCount < 1 ||
    body.requestCount > 50_000 ||
    !Number.isSafeInteger(body.errorCount) ||
    body.errorCount < 0 ||
    body.errorCount > body.requestCount ||
    (body.statusClass < 4 && body.errorCount !== 0) ||
    (body.statusClass >= 4 && body.errorCount !== body.requestCount) ||
    !Number.isSafeInteger(body.durationTotalMs) ||
    body.durationTotalMs < 0 ||
    body.durationTotalMs > 3_600_000_000 ||
    !Number.isSafeInteger(body.durationMaxMs) ||
    body.durationMaxMs < 0 ||
    body.durationMaxMs > 300_000
  ) {
    return null;
  }
  const bucketDate = validBucket(body.bucketStart);
  if (!bucketDate) return null;
  return {...body, bucketDate};
}

function parseWindow(value) {
  return typeof value === 'string' && WINDOWS.has(value) ? value : '24h';
}

function urlPeriodPath(path) {
  const match = path.match(
    /^\/v1\/platform-health\/periods\/([^/]+)\/([^/]+)\/([^/]+)$/,
  );
  if (!match) return null;
  try {
    return match.slice(1).map(decodeURIComponent);
  } catch {
    return null;
  }
}

function isVerifiedScope(policy, scope, schedule) {
  return isProgramScheduleReady(policy.programCode, scope, schedule);
}

async function getDeploymentRetentionSchedule(q, deploymentId, programCode) {
  const rows = await q(
    `select deployment_id, program_code, record_scope, authority_type, authority_reference,
            source_url, clock_type, retention_months, updated_at
     from platform_program_retention_schedules
     where deployment_id = $1 and program_code = $2`,
    [deploymentId, programCode],
  );
  return rows[0] ? safeRetentionSchedule(rows[0]) : null;
}

const RATE_WINDOW_MS = 60_000;
const MAX_TRACKED_BUCKETS = 10_000;
const MAX_HITS_PER_BUCKET = 1_000;

// In-memory limiter shared by all requests in a process. Memory is bounded: a bucket keeps at most
// MAX_HITS_PER_BUCKET timestamps, and past maxBuckets the least recently used bucket is dropped.
export function createPlatformHealthRateCheck(
  maxBuckets = MAX_TRACKED_BUCKETS,
) {
  const hitTimes = new Map();
  return async (_query, bucket) => {
    const key = HASH(bucket);
    const now = Date.now();
    const prior = (hitTimes.get(key) || []).filter(
      time => now - time < RATE_WINDOW_MS,
    );
    prior.push(now);
    if (prior.length > MAX_HITS_PER_BUCKET) prior.shift();
    hitTimes.delete(key);
    hitTimes.set(key, prior);
    if (hitTimes.size > maxBuckets)
      hitTimes.delete(hitTimes.keys().next().value);
    return prior.length;
  };
}

export async function purgeExpiredHealthData(q) {
  const removed = await q(
    `delete from platform_health_buckets b
     where b.expires_at is not null
       and b.expires_at <= now()
       and not exists (
         select 1 from platform_retention_periods p
         where p.deployment_id = b.deployment_id
           and p.program_code = b.program_code
           and p.period_key = b.period_key
           and p.hold_active = true
       )
     returning b.deployment_id`,
  );
  return removed.length;
}

export function startPlatformHealthMaintenance({query, logger}) {
  const run = async () => {
    try {
      await purgeExpiredHealthData(query);
      await refreshPlatformHealthAlerts(query);
    } catch (error) {
      logger.error(
        {
          component: 'platform-health-maintenance',
          errorType: error instanceof Error ? error.name : 'UnknownError',
        },
        'Platform health maintenance failed',
      );
    }
  };
  void run();
  const timer = setInterval(() => void run(), 5 * 60_000);
  timer.unref();
  return timer;
}

export async function refreshPlatformHealthAlerts(q, now = new Date()) {
  const settingsRows = await q(
    `select error_rate_percent, error_window_minutes, stale_after_minutes
     from platform_health_settings where id = 1`,
  );
  if (!settingsRows.length)
    throw new Error('Platform health alert settings are missing.');
  const settings = settingsRows[0];
  const windowStart = new Date(
    now.getTime() - Number(settings.error_window_minutes) * 60_000,
  ).toISOString();
  const staleBefore = new Date(
    now.getTime() - Number(settings.stale_after_minutes) * 60_000,
  ).toISOString();
  const activeScopes = await q(
    `select d.id as deployment_id, d.display_name, p.program_code
     from platform_deployments d
     join platform_retention_periods p on p.deployment_id = d.id
     join platform_program_retention_schedules s
       on s.deployment_id = p.deployment_id and s.program_code = p.program_code
     where d.active = true and p.scope_confirmed = true
       and s.authority_type <> 'unverified'
       and p.status = 'active'
       and p.program_code = any(d.program_codes)
       and not exists (
         select 1 from platform_retention_periods newer
         where newer.deployment_id = p.deployment_id
           and newer.program_code = p.program_code
           and newer.period_key > p.period_key
       )`,
  );

  for (const scope of activeScopes) {
    const eventRows = await q(
      `select coalesce(sum(request_count), 0)::bigint as requests,
              coalesce(sum(error_count), 0)::bigint as errors,
              max(bucket_start) as last_seen
       from platform_health_buckets
       where deployment_id = $1 and program_code = $2
         and bucket_start >= $3
         and (expires_at is null or expires_at > now()
           or exists (
             select 1 from platform_retention_periods hold
             where hold.deployment_id = platform_health_buckets.deployment_id
               and hold.program_code = platform_health_buckets.program_code
               and hold.period_key = platform_health_buckets.period_key
               and hold.hold_active = true
           ))`,
      [scope.deployment_id, scope.program_code, windowStart],
    );
    const values = eventRows[0] || {};
    const total = Number(values.requests || 0);
    const errors = Number(values.errors || 0);
    const lastSeen = values.last_seen
      ? new Date(values.last_seen).toISOString()
      : null;
    const alertKey = `stale:${scope.deployment_id}:${scope.program_code}`;
    if (!lastSeen || lastSeen < staleBefore) {
      const firstSeen = lastSeen || staleBefore;
      await q(
        `insert into platform_health_alerts
          (alert_key, severity, deployment_id, program_code, alert_type, summary, first_seen, last_seen)
         values ($1, 'warning', $2, $3, 'data_stale', 'No recent service health check was received.', $4, $5)
         on conflict (alert_key) do update set
           status = case when platform_health_alerts.status = 'resolved' then 'open' else platform_health_alerts.status end,
           last_seen = excluded.last_seen,
           resolved_at = null,
           resolved_by = null,
           updated_at = now()`,
        [
          alertKey,
          scope.deployment_id,
          scope.program_code,
          firstSeen,
          now.toISOString(),
        ],
      );
    } else {
      await q(
        `update platform_health_alerts
         set status = 'resolved', resolved_at = now(), resolved_by = 'system', updated_at = now()
         where alert_key = $1 and status in ('open','acknowledged')`,
        [alertKey],
      );
    }

    const rate = total ? (errors / total) * 100 : 0;
    const errorKey = `error-rate:${scope.deployment_id}:${scope.program_code}`;
    if (total > 0 && rate > Number(settings.error_rate_percent)) {
      const severity =
        rate >= Number(settings.error_rate_percent) * 2
          ? 'critical'
          : 'warning';
      const summary = `Health-check error rate is ${rate.toFixed(1)}% over the configured window.`;
      await q(
        `insert into platform_health_alerts
          (alert_key, severity, deployment_id, program_code, alert_type, summary, first_seen, last_seen)
         values ($1, $2, $3, $4, 'error_rate', $5, $6, $7)
         on conflict (alert_key) do update set
           severity = excluded.severity,
           status = case when platform_health_alerts.status = 'resolved' then 'open' else platform_health_alerts.status end,
           summary = excluded.summary,
           last_seen = excluded.last_seen,
           resolved_at = null,
           resolved_by = null,
           updated_at = now()`,
        [
          errorKey,
          severity,
          scope.deployment_id,
          scope.program_code,
          summary,
          windowStart,
          now.toISOString(),
        ],
      );
    } else {
      await q(
        `update platform_health_alerts
         set status = 'resolved', resolved_at = now(), resolved_by = 'system', updated_at = now()
         where alert_key = $1 and status in ('open','acknowledged')`,
        [errorKey],
      );
    }
  }
}

async function getOverview(q, queryParams) {
  const windowKey = parseWindow(queryParams.window);
  const interval = WINDOWS.get(windowKey);
  const start = new Date(
    Date.now() -
      (windowKey === '1h'
        ? 60 * 60_000
        : windowKey === '24h'
          ? 24 * 60 * 60_000
          : windowKey === '7d'
            ? 7 * 24 * 60 * 60_000
            : 30 * 24 * 60 * 60_000),
  ).toISOString();
  await refreshPlatformHealthAlerts(q);
  const rows = await q(
    `select deployment_id, program_code,
            sum(request_count)::bigint as checks,
            sum(error_count)::bigint as errors,
            case when sum(request_count) = 0 then 0
              else sum(duration_total_ms)::numeric / sum(request_count) end as mean_duration_ms,
            max(bucket_start) as last_seen
     from platform_health_buckets
     where bucket_start >= $1
       and (
         expires_at is null or expires_at > now()
         or exists (
           select 1 from platform_retention_periods hold
           where hold.deployment_id = platform_health_buckets.deployment_id
             and hold.program_code = platform_health_buckets.program_code
             and hold.period_key = platform_health_buckets.period_key
             and hold.hold_active = true
         )
       )
     group by deployment_id, program_code
     order by deployment_id, program_code`,
    [start],
  );
  const series = await q(
    `select to_timestamp(floor(extract(epoch from bucket_start) / 300) * 300) as at,
            sum(request_count)::bigint as checks,
            sum(error_count)::bigint as errors,
            case when sum(request_count) = 0 then 0
              else sum(duration_total_ms)::numeric / sum(request_count) end as mean_duration_ms
     from platform_health_buckets
     where bucket_start >= $1
       and ((expires_at is null or expires_at > now())
         or exists (
           select 1 from platform_retention_periods hold
           where hold.deployment_id = platform_health_buckets.deployment_id
             and hold.program_code = platform_health_buckets.program_code
             and hold.period_key = platform_health_buckets.period_key
             and hold.hold_active = true
         ))
     group by 1 order by 1`,
    [start],
  );
  const alerts = await q(
    `select id, severity, status, deployment_id, program_code, alert_type, summary,
            first_seen, last_seen, acknowledged_at, resolved_at
     from platform_health_alerts
     where status in ('open','acknowledged')
     order by case severity when 'critical' then 0 else 1 end, last_seen desc
     limit 100`,
  );
  const deployments = await q(
    'select id, display_name, program_codes, active from platform_deployments order by display_name',
  );
  const checks = rows.reduce((sum, row) => sum + Number(row.checks || 0), 0);
  const errors = rows.reduce((sum, row) => sum + Number(row.errors || 0), 0);
  return {
    success: true,
    window: windowKey,
    windowLabel: interval,
    generatedAt: new Date().toISOString(),
    totals: {
      checks,
      errors,
      errorRatePercent: checks
        ? Number(((errors / checks) * 100).toFixed(2))
        : 0,
      activeDeployments: deployments.filter(deployment => deployment.active)
        .length,
    },
    deployments: deployments.map(safeDeployment),
    byProgram: rows.map(row => ({
      deploymentId: row.deployment_id,
      programCode: row.program_code,
      checks: Number(row.checks || 0),
      errors: Number(row.errors || 0),
      meanDurationMs: Number(row.mean_duration_ms || 0),
      lastSeen: row.last_seen,
    })),
    series: series.map(row => ({
      at: row.at,
      checks: Number(row.checks || 0),
      errors: Number(row.errors || 0),
      meanDurationMs: Number(row.mean_duration_ms || 0),
    })),
    alerts,
  };
}

async function getRetention(q) {
  const [periods, schedules] = await Promise.all([
    q(
      `select deployment_id, program_code, period_key, period_start_date, period_end_date,
            status, retention_anchor_date,
            scope_confirmed, hold_active, hold_reason_code, updated_at
     from platform_retention_periods
     order by deployment_id, program_code, period_key desc`,
    ),
    q(
      `select deployment_id, program_code, record_scope, authority_type, authority_reference,
              source_url, clock_type, retention_months, updated_at
       from platform_program_retention_schedules
       order by deployment_id, program_code`,
    ),
  ]);
  return {
    success: true,
    coverage: retentionPolicyCoverage(),
    programs: listRetentionPolicies().map(policy => ({
      ...policy,
      periods: periods
        .filter(period => period.program_code === policy.programCode)
        .map(safePeriod),
      deploymentSchedules: schedules
        .filter(schedule => schedule.program_code === policy.programCode)
        .map(safeRetentionSchedule),
    })),
  };
}

async function listDeployments(q) {
  const rows = await q(
    `select id, display_name, program_codes, active, created_at, updated_at
     from platform_deployments order by display_name`,
  );
  return {success: true, deployments: rows.map(safeDeployment)};
}

async function createDeployment(q, req, staff) {
  const body = req.body || {};
  const allowed = new Set(['id', 'displayName', 'programCodes', 'ingestToken']);
  if (!exactKeys(body, allowed) || Object.keys(body).length !== allowed.size) {
    return response(422, {
      success: false,
      error: 'Send only an id, displayName, programCodes, and ingestToken.',
    });
  }
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  const displayName =
    typeof body.displayName === 'string' ? body.displayName.trim() : '';
  const programCodes = body.programCodes;
  if (!SAFE_ID.test(id))
    return response(422, {
      success: false,
      error:
        'The deployment id must use 3–64 lowercase letters, digits, or hyphens.',
    });
  const hasControlChar = Array.from(displayName).some(ch => {
    const code = ch.charCodeAt(0);
    return code <= 0x1f || code === 0x7f;
  });
  if (!displayName || displayName.length > 100 || hasControlChar) {
    return response(422, {
      success: false,
      error: 'The service label must be 1–100 printable characters.',
    });
  }
  if (
    !Array.isArray(programCodes) ||
    programCodes.length < 1 ||
    programCodes.length > PROGRAM_CODES.size ||
    programCodes.some(
      code => typeof code !== 'string' || !PROGRAM_CODES.has(code),
    ) ||
    new Set(programCodes).size !== programCodes.length
  ) {
    return response(422, {
      success: false,
      error: 'Choose one or more supported program codes without duplicates.',
    });
  }
  if (
    typeof body.ingestToken !== 'string' ||
    !SECRET_TOKEN.test(body.ingestToken)
  ) {
    return response(422, {
      success: false,
      error:
        'Enter a unique 32-byte-or-stronger token generated by a password manager.',
    });
  }
  try {
    await q(
      `insert into platform_deployments
        (id, display_name, program_codes, ingest_secret_hash, created_by)
       values ($1, $2, $3, $4, $5)`,
      [
        id,
        displayName,
        [...programCodes].sort(),
        HASH(body.ingestToken),
        actor(staff),
      ],
    );
  } catch (error) {
    if (error?.code === '23505')
      return response(409, {
        success: false,
        error: 'That deployment id is already registered.',
      });
    throw error;
  }
  await audit(q, actor(staff), 'PLATFORM_DEPLOYMENT_REGISTERED', {
    deploymentId: id,
    programCodes: [...programCodes].sort(),
  });
  return response(201, {
    success: true,
    deployment: {
      id,
      displayName,
      programCodes: [...programCodes].sort(),
      active: true,
    },
  });
}

async function setDeploymentActive(q, req, staff, deploymentId) {
  if (!SAFE_ID.test(deploymentId))
    return response(400, {success: false, error: 'Invalid deployment id.'});
  const active = req.body?.active;
  if (typeof active !== 'boolean' || Object.keys(req.body || {}).length !== 1) {
    return response(422, {
      success: false,
      error: 'Send only active as true or false.',
    });
  }
  const rows = await q(
    `update platform_deployments set active = $2, updated_at = now()
     where id = $1 returning id, display_name, program_codes, active, created_at, updated_at`,
    [deploymentId, active],
  );
  if (!rows.length)
    return response(404, {success: false, error: 'Deployment not found.'});
  await audit(
    q,
    actor(staff),
    active ? 'PLATFORM_DEPLOYMENT_ENABLED' : 'PLATFORM_DEPLOYMENT_DISABLED',
    {deploymentId},
  );
  return response(200, {success: true, deployment: safeDeployment(rows[0])});
}

async function saveDeploymentRetentionSchedule(q, req, staff, pathParts) {
  const [deploymentId, programCode] = pathParts;
  if (!SAFE_ID.test(deploymentId) || !PROGRAM_CODES.has(programCode)) {
    return response(400, {
      success: false,
      error: 'The deployment or program identifier is invalid.',
    });
  }
  const allowed = new Set([
    'recordScope',
    'authorityType',
    'authorityReference',
    'sourceUrl',
    'clockType',
    'retentionMonths',
    'applyToExisting',
  ]);
  const body = req.body || {};
  const sourceUrl = body.sourceUrl === '' ? null : body.sourceUrl;
  if (
    !exactKeys(body, allowed) ||
    Object.keys(body).length !== allowed.size ||
    typeof body.recordScope !== 'string' ||
    body.recordScope.trim().length < 3 ||
    body.recordScope.trim().length > 500 ||
    !SCHEDULE_AUTHORITY_TYPES.has(body.authorityType) ||
    typeof body.authorityReference !== 'string' ||
    body.authorityReference.trim().length < 3 ||
    body.authorityReference.trim().length > 300 ||
    (sourceUrl !== null &&
      (typeof sourceUrl !== 'string' || sourceUrl.length > 2000)) ||
    !SCHEDULE_CLOCKS.has(body.clockType) ||
    !Number.isInteger(body.retentionMonths) ||
    body.retentionMonths < 1 ||
    body.retentionMonths > 1200 ||
    typeof body.applyToExisting !== 'boolean'
  ) {
    return response(422, {
      success: false,
      error:
        'Enter the record class, source type, schedule authority, clock, and retention duration.',
    });
  }
  if (sourceUrl !== null) {
    try {
      const parsedUrl = new URL(sourceUrl);
      if (
        parsedUrl.protocol !== 'https:' ||
        parsedUrl.username ||
        parsedUrl.password
      ) {
        return response(422, {
          success: false,
          error:
            'The source link must use HTTPS and must not contain credentials.',
        });
      }
    } catch {
      return response(422, {
        success: false,
        error: 'Enter a valid HTTPS source link or leave it blank.',
      });
    }
  }
  const deploymentRows = await q(
    'select id, program_codes from platform_deployments where id = $1',
    [deploymentId],
  );
  if (!deploymentRows.length)
    return response(404, {success: false, error: 'Deployment not found.'});
  if (!deploymentRows[0].program_codes.includes(programCode)) {
    return response(422, {
      success: false,
      error: 'This program is not registered for the deployment.',
    });
  }
  const countRows = await q(
    `select count(*)::int as count from platform_health_buckets
     where deployment_id = $1 and program_code = $2`,
    [deploymentId, programCode],
  );
  const existingCount = Number(countRows[0]?.count || 0);
  if (existingCount > 0 && !body.applyToExisting) {
    return response(409, {
      success: false,
      requiresExistingDataConfirmation: true,
      existingCheckCount: existingCount,
      error:
        'This change will recalculate retention dates for existing health checks. Confirm before saving.',
    });
  }

  const detail = {
    deploymentId,
    programCode,
    recordScope: body.recordScope.trim(),
    authorityType: body.authorityType,
    authorityReference: body.authorityReference.trim(),
    sourceUrl,
    clockType: body.clockType,
    retentionMonths: body.retentionMonths,
    applyToExisting: body.applyToExisting,
    existingCheckCount: body.applyToExisting ? existingCount : 0,
  };
  const scheduleRows = await q.tx([
    [
      `insert into platform_program_retention_schedules
        (deployment_id, program_code, record_scope, authority_type, authority_reference, source_url,
         clock_type, retention_months, updated_by, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now())
       on conflict (deployment_id, program_code) do update set
         record_scope = excluded.record_scope,
         authority_type = excluded.authority_type,
         authority_reference = excluded.authority_reference,
         source_url = excluded.source_url,
         clock_type = excluded.clock_type,
         retention_months = excluded.retention_months,
         updated_by = excluded.updated_by,
         updated_at = now()
       returning deployment_id, program_code, record_scope, authority_type, authority_reference,
                 source_url, clock_type, retention_months, updated_at`,
      [
        deploymentId,
        programCode,
        body.recordScope.trim(),
        body.authorityType,
        body.authorityReference.trim(),
        sourceUrl,
        body.clockType,
        body.retentionMonths,
        actor(staff),
      ],
    ],
    ...(existingCount > 0
      ? [
          [
            `update platform_health_buckets b
         set expires_at = case
           when s.clock_type = 'event_date'
             then b.bucket_start + make_interval(months => s.retention_months) + interval '1 day'
           when s.clock_type = 'month_of_origin'
             then date_trunc('month', b.bucket_start) + interval '1 month'
               + (s.retention_months * interval '1 month')
           when s.clock_type = 'calendar_year_end'
             then date_trunc('year', b.bucket_start) + interval '1 year'
               + (s.retention_months * interval '1 month')
           when p.status = 'active' then null
           when s.clock_type = 'period_end'
             then p.period_end_date + interval '1 day'
               + (s.retention_months * interval '1 month')
           when s.clock_type = 'manual_anchor'
             then p.retention_anchor_date + interval '1 day'
               + (s.retention_months * interval '1 month')
           else null
         end
         from platform_program_retention_schedules s
         join platform_retention_periods p
           on p.deployment_id = s.deployment_id and p.program_code = s.program_code
         where s.deployment_id = $1 and s.program_code = $2
           and b.deployment_id = p.deployment_id
           and b.program_code = p.program_code
           and b.period_key = p.period_key`,
            [deploymentId, programCode],
          ],
        ]
      : []),
    [
      `insert into audit_log (actor, action, detail)
       values ($1, 'PLATFORM_RETENTION_SCHEDULE_UPDATED', $2::jsonb)`,
      [actor(staff), JSON.stringify(detail)],
    ],
  ]);
  return response(200, {
    success: true,
    schedule: safeRetentionSchedule(scheduleRows[0][0]),
    updatedExistingChecks: body.applyToExisting ? existingCount : 0,
  });
}

async function saveRetentionPeriod(q, req, staff, pathParts) {
  const [deploymentId, programCode, periodKey] = pathParts;
  if (
    !SAFE_ID.test(deploymentId) ||
    !PROGRAM_CODES.has(programCode) ||
    !validPeriodKey(periodKey)
  ) {
    return response(400, {
      success: false,
      error: 'The deployment, program, or period identifier is invalid.',
    });
  }
  const allowed = new Set([
    'periodStartDate',
    'periodEndDate',
    'status',
    'retentionAnchorDate',
    'scopeConfirmed',
    'holdActive',
    'holdReasonCode',
  ]);
  const body = req.body || {};
  if (
    !exactKeys(body, allowed) ||
    !['active', 'final_reported', 'closed'].includes(body.status)
  ) {
    return response(422, {
      success: false,
      error: 'Send a supported status and only the retention-period fields.',
    });
  }
  if (
    typeof body.scopeConfirmed !== 'boolean' ||
    typeof body.holdActive !== 'boolean' ||
    (body.holdReasonCode !== null &&
      body.holdReasonCode !== undefined &&
      (typeof body.holdReasonCode !== 'string' ||
        !HOLD_REASONS.has(body.holdReasonCode))) ||
    (body.holdActive && !HOLD_REASONS.has(body.holdReasonCode))
  ) {
    return response(422, {
      success: false,
      error:
        'Confirm the record scope and provide an allowed reason code for an active hold.',
    });
  }
  if (!validDate(body.periodStartDate)) {
    return response(422, {
      success: false,
      error: 'A valid period start date is required.',
    });
  }
  if (body.periodStartDate > new Date().toISOString().slice(0, 10)) {
    return response(422, {
      success: false,
      error: 'A period cannot start in the future.',
    });
  }
  if (body.status === 'active') {
    if (
      (body.periodEndDate !== null && body.periodEndDate !== undefined) ||
      (body.retentionAnchorDate !== null &&
        body.retentionAnchorDate !== undefined)
    ) {
      return response(422, {
        success: false,
        error:
          'An active period must not have an end or retention anchor date.',
      });
    }
  } else if (
    !validDate(body.periodEndDate) ||
    !validDate(body.retentionAnchorDate)
  ) {
    return response(422, {
      success: false,
      error: 'A completed period needs valid end and retention-anchor dates.',
    });
  }
  if (body.status !== 'active') {
    if (body.periodStartDate > body.periodEndDate) {
      return response(422, {
        success: false,
        error: 'The period end date cannot be before its start date.',
      });
    }
    if (body.retentionAnchorDate < body.periodEndDate) {
      return response(422, {
        success: false,
        error: 'The retention anchor cannot be before the period ends.',
      });
    }
    if (body.periodEndDate > new Date().toISOString().slice(0, 10)) {
      return response(422, {
        success: false,
        error: 'A completed period cannot end in the future.',
      });
    }
  }
  const policy = getRetentionPolicy(programCode);
  if (!policy)
    return response(404, {success: false, error: 'Program not found.'});
  const deployments = await q(
    'select id, program_codes from platform_deployments where id = $1',
    [deploymentId],
  );
  if (!deployments.length)
    return response(404, {success: false, error: 'Deployment not found.'});
  if (!deployments[0].program_codes.includes(programCode)) {
    return response(422, {
      success: false,
      error: 'This program is not registered for the deployment.',
    });
  }
  const schedule = await getDeploymentRetentionSchedule(
    q,
    deploymentId,
    programCode,
  );
  if (!isValidRetentionSchedule(schedule)) {
    return response(409, {
      success: false,
      error:
        "Configure and classify this deployment's program retention schedule before opening a period.",
    });
  }
  if (schedule.clockType === 'month_of_origin') {
    const month = body.periodStartDate.slice(0, 7);
    const lastDay = new Date(
      Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
    )
      .toISOString()
      .slice(0, 10);
    if (
      periodKey !== month ||
      body.periodStartDate !== `${month}-01` ||
      (body.status !== 'active' && body.periodEndDate !== lastDay)
    ) {
      return response(422, {
        success: false,
        error: 'SNAP periods must match one exact calendar month.',
      });
    }
  }
  const existingPeriods = await q(
    `select period_key, period_start_date, period_end_date
     from platform_retention_periods
     where deployment_id = $1 and program_code = $2 and period_key <> $3`,
    [deploymentId, programCode, periodKey],
  );
  const start = new Date(`${body.periodStartDate}T00:00:00.000Z`).getTime();
  const end =
    body.status === 'active'
      ? Number.POSITIVE_INFINITY
      : new Date(`${body.periodEndDate}T00:00:00.000Z`).getTime();
  if (
    existingPeriods.some(existing => {
      const existingStart = new Date(existing.period_start_date).getTime();
      const existingEnd = existing.period_end_date
        ? new Date(existing.period_end_date).getTime()
        : Number.POSITIVE_INFINITY;
      return start <= existingEnd && existingStart <= end;
    })
  ) {
    return response(409, {
      success: false,
      error:
        'This period overlaps another period for the same deployment and program.',
    });
  }
  if (
    !isProgramScheduleReady(
      programCode,
      {
        status: body.status,
        periodEndDate: body.periodEndDate,
        retentionAnchorDate: body.retentionAnchorDate,
        scopeConfirmed: body.scopeConfirmed,
      },
      schedule,
    )
  ) {
    return response(422, {
      success: false,
      error:
        'The program record schedule is incomplete or its record scope is not confirmed.',
    });
  }

  const period = (
    await q(
      `insert into platform_retention_periods
      (deployment_id, program_code, period_key, period_start_date, period_end_date,
       status, retention_anchor_date,
       scope_confirmed, hold_active, hold_reason_code, updated_by, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())
     on conflict (deployment_id, program_code, period_key) do update set
       period_start_date = excluded.period_start_date,
       period_end_date = excluded.period_end_date,
       status = excluded.status,
       retention_anchor_date = excluded.retention_anchor_date,
       scope_confirmed = excluded.scope_confirmed,
       hold_active = excluded.hold_active,
       hold_reason_code = excluded.hold_reason_code,
       updated_by = excluded.updated_by,
       updated_at = now()
     returning deployment_id, program_code, period_key, period_start_date, period_end_date,
               status, retention_anchor_date,
               scope_confirmed, hold_active, hold_reason_code, updated_at`,
      [
        deploymentId,
        programCode,
        periodKey,
        body.periodStartDate,
        body.periodEndDate ?? null,
        body.status,
        body.retentionAnchorDate ?? null,
        body.scopeConfirmed,
        body.holdActive,
        body.holdActive ? body.holdReasonCode : null,
        actor(staff),
      ],
    )
  )[0];
  if (
    schedule.clockType === 'period_end' ||
    schedule.clockType === 'manual_anchor'
  ) {
    const expiry = computeRetentionExpiry(
      programCode,
      new Date().toISOString(),
      {
        status: body.status,
        periodEndDate: body.periodEndDate,
        retentionAnchorDate: body.retentionAnchorDate,
        scopeConfirmed: body.scopeConfirmed,
      },
      schedule,
    );
    await q(
      `update platform_health_buckets set expires_at = $4
       where deployment_id = $1 and program_code = $2 and period_key = $3`,
      [deploymentId, programCode, periodKey, expiry],
    );
  }
  await audit(q, actor(staff), 'PLATFORM_RETENTION_PERIOD_UPDATED', {
    deploymentId,
    programCode,
    periodKey,
    status: body.status,
    scopeConfirmed: body.scopeConfirmed,
    holdActive: body.holdActive,
    holdReasonCode: body.holdActive ? body.holdReasonCode : null,
  });
  return response(200, {success: true, period: safePeriod(period)});
}

async function ingestHealthBucket(q, req, rateCheck) {
  const auth =
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : '';
  const tokenMatch = /^Bearer\s+([A-Za-z0-9_-]{43,128})$/.exec(auth.trim());
  const refused = () =>
    response(401, {success: false, error: 'Ingest authorization failed.'});
  if (!tokenMatch) return refused();
  const tokenHash = HASH(tokenMatch[1]);
  const deployments = await q(
    `select id, program_codes from platform_deployments
     where ingest_secret_hash = $1 and active = true`,
    [tokenHash],
  );
  // Count hits only for tokens that belong to a deployment, so unknown tokens never create limiter state
  // and cannot push a real token's counter out of memory.
  if (!deployments.length || (await rateCheck(q, `ingest:${tokenHash}`)) > 600)
    return refused();
  const body = parseIngestBody(req.body);
  if (!body)
    return response(422, {
      success: false,
      error: 'The health event does not match the accepted aggregate format.',
    });
  const deployment = deployments[0];
  if (!deployment.program_codes.includes(body.programCode)) {
    return response(403, {
      success: false,
      error: 'This program is not enabled for the deployment.',
    });
  }
  const policy = getRetentionPolicy(body.programCode);
  const schedule = await getDeploymentRetentionSchedule(
    q,
    deployment.id,
    body.programCode,
  );
  if (!policy || !isValidRetentionSchedule(schedule)) {
    return response(409, {
      success: false,
      error:
        'The deployment has no classified retention schedule for this program.',
    });
  }
  const periods = await q(
    `select status, period_start_date, period_end_date, retention_anchor_date,
            scope_confirmed, hold_active
     from platform_retention_periods
     where deployment_id = $1 and program_code = $2 and period_key = $3`,
    [deployment.id, body.programCode, body.periodKey],
  );
  const period = periods[0];
  const scheduleScope = period && {
    status: period.status,
    periodEndDate: dateOnly(period.period_end_date),
    retentionAnchorDate: dateOnly(period.retention_anchor_date),
    scopeConfirmed: period.scope_confirmed,
  };
  if (!period || !isVerifiedScope(policy, scheduleScope, schedule)) {
    return response(409, {
      success: false,
      error:
        'The program period and record scope are not approved for collection.',
    });
  }
  const eventDate = body.bucketDate.toISOString().slice(0, 10);
  const periodStart = dateOnly(period.period_start_date);
  const periodEnd = dateOnly(period.period_end_date);
  if (
    !periodStart ||
    eventDate < periodStart ||
    (periodEnd && eventDate > periodEnd)
  ) {
    return response(422, {
      success: false,
      error: 'The health check falls outside the configured program period.',
    });
  }
  const expiresAt = computeRetentionExpiry(
    body.programCode,
    body.bucketDate,
    scheduleScope,
    schedule,
  );
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    return response(410, {
      success: false,
      error: 'This health event is outside the approved retention period.',
    });
  }
  await q(
    `insert into platform_health_buckets
      (deployment_id, program_code, period_key, bucket_start, route_group, method,
       status_class, request_count, error_count, duration_total_ms, duration_max_ms, expires_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     on conflict (deployment_id, program_code, period_key, bucket_start, route_group, method, status_class)
     do nothing`,
    [
      deployment.id,
      body.programCode,
      body.periodKey,
      body.bucketDate.toISOString(),
      body.routeGroup,
      body.method,
      body.statusClass,
      body.requestCount,
      body.errorCount,
      body.durationTotalMs,
      body.durationMaxMs,
      expiresAt,
    ],
  );
  return response(202, {success: true, accepted: true});
}

async function getSettings(q) {
  const rows = await q(
    `select error_rate_percent, error_window_minutes, stale_after_minutes, updated_at
     from platform_health_settings where id = 1`,
  );
  if (!rows.length) throw new Error('Platform health settings are missing.');
  return {
    success: true,
    settings: {
      errorRatePercent: Number(rows[0].error_rate_percent),
      errorWindowMinutes: rows[0].error_window_minutes,
      staleAfterMinutes: rows[0].stale_after_minutes,
      updatedAt: rows[0].updated_at,
    },
  };
}

async function saveSettings(q, req, staff) {
  const body = req.body || {};
  const allowed = new Set([
    'errorRatePercent',
    'errorWindowMinutes',
    'staleAfterMinutes',
  ]);
  if (
    !exactKeys(body, allowed) ||
    Object.keys(body).length !== allowed.size ||
    typeof body.errorRatePercent !== 'number' ||
    body.errorRatePercent <= 0 ||
    body.errorRatePercent > 100 ||
    !Number.isInteger(body.errorWindowMinutes) ||
    body.errorWindowMinutes < 1 ||
    body.errorWindowMinutes > 1440 ||
    !Number.isInteger(body.staleAfterMinutes) ||
    body.staleAfterMinutes < 1 ||
    body.staleAfterMinutes > 1440
  ) {
    return response(422, {
      success: false,
      error:
        'Settings must use an error rate from 0–100% and time windows from 1–1440 minutes.',
    });
  }
  await q(
    `update platform_health_settings
     set error_rate_percent = $1, error_window_minutes = $2,
         stale_after_minutes = $3, updated_by = $4, updated_at = now()
     where id = 1`,
    [
      body.errorRatePercent,
      body.errorWindowMinutes,
      body.staleAfterMinutes,
      actor(staff),
    ],
  );
  await audit(q, actor(staff), 'PLATFORM_HEALTH_SETTINGS_CHANGED', {
    errorRatePercent: body.errorRatePercent,
    errorWindowMinutes: body.errorWindowMinutes,
    staleAfterMinutes: body.staleAfterMinutes,
  });
  return response(200, await getSettings(q));
}

async function getAlerts(q) {
  const rows = await q(
    `select id, severity, status, deployment_id, program_code, alert_type, summary,
            first_seen, last_seen, acknowledged_by, acknowledged_at, resolved_at
     from platform_health_alerts order by
       case status when 'open' then 0 when 'acknowledged' then 1 else 2 end,
       case severity when 'critical' then 0 else 1 end,
       last_seen desc limit 200`,
  );
  return {success: true, alerts: rows};
}

async function acknowledgeAlert(q, req, staff, alertId) {
  if (!/^\d{1,12}$/.test(alertId))
    return response(400, {success: false, error: 'Invalid alert id.'});
  const rows = await q(
    `update platform_health_alerts
     set status = 'acknowledged', acknowledged_by = $2, acknowledged_at = now(), updated_at = now()
     where id = $1 and status = 'open'
     returning id, deployment_id, program_code`,
    [Number(alertId), actor(staff)],
  );
  if (!rows.length)
    return response(409, {
      success: false,
      error: 'This alert is no longer open.',
    });
  await audit(q, actor(staff), 'PLATFORM_ALERT_ACKNOWLEDGED', {
    alertId: Number(alertId),
    deploymentId: rows[0].deployment_id,
    programCode: rows[0].program_code,
  });
  return response(200, {success: true});
}

async function getAudit(q) {
  const rows = await q(
    `select id, at, actor, action, detail, entry_hash as "entryHash" from audit_log
     where actor like 'platform-user:%' or action like 'PLATFORM_%'
     order by at desc limit 100`,
  );
  return {success: true, entries: rows};
}

export async function handlePlatformHealth(req, q, _env, rateCheck) {
  const {method, path} = req;
  if (method === 'POST' && path === '/v1/platform-health/ingest') {
    return ingestHealthBucket(q, req, rateCheck);
  }
  const staff = await currentStaff(q, req);
  if (!staff || !staffRoleAllowed(staff)) {
    return response(401, {
      success: false,
      error: 'Sign in with a platform account to continue.',
    });
  }
  if (staff.must_change_password) {
    return response(403, {
      success: false,
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'Choose a new password before continuing.',
    });
  }

  if (path.startsWith('/v1/platform-health/agencies')) {
    if (!adminAllowed(staff)) {
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    }
    if (
      !(await isAgencyTenancySchemaReady(q, {
        requireRuntimeMembership: false,
        requireBypassRls: true,
      }))
    ) {
      return response(503, {
        success: false,
        error:
          'Agency management requires the shared agency schema, isolation role, policies, and privileged platform database connection.',
      });
    }
    const agencyResponse = await handleAgencyAdministration(q, req, staff);
    if (agencyResponse) return agencyResponse;
    return response(405, {success: false, error: 'Method not allowed.'});
  }

  if (method === 'GET' && path === '/v1/platform-health/overview') {
    await purgeExpiredHealthData(q);
    return response(200, await getOverview(q, req.query || {}));
  }
  if (method === 'GET' && path === '/v1/platform-health/retention')
    return response(200, await getRetention(q));
  if (method === 'GET' && path === '/v1/platform-health/deployments')
    return response(200, await listDeployments(q));
  if (method === 'GET' && path === '/v1/platform-health/alerts')
    return response(200, await getAlerts(q));
  if (method === 'GET' && path === '/v1/platform-health/settings')
    return response(200, await getSettings(q));
  if (method === 'GET' && path === '/v1/platform-health/audit') {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    return response(200, await getAudit(q));
  }
  if (method === 'POST' && path === '/v1/platform-health/deployments') {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    return createDeployment(q, req, staff);
  }
  if (
    method === 'PUT' &&
    path.match(/^\/v1\/platform-health\/deployments\/[^/]+\/active$/)
  ) {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    const deploymentId = path.split('/')[4];
    return setDeploymentActive(q, req, staff, decodeURIComponent(deploymentId));
  }
  const policyParts = method === 'PUT' ? schedulePath(path) : null;
  if (policyParts) {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    return saveDeploymentRetentionSchedule(q, req, staff, policyParts);
  }
  const periodParts = method === 'PUT' ? urlPeriodPath(path) : null;
  if (periodParts) {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    return saveRetentionPeriod(q, req, staff, periodParts);
  }
  if (method === 'PUT' && path === '/v1/platform-health/settings') {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    return saveSettings(q, req, staff);
  }
  const alertMatch = path.match(
    /^\/v1\/platform-health\/alerts\/([^/]+)\/acknowledge$/,
  );
  if (method === 'POST' && alertMatch) {
    if (!adminAllowed(staff))
      return response(403, {
        success: false,
        error: 'Platform administrator access is required.',
      });
    return acknowledgeAlert(q, req, staff, decodeURIComponent(alertMatch[1]));
  }
  if (path.startsWith('/v1/platform-health/')) {
    return response(405, {success: false, error: 'Method not allowed.'});
  }
  return response(404, {success: false, error: 'Route not found.'});
}

export {listRetentionPolicies, retentionPolicyCoverage};
