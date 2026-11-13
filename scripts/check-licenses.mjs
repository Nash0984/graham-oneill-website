import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

function matchesReview(packageEntry, license, reviews) {
  return reviews.find((review) =>
    review.name === packageEntry.name
    && review.reportedLicense === license
    && review.decision === 'owner_approved'
    && /^\d{4}-\d{2}-\d{2}$/.test(review.reviewedAt)
    && review.reviewedBy === 'project owner'
    && typeof review.basis === 'string'
    && review.basis.trim()
    && Array.isArray(review.versions)
    && review.versions.length === packageEntry.versions.length
    && review.versions.every((version) => packageEntry.versions.includes(version)),
  );
}

export function licenseReport(inventory, reviews = []) {
  return Object.entries(inventory).flatMap(([license, packages]) =>
    packages.map((packageEntry) => {
      const review = matchesReview(packageEntry, license, reviews);
      return {
        name: packageEntry.name,
        versions: packageEntry.versions,
        reportedLicense: license,
        reviewStatus: review
          ? review.ownerConfirmedProvider === 'Replit' ? 'owner_confirmed_replit' : 'owner_approved'
          : needsLicenseReview(license) ? 'requires_review' : 'permissive',
        reviewRequired: needsLicenseReview(license) && !review,
        ...(review ? {
          ownerReview: {
            decision: review.decision,
            reviewedAt: review.reviewedAt,
            reviewedBy: review.reviewedBy,
            basis: review.basis,
            ...(review.ownerConfirmedProvider ? { confirmedProvider: review.ownerConfirmedProvider } : {}),
          },
        } : {}),
      };
    }),
  ).sort((a, b) => a.name.localeCompare(b.name));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inventory = JSON.parse(execFileSync('pnpm', ['licenses', 'list', '--json'], {
    cwd: root, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
  }));
  const reviews = JSON.parse(readFileSync(resolve(root, 'scripts/license-reviews.json'), 'utf8'));
  const report = licenseReport(inventory, reviews);
  const directory = resolve(root, 'generated-artifacts/quality');
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'licenses.json'), `${JSON.stringify(report, null, 2)}\n`);
  const flagged = report.filter((entry) => entry.reviewRequired);
  const reviewed = report.filter((entry) => entry.ownerReview);
  console.log(`License inventory: ${report.length} packages; ${reviewed.length} explicitly reviewed; ${flagged.length} require review.`);
  for (const entry of reviewed) {
    const detail = entry.ownerReview.confirmedProvider === 'Replit'
      ? 'Replit-provided; owner-confirmed use'
      : 'owner-approved use';
    console.log(`Owner-reviewed: ${entry.name}@${entry.versions.join(',')} — ${detail} (reported metadata: ${entry.reportedLicense})`);
  }
  for (const entry of flagged) {
    console.log(`Review: ${entry.name}@${entry.versions.join(',')} — ${entry.reportedLicense}`);
  }
  console.log('Inventory: generated-artifacts/quality/licenses.json');
  if (flagged.length && !process.argv.includes('--report-only')) {
    console.error('License gate failed: resolve or explicitly review these licenses before release. No automatic legal approval.');
    process.exitCode = 1;
  }
}
