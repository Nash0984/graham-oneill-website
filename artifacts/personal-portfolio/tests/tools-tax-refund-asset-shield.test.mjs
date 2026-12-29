import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ALL_SOURCES,
  SSI_COUPLE_LIMIT_CENTS,
  SSI_INDIVIDUAL_LIMIT_CENTS,
  evaluateAssetShield,
  exclusionWindow,
  parseIsoDate,
} from '../src/tools/tax-refund-asset-shield/asset-shield.ts';

test('exclusionWindow computes 12 full calendar months including leap-year February and December rollover', () => {
  // Leap year: 2028 is a leap year, so 12 calendar months after Feb 2027 ends Feb 29, 2028.
  const feb2027 = exclusionWindow('2027-02-22');
  assert.equal(feb2027.shieldStartIso, '2027-03-01');
  assert.equal(feb2027.shieldEndIso, '2028-02-29');
  assert.equal(feb2027.firstCountableDateIso, '2028-03-01');
  assert.equal(feb2027.anniversaryEndIso, '2028-02-22');

  // Non-leap year: 12 calendar months after Feb 2026 ends Feb 28, 2027.
  const feb2026 = exclusionWindow('2026-02-15');
  assert.equal(feb2026.shieldStartIso, '2026-03-01');
  assert.equal(feb2026.shieldEndIso, '2027-02-28');
  assert.equal(feb2026.firstCountableDateIso, '2027-03-01');
  assert.equal(feb2026.anniversaryEndIso, '2027-02-15');

  // Leap-day receipt clamps anniversary date to Feb 28 the next year.
  const leapDay = exclusionWindow('2028-02-29');
  assert.equal(leapDay.anniversaryEndIso, '2029-02-28');
  assert.equal(leapDay.shieldEndIso, '2029-02-28');

  // December rollover
  const dec2026 = exclusionWindow('2026-12-31');
  assert.equal(dec2026.shieldStartIso, '2027-01-01');
  assert.equal(dec2026.shieldEndIso, '2027-12-31');
  assert.equal(dec2026.firstCountableDateIso, '2028-01-01');
  assert.equal(dec2026.anniversaryEndIso, '2027-12-31');

  assert.equal(parseIsoDate('2026-02-29'), null);
  assert.equal(parseIsoDate('2028-02-29')?.day, 29);
});

test('evaluateAssetShield distinguishes raw balance from countable balance, SSI commingling, and AR asset note', () => {
  const tx = evaluateAssetShield({
    jurisdiction: 'TX',
    jurisdictionName: 'Texas',
    receiptDateIso: '2027-02-22',
    refundCents: 420_000,
    otherResourcesCents: 110_000,
    spentFromRefundCents: 0,
    elderlyOrDisabled: false,
    ssiCouple: false,
  });
  assert.equal(tx.totalBalanceCents, 530_000);
  assert.equal(tx.countableDuringShieldCents, 110_000);
  assert.equal(tx.programs.find((p) => p.id === 'snap')?.status, 'protected');
  assert.match(tx.programs.find((p) => p.id === 'snap')?.afterShieldNote ?? '', /February 22, 2028/);
  const ssi = tx.programs.find((p) => p.id === 'ssi');
  assert.equal(ssi?.status, 'protected');
  assert.equal(ssi?.limitCents, SSI_INDIVIDUAL_LIMIT_CENTS);
  assert.ok(ssi?.sources.some((s) => s.label === 'SSA POMS SI 01130.700'));
  assert.match(ssi?.summary ?? '', /non-excluded funds are spent first/i);
  assert.equal(tx.programs.find((p) => p.id === 'medicaid-magi')?.status, 'no-asset-test');

  const ar = evaluateAssetShield({
    jurisdiction: 'AR',
    jurisdictionName: 'Arkansas',
    receiptDateIso: '2027-02-22',
    refundCents: 420_000,
    otherResourcesCents: 100_000,
    spentFromRefundCents: 0,
    elderlyOrDisabled: false,
    ssiCouple: false,
  });
  assert.ok(ar.snapAssetNote && /once every five years/i.test(ar.snapAssetNote));
  assert.match(ar.programs.find((p) => p.id === 'snap')?.afterShieldNote ?? '', /once every five years/i);

  const spent = evaluateAssetShield({
    jurisdiction: 'TX',
    jurisdictionName: 'Texas',
    receiptDateIso: '2027-02-22',
    refundCents: 420_000,
    otherResourcesCents: 250_000,
    spentFromRefundCents: 300_000,
    elderlyOrDisabled: true,
    ssiCouple: true,
  });
  assert.equal(spent.unspentRefundCents, 120_000);
  assert.equal(spent.programs.find((p) => p.id === 'ssi')?.limitCents, SSI_COUPLE_LIMIT_CENTS);
  assert.equal(spent.programs.find((p) => p.id === 'ssi')?.status, 'protected');

  const pa = evaluateAssetShield({
    jurisdiction: 'PA',
    jurisdictionName: 'Pennsylvania',
    receiptDateIso: '2027-02-22',
    refundCents: 420_000,
    otherResourcesCents: 100_000,
    spentFromRefundCents: 0,
    elderlyOrDisabled: false,
    ssiCouple: false,
  });
  assert.equal(pa.programs.find((p) => p.id === 'snap')?.status, 'no-asset-test');
});

test('Asset Shield sources and files use official HTTPS URLs and pure 7-bit ASCII', () => {
  for (const source of ALL_SOURCES) {
    assert.match(source.url, /^https:\/\//);
    assert.doesNotMatch(source.url, /law\.cornell\.edu|drive\.google\.com|docs\.google\.com/);
    assert.equal(source.checkedOn, '2026-12-28');
  }
  for (const rel of [
    '../src/tools/tax-refund-asset-shield/asset-shield.ts',
    '../src/tools/tax-refund-asset-shield/sources.json',
    '../src/pages/tax-refund-asset-shield.tsx',
    '../src/pages/tax-refund-asset-shield.css',
  ]) {
    const content = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(content, /^[\t\n\x20-\x7E]*$/, `${rel} must be pure 7-bit ASCII`);
    assert.doesNotMatch(content, /law\.cornell\.edu|drive\.google\.com|sessionStorage|localStorage/);
  }
});
