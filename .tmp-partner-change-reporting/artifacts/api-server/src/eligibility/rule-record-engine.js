import crypto from 'node:crypto';
import {runZ3} from './z3-engine.js';
import {compileRuleRecordToSmtLib} from './rule-record-smtlib.js';
import {digestValue} from './policy-rules.js';

export const DETERMINISTIC_OPERATIONS_EXCLUDED_FROM_LIVE_Z3 = Object.freeze([
  'monthly_work_requirement_status',
  'snap_ledger_math',
  'partner_activity_validation',
  'partner_exemption_validation',
  'notice_deadlines',
  'consent_date_windows',
  'active_dsa_check',
  'staff_role_program_access',
]);

const EXCLUDED_SET = new Set(DETERMINISTIC_OPERATIONS_EXCLUDED_FROM_LIVE_Z3);

export function assertLiveZ3Allowed(operation) {
  if (typeof operation === 'string' && EXCLUDED_SET.has(operation)) {
    const error = new Error(
      `Operation "${operation}" must run in deterministic application code and PostgreSQL, not live Z3.`,
    );
    error.code = 'LIVE_Z3_EXCLUDED_OPERATION';
    throw error;
  }
}

export function createRuleRecordResolver(records) {
  const exact = new Map();

  for (const record of records || []) {
    if (record?.format !== 'rule-record/1' || typeof record.id !== 'string')
      continue;
    exact.set(record.id, record);
    for (const formerId of record.former_ids || []) {
      if (typeof formerId === 'string' && !exact.has(formerId)) {
        exact.set(formerId, record);
      }
    }
  }

  return function resolveRule(id) {
    return exact.get(id) || null;
  };
}

export function verifyProofAttestedExplanation({
  explanation,
  evaluation,
  quotedExcerpts = [],
} = {}) {
  if (
    !evaluation ||
    evaluation.status !== 'resolved' ||
    evaluation.solver?.proofVerified !== true ||
    evaluation.solver?.uniqueness !== 'unsat' ||
    typeof evaluation.solver?.proofDigest !== 'string' ||
    !evaluation.solver.proofDigest
  ) {
    return {
      allowed: false,
      reasonCode: 'MISSING_VERIFIED_SYMBOLIC_PROOF',
    };
  }
  if (typeof explanation !== 'string' || !explanation.trim()) {
    return {
      allowed: false,
      reasonCode: 'EXPLANATION_EMPTY',
    };
  }

  const attestedHashes = new Set(
    (evaluation.rule?.quoteHashes || []).map(entry => entry.quoteSha256),
  );
  for (const excerpt of quotedExcerpts) {
    if (typeof excerpt !== 'string' || !excerpt) {
      return {allowed: false, reasonCode: 'QUOTE_EXCERPT_INVALID'};
    }
    const digest = crypto
      .createHash('sha256')
      .update(excerpt, 'utf8')
      .digest('hex');
    if (!attestedHashes.has(digest)) {
      return {
        allowed: false,
        reasonCode: 'UNATTESTED_QUOTE_EXCERPT',
        digest,
      };
    }
  }

  return {
    allowed: true,
    proofDigest: evaluation.solver.proofDigest,
    attestedQuoteCount: quotedExcerpts.length,
  };
}

export async function evaluateRuleRecord(
  record,
  {effectiveOn, facts = {}, resolveRule, operation} = {},
  solver = runZ3,
) {
  assertLiveZ3Allowed(operation);

  let compiled;
  try {
    compiled = compileRuleRecordToSmtLib(record, {
      effectiveOn,
      facts,
      resolveRule,
    });
  } catch (error) {
    return {
      status: 'unresolved',
      reasonCode: error?.code || 'RULE_COMPILATION_FAILED',
    };
  }
  if (compiled.status !== 'ready') return compiled;

  let result;
  try {
    result = await solver({
      kind: 'rule_record',
      ...compiled,
      facts,
    });
  } catch (error) {
    return {
      status: 'unresolved',
      reasonCode: error?.code || 'SOLVER_UNAVAILABLE',
    };
  }
  if (
    result?.status !== 'sat' ||
    result?.uniqueness !== 'unsat' ||
    typeof result?.proof !== 'string'
  ) {
    return {
      status: 'unresolved',
      reasonCode:
        result?.status === 'sat'
          ? 'RULE_RESULT_UNPROVEN'
          : 'RULE_SOLVER_NO_RESULT',
    };
  }

  const sourceNames = new Map(
    compiled.factSpecs.map(fact => [fact.label, `fact:${fact.name}`]),
  );
  sourceNames.set(compiled.assertionLabels.at(-1), `rule:${record.id}`);
  const denialExplanations = (result.denialExplanations || []).map(item => ({
    ...item,
    core: item.core.map(label => sourceNames.get(label) || label),
  }));
  const proofDigest = digestValue({
    proof: result.proof,
    ruleId: compiled.ruleId,
    effectiveOn: compiled.effectiveOn,
    quoteHashes: compiled.quoteHashes,
  });

  return {
    status: 'resolved',
    rule: {
      id: compiled.ruleId,
      effectiveOn: compiled.effectiveOn,
      quoteHashes: compiled.quoteHashes,
    },
    solver: {
      version: result.solver,
      uniqueness: result.uniqueness,
      proofVerified: true,
      proofDigest,
      denialExplanations,
      counterfactuals: result.counterfactuals || [],
    },
    value: result.model.rule_result,
  };
}
