import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compilePolicyPackageToSmtLib} from '../src/eligibility/policy-smtlib.js';

const definition = {
  facts: [
    {name: 'income_cents', type: 'integer', unit: 'USD_CENTS'},
    {name: 'is_resident', type: 'boolean', unit: 'BOOLEAN'},
  ],
  outputs: [{name: 'eligible', type: 'boolean'}],
  expressions: {
    eligible: {
      op: 'and',
      values: [
        {op: 'fact', name: 'is_resident'},
        {
          op: 'lte',
          left: {op: 'fact', name: 'income_cents'},
          right: {op: 'const', type: 'integer', unit: 'USD_CENTS', value: -1},
        },
      ],
    },
  },
};

test('policy expressions compile to typed SMT-LIB with safe negative integer literals', () => {
  const compiled = compilePolicyPackageToSmtLib(definition, {
    income_cents: -5,
    is_resident: true,
  });

  assert.equal(
    compiled.script,
    [
      '(set-logic QF_LIA)',
      '(declare-const fact_income_cents Int)',
      '(declare-const fact_is_resident Int)',
      '(declare-const out_eligible Int)',
      '(assert (= fact_income_cents (- 5)))',
      '(assert (= fact_is_resident 1))',
      '(assert (= out_eligible (ite (and (= fact_is_resident 1) (<= fact_income_cents (- 1))) 1 0)))',
    ].join('\n'),
  );
  assert.deepEqual(compiled.assertionLabels, [
    'fact_income_cents',
    'fact_is_resident',
    'rule_eligible',
  ]);
  assert.deepEqual(compiled.outputs[0].factNames, [
    'is_resident',
    'income_cents',
  ]);
});

test('policy SMT-LIB compiler rejects injected identifiers and undeclared facts', () => {
  const injected = structuredClone(definition);
  injected.expressions.eligible.values[0].name = 'resident) (assert false';
  assert.throws(
    () =>
      compilePolicyPackageToSmtLib(injected, {
        income_cents: 10,
        is_resident: true,
      }),
    /supported lowercase format/,
  );
  assert.throws(
    () =>
      compilePolicyPackageToSmtLib(definition, {
        income_cents: 10,
        is_resident: true,
        unexpected: 1,
      }),
    /undeclared facts/,
  );
});
