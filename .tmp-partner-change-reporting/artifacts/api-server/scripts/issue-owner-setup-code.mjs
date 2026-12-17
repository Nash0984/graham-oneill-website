// Prints a new one-time code for first owner setup. It replaces the open code, ends a lock, and is shown once.
// On Railway: railway run pnpm --filter @workspace/api-server run owner-setup:issue
import {resolveDatabaseUrl} from '../src/database-url.js';
import {createPgQuery} from '../src/pg-client.js';
import {
  OWNER_SETUP_CODE_HOURS,
  issueFreshOwnerSetupCode,
} from '../src/partner-reporting/owner-setup-code.js';

const url = resolveDatabaseUrl(process.env);
if (!url) {
  console.error(
    'No database address is set (NEON_DATABASE_URL or DATABASE_URL).',
  );
  process.exit(1);
}
const query = createPgQuery(url);
try {
  const issued = await issueFreshOwnerSetupCode(query);
  if (!issued) {
    console.error(
      'An owner account already exists, so no setup code was made.',
    );
    process.exitCode = 1;
  } else {
    console.log(`Owner setup code, shown once: ${issued.code}`);
    console.log(
      `It works once and expires in ${OWNER_SETUP_CODE_HOURS} hours (${new Date(issued.expiresAt).toISOString()}). Open /staff/owner-setup and enter it.`,
    );
  }
} catch (err) {
  if (err && err.code === '42P01') {
    console.error(
      'The database needs its latest schema update (migration 0016_owner_setup_codes) before a code can be made.',
    );
  } else {
    console.error(
      err instanceof Error ? err.message : 'Could not make a code.',
    );
  }
  process.exitCode = 1;
} finally {
  await query.close();
}
