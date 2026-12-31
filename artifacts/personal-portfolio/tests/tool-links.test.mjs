import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TOOL_LINKS, readToolLink, readToolLinks } from '../src/data/tool-links.ts';

test('tool addresses come from build settings', () => {
  assert.deepEqual(readToolLinks({}), DEFAULT_TOOL_LINKS);
  assert.equal(DEFAULT_TOOL_LINKS.qcPlatform, 'https://qc.appliedpolicysystems.com');
  assert.equal(DEFAULT_TOOL_LINKS.vitaTaxPreparation, 'https://vita.appliedpolicysystems.com');
  assert.equal(DEFAULT_TOOL_LINKS.taxRoundtable, 'https://free-tax-prep-navigator.cloud.run');
  assert.doesNotMatch(Object.values(DEFAULT_TOOL_LINKS).join(' '), /onrender\.com|vercel\.app|up\.railway\.app/);
  const links = readToolLinks({ VITE_TOOL_URL_QC_PLATFORM: 'https://qc.example.org/app', VITE_TOOL_URL_VITA_TAX_PREPARATION: 'https://vita.example.org/' });
  assert.equal(links.qcPlatform, 'https://qc.example.org/app');
  assert.equal(links.vitaTaxPreparation, 'https://vita.example.org/');
  assert.equal(links.policyNavigator, DEFAULT_TOOL_LINKS.policyNavigator);
});

test('the program case system has no address until a build setting names one', () => {
  assert.equal(DEFAULT_TOOL_LINKS.programCases, '');
  assert.equal(readToolLinks({}).programCases, '');
  assert.equal(readToolLinks({ VITE_TOOL_URL_PROGRAM_CASES: 'https://cases.example.org/' }).programCases, 'https://cases.example.org/');
});

test('empty or off turns a link off', () => {
  for (const value of ['', '  ', 'off', 'OFF']) assert.equal(readToolLink(value, 'https://example.org/'), '', JSON.stringify(value));
});

test('anything that is not a plain https address falls back to the default', () => {
  const fallback = 'https://example.org/';
  for (const value of ['http://example.org', 'javascript:alert(1)', 'not a url', 'https://user:pw@example.org', '//example.org']) {
    assert.equal(readToolLink(value, fallback), fallback, value);
  }
});
