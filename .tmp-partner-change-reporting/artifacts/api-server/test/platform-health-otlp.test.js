import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {test} from 'node:test';
import {startPlatformHealthOtlpExporter} from '../src/platform-health/otlp-exporter.js';

const quietLogger = {
  info() {},
  warn() {},
};

test('OTLP health export stays disabled unless its metrics endpoint is configured', () => {
  assert.equal(
    startPlatformHealthOtlpExporter({
      query: async () => [],
      env: {},
      logger: quietLogger,
    }),
    null,
  );
});

test('OTLP health export rejects remote HTTP and ambiguous endpoint configuration', () => {
  assert.throws(
    () =>
      startPlatformHealthOtlpExporter({
        query: async () => [],
        env: {
          OTEL_EXPORTER_OTLP_METRICS_ENDPOINT:
            'http://collector.example/v1/metrics',
        },
        logger: quietLogger,
      }),
    /must use HTTPS/,
  );
  assert.throws(
    () =>
      startPlatformHealthOtlpExporter({
        query: async () => [],
        env: {
          OTEL_EXPORTER_OTLP_METRICS_ENDPOINT:
            'https://collector.example/v1/metrics?token=hidden',
        },
        logger: quietLogger,
      }),
    /must use HTTPS/,
  );
});

test('OTLP health export requires a retention duration and policy reference', () => {
  assert.throws(
    () =>
      startPlatformHealthOtlpExporter({
        query: async () => [],
        env: {
          OTEL_EXPORTER_OTLP_METRICS_ENDPOINT:
            'https://collector.example/v1/metrics',
        },
        logger: quietLogger,
      }),
    /approved retention duration and policy reference/,
  );
});

test('OTLP exports only platform-wide health aggregates without deployment or program labels', async () => {
  let received;
  const collector = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received = {headers: request.headers, body: Buffer.concat(chunks)};
    response.writeHead(200);
    response.end();
  });
  collector.listen(0, '127.0.0.1');
  await once(collector, 'listening');

  const query = async sql => {
    assert.match(sql, /sum\(request_count\)/);
    assert.doesNotMatch(sql, /group by/i);
    return [
      {
        checks: '24',
        errors: '2',
        mean_duration_ms: '18.5',
        active_alerts: '1',
      },
    ];
  };
  const exporter = startPlatformHealthOtlpExporter({
    query,
    env: {
      OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `http://127.0.0.1:${collector.address().port}/v1/metrics`,
      OTEL_EXPORTER_OTLP_METRICS_HEADERS: 'x-test-export=value',
      PLATFORM_HEALTH_OTLP_RETENTION_MONTHS: '24',
      PLATFORM_HEALTH_OTLP_RETENTION_POLICY_REFERENCE:
        'approved central metrics schedule',
    },
    logger: quietLogger,
  });

  try {
    await exporter.forceFlush();
    assert.ok(received);
    assert.equal(received.headers['x-test-export'], 'value');
    assert.ok(received.body.length > 0);
    const payload = received.body.toString('latin1');
    assert.match(payload, /platform\.health\.checks/);
    assert.doesNotMatch(
      payload,
      /phila-benefits|SNAP|deploymentId|programCode/,
    );
  } finally {
    await exporter.shutdown();
    await new Promise((resolve, reject) =>
      collector.close(error => (error ? reject(error) : resolve())),
    );
  }
});
