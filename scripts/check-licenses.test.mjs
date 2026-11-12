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
    name: 'tool', versions: ['1.0.0'], license: 'Unknown', reviewRequired: true,
  }]);
});
