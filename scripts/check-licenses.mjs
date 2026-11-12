import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// All dependencies matter here: Vite places many shipped client dependencies
// in devDependencies, so --prod would incorrectly hide them from this review.
export function needsLicenseReview(license) {
  const permissive = new Set([
    'MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause',
    '0BSD', 'CC0-1.0', 'Unlicense', 'Zlib', 'Python-2.0', 'BlueOak-1.0.0',
  ]);
  const expression = String(license || 'Unknown').replace(/[()]/g, '').trim();
  // Every AND term must allow a permissible alternative. Unrecognized terms
  // fail closed instead of being silently considered commercial-use approval.
  return expression.split(/\s+AND\s+/).some((term) =>
    !term.split(/\s+OR\s+/).some((alternative) => permissive.has(alternative.trim())),
  );
}

export function licenseReport(inventory) {
  return Object.entries(inventory).flatMap(([license, packages]) =>
    packages.map(({ name, versions }) => ({
      name, versions, license, reviewRequired: needsLicenseReview(license),
    })),
  ).sort((a, b) => a.name.localeCompare(b.name));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inventory = JSON.parse(execFileSync('pnpm', ['licenses', 'list', '--json'], {
    cwd: root, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
  }));
  const report = licenseReport(inventory);
  const directory = resolve(root, 'generated-artifacts/quality');
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'licenses.json'), `${JSON.stringify(report, null, 2)}\n`);
  const flagged = report.filter((entry) => entry.reviewRequired);
  console.log(`License inventory: ${report.length} packages; ${flagged.length} require review.`);
  for (const entry of flagged) {
    console.log(`Review: ${entry.name}@${entry.versions.join(',')} — ${entry.license}`);
  }
  console.log('Inventory: generated-artifacts/quality/licenses.json');
  if (flagged.length && !process.argv.includes('--report-only')) {
    console.error('License gate failed: resolve or explicitly review these licenses before release. No automatic legal approval.');
    process.exitCode = 1;
  }
}
