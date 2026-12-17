import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLICATION_POOL_SIZE,
  createPgQueryFromPools,
} from '../src/pg-client.js';

test('a burst of cancelled reads releases every pool slot for a later read', async () => {
  const readCount = APPLICATION_POOL_SIZE + 2;
  let nextProcessId = 5000;
  let createdClientCount = 0;
  let checkedOutCount = 0;
  let maximumCheckedOutCount = 0;
  let releaseCount = 0;
  let startedReadCount = 0;
  const clients = new Map();
  const idleClients = [];
  const waitingClients = [];
  const cancellationRequests = [];
  let resolveReadsStarted;
  const readsStarted = new Promise(resolve => {
    resolveReadsStarted = resolve;
  });

  const createClient = () => {
    createdClientCount++;
    const client = {
      processID: nextProcessId++,
      checkedOut: true,
      async query(sql) {
        if (sql === 'select pg_sleep(60)') {
          startedReadCount++;
          if (startedReadCount === APPLICATION_POOL_SIZE) {
            resolveReadsStarted();
          }
          return new Promise((resolve, reject) => {
            clients.set(client.processID, {
              reject,
              resolve,
            });
          });
        }
        if (sql === 'select 1') return {rows: [{answer: 1}]};
        throw new Error(`Unexpected query: ${sql}`);
      },
      release() {
        assert.equal(client.checkedOut, true, 'a client was released twice');
        client.checkedOut = false;
        checkedOutCount--;
        releaseCount++;
        const nextWaiter = waitingClients.shift();
        if (nextWaiter) {
          client.checkedOut = true;
          checkedOutCount++;
          nextWaiter(client);
          return;
        }
        idleClients.push(client);
      },
    };
    checkedOutCount++;
    maximumCheckedOutCount = Math.max(maximumCheckedOutCount, checkedOutCount);
    return client;
  };

  const pool = {
    async connect() {
      const idleClient = idleClients.pop();
      if (idleClient) {
        idleClient.checkedOut = true;
        checkedOutCount++;
        return idleClient;
      }
      if (createdClientCount < APPLICATION_POOL_SIZE) {
        return createClient();
      }
      return new Promise(resolve => waitingClients.push(resolve));
    },
    async end() {},
  };
  const cancellationPool = {
    async query(sql, params) {
      assert.equal(sql, 'select pg_cancel_backend($1) as cancelled');
      const [processId] = params;
      cancellationRequests.push(processId);
      const activeQuery = clients.get(processId);
      assert.ok(activeQuery, `no active query for backend ${processId}`);
      clients.delete(processId);
      activeQuery.reject(
        Object.assign(new Error('query cancelled by user request'), {
          code: '57014',
        }),
      );
      return {rows: [{cancelled: true}]};
    },
    async end() {},
  };

  const query = createPgQueryFromPools(pool, cancellationPool);
  const controllers = Array.from(
    {length: readCount},
    () => new AbortController(),
  );
  const cancelledReads = controllers.map(controller =>
    query
      .withAbortSignal(controller.signal)('select pg_sleep(60)')
      .then(
        () => new Error('cancelled query unexpectedly succeeded'),
        error => error,
      ),
  );

  await readsStarted;
  assert.equal(startedReadCount, APPLICATION_POOL_SIZE);
  assert.equal(waitingClients.length, 2);
  assert.equal(maximumCheckedOutCount, APPLICATION_POOL_SIZE);

  for (const controller of controllers) controller.abort();
  const freshRead = query('select 1');
  let timeout;
  const freshRows = await Promise.race([
    freshRead,
    new Promise((resolve, reject) => {
      timeout = setTimeout(
        () =>
          reject(new Error('fresh read remained queued after cancellation')),
        1_000,
      );
    }),
  ]).finally(() => clearTimeout(timeout));
  const cancellationErrors = await Promise.all(cancelledReads);

  assert.deepEqual(freshRows, [{answer: 1}]);
  assert.ok(
    cancellationErrors.every(error => error.name === 'AbortError'),
    'every cancelled read should report an abort',
  );
  assert.equal(cancellationRequests.length, APPLICATION_POOL_SIZE);
  assert.equal(new Set(cancellationRequests).size, APPLICATION_POOL_SIZE);
  assert.equal(releaseCount, readCount + 1);
  assert.equal(checkedOutCount, 0);
  assert.equal(waitingClients.length, 0);
  assert.equal(clients.size, 0);
});

test('a cancelled query sends PostgreSQL a backend-cancel request', async () => {
  let queryStarted;
  const started = new Promise(resolve => {
    queryStarted = resolve;
  });
  let rejectActiveQuery;
  let cancellationRequest;
  let released = false;
  const client = {
    processID: 4312,
    async query(sql) {
      if (sql === 'select pg_sleep(60)') {
        queryStarted();
        return new Promise((resolve, reject) => {
          rejectActiveQuery = reject;
        });
      }
      return {rows: []};
    },
    release() {
      released = true;
    },
  };
  const pool = {
    async connect() {
      return client;
    },
    async end() {},
  };
  const cancellationPool = {
    async query(sql, params) {
      cancellationRequest = {sql, params};
      rejectActiveQuery(
        Object.assign(new Error('query cancelled by user request'), {
          code: '57014',
        }),
      );
      return {rows: [{cancelled: true}]};
    },
    async end() {},
  };

  const query = createPgQueryFromPools(pool, cancellationPool);
  const controller = new AbortController();
  const pending = query
    .withAbortSignal(controller.signal)('select pg_sleep(60)')
    .then(
      () => assert.fail('cancelled query unexpectedly succeeded'),
      error => error,
    );

  await started;
  controller.abort();
  const error = await pending;

  assert.equal(error.name, 'AbortError');
  assert.deepEqual(cancellationRequest, {
    sql: 'select pg_cancel_backend($1) as cancelled',
    params: [4312],
  });
  assert.equal(released, true);
});

test('cancelling a transaction rolls it back before releasing its connection', async () => {
  let queryStarted;
  const started = new Promise(resolve => {
    queryStarted = resolve;
  });
  let rejectActiveQuery;
  const statements = [];
  let released = false;
  const client = {
    processID: 4313,
    async query(sql) {
      statements.push(sql);
      if (sql === 'select pg_sleep(60)') {
        queryStarted();
        return new Promise((resolve, reject) => {
          rejectActiveQuery = reject;
        });
      }
      return {rows: []};
    },
    release() {
      released = true;
    },
  };
  const pool = {
    async connect() {
      return client;
    },
    async end() {},
  };
  const cancellationPool = {
    async query(sql, params) {
      assert.equal(sql, 'select pg_cancel_backend($1) as cancelled');
      assert.deepEqual(params, [4313]);
      rejectActiveQuery(
        Object.assign(new Error('query cancelled by user request'), {
          code: '57014',
        }),
      );
      return {rows: [{cancelled: true}]};
    },
    async end() {},
  };

  const query = createPgQueryFromPools(pool, cancellationPool);
  const controller = new AbortController();
  const pending = query
    .withAbortSignal(controller.signal)
    .tx([['select pg_sleep(60)', []]])
    .then(
      () => assert.fail('cancelled transaction unexpectedly succeeded'),
      error => error,
    );

  await started;
  controller.abort();
  const error = await pending;

  assert.equal(error.name, 'AbortError');
  assert.deepEqual(statements, ['BEGIN', 'select pg_sleep(60)', 'ROLLBACK']);
  assert.equal(released, true);
});
