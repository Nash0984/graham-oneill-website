import app from './app';
import {logger} from './lib/logger';
import {
  getPostgresQuery,
  prepareOwnerSetup,
  resolveDatabaseUrl,
  shouldStartPeriodicDatabaseJobs,
  startPlatformHealthMaintenance,
} from './partner-api.js';
import {startPlatformHealthOtlpExporter} from './platform-health/otlp-exporter.js';
import {startPlatformHealthReporter} from './platform-health/reporter.js';
import {closeZ3Pool, prewarmZ3Pool} from './eligibility/z3-engine.js';

const rawPort = process.env['PORT'];

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const host = process.env['HOST'] || '0.0.0.0';
let healthMaintenanceTimer: ReturnType<typeof setInterval> | null = null;
let healthMetricsExporter: ReturnType<typeof startPlatformHealthOtlpExporter> =
  null;

try {
  const pool = await prewarmZ3Pool();
  logger.info(
    {
      readyWorkers: pool.readyWorkers,
      configuredWorkers: pool.configuredWorkers,
      solverVersions: pool.solverVersions,
    },
    'Z3 worker pool ready',
  );
} catch (error) {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : undefined;
  const message =
    error instanceof Error ? error.message : 'Unknown startup error.';
  logger.fatal({code, message}, 'Z3 worker pool failed to initialize');
  process.exit(1);
}

const databaseUrl = resolveDatabaseUrl(process.env);
if (databaseUrl) {
  const query = getPostgresQuery(databaseUrl);
  if (shouldStartPeriodicDatabaseJobs(process.env)) {
    healthMaintenanceTimer = startPlatformHealthMaintenance({query, logger});
    healthMetricsExporter = startPlatformHealthOtlpExporter({query, logger});
    startPlatformHealthReporter({
      query,
      env: process.env,
      logger,
    });
  } else {
    logger.info(
      {component: 'database-lifecycle'},
      'Periodic database jobs are disabled in recording staging mode',
    );
  }
  // First owner setup code: made here, printed once in the service log, kept only as a hash.
  prepareOwnerSetup(query, process.env)
    .then(notice => {
      if (!notice) return;
      logger.warn(notice.message);
      if (notice.extra) logger.warn(notice.extra);
    })
    .catch(err => {
      logger.warn({err}, 'Could not prepare the owner setup code at startup');
    });
} else if (process.env['OTEL_EXPORTER_OTLP_METRICS_ENDPOINT']) {
  throw new Error(
    'A database URL is required when OTLP health metrics are enabled.',
  );
}

const server = app.listen(port, host, err => {
  if (err) {
    logger.error({err}, 'Error listening on port');
    process.exit(1);
  }

  logger.info({host, port}, 'Server listening');
});

let shuttingDown = false;
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({signal}, 'Shutting down the service');
  if (healthMaintenanceTimer) clearInterval(healthMaintenanceTimer);
  server.close(error => {
    if (error)
      logger.error({errorType: error.name}, 'Service did not close cleanly');
  });
  void closeZ3Pool().catch((error: unknown) => {
    logger.warn(
      {
        component: 'z3-pool',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      },
      'Z3 worker pool did not close cleanly',
    );
  });
  void healthMetricsExporter?.shutdown().catch((error: unknown) => {
    logger.warn(
      {
        component: 'platform-health-otlp',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      },
      'OTLP exporter shutdown did not complete cleanly',
    );
  });
};

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
