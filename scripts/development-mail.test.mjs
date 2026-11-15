import assert from 'node:assert/strict';
import test from 'node:test';
import { createDevelopmentMailer } from './development-mail.mjs';

test('backup uses the existing private binding and probes with GET only', async () => {
  const calls = [];
  let disposed = 0;
  const binding = { fetch: async (...args) => {
    calls.push(args);
    return new Response(null, { status: 405 });
  } };
  const session = await createDevelopmentMailer(async (options) => {
    assert.equal(options.remoteBindings, true);
    assert.equal(options.persist, false);
    assert.deepEqual(options.envFiles, []);
    return { env: { MAILER: binding }, dispose: async () => { disposed++; } };
  });
  assert.equal(session.mailer, binding);
  assert.deepEqual(calls, [['https://aps-mailer/', { method: 'GET' }]]);
  assert.equal(disposed, 0);
  await session.dispose();
  assert.equal(disposed, 1);
});

test('unexpected readiness response closes the bridge and fails without leaking provider details', async () => {
  let disposed = 0;
  await assert.rejects(createDevelopmentMailer(async () => ({
    env: { MAILER: { fetch: async () => new Response('private provider detail', { status: 403 }) } },
    dispose: async () => { disposed++; },
  })), /Development mailer is unavailable/);
  assert.equal(disposed, 1);
});

test('missing binding and failed connection cannot become a false ready state', async () => {
  for (const env of [{}, { MAILER: { fetch: async () => { throw new Error('private detail'); } } }]) {
    let disposed = 0;
    await assert.rejects(createDevelopmentMailer(async () => ({
      env, dispose: async () => { disposed++; },
    })), /Development mailer is unavailable/);
    assert.equal(disposed, 1);
  }
});

test('authentication setup failure is reported without private provider details', async () => {
  await assert.rejects(createDevelopmentMailer(async () => {
    throw new Error('private provider detail');
  }), (error) => {
    assert.match(error.message, /Development mailer is unavailable/);
    assert.doesNotMatch(error.message, /private provider detail/);
    return true;
  });
});
