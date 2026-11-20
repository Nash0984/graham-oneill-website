/** Allow-list what the local Pages runtime can see; never import the whole environment as bindings. */
export function pagesEnvironment(env) {
  const result = {};
  for (const key of ["PATH", "HOME", "TMPDIR", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR"]) {
    if (env[key]) result[key] = env[key];
  }
  if (env.GEMINI_API_KEY) result.GEMINI_API_KEY = env.GEMINI_API_KEY;
  result.CLOUDFLARE_INCLUDE_PROCESS_ENV = "true";
  result.WRANGLER_SEND_METRICS = "false";
  return result;
}
