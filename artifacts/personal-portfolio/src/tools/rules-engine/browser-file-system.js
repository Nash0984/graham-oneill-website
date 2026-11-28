// Stands in for node:fs in the browser build. qc_platform's rules/jurisdictions.ts can read the jurisdiction
// file from disk; the site loads that file by import instead (qc-platform-rules.js), so any read here fails
// loudly.
export function readFileSync(location) {
  throw new Error(`The browser build loads rule files by import, not from disk: ${String(location?.href ?? location)}`);
}
