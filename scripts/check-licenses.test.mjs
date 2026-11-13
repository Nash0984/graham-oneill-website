import assert from 'node:assert/strict';
import test from 'node:test';
import { licenseReport, needsLicenseReview } from './check-licenses.mjs';

test('license policy permits only recognized permissive expressions', () => {
  for (const license of ['MIT', 'BlueOak-1.0.0', '(MIT AND Zlib)', '(MPL-2.0 OR Apache-2.0)', 'MIT OR Apache-2.0']) {
    assert.equal(needsLicenseReview(license), false, license);
  }
  for (const license of ['Unknown', undefined, 'GPL-3.0', 'AGPL-3.0', 'SSPL', 'LGPL-3.0-or-later', 'MPL-2.0', 'CC-BY-4.0', 'MIT AND Unknown']) {
    assert.equal(needsLicenseReview(license), true, String(license));
  }
});

test('license report retains versions but not machine-specific paths', () => {
  const report = licenseReport({
    Unknown: [{ name: 'tool', versions: ['1.0.0'], paths: ['/private/path'] }],
  });
  assert.deepEqual(report, [{
    name: 'tool',
    versions: ['1.0.0'],
    reportedLicense: 'Unknown',
    reviewStatus: 'requires_review',
    reviewRequired: true,
  }]);
});

test('owner approval applies only to the exact package version and license', () => {
  const reviews = [{
    name: 'reviewed-tool',
    versions: ['1.0.0'],
    reportedLicense: 'MPL-2.0',
    decision: 'owner_approved',
    reviewedAt: '2026-11-12',
    reviewedBy: 'project owner',
    basis: 'The project owner explicitly approved this package.',
  }];
  const report = licenseReport({
    'MPL-2.0': [
      { name: 'reviewed-tool', versions: ['1.0.0'] },
      { name: 'reviewed-tool', versions: ['2.0.0'] },
      { name: 'other-tool', versions: ['1.0.0'] },
    ],
  }, reviews);

  const reviewed = report.find((entry) => entry.versions[0] === '1.0.0' && entry.name === 'reviewed-tool');
  assert.equal(reviewed.reviewRequired, false);
  assert.equal(reviewed.reportedLicense, 'MPL-2.0');
  assert.equal(reviewed.ownerReview.decision, 'owner_approved');
  assert.equal(report.find((entry) => entry.versions[0] === '2.0.0').reviewRequired, true);
  assert.equal(report.find((entry) => entry.name === 'other-tool').reviewRequired, true);

  const changedLicense = licenseReport({
    'LGPL-3.0-or-later': [{ name: 'reviewed-tool', versions: ['1.0.0'] }],
  }, reviews);
  assert.equal(changedLicense[0].reviewRequired, true);
});

test('owner-confirmed Replit use is distinct from reported license metadata', () => {
  const report = licenseReport({
    Unknown: [{ name: '@replit/example-plugin', versions: ['0.1.0'] }],
  }, [{
    name: '@replit/example-plugin',
    versions: ['0.1.0'],
    reportedLicense: 'Unknown',
    ownerConfirmedProvider: 'Replit',
    decision: 'owner_approved',
    reviewedAt: '2026-11-12',
    reviewedBy: 'project owner',
    basis: 'The project owner confirmed Replit origin and approved use.',
  }]);

  assert.equal(report[0].reportedLicense, 'Unknown');
  assert.equal(report[0].reviewStatus, 'owner_confirmed_replit');
  assert.equal(report[0].reviewRequired, false);
  assert.equal(report[0].ownerReview.confirmedProvider, 'Replit');
});
