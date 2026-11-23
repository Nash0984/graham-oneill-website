import assert from 'node:assert/strict';
import test from 'node:test';
import { ESLint } from 'eslint';

test('security lint rejects dynamic execution and unsafe regex without rejecting safe TypeScript', async () => {
  const eslint = new ESLint();
  const unsafe = await eslint.lintText('eval(input); new Function(input); const bad = /^(a+)+$/;', {
    filePath: 'artifacts/personal-portfolio/src/security-regression-fixture.ts',
  });
  const rules = unsafe[0].messages.map((message) => message.ruleId);
  assert.ok(rules.includes('no-eval'));
  assert.ok(rules.includes('no-new-func'));
  assert.ok(rules.includes('security/detect-unsafe-regex'));
  const safe = await eslint.lintText('const name: string = "example"; JSON.stringify({ name });', {
    filePath: 'artifacts/personal-portfolio/src/security-regression-fixture.ts',
  });
  assert.equal(safe[0].errorCount, 0);
});
