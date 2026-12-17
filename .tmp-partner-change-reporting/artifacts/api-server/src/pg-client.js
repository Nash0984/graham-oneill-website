import {Pool} from 'pg';

export const APPLICATION_POOL_SIZE = 10;

function abortError() {
  const error = new Error('The request was cancelled.');
  error.name = 'AbortError';
  return error;
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw abortError();
}

export function createPgQuery(connectionString) {
  if (!connectionString) {
    throw new Error('Neither NEON_DATABASE_URL nor DATABASE_URL is configured');
  }

  const pool = new Pool({
    connectionString,
    max: APPLICATION_POOL_SIZE,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  const cancellationPool = new Pool({
    connectionString,
    max: 2,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  const reportPoolError = error => {
    console.error(
      JSON.stringify({
        level: 'error',
        component: 'pg-pool',
        errorType: error instanceof Error ? error.name : 'UnknownError',
        message:
          error instanceof Error
            ? error.message
            : 'Idle PostgreSQL client error',
      }),
    );
  };
  pool.on('error', reportPoolError);
  cancellationPool.on('error', reportPoolError);

  return createPgQueryFromPools(pool, cancellationPool);
}

export function createPgQueryFromPools(pool, cancellationPool = pool) {
  const withClient = async (signal, operation) => {
    throwIfAborted(signal);
    const client = await pool.connect();
    let released = false;
    let cancelPromise;
    const release = error => {
      if (released) return;
      released = true;
      client.release(error);
    };
    const cancel = () => {
      if (!signal || cancelPromise) return;
      cancelPromise = cancellationPool
        .query('select pg_cancel_backend($1) as cancelled', [client.processID])
        .then(result => {
          if (result.rows[0]?.cancelled !== true) {
            release(new Error('PostgreSQL did not cancel the active query.'));
          }
        })
        .catch(error => {
          release(error);
        });
    };

    if (signal?.aborted) {
      release();
      throw abortError();
    }
    signal?.addEventListener('abort', cancel, {once: true});
    try {
      throwIfAborted(signal);
      return await operation(client);
    } catch (error) {
      if (signal?.aborted) throw abortError();
      throw error;
    } finally {
      signal?.removeEventListener('abort', cancel);
      if (cancelPromise) await cancelPromise;
      release();
    }
  };

  const queryForSignal = signal => {
    const query = async (text, params = []) =>
      withClient(signal, async client => {
        const result = await client.query(text, params);
        return result.rows;
      });

    query.tx = statements =>
      withClient(signal, async client => {
        await client.query('BEGIN');
        try {
          const results = [];
          for (const [text, params = []] of statements) {
            throwIfAborted(signal);
            const result = await client.query(text, params);
            results.push(result.rows);
          }
          await client.query('COMMIT');
          return results;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      });
    query.withAbortSignal = nextSignal => queryForSignal(nextSignal);
    return query;
  };

  const query = queryForSignal(undefined);
  query.close = () =>
    pool === cancellationPool
      ? pool.end()
      : Promise.all([pool.end(), cancellationPool.end()]);
  return query;
}
