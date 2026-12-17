import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {once} from 'node:events';
import {after, before, test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../src/app.ts';
import {migrateSchema} from '../src/partner-reporting/schema-migrations.js';
import {createPlatformHealthRateCheck} from '../src/platform-health/routes.js';

const INGEST_LIMIT_PER_MINUTE = 600;
let db;
let query;
let server;
let url;

before(async () => {
  db = new PGlite();
  query = async (text, params = []) => (await db.query(text, params)).rows;
  query.tx = statements =>
    db.transaction(async tx => {
      const rows = [];
      for (const [text, params] of statements)
        rows.push((await tx.query(text, params)).rows);
      return rows;
    });
  await migrateSchema(query);
  server = createApp({query, env: {}, serveStatic: false}).listen(
    0,
    '127.0.0.1',
  );
  await once(server, 'listening');
  url = `http://127.0.0.1:${server.address().port}/v1/platform-health/ingest`;
});

after(async () => {
  if (server)
    await new Promise((done, fail) =>
      server.close(error => (error ? fail(error) : done())),
    );
  if (db) await db.close();
});

test('ingest requests with one deployment token share a per-minute limit, and unknown tokens are refused', async () => {
  const token = 'r'.repeat(43);
  await query(
    `insert into platform_deployments (id, display_name, program_codes, ingest_secret_hash, created_by)
     values ('dep-rate', 'Rate test', array['snap'], $1, 'test')`,
    [crypto.createHash('sha256').update(token).digest('hex')],
  );
  const send = bearer =>
    fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${bearer}`,
        'content-type': 'application/json',
      },
      body: '{}',
    });
  assert.equal((await send('u'.repeat(43))).status, 401);
  for (let i = 1; i <= INGEST_LIMIT_PER_MINUTE; i++) {
    // The body is not a valid event, so requests under the limit stop at validation.
    assert.equal((await send(token)).status, 422, `request ${i}`);
  }
  assert.equal((await send(token)).status, 401);
});

test('the limiter keeps a bounded number of buckets and drops the least recently used', async () => {
  const check = createPlatformHealthRateCheck(3);
  assert.equal(await check(null, 'a'), 1);
  assert.equal(await check(null, 'a'), 2);
  for (const other of ['b', 'c', 'd']) await check(null, other);
  // Four buckets were seen with room for three, so the oldest ('a') was dropped.
  assert.equal(await check(null, 'a'), 1);
  assert.equal(await check(null, 'd'), 2);
});
