import {OTLPMetricExporter} from '@opentelemetry/exporter-metrics-otlp-http';
import {
  MeterProvider,
  PeriodicExportingMetricReader,
} from '@opentelemetry/sdk-metrics';

const EXPORT_INTERVAL_MS = 60_000;
const EXPORT_TIMEOUT_MS = 10_000;
const MAX_RETENTION_MONTHS = 1200;

function retentionFromEnvironment(env) {
  const rawMonths = env.PLATFORM_HEALTH_OTLP_RETENTION_MONTHS;
  const reference = env.PLATFORM_HEALTH_OTLP_RETENTION_POLICY_REFERENCE?.trim();
  const months = Number(rawMonths);
  if (
    !rawMonths ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > MAX_RETENTION_MONTHS ||
    !reference ||
    reference.length > 300
  ) {
    throw new Error(
      'OTLP metrics require an approved retention duration and policy reference before export can start.',
    );
  }
  return {months, reference};
}

function endpointFromEnvironment(env) {
  const rawEndpoint = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT;
  if (!rawEndpoint) return null;

  let endpoint;
  try {
    endpoint = new URL(rawEndpoint);
  } catch {
    throw new Error(
      'OTEL_EXPORTER_OTLP_METRICS_ENDPOINT must be a valid OTLP metrics URL.',
    );
  }

  const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1']);
  const secure = endpoint.protocol === 'https:';
  const localHttp =
    endpoint.protocol === 'http:' && loopbackHosts.has(endpoint.hostname);
  if (
    (!secure && !localHttp) ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    !endpoint.pathname.endsWith('/v1/metrics')
  ) {
    throw new Error(
      'OTLP metrics must use HTTPS and end in /v1/metrics; HTTP is allowed only for loopback testing.',
    );
  }
  return endpoint.toString();
}

function headersFromEnvironment(env) {
  const rawHeaders =
    env.OTEL_EXPORTER_OTLP_METRICS_HEADERS || env.OTEL_EXPORTER_OTLP_HEADERS;
  if (!rawHeaders) return undefined;

  const entries = new Map();
  for (const entry of rawHeaders.split(',')) {
    const separator = entry.indexOf('=');
    if (separator < 1)
      throw new Error(
        'OTLP header configuration must use comma-separated name=value pairs.',
      );
    const name = entry.slice(0, separator).trim();
    const value = entry.slice(separator + 1).trim();
    const normalizedName = name.toLowerCase();
    if (
      !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name) ||
      /[\r\n]/.test(value) ||
      entries.has(normalizedName)
    ) {
      throw new Error(
        'OTLP header configuration contains an invalid or duplicate header.',
      );
    }
    entries.set(normalizedName, value);
  }
  return Object.fromEntries(entries);
}

const RETAINED_AGGREGATE_SQL = `
  select coalesce(sum(request_count), 0)::bigint as checks,
         coalesce(sum(error_count), 0)::bigint as errors,
         case when coalesce(sum(request_count), 0) = 0 then 0
              else sum(duration_total_ms)::numeric / sum(request_count) end as mean_duration_ms,
         (select count(*)::bigint from platform_health_alerts
          where status in ('open', 'acknowledged')) as active_alerts
  from platform_health_buckets
  where bucket_start >= now() - interval '24 hours'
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
`;

export function startPlatformHealthOtlpExporter({
  query,
  env = process.env,
  logger,
}) {
  const endpoint = endpointFromEnvironment(env);
  if (!endpoint) return null;
  const retention = retentionFromEnvironment(env);
  const headers = headersFromEnvironment(env);
  const otlpExporter = new OTLPMetricExporter({url: endpoint, headers});
  const exporter = {
    export(metrics, callback) {
      otlpExporter.export(metrics, result => {
        if (result.error) {
          logger.warn(
            {
              component: 'platform-health-otlp',
              errorType:
                result.error instanceof Error
                  ? result.error.name
                  : 'ExportError',
            },
            'Aggregated health metrics could not be exported',
          );
        }
        callback(result);
      });
    },
    forceFlush: () => otlpExporter.forceFlush(),
    shutdown: () => otlpExporter.shutdown(),
    selectAggregationTemporality: (...args) =>
      otlpExporter.selectAggregationTemporality?.(...args),
    selectAggregation: (...args) => otlpExporter.selectAggregation?.(...args),
  };
  const reader = new PeriodicExportingMetricReader({
    exporter,
    exportIntervalMillis: EXPORT_INTERVAL_MS,
    exportTimeoutMillis: EXPORT_TIMEOUT_MS,
    cardinalityLimits: {default: 1},
  });
  const provider = new MeterProvider({readers: [reader]});
  const meter = provider.getMeter('platform-health', '1.0.0');

  const instruments = [
    [
      'platform.health.checks',
      'Checks aggregated during the previous 24 hours.',
      '1',
      'checks',
    ],
    [
      'platform.health.errors',
      'Failed checks aggregated during the previous 24 hours.',
      '1',
      'errors',
    ],
    [
      'platform.health.mean_duration',
      'Mean check duration during the previous 24 hours.',
      'ms',
      'mean_duration_ms',
    ],
    [
      'platform.health.active_alerts',
      'Open or acknowledged platform health alerts.',
      '1',
      'active_alerts',
    ],
  ];
  for (const [name, description, unit, column] of instruments) {
    meter
      .createObservableGauge(name, {description, unit})
      .addCallback(async observer => {
        try {
          const [row] = await query(RETAINED_AGGREGATE_SQL);
          const value = Number(row?.[column] ?? 0);
          if (Number.isFinite(value) && value >= 0) observer.observe(value);
        } catch (error) {
          logger.warn(
            {
              component: 'platform-health-otlp',
              errorType: error instanceof Error ? error.name : 'UnknownError',
            },
            'Aggregated health metrics could not be collected',
          );
        }
      });
  }

  logger.info(
    {
      component: 'platform-health-otlp',
      signal: 'metrics',
      retentionMonths: retention.months,
    },
    'Optional aggregate health metrics export is enabled',
  );

  return {
    forceFlush: () => provider.forceFlush(),
    shutdown: () => provider.shutdown(),
  };
}
