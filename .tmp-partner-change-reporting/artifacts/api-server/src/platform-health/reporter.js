import {PROGRAM_CATALOG} from '../eligibility/program-catalog.js';

const PROGRAM_CODES = new Set(PROGRAM_CATALOG.map(program => program.code));
const PERIOD_KEY = /^(?:\d{4}|\d{4}-\d{2}|FY\d{4}|TY\d{4})$/;
const DEPLOYMENT_ID = /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/;
const TOKEN = /^[A-Za-z0-9_-]{43,128}$/;
const REPORT_INTERVAL_MS = 60_000;

function readConfiguration(env) {
  const deploymentId = env.PLATFORM_HEALTH_DEPLOYMENT_ID;
  const token = env.PLATFORM_HEALTH_INGEST_TOKEN;
  const rawUrl = env.PLATFORM_HEALTH_INGEST_URL;
  const rawPeriods = env.PLATFORM_HEALTH_PERIOD_KEYS_JSON;
  if (!deploymentId && !token && !rawUrl && !rawPeriods)
    return {enabled: false};
  if (!DEPLOYMENT_ID.test(deploymentId || ''))
    return {error: 'invalid deployment identifier'};
  if (!TOKEN.test(token || ''))
    return {error: 'invalid ingest credential format'};
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return {error: 'invalid collector URL'};
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    return {
      error:
        'collector URL must use HTTPS without embedded credentials or query data',
    };
  }
  if (!url.pathname.endsWith('/v1/platform-health/ingest')) {
    return {error: 'collector URL must target the health-ingest endpoint'};
  }
  let periods;
  try {
    periods = JSON.parse(rawPeriods || '');
  } catch {
    return {error: 'program period map is not valid JSON'};
  }
  if (
    !periods ||
    Array.isArray(periods) ||
    typeof periods !== 'object' ||
    Object.keys(periods).length < 1 ||
    Object.keys(periods).some(code => !PROGRAM_CODES.has(code)) ||
    Object.values(periods).some(
      periodKey => typeof periodKey !== 'string' || !PERIOD_KEY.test(periodKey),
    )
  ) {
    return {
      error:
        'program period map must contain supported codes and period identifiers',
    };
  }
  return {
    enabled: true,
    deploymentId,
    token,
    url: url.toString(),
    periods,
  };
}

function currentMinute() {
  const now = new Date();
  now.setUTCSeconds(0, 0);
  return now.toISOString();
}

async function reportProgram({query, config, programCode, periodKey, logger}) {
  const bucketStart = currentMinute();
  const startedAt = performance.now();
  let statusClass = 2;
  let errorCount = 0;
  try {
    await query('select 1');
  } catch (error) {
    statusClass = 5;
    errorCount = 1;
    logger.warn(
      {
        component: 'platform-health-reporter',
        errorType: error instanceof Error ? error.name : 'UnknownError',
        programCode,
      },
      'Service database health check failed',
    );
  }
  const elapsed = Math.max(
    0,
    Math.min(300_000, Math.round(performance.now() - startedAt)),
  );
  const payload = {
    programCode,
    periodKey,
    bucketStart,
    routeGroup: 'other',
    method: 'GET',
    statusClass,
    requestCount: 1,
    errorCount,
    durationTotalMs: elapsed,
    durationMaxMs: elapsed,
  };
  try {
    const result = await fetch(config.url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
      headers: {
        authorization: `Bearer ${config.token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!result.ok && result.status !== 409) {
      logger.warn(
        {
          component: 'platform-health-reporter',
          responseStatus: result.status,
          programCode,
        },
        'Central service rejected a health check',
      );
    }
  } catch (error) {
    logger.warn(
      {
        component: 'platform-health-reporter',
        errorType: error instanceof Error ? error.name : 'UnknownError',
        programCode,
      },
      'Central service did not receive a health check',
    );
  }
}

export function startPlatformHealthReporter({
  query,
  env = process.env,
  logger,
}) {
  const config = readConfiguration(env);
  if (!config.enabled) return null;
  if (config.error) {
    logger.error(
      {
        component: 'platform-health-reporter',
        configurationError: config.error,
      },
      'Platform health reporting is disabled because configuration is invalid',
    );
    return null;
  }
  const tick = () => {
    for (const [programCode, periodKey] of Object.entries(config.periods)) {
      void reportProgram({query, config, programCode, periodKey, logger});
    }
  };
  const timer = setInterval(tick, REPORT_INTERVAL_MS);
  timer.unref();
  return timer;
}
