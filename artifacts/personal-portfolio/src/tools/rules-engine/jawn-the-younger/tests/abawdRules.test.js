import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkAbawdRules } from '../src/partners/abawdRules.js';

const rules = JSON.parse(readFileSync(new URL('../rules/abawd/abawd-pl119-21.json', import.meta.url), 'utf8'));

test('the ABAWD rule file passes its own validator', () => {
  assert.equal(checkAbawdRules(rules), rules);
});

test('every exemption, activity and removed exemption names a law section', () => {
  for (const item of [...rules.hourActivities, ...rules.exemptions]) {
    assert.match(item.citation, /U\.S\.C\.|CFR/, `${item.code} needs a statute or regulation citation`);
    assert.equal(typeof item.verified, 'boolean', `${item.code} needs a verified flag`);
  }
  for (const item of rules.removedExemptions) {
    assert.match(item.removedBy, /sec\. 10102/, `${item.code} should name the section that removed it`);
  }
});

test('a rule marked verified names a primary source and open items stay listed', () => {
  for (const [name, entry] of Object.entries(rules.citations)) {
    assert.equal(typeof entry.verified, 'boolean', `${name} needs a verified flag`);
    assert.ok(entry.citation.length > 0, `${name} needs a citation`);
  }
  assert.ok(rules.verification.openItems.length > 0, 'unresolved items must stay listed until they are settled');
  assert.equal(rules.citations.ageRange.verified, false, 'the age maximum conflict is still open');
});

test('the effective date is the enactment date, not a state implementation date', () => {
  assert.equal(rules.effective.from, '2025-07-04');
});

test('every state implementation row names its source, a quote and a real date or null', () => {
  assert.ok(rules.stateImplementation.length >= 12);
  for (const row of rules.stateImplementation) {
    assert.match(row.state, /^[A-Z]{2}$/);
    assert.ok(row.source.length > 0 && row.quote.length > 0, `${row.state} needs a source and a quote`);
    assert.ok(['statewide', 'partial'].includes(row.scope), `${row.state} needs a scope`);
    if (row.scope === 'partial') {
      // A partial rollout must name its areas, and its date fields stay null so nobody reads them as statewide.
      assert.ok(row.partial.areas.length > 0 && row.partial.from.length > 0, `${row.state} must name the partial areas`);
      for (const key of ['ageBandFrom', 'removalsFrom', 'indianExemptionFrom']) assert.equal(row[key], null, `${row.state} ${key} must be null for a partial rollout`);
    }
    for (const key of ['ageBandFrom', 'removalsFrom', 'indianExemptionFrom']) {
      assert.ok(row[key] === null || /^\d{4}-\d{2}-\d{2}$/.test(row[key]), `${row.state} ${key} must be a date or null`);
    }
  }
});

test('the Indian exemption is verified and states all three definitions', () => {
  const indian = rules.exemptions.find((entry) => entry.code === 'indian');
  assert.equal(indian.verified, true);
  assert.match(indian.citation, /25 U\.S\.C\. 1603\(13\), 1603\(28\) and 1679\(a\)/);
  assert.deepEqual(Object.keys(indian.definitions), ['indian', 'urbanIndian', 'californiaIndian']);
});

test('the Fiscal Responsibility Act rule file passes the validator and ends the day before Pub. L. 119-21', () => {
  const fra = JSON.parse(readFileSync(new URL('../rules/abawd/abawd-pl118-5.json', import.meta.url), 'utf8'));
  assert.equal(checkAbawdRules(fra), fra);
  assert.equal(fra.effective.to, '2025-07-03');
  assert.equal(rules.effective.from, '2025-07-04');
  assert.deepEqual(fra.ageRanges.map((band) => band.max), [50, 52, 54]);
  for (const item of fra.exemptions) assert.match(item.citation, /CFR|U\.S\.C\./, item.code);
});

test('the validator refuses overlapping or gapped age bands', () => {
  const fra = JSON.parse(readFileSync(new URL('../rules/abawd/abawd-pl118-5.json', import.meta.url), 'utf8'));
  const broken = { ...fra, ageRanges: [{ from: '2023-09-01', to: '2023-10-15', min: 18, max: 50 }, ...fra.ageRanges.slice(1)] };
  assert.throws(() => checkAbawdRules(broken), /ageRanges/);
});
