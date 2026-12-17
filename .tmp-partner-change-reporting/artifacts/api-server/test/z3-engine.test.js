import {after, test} from 'node:test';
import assert from 'node:assert/strict';
import {
  closeZ3Pool,
  getZ3PoolStats,
  prewarmZ3Pool,
  runZ3,
} from '../src/eligibility/z3-engine.js';

after(closeZ3Pool);

function ruleJob(monthlyIncome) {
  const income = {op: 'fact', name: 'monthly_income'};
  const limit = {op: 'const', type: 'integer', value: 100};
  const eligible = {op: 'lte', left: income, right: limit};
  return {
    kind: 'rule_package',
    facts: {monthly_income: monthlyIncome},
    definition: {
      facts: [{name: 'monthly_income', type: 'integer'}],
      outputs: [
        {name: 'eligible', type: 'boolean'},
        {name: 'benefit_cents', type: 'integer'},
      ],
      expressions: {
        eligible,
        benefit_cents: {
          op: 'if',
          condition: eligible,
          then: {op: 'const', type: 'integer', value: 500},
          else: {op: 'const', type: 'integer', value: 0},
        },
      },
    },
  };
}

test('persistent Z3 workers reuse initialized contexts across concurrent rule jobs', async () => {
  const ready = await prewarmZ3Pool();
  assert.equal(ready.readyWorkers, ready.configuredWorkers);

  const restartsBefore = ready.workerRestarts;
  const inputs = [0, 100, 101, 250, 75, 99, 1000, 50];
  const results = await Promise.all(
    inputs.map(income => runZ3(ruleJob(income))),
  );

  for (const [index, result] of results.entries()) {
    const expectedEligible = inputs[index] <= 100;
    assert.equal(result.status, 'sat');
    assert.equal(result.uniqueness, 'unsat');
    assert.equal(typeof result.proof, 'string');
    assert.equal(result.model.eligible, expectedEligible ? 1 : 0);
    assert.equal(result.model.benefit_cents, expectedEligible ? 500 : 0);
  }

  const after = getZ3PoolStats();
  assert.equal(after.readyWorkers, after.configuredWorkers);
  assert.equal(after.workerRestarts, restartsBefore);
  assert.ok(after.completedJobs >= inputs.length);
});
