import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createIncomeSourceAdapterRegistry,
  evaluateIncomeEvidence,
} from '../src/income/incomeEvidence.js';

const baseEvidence = {
  program: 'SNAP',
  sourceAdapterId: 'synthetic-payroll',
  sourceName: 'Synthetic payroll source',
  sourceEnvironment: 'synthetic',
  sourceRecordId: 'fixture-1',
  employerName: '[SYNTHETIC EMPLOYER]',
  monthlyPay: 1100,
  payFrequency: 'monthly',
  periodStart: '2026-10-01',
  periodEnd: '2026-10-31',
  sourceVerified: true,
  normalizationMethod: 'monthly-fixture',
  normalizationCitation: null,
};

test('income evidence status distinguishes exact matches, conflicts, and unverified candidates', () => {
  assert.equal(evaluateIncomeEvidence({ reportedMonthlyIncome: 1100, evidence: baseEvidence }).status, 'verified');
  assert.equal(evaluateIncomeEvidence({
    reportedMonthlyIncome: 1100,
    evidence: { ...baseEvidence, program: 'snap' },
  }).status, 'verified');
  assert.equal(evaluateIncomeEvidence({ reportedMonthlyIncome: 1000, evidence: baseEvidence }).status, 'conflict');
  assert.equal(evaluateIncomeEvidence({
    reportedMonthlyIncome: 1100,
    evidence: { ...baseEvidence, sourceVerified: false },
  }).status, 'unknown');
  assert.equal(evaluateIncomeEvidence({
    reportedMonthlyIncome: 1100,
    evidence: { ...baseEvidence, periodEnd: '2026-09-01' },
  }).status, 'unknown');
});

test('SNAP income evidence accepts amounts above the former fixed input ceiling', () => {
  const monthlyPay = 1000001;
  assert.equal(evaluateIncomeEvidence({
    reportedMonthlyIncome: monthlyPay,
    evidence: { ...baseEvidence, monthlyPay },
  }).status, 'verified');
});

test('source adapters are server-bound to one SNAP agency and live adapters remain gated', async () => {
  let calls = 0;
  const adapter = {
    id: 'synthetic-payroll',
    displayName: 'Synthetic payroll source',
    program: 'snap',
    environment: 'synthetic',
    lookup: async ({ agencyId, program, applicationNumber }) => {
      calls += 1;
      assert.equal(agencyId, 'agency-alpha');
      assert.equal(program, 'SNAP');
      assert.equal(applicationNumber, '1234');
      return {
        sourceRecordId: 'fixture-1',
        employerName: '[SYNTHETIC EMPLOYER]',
        monthlyPay: 1100,
        payFrequency: 'monthly',
        periodStart: '2026-10-01',
        periodEnd: '2026-10-31',
        sourceVerified: true,
        normalizationMethod: 'monthly-fixture',
        normalizationCitation: null,
      };
    },
  };
  const registry = createIncomeSourceAdapterRegistry({
    adapters: [adapter],
    bindings: [{ agencyId: 'agency-alpha', program: 'snap', adapterId: 'synthetic-payroll' }],
  });
  const result = await registry.lookup({ agencyId: 'agency-alpha', program: 'snap', applicationNumber: '1234' });
  assert.equal(result.sourceEnvironment, 'synthetic');
  assert.equal(result.program, 'SNAP');
  assert.equal(await registry.lookup({ agencyId: 'agency-beta', program: 'SNAP', applicationNumber: '1234' }), null);
  assert.equal(calls, 1);
  await assert.rejects(registry.lookup({ agencyId: 'agency-alpha', program: 'Medicaid', applicationNumber: '1234' }), {
    code: 'invalid_income_source_adapter',
  });
  assert.throws(() => createIncomeSourceAdapterRegistry({
    adapters: [{ ...adapter, id: 'live-payroll', environment: 'live' }],
    bindings: [{ agencyId: 'agency-alpha', program: 'SNAP', adapterId: 'live-payroll' }],
  }), { code: 'invalid_income_source_adapter' });
});
