export function resolveDatabaseUrl(env = process.env) {
  if (env?.RECORDING_ENVIRONMENT === 'staging') {
    const recordingUrl =
      typeof env.RECORDING_DATABASE_URL === 'string'
        ? env.RECORDING_DATABASE_URL.trim()
        : '';
    if (
      !isPostgresUrl(recordingUrl) ||
      isSameDatabaseTarget(recordingUrl, env.DATABASE_URL) ||
      isSameDatabaseTarget(recordingUrl, env.NEON_DATABASE_URL)
    ) {
      return '';
    }
    return recordingUrl;
  }
  const raw = env?.NEON_DATABASE_URL || env?.DATABASE_URL || '';
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '';
}

export function shouldStartPeriodicDatabaseJobs(env = process.env) {
  return env?.RECORDING_ENVIRONMENT !== 'staging';
}

function isPostgresUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      Boolean(url.hostname) &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}

function isSameDatabaseTarget(first, second) {
  if (
    typeof first !== 'string' ||
    typeof second !== 'string' ||
    !first.trim() ||
    !second.trim()
  ) {
    return false;
  }
  try {
    const a = new URL(first);
    const b = new URL(second);
    const databaseKey = url =>
      [
        url.protocol.toLowerCase().replace(/^postgresql?:$/, 'postgres:'),
        url.hostname.toLowerCase(),
        url.port || '5432',
        decodeURIComponent(url.pathname),
      ].join('|');
    return databaseKey(a) === databaseKey(b);
  } catch {
    return first.trim() === second.trim();
  }
}
