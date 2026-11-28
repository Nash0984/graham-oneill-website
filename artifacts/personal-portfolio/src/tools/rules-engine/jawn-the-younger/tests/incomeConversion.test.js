import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertIncomeToMonthly } from '../src/income/convertIncomeToMonthly.js';
import { createIncomeSourceAdapterRegistry } from '../src/income/incomeEvidence.js';
import { createHandler } from '../src/mcp/server.js';

test('weekly pay is multiplied by 4.3 and every-two-weeks pay by 2.15 (7 CFR 273.10(c)(2)(i))', () => {
  const weekly = convertIncomeToMonthly({ amountCents: 50000, payFrequency: 'weekly' });
  assert.equal(weekly.status, 'converted');
  assert.equal(weekly.monthlyCents, 215000);
  assert.equal(weekly.monthlyWholeDollars, 2150);
  assert.equal(weekly.method, 'federal_multipliers');
  assert.match(weekly.citation, /273\.10\(c\)\(2\)\(i\)/);
  assert.equal(convertIncomeToMonthly({ amountCents: 100000, payFrequency: 'biweekly' }).monthlyCents, 215000);
  assert.equal(convertIncomeToMonthly({ amountCents: 100000, payFrequency: 'semimonthly' }).monthlyCents, 200000);
  assert.equal(convertIncomeToMonthly({ amountCents: 123456, payFrequency: 'monthly' }).monthlyCents, 123456);
});

test('cents stay exact: the cent and the dollar are each rounded once from the exact product', () => {
  const odd = convertIncomeToMonthly({ amountCents: 33333, payFrequency: 'weekly' }); // 333.33 x 4.3 = 1433.319
  assert.equal(odd.monthlyCents, 143332);
  assert.deepEqual(odd.exactMonthlyCents, { numerator: 1433319, denominator: 10 });
  assert.equal(odd.monthlyWholeDollars, 1433);
});

test('an unknown pay frequency stays unknown, never a guess', () => {
  const result = convertIncomeToMonthly({ amountCents: 50000, payFrequency: 'unknown' });
  assert.equal(result.status, 'unknown');
  assert.equal(result.monthlyCents, null);
});

test('the agency option is recorded: exact monthly figure counts the paychecks in the month', () => {
  const result = convertIncomeToMonthly({ amountCents: 50000, payFrequency: 'weekly', method: 'exact_monthly_figure', paymentsInMonth: 5 });
  assert.equal(result.monthlyCents, 250000);
  assert.equal(result.method, 'exact_monthly_figure');
  assert.equal(convertIncomeToMonthly({ amountCents: 50000, payFrequency: 'weekly', method: 'exact_monthly_figure' }).status, 'unknown');
  assert.equal(convertIncomeToMonthly({ amountCents: 50000, payFrequency: 'weekly', method: 'public_assistance_standard' }).status, 'unknown');
  assert.throws(() => convertIncomeToMonthly({ amountCents: -1, payFrequency: 'weekly' }), /amountCents/);
  assert.throws(() => convertIncomeToMonthly({ amountCents: 1, payFrequency: 'daily' }), /payFrequency/);
});

test('H9: 3 people paid $500 a week with $1,000 rent get $431 in fiscal year 2027, not $485', () => {
  const handler = createHandler({ clock: () => new Date(2026, 10, 9) });
  const reply = handler.handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'snap_benefit', arguments: {
    jurisdiction: 'MD', householdSize: 3, date: '2026-11-09', earnedIncomePay: { amountCents: 50000, payFrequency: 'weekly' }, shelterCosts: 1000,
  } } });
  const data = reply.result.structuredContent;
  assert.equal(reply.result.isError, false);
  assert.equal(data.facts.earnedIncome, 2150);
  assert.equal(data.benefit, 431);
  assert.equal(data.incomeConversion.method, 'federal_multipliers');
  const unknown = handler.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'snap_benefit', arguments: {
    jurisdiction: 'MD', householdSize: 3, date: '2026-11-09', earnedIncomePay: { amountCents: 50000, payFrequency: 'unknown' },
  } } });
  assert.equal(unknown.result.isError, true);
  assert.match(unknown.result.content[0].text, /I cannot confirm that/);
});

test('a payroll source may report weekly pay; the registry converts it and records the method and citation', async () => {
  const adapter = {
    id: 'sample-payroll', displayName: 'Sample payroll source', program: 'SNAP', environment: 'synthetic',
    lookup: async () => ({
      sourceRecordId: 'sample-1', employerName: '[SAMPLE EMPLOYER]', monthlyPay: null, payPerPeriodCents: 50000,
      payFrequency: 'weekly', periodStart: '2026-10-01', periodEnd: '2026-10-31', sourceVerified: true,
      normalizationMethod: 'source-reported-per-period', normalizationCitation: null,
    }),
  };
  const registry = createIncomeSourceAdapterRegistry({ adapters: [adapter], bindings: [{ agencyId: 'agency-alpha', program: 'SNAP', adapterId: 'sample-payroll' }] });
  const evidence = await registry.lookup({ agencyId: 'agency-alpha', program: 'SNAP', applicationNumber: '1' });
  assert.equal(evidence.monthlyPay, 2150);
  assert.equal(evidence.payFrequency, 'weekly');
  assert.equal(evidence.normalizationMethod, 'federal_multipliers');
  assert.match(evidence.normalizationCitation, /273\.10\(c\)\(2\)\(i\)/);
});
