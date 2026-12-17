import {createPgQuery} from './pg-client.js';
import {migrateSchema} from './partner-reporting/schema-migrations.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Development schema changes cannot run in production.');
}
if (process.env.NEON_DATABASE_URL) {
  throw new Error(
    'Refusing to migrate while NEON_DATABASE_URL is configured. Confirm that external database target first.',
  );
}
if (!process.env.DATABASE_URL?.trim()) {
  throw new Error('The development DATABASE_URL is not configured.');
}

const query = createPgQuery(process.env.DATABASE_URL);

try {
  const result = await migrateSchema(query);
  console.log(JSON.stringify({status: 'ok', ...result}));
} catch (error) {
  console.error(
    JSON.stringify({
      status: 'failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
      message:
        error instanceof Error ? error.message : 'Schema migration failed.',
    }),
  );
  process.exitCode = 1;
} finally {
  await query.close();
}
