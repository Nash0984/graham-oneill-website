// Isolated Z3 SMT solver worker thread.
// Ported from jawn_the_younger's worker architecture (z3Worker.js) with proof production
// and uniqueness verification for MAGI Medicaid, Non-MAGI Medicaid, SNAP, FPL benefit programs,
// and federal/state tax credits.
import {parentPort, threadId} from 'node:worker_threads';
import {init, killThreads} from 'z3-solver';
import {compilePolicyPackageToSmtLib} from './policy-smtlib.js';

function lookupTable(table, size) {
  const s = Math.max(1, Math.trunc(Number(size) || 1));
  if (table[s] !== undefined) return table[s];
  const keys = Object.keys(table)
    .map(Number)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const maxKey = keys[keys.length - 1];
  return table[maxKey] + (s - maxKey) * (table.perAdditional || 0);
}

function lookupStdDeduction(table, size) {
  const s = Math.max(1, Math.trunc(Number(size) || 1));
  if (table[s] !== undefined) return table[s];
  return table[6] ?? 291;
}

if (!parentPort) throw new Error('The Z3 worker must run in a worker thread.');

const api = await init();
api.setParam('proof', 'true');
api.setParam('unsat_core', 'true');
const c = new api.Context(`eligibility-${threadId}`);
const solver = new c.Solver();
const solverVersion = api.getFullVersion();
let work = Promise.resolve();
let closing = false;

parentPort.postMessage({type: 'ready', solver: solverVersion});
parentPort.on('message', message => {
  if (message?.type === 'shutdown') {
    closing = true;
    void work.then(async () => {
      try {
        await killThreads(api.em);
      } catch {
        // Z3 may already have stopped its Emscripten threads.
      }
      parentPort.close();
    });
    return;
  }
  if (closing || !Number.isSafeInteger(message?.id) || !message.job) return;

  work = work.then(async () => {
    try {
      solver.reset();
      solver.set('timeout', 5000);
      const result = await solveJob(c, solver, solverVersion, message.job);
      parentPort.postMessage({type: 'result', id: message.id, result});
    } catch (err) {
      parentPort.postMessage({
        type: 'result',
        id: message.id,
        result: {
          status: 'failed',
          reasonCode: 'solver_execution_failed',
          error: err instanceof Error ? err.message : 'Solver execution failed',
        },
      });
    }
  });
});

async function denialCores(
  c,
  solver,
  assertions,
  outputs,
  values,
  decoded,
  deadline,
) {
  const denied = outputs.filter(
    output =>
      output.type === 'boolean' &&
      (decoded[output.name] === false || decoded[output.name] === 0),
  );
  if (!denied.length) return [];

  const minimizer = new c.Solver();
  const explanations = [];
  for (const output of denied) {
    if (Date.now() >= deadline) {
      explanations.push({
        output: output.name,
        status: 'analysis_incomplete',
        core: [],
        minimal: false,
      });
      continue;
    }
    const target = values[output.name];
    const deniedValue = output.smtSort === 'Bool' ? true : 1;
    solver.push();
    solver.add(target.eq(deniedValue));
    solver.set('timeout', Math.max(1, Math.min(1000, deadline - Date.now())));
    const status = await solver.check();
    const initialCore =
      status === 'unsat'
        ? [...solver.unsatCore()].map(item => item.toString())
        : [];
    solver.pop();
    solver.set('timeout', 5000);

    if (status !== 'unsat') {
      explanations.push({
        output: output.name,
        status: 'unproven',
        core: [],
        minimal: false,
      });
      continue;
    }

    let core = initialCore;
    let minimal = true;
    for (const label of initialCore) {
      if (Date.now() >= deadline) {
        minimal = false;
        break;
      }
      const candidate = core.filter(item => item !== label);
      minimizer.reset();
      minimizer.set(
        'timeout',
        Math.max(1, Math.min(250, deadline - Date.now())),
      );
      for (const assertion of assertions) {
        if (candidate.includes(assertion.label)) {
          minimizer.addAndTrack(assertion.expression, assertion.label);
        }
      }
      minimizer.add(target.eq(deniedValue));
      const minimizedStatus = await minimizer.check();
      if (minimizedStatus === 'unsat') {
        core = candidate;
      } else if (minimizedStatus === 'unknown') {
        minimal = false;
        break;
      }
    }
    explanations.push({
      output: output.name,
      status: minimal ? 'minimal' : 'minimization_incomplete',
      core,
      minimal,
    });
  }
  return explanations;
}

function parseIntegerValue(value) {
  const text = String(value);
  if (/^\d+$/.test(text)) return BigInt(text);
  const negative = /^\(- (\d+)\)$/.exec(text);
  return negative ? -BigInt(negative[1]) : null;
}

async function counterfactualThresholds(
  c,
  assertions,
  outputs,
  values,
  decoded,
  factSpecs,
  facts,
  deadline,
) {
  const results = [];
  const MAX_SAFE = Number.MAX_SAFE_INTEGER;
  for (const output of outputs.filter(item => item.type === 'boolean')) {
    const targetValue =
      output.smtSort === 'Bool'
        ? !decoded[output.name]
        : decoded[output.name] === 0
          ? 1
          : 0;
    for (const fact of factSpecs) {
      if (fact.type !== 'integer' || !output.factNames.includes(fact.name))
        continue;
      if (Date.now() >= deadline) {
        results.push({
          output: output.name,
          fact: fact.name,
          unit: fact.unit,
          status: 'analysis_incomplete',
        });
        continue;
      }

      const optimizer = new c.Optimize();
      optimizer.set(
        'timeout',
        Math.max(1, Math.min(750, deadline - Date.now())),
      );
      for (const assertion of assertions) {
        if (assertion.label !== (fact.label || `fact_${fact.name}`))
          optimizer.add(assertion.expression);
      }

      const factValue = c.Int.const(fact.symbol || `fact_${fact.name}`);
      const safeFactSuffix = fact.symbol?.replace(/^fact_/, '') || fact.name;
      const delta = c.Int.const(
        `counterfactual_delta_${output.name}_${safeFactSuffix}`,
      );
      const current = facts[fact.name];
      optimizer.add(
        factValue.ge(-MAX_SAFE),
        factValue.le(MAX_SAFE),
        delta.ge(0),
        delta.ge(factValue.sub(current)),
        delta.ge(c.Int.val(current).sub(factValue)),
        values[output.name].eq(targetValue),
      );
      const objective = optimizer.minimize(delta);
      const status = await optimizer.check();
      if (status !== 'sat') {
        results.push({
          output: output.name,
          fact: fact.name,
          unit: fact.unit,
          targetValue: Boolean(targetValue),
          status: status === 'unsat' ? 'no_single_fact_flip' : 'unknown',
          proofVerified: false,
        });
        continue;
      }

      const lower = parseIntegerValue(optimizer.getLower(objective).toString());
      const upper = parseIntegerValue(optimizer.getUpper(objective).toString());
      const model = optimizer.model();
      const threshold = parseIntegerValue(model.eval(factValue).toString());
      const outputAfterChange = model.eval(values[output.name]).toString();
      const expectedOutput =
        output.smtSort === 'Bool' ? String(targetValue) : String(targetValue);
      if (
        lower === null ||
        upper === null ||
        threshold === null ||
        lower !== upper ||
        outputAfterChange !== expectedOutput
      ) {
        results.push({
          output: output.name,
          fact: fact.name,
          unit: fact.unit,
          targetValue: Boolean(targetValue),
          status: 'unproven',
          proofVerified: false,
        });
        continue;
      }

      const change = threshold - BigInt(current);
      results.push({
        output: output.name,
        fact: fact.name,
        unit: fact.unit,
        from: current,
        to: Number(threshold),
        targetValue: Boolean(targetValue),
        change: change.toString(),
        absoluteChange: (change < 0n ? -change : change).toString(),
        status: 'optimal',
        proofVerified: true,
      });
    }
  }
  return results;
}

async function solveJob(c, solver, solverVersion, job) {
  const values = {};
  const integer = (name, value) => {
    const v = c.Int.const(name);
    solver.add(v.eq(Math.trunc(Number(value) || 0)));
    values[name] = v;
    return v;
  };
  const derived = (name, expression) => {
    const v = c.Int.const(name);
    solver.add(v.eq(expression));
    values[name] = v;
    return v;
  };
  const max = (a, b) => c.If(c.Int.val(a).ge(b), a, b);
  const nonnegative = a => c.If(a.ge(0), a, 0);
  const jurisdictionMatch = (facts, rules) => {
    const caseCode = c.String.val(String(facts.jurisdictionCode || ''));
    const scope = String(rules.jurisdictionScope || '');
    const exact = caseCode.eq(c.String.val(scope));
    const descendant = c.String.val(`${scope}-`).prefixOf(caseCode);
    return derived('jurisdiction_matches', c.If(c.Or(exact, descendant), 1, 0));
  };

  const {kind, facts, rules} = job;
  let outputs = ['outcome_code'];
  let compiledRule = null;
  let ruleAssertions = [];

  if (kind === 'rule_package') {
    compiledRule = compilePolicyPackageToSmtLib(job.definition, facts);
    solver.fromString(compiledRule.script);
    ruleAssertions = [...solver.assertions()].map((expression, index) => ({
      expression,
      label: compiledRule.assertionLabels[index],
    }));
    if (ruleAssertions.length !== compiledRule.assertionLabels.length) {
      throw new Error(
        'The SMT-LIB compiler produced an invalid assertion map.',
      );
    }
    solver.reset();
    for (const assertion of ruleAssertions)
      solver.addAndTrack(assertion.expression, assertion.label);
    outputs = compiledRule.outputs.map(output => output.name);
    for (const name of outputs) values[name] = c.Int.const(`out_${name}`);
    compiledRule.factSpecs = job.definition.facts.map(fact => ({
      ...fact,
      label: `fact_${fact.name}`,
    }));
  } else if (kind === 'rule_record') {
    if (
      typeof job.script !== 'string' ||
      Buffer.byteLength(job.script) > 500_000 ||
      !['Bool', 'Int', 'Real'].includes(job.resultSort) ||
      typeof job.resultSymbol !== 'string' ||
      !/^[A-Za-z_][A-Za-z0-9_]*$/.test(job.resultSymbol) ||
      !Array.isArray(job.assertionLabels) ||
      !Array.isArray(job.factSpecs)
    ) {
      throw new Error('The shared rule solver job is malformed.');
    }
    solver.fromString(job.script);
    ruleAssertions = [...solver.assertions()].map((expression, index) => ({
      expression,
      label: job.assertionLabels[index],
    }));
    if (
      ruleAssertions.length !== job.assertionLabels.length ||
      ruleAssertions.some(assertion => typeof assertion.label !== 'string')
    ) {
      throw new Error(
        'The shared rule compiler produced an invalid assertion map.',
      );
    }
    solver.reset();
    for (const assertion of ruleAssertions)
      solver.addAndTrack(assertion.expression, assertion.label);
    const result =
      job.resultSort === 'Bool'
        ? c.Bool.const(job.resultSymbol)
        : job.resultSort === 'Real'
          ? c.Real.const(job.resultSymbol)
          : c.Int.const(job.resultSymbol);
    outputs = ['rule_result'];
    values.rule_result = result;
    compiledRule = {
      outputs: [
        {
          name: 'rule_result',
          type: job.resultKind === 'Bool' ? 'boolean' : 'other',
          smtSort: job.resultSort,
          factNames: job.factNames || [],
        },
      ],
      factSpecs: job.factSpecs,
    };
  } else if (kind === 'medicaid_magi') {
    // 42 CFR 435.603 MAGI Medicaid: apply 5% FPL disregard (435.603(d)(4)) to base limit.
    const monthlyIncome = integer('monthly_magi_income', facts.monthlyIncome);
    const fplDollars = integer('monthly_fpl_dollars', rules.monthlyFplDollars);
    const basePct = integer('base_fpl_pct', rules.baseFplPct);
    const effectivePct = derived('effective_fpl_pct', basePct.add(5));
    const incomeLimit = derived(
      'income_limit_dollars',
      fplDollars.mul(effectivePct).add(50).div(100),
    );
    const excluded = integer('admin_excluded', facts.adminExcluded ? 1 : 0);
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflictingOrStale = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );

    // outcome_code: 0 = eligible / ex_parte_renewed, 1 = excluded_from_work_req_and_eligible,
    // 2 = over_income_ineligible, 3 = additional_info_needed
    const incomeEligible = monthlyIncome.le(incomeLimit);
    derived(
      'outcome_code',
      c.If(
        conflictingOrStale.eq(1),
        3,
        c.If(
          verified.eq(0),
          3,
          c.If(incomeEligible, c.If(excluded.eq(1), 1, 0), 2),
        ),
      ),
    );
    outputs = ['outcome_code', 'income_limit_dollars', 'effective_fpl_pct'];
  } else if (kind === 'medicaid_non_magi') {
    // 42 CFR 435.120 / 435.121 / 435.230 Non-MAGI Aged, Blind, Disabled & SSI categorical link.
    const monthlyIncome = integer(
      'monthly_countable_income',
      facts.monthlyIncome,
    );
    const countableResources = integer(
      'countable_resources',
      facts.countableResources,
    );
    const incomeLimit = integer(
      'non_magi_income_limit',
      rules.incomeLimitDollars,
    );
    const resourceLimit = integer(
      'non_magi_resource_limit',
      rules.resourceLimitDollars,
    );
    const resourceTestEnabled = integer(
      'resource_test_enabled',
      rules.resourceLimitDollars > 0 ? 1 : 0,
    );
    const ssiRecipient = integer('ssi_recipient', facts.ssiRecipient ? 1 : 0);
    const qualifyingCategory = integer(
      'qualifying_non_magi_category',
      facts.qualifyingCategory ? 1 : 0,
    );
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflictingOrStale = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );

    const resourcePass = c.Or(
      resourceTestEnabled.eq(0),
      countableResources.le(resourceLimit),
    );
    const incomePass = monthlyIncome.le(incomeLimit);

    // outcome_code: 0 = eligible (non-MAGI), 1 = eligible_categorical_ssi,
    // 2 = over_income, 3 = over_resources, 4 = no_qualifying_category, 5 = additional_info_needed
    derived(
      'outcome_code',
      c.If(
        conflictingOrStale.eq(1),
        5,
        c.If(
          verified.eq(0),
          5,
          c.If(
            ssiRecipient.eq(1),
            1,
            c.If(
              qualifyingCategory.eq(0),
              4,
              c.If(c.Not(incomePass), 2, c.If(c.Not(resourcePass), 3, 0)),
            ),
          ),
        ),
      ),
    );
    outputs = [
      'outcome_code',
      'non_magi_income_limit',
      'non_magi_resource_limit',
    ];
  } else if (kind === 'snap_benefit') {
    // Ported directly from jawn_the_younger's SNAP formal model (7 CFR 273.9 / 273.10).
    const earned = integer('earned_income', facts.earnedIncome);
    const unearned = integer('unearned_income', facts.unearnedIncome);
    const care = integer('dependent_care', facts.dependentCare);
    const medical = integer('medical_expenses', facts.medicalExpenses);
    const shelter = integer('shelter_costs', facts.shelterCosts);
    const gross = derived('gross_income', earned.add(unearned));
    const earnedDeduction = derived(
      'earned_deduction',
      earned.mul(rules.earnedIncomeDeductionPercent).add(50).div(100),
    );
    const medicalDeduction = derived(
      'medical_deduction',
      facts.hasElderlyOrDisabledMember
        ? nonnegative(medical.sub(rules.excessMedicalThreshold))
        : c.Int.val(0),
    );
    const beforeShelter = derived(
      'income_before_shelter',
      nonnegative(
        gross
          .sub(earnedDeduction)
          .sub(lookupStdDeduction(rules.standardDeduction, facts.householdSize))
          .sub(medicalDeduction)
          .sub(care),
      ),
    );
    const half = derived(
      'half_income',
      beforeShelter.mul(rules.excessShelterHalfIncomePercent).add(50).div(100),
    );
    const excess = nonnegative(shelter.sub(half));
    const shelterDeduction = derived(
      'shelter_deduction',
      facts.hasElderlyOrDisabledMember
        ? excess
        : c.If(
            excess.le(rules.maximumExcessShelterDeduction),
            excess,
            rules.maximumExcessShelterDeduction,
          ),
    );
    const net = derived(
      'net_income',
      nonnegative(beforeShelter.sub(shelterDeduction)),
    );
    const share = derived(
      'household_share',
      net.mul(rules.householdSharePercent).add(99).div(100),
    );
    const allotment = derived(
      'allotment_before_minimum',
      c.Int.val(lookupTable(rules.maximumAllotment, facts.householdSize)).sub(
        share,
      ),
    );
    const grossLimit =
      rules.grossLimitOverride ??
      lookupTable(rules.grossMonthlyIncomeLimit, facts.householdSize);
    const netLimit = lookupTable(
      rules.netMonthlyIncomeLimit,
      facts.householdSize,
    );
    const grossFails =
      facts.categoricallyEligible || facts.hasElderlyOrDisabledMember
        ? c.Bool.val(false)
        : gross.gt(grossLimit);
    const netFails = facts.categoricallyEligible
      ? c.Bool.val(false)
      : net.gt(netLimit);

    // 0 = benefit, 1 = not_eligible_gross, 2 = not_eligible_net, 3 = no_benefit_initial_month, 4 = no_benefit
    const outcome = derived(
      'outcome_code',
      c.If(
        grossFails,
        1,
        c.If(
          netFails,
          2,
          facts.initialMonth
            ? c.If(
                allotment.lt(rules.initialMonthMinimumAllotment),
                3,
                c.If(allotment.le(0), 4, 0),
              )
            : facts.householdSize <= rules.minimumBenefitHouseholdSize
              ? 0
              : c.If(allotment.le(0), 4, 0),
        ),
      ),
    );
    derived(
      'benefit',
      c.If(
        outcome.eq(0),
        !facts.initialMonth &&
          facts.householdSize <= rules.minimumBenefitHouseholdSize
          ? max(rules.minimumBenefit, allotment)
          : allotment,
        0,
      ),
    );
    outputs = ['outcome_code', 'benefit', 'net_income', 'household_share'];
  } else if (kind === 'fpl_benefit') {
    // Formal Z3 eligibility verification for FPL-thresholded federal/state/local benefit programs.
    const monthlyIncome = integer('monthly_income', facts.monthlyIncome);
    const fplDollars = integer('monthly_fpl_dollars', rules.monthlyFplDollars);
    const limitPct = integer('income_limit_fpl_pct', rules.fplPct);
    const incomeLimit = derived(
      'income_limit_dollars',
      fplDollars.mul(limitPct).add(50).div(100),
    );
    const age = integer('applicant_age', facts.age);
    const minAge = integer('min_age_required', rules.minAge ?? 0);
    const hasMinorChild = integer(
      'has_minor_child',
      facts.hasMinorChild ? 1 : 0,
    );
    const requiresMinorChild = integer(
      'requires_minor_child',
      rules.requiresMinorChild ? 1 : 0,
    );
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );

    const ageOk = age.ge(minAge);
    const childOk = c.Or(requiresMinorChild.eq(0), hasMinorChild.eq(1));
    const incomeOk = monthlyIncome.le(incomeLimit);

    // 0 = eligible, 1 = over_income, 2 = age_not_met, 3 = household_composition_not_met, 4 = additional_info_needed
    derived(
      'outcome_code',
      c.If(
        verified.eq(0),
        4,
        c.If(c.Not(ageOk), 2, c.If(c.Not(childOk), 3, c.If(incomeOk, 0, 1))),
      ),
    );
    outputs = ['outcome_code', 'income_limit_dollars'];
  } else if (kind === 'tax_credit') {
    // Formal Z3 verification of federal/state tax credit statutory bounds (IRC 32, 24, 25A, 21, 25B).
    const annualIncome = integer('annual_agi_dollars', facts.annualAgiDollars);
    const earnedIncome = integer(
      'annual_earned_dollars',
      facts.annualEarnedDollars,
    );
    const investmentIncome = integer(
      'annual_investment_dollars',
      facts.annualInvestmentDollars,
    );
    const phaseOutLimit = integer(
      'income_phaseout_limit_dollars',
      rules.incomePhaseOutLimitDollars,
    );
    const investmentLimit = integer(
      'investment_income_limit_dollars',
      rules.investmentIncomeLimitDollars,
    );
    const qualifyingChildren = integer(
      'qualifying_children',
      facts.qualifyingChildren,
    );
    const requiresQualifyingChild = integer(
      'requires_qualifying_child',
      rules.requiresQualifyingChild ? 1 : 0,
    );
    const requiresEarnedIncome = integer(
      'requires_earned_income',
      rules.requiresEarnedIncome ? 1 : 0,
    );
    const ssnVerified = integer('ssn_verified', facts.ssnVerified ? 1 : 0);

    const ssnOk = ssnVerified.eq(1);
    const incomeOk = annualIncome.le(phaseOutLimit);
    const investOk = c.Or(
      investmentLimit.eq(0),
      investmentIncome.le(investmentLimit),
    );
    const childOk = c.Or(
      requiresQualifyingChild.eq(0),
      qualifyingChildren.ge(1),
    );
    const earnedOk = c.Or(requiresEarnedIncome.eq(0), earnedIncome.gt(0));

    // 0 = eligible, 1 = ssn_unverified, 2 = over_income_limit, 3 = over_investment_limit,
    // 4 = missing_qualifying_child, 5 = missing_earned_income
    derived(
      'outcome_code',
      c.If(
        c.Not(ssnOk),
        1,
        c.If(
          c.Not(earnedOk),
          5,
          c.If(
            c.Not(childOk),
            4,
            c.If(c.Not(investOk), 3, c.If(incomeOk, 0, 2)),
          ),
        ),
      ),
    );
    outputs = ['outcome_code', 'income_phaseout_limit_dollars'];
  } else if (kind === 'state_eitc') {
    const programCode = rules.programCode;
    const jurisdictionMatches = jurisdictionMatch(facts, rules);
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflicting = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );
    const earnedCents = integer(
      'annual_earned_income_cents',
      facts.annualEarnedIncomeCents,
    );
    const agiCents = integer('annual_agi_cents', facts.annualAgiCents);
    const federalCreditCents = integer(
      'federal_eitc_cents',
      facts.federalEitcCents,
    );
    const federalEligible = integer(
      'federal_eitc_eligible',
      facts.federalEitcEligible ? 1 : 0,
    );
    const qualifyingChildren = integer(
      'qualifying_children',
      facts.qualifyingChildren,
    );
    const jointFiler = integer(
      'married_filing_jointly',
      facts.marriedFilingJointly ? 1 : 0,
    );
    const taxLiabilityCents = integer(
      'state_tax_liability_cents',
      facts.stateTaxLiabilityCents,
    );
    let credit;
    let incomeLimitCents = 0;
    const refundable = rules.refundable ? 1 : 0;
    let eligibility;

    if (programCode === 'CA_CALEITC') {
      const childIndex = Math.min(
        3,
        Math.max(0, Math.trunc(Number(facts.qualifyingChildren) || 0)),
      );
      const schedule = rules.calEitcByChildren[childIndex];
      const cap = integer(
        'annual_income_cap_cents',
        Math.round(rules.annualIncomeCapDollars * 100),
      );
      const phaseInEnd = integer(
        'phase_in_end_cents',
        schedule.phaseInEndCents,
      );
      const phaseInRate = integer('phase_in_rate_bps', schedule.phaseInRateBps);
      const maxCredit = integer(
        'maximum_credit_cents',
        schedule.maxCreditCents,
      );
      const phaseOutStart = integer(
        'phase_out_start_cents',
        schedule.phaseOutStartCents,
      );
      const phaseOutEnd = integer(
        'phase_out_end_cents',
        schedule.phaseOutEndCents,
      );
      const phaseInIncome = c.If(
        earnedCents.le(phaseInEnd),
        earnedCents,
        phaseInEnd,
      );
      const phaseInCredit = c.If(
        phaseInIncome.mul(phaseInRate).div(10000).le(maxCredit),
        phaseInIncome.mul(phaseInRate).div(10000),
        maxCredit,
      );
      const phaseOutCredit = c.If(
        agiCents.le(phaseOutStart),
        phaseInCredit,
        c.If(
          agiCents.ge(phaseOutEnd),
          0,
          phaseInCredit
            .mul(phaseOutEnd.sub(agiCents))
            .div(phaseOutEnd.sub(phaseOutStart)),
        ),
      );
      incomeLimitCents = cap;
      credit = c.If(
        c.And(earnedCents.gt(0), agiCents.le(cap)),
        phaseOutCredit,
        0,
      );
      eligibility = c.And(earnedCents.gt(0), agiCents.le(cap));
    } else {
      const childIndex = c.If(
        qualifyingChildren.le(0),
        0,
        c.If(qualifyingChildren.eq(1), 1, c.If(qualifyingChildren.eq(2), 2, 3)),
      );
      const singleLimits = rules.federalIncomeLimitDollars.single.map(value =>
        c.Int.val(value * 100),
      );
      const jointLimits = rules.federalIncomeLimitDollars.joint.map(value =>
        c.Int.val(value * 100),
      );
      const limitForChildren = limits =>
        c.If(
          childIndex.eq(0),
          limits[0],
          c.If(
            childIndex.eq(1),
            limits[1],
            c.If(childIndex.eq(2), limits[2], limits[3]),
          ),
        );
      incomeLimitCents = derived(
        'federal_income_limit_cents',
        c.If(
          jointFiler.eq(1),
          limitForChildren(jointLimits),
          limitForChildren(singleLimits),
        ),
      );
      const ratePercent =
        programCode === 'DC_EITC'
          ? c.If(
              qualifyingChildren.gt(0),
              rules.childRatePercent,
              rules.childlessRatePercent,
            )
          : c.Int.val(rules.ratePercent);
      const calculatedCredit = federalCreditCents.mul(ratePercent).div(100);
      credit = refundable
        ? calculatedCredit
        : c.If(
            calculatedCredit.le(taxLiabilityCents),
            calculatedCredit,
            taxLiabilityCents,
          );
      eligibility = c.And(
        federalEligible.eq(1),
        earnedCents.gt(0),
        federalCreditCents.gt(0),
        agiCents.le(incomeLimitCents),
      );
    }

    const status = derived(
      'outcome_code',
      c.If(
        jurisdictionMatches.eq(0),
        4,
        c.If(
          c.Or(verified.eq(0), conflicting.eq(1)),
          3,
          c.If(eligibility, 0, 1),
        ),
      ),
    );
    derived('state_credit_cents', c.If(status.eq(0), credit, 0));
    derived('state_credit_refundable', refundable);
    outputs = [
      'outcome_code',
      'jurisdiction_matches',
      'state_credit_cents',
      'state_credit_refundable',
    ];
    if (programCode === 'CA_CALEITC') outputs.push('annual_income_cap_cents');
    else outputs.push('federal_income_limit_cents');
  } else if (kind === 'phl_program') {
    const programCode = rules.programCode;
    const jurisdictionMatches = jurisdictionMatch(facts, rules);
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflicting = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );
    const annualIncome = integer(
      'annual_household_income_dollars',
      facts.annualHouseholdIncomeDollars,
    );
    const monthlyIncome = integer(
      'monthly_household_income_dollars',
      facts.monthlyHouseholdIncomeDollars,
    );
    const householdSize = Math.max(
      1,
      Math.trunc(Number(facts.householdSize) || 1),
    );
    const married = integer('married_household', facts.married ? 1 : 0);
    const age = integer('applicant_age', facts.age);
    const zero = c.Int.val(0);
    const minExpr = (left, right) => c.If(left.le(right), left, right);

    if (programCode === 'PHL_BSRP') {
      const incomeLimit = integer(
        'annual_income_limit_dollars',
        lookupTable(rules.annualIncomeLimitByHouseholdSize, householdSize),
      );
      const homeowner = integer('is_homeowner', facts.isHomeowner ? 1 : 0);
      const primaryResidence = integer(
        'primary_residence',
        facts.primaryResidence ? 1 : 0,
      );
      const noOtherProperty = integer(
        'no_other_residential_property',
        facts.noOtherResidentialProperty ? 1 : 0,
      );
      const taxesCurrent = integer(
        'property_taxes_current',
        facts.propertyTaxesCurrent ? 1 : 0,
      );
      const waterCurrent = integer(
        'water_bill_current',
        facts.waterBillCurrent ? 1 : 0,
      );
      const eligibleEmergency = integer(
        'eligible_repair_emergency',
        facts.eligibleRepairEmergency ? 1 : 0,
      );
      const repairEstimate = integer(
        'approved_repair_estimate_dollars',
        facts.approvedRepairEstimateDollars,
      );
      const categoricalPass = c.And(
        homeowner.eq(1),
        primaryResidence.eq(1),
        noOtherProperty.eq(1),
        taxesCurrent.eq(1),
        waterCurrent.eq(1),
        eligibleEmergency.eq(1),
      );
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          4,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1)),
            3,
            c.If(annualIncome.gt(incomeLimit), 2, c.If(categoricalPass, 0, 1)),
          ),
        ),
      );
      derived(
        'benefit_amount_dollars',
        c.If(status.eq(0), repairEstimate, zero),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'annual_income_limit_dollars',
        'benefit_amount_dollars',
      ];
    } else if (programCode === 'PHL_LOOP') {
      const legacyEnrollment = integer(
        'loop_legacy_enrollment',
        facts.enrolledBefore2023 ? 1 : 0,
      );
      const incomeLimit120 = lookupTable(
        rules.annualIncomeLimit120Ami,
        householdSize,
      );
      const incomeLimit150 = lookupTable(
        rules.annualIncomeLimit150Ami,
        householdSize,
      );
      const incomeLimit = derived(
        'annual_income_limit_dollars',
        c.If(legacyEnrollment.eq(1), incomeLimit150, incomeLimit120),
      );
      const yearsOwned = integer(
        'owner_occupied_years',
        facts.ownerOccupiedYears,
      );
      const purchaseAssistance = integer(
        'qualifying_purchase_assistance',
        facts.qualifyingPurchaseAssistance ? 1 : 0,
      );
      const minYears = derived(
        'minimum_owner_occupied_years',
        c.If(
          purchaseAssistance.eq(1),
          rules.minOwnerOccupiedYearsWithPurchaseAssistance,
          rules.minOwnerOccupiedYears,
        ),
      );
      const primaryResidence = integer(
        'primary_residence',
        facts.primaryResidence ? 1 : 0,
      );
      const taxesCurrent = integer(
        'property_taxes_current_or_agreement',
        facts.propertyTaxesCurrentOrAgreement ? 1 : 0,
      );
      const oneYearIncrease = integer(
        'one_year_assessment_increase_bps',
        facts.oneYearAssessmentIncreaseBps,
      );
      const fiveYearIncrease = integer(
        'five_year_assessment_increase_bps',
        facts.fiveYearAssessmentIncreaseBps,
      );
      const oneYearAssessment = integer(
        'prior_year_assessment_dollars',
        facts.priorYearAssessmentDollars,
      );
      const fiveYearLow = integer(
        'five_year_low_assessment_dollars',
        facts.fiveYearLowAssessmentDollars,
      );
      const currentAssessment = integer(
        'current_assessment_dollars',
        facts.currentAssessmentDollars,
      );
      const oneYearTrigger = oneYearIncrease.ge(
        rules.oneYearAssessmentIncreaseBps,
      );
      const fiveYearTrigger = fiveYearIncrease.ge(
        rules.fiveYearAssessmentIncreaseBps,
      );
      const trigger = c.Or(oneYearTrigger, fiveYearTrigger);
      const oneYearCap = oneYearAssessment
        .mul(rules.oneYearAssessmentCapBps)
        .div(10000);
      const fiveYearCap = fiveYearLow
        .mul(rules.fiveYearAssessmentCapBps)
        .div(10000);
      const assessmentCap = derived(
        'assessment_cap_dollars',
        c.If(
          c.And(oneYearTrigger, fiveYearTrigger),
          minExpr(oneYearCap, fiveYearCap),
          c.If(
            oneYearTrigger,
            oneYearCap,
            c.If(fiveYearTrigger, fiveYearCap, 0),
          ),
        ),
      );
      const tenureOk = yearsOwned.ge(minYears);
      const incomeOk = annualIncome.le(incomeLimit);
      const categoricalPass = c.And(primaryResidence.eq(1), taxesCurrent.eq(1));
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          6,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1)),
            5,
            c.If(
              c.Not(incomeOk),
              2,
              c.If(
                c.Not(tenureOk),
                3,
                c.If(c.Not(trigger), 4, c.If(categoricalPass, 0, 1)),
              ),
            ),
          ),
        ),
      );
      derived('assessment_cap_dollars', assessmentCap);
      derived(
        'benefit_amount_dollars',
        c.If(
          status.eq(0),
          c.If(
            currentAssessment.gt(assessmentCap),
            currentAssessment.sub(assessmentCap),
            0,
          ),
          0,
        ),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'annual_income_limit_dollars',
        'assessment_cap_dollars',
        'benefit_amount_dollars',
      ];
    } else if (['PHL_TAP', 'PHL_SPLASH', 'PHL_WRAP'].includes(programCode)) {
      const monthlyFpl = integer(
        'monthly_fpl_dollars',
        rules.monthlyFplDollars,
      );
      const accountHolder = integer(
        'pwd_account_holder',
        facts.pwdAccountHolder ? 1 : 0,
      );
      derived(
        'annual_income_limit_dollars',
        monthlyFpl.mul(12).mul(rules.incomeLimitFplPercent).div(100),
      );
      const annualIncomeCents = integer(
        'annual_income_cents',
        facts.annualHouseholdIncomeCents,
      );
      const monthlyBillCents = integer(
        'monthly_water_bill_cents',
        facts.monthlyWaterBillCents,
      );
      const tapTier = derived(
        'tap_tier',
        c.If(
          annualIncomeCents.le(
            monthlyFpl.mul(12).mul(rules.tierCutoffsFplPercent[0]),
          ),
          1,
          c.If(
            annualIncomeCents.le(
              monthlyFpl.mul(12).mul(rules.tierCutoffsFplPercent[1]),
            ),
            2,
            c.If(
              annualIncomeCents.le(
                monthlyFpl.mul(12).mul(rules.tierCutoffsFplPercent[2]),
              ),
              3,
              0,
            ),
          ),
        ),
      );
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          4,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1)),
            3,
            c.If(
              accountHolder.eq(0),
              1,
              c.If(
                annualIncomeCents.gt(
                  monthlyFpl.mul(12).mul(rules.incomeLimitFplPercent),
                ),
                2,
                0,
              ),
            ),
          ),
        ),
      );
      const tierBillShareBasisPoints = c.If(
        tapTier.eq(1),
        rules.tierBillShareBasisPoints[0],
        c.If(
          tapTier.eq(2),
          rules.tierBillShareBasisPoints[1],
          c.If(tapTier.eq(3), rules.tierBillShareBasisPoints[2], 0),
        ),
      );
      const monthlyIncomeShareCents = annualIncomeCents
        .mul(tierBillShareBasisPoints)
        .add(60000)
        .div(120000);
      const monthlyCustomerPaymentCents = minExpr(
        monthlyBillCents,
        c.If(
          monthlyIncomeShareCents.gt(rules.minimumMonthlyBillCents),
          monthlyIncomeShareCents,
          rules.minimumMonthlyBillCents,
        ),
      );
      derived(
        'tap_monthly_customer_payment_cents',
        c.If(status.eq(0), monthlyCustomerPaymentCents, zero),
      );
      derived(
        'tap_monthly_benefit_cents',
        c.If(
          status.eq(0),
          c.If(
            monthlyBillCents.gt(monthlyCustomerPaymentCents),
            monthlyBillCents.sub(monthlyCustomerPaymentCents),
            zero,
          ),
          zero,
        ),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'annual_income_limit_dollars',
        'tap_tier',
        'tap_monthly_customer_payment_cents',
        'tap_monthly_benefit_cents',
      ];
    } else if (programCode === 'PHL_UESF') {
      const utility = integer('utility_code', facts.utilityCode);
      const isPeco = utility.eq(1);
      const isPwd = utility.eq(2);
      const incomeLimitFplPercent = derived(
        'income_limit_fpl_percent',
        c.If(
          isPeco,
          rules.pecoIncomeLimitFplPercent,
          rules.pwdIncomeLimitFplPercent,
        ),
      );
      const monthlyFpl = integer(
        'monthly_fpl_dollars',
        rules.monthlyFplDollars,
      );
      const incomeLimit = derived(
        'monthly_income_limit_dollars',
        monthlyFpl.mul(incomeLimitFplPercent).div(100),
      );
      const shutoffNotice = integer(
        'has_termination_notice',
        facts.hasTerminationNotice ? 1 : 0,
      );
      const serviceTerminated = integer(
        'service_terminated',
        facts.serviceTerminated ? 1 : 0,
      );
      const arrears = integer(
        'utility_arrears_dollars',
        facts.utilityArrearsDollars,
      );
      const grantInLast24 = integer(
        'grant_in_last_24_months',
        facts.grantInLast24Months ? 1 : 0,
      );
      const grantLimit = derived(
        'uesf_grant_limit_dollars',
        c.If(isPeco, rules.pecoGrantLimitDollars, rules.pwdGrantLimitDollars),
      );
      const utilityKnown = c.Or(isPeco, isPwd);
      const emergency = c.Or(
        c.And(isPeco, c.Or(shutoffNotice.eq(1), serviceTerminated.eq(1))),
        c.And(
          isPwd,
          c.Or(shutoffNotice.eq(1), arrears.ge(rules.pwdArrearsMinimumDollars)),
        ),
      );
      const repeatOk = c.Or(
        c.And(isPeco, grantInLast24.eq(0)),
        c.And(isPwd, grantInLast24.eq(0)),
      );
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          5,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1), c.Not(utilityKnown)),
            4,
            c.If(
              monthlyIncome.gt(incomeLimit),
              2,
              c.If(c.Not(repeatOk), 3, c.If(c.Not(emergency), 1, 0)),
            ),
          ),
        ),
      );
      derived(
        'benefit_amount_dollars',
        c.If(status.eq(0), minExpr(arrears, grantLimit), zero),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'income_limit_fpl_percent',
        'monthly_income_limit_dollars',
        'uesf_grant_limit_dollars',
        'benefit_amount_dollars',
      ];
    } else if (
      programCode === 'PHL_TAX_FREEZE' ||
      programCode === 'PHL_SENIOR_FREEZE'
    ) {
      const seniorProgram = programCode === 'PHL_SENIOR_FREEZE';
      const incomeLimit = derived(
        'annual_income_limit_dollars',
        c.If(
          married.eq(1),
          rules.marriedIncomeLimitDollars,
          rules.singleIncomeLimitDollars,
        ),
      );
      const primaryResidence = integer(
        'primary_residence',
        facts.primaryResidence ? 1 : 0,
      );
      const ownerOccupied = integer(
        'owner_occupied',
        facts.ownerOccupied ? 1 : 0,
      );
      const noOtherPrimaryResidence = integer(
        'no_other_primary_residence',
        facts.noOtherPrimaryResidence ? 1 : 0,
      );
      const delinquentTaxes = integer(
        'delinquent_property_taxes',
        facts.delinquentPropertyTaxes ? 1 : 0,
      );
      const yearsOwned = integer(
        'owner_occupied_years',
        facts.ownerOccupiedYears,
      );
      const survivingSpouse = integer(
        'qualifying_surviving_spouse',
        facts.qualifyingSurvivingSpouse ? 1 : 0,
      );
      const priorEnrollment = integer(
        'previously_enrolled',
        facts.previouslyEnrolled ? 1 : 0,
      );
      const currentTaxBill = integer(
        'current_annual_property_tax_dollars',
        facts.currentAnnualPropertyTaxDollars,
      );
      const frozenTaxBill = integer(
        'frozen_annual_property_tax_dollars',
        facts.frozenAnnualPropertyTaxDollars,
      );
      const ageOk = seniorProgram
        ? c.Or(
            age.ge(rules.minimumAge),
            c.And(
              survivingSpouse.eq(1),
              age.ge(rules.survivingSpouseMinimumAge),
              priorEnrollment.eq(1),
            ),
          )
        : c.Bool.val(true);
      const tenureOk = seniorProgram
        ? yearsOwned.ge(rules.minOwnerOccupiedYears)
        : c.Bool.val(true);
      const categoricalPass = c.And(
        primaryResidence.eq(1),
        ownerOccupied.eq(1),
        seniorProgram ? delinquentTaxes.eq(0) : noOtherPrimaryResidence.eq(1),
      );
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          5,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1)),
            4,
            c.If(
              annualIncome.gt(incomeLimit),
              2,
              seniorProgram
                ? c.If(
                    c.Not(ageOk),
                    1,
                    c.If(c.Not(tenureOk), 3, c.If(categoricalPass, 0, 1)),
                  )
                : c.If(categoricalPass, 0, 1),
            ),
          ),
        ),
      );
      derived(
        'benefit_amount_dollars',
        c.If(
          status.eq(0),
          c.If(
            currentTaxBill.gt(frozenTaxBill),
            currentTaxBill.sub(frozenTaxBill),
            0,
          ),
          zero,
        ),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'annual_income_limit_dollars',
        'benefit_amount_dollars',
      ];
    } else if (programCode === 'PHL_WAGE_TAX_REFUND') {
      const taxYear = integer('wage_tax_year', facts.taxYear);
      const incomeEvidenceTaxYear = integer(
        'income_eligibility_evidence_tax_year',
        facts.incomeEligibilityEvidenceTaxYear,
      );
      const taxPaymentDate = integer(
        'tax_payment_date_yyyymmdd',
        facts.taxPaymentDateKey,
      );
      const taxPaymentDueDate = integer(
        'tax_payment_due_date_yyyymmdd',
        facts.taxPaymentDueDateKey,
      );
      const petitionFiledDate = integer(
        'petition_filed_date_yyyymmdd',
        facts.petitionFiledDateKey,
      );
      const resident = integer(
        'philadelphia_resident',
        facts.isPhiladelphiaResident ? 1 : 0,
      );
      const wageTaxableWages = integer(
        'philadelphia_wage_taxable_wages_cents',
        facts.philadelphiaWageTaxableWagesCents,
      );
      const wageTaxPaid = integer(
        'wage_tax_paid_cents',
        facts.wageTaxPaidCents,
      );
      const incomeEligibilityApproved = integer(
        'income_eligibility_approved',
        facts.incomeEligibilityApproved ? 1 : 0,
      );
      const supportingDocumentsVerified = integer(
        'supporting_documents_verified',
        facts.supportingDocumentsVerified ? 1 : 0,
      );
      const cityTaxCompliance = integer(
        'city_tax_compliance',
        facts.cityTaxCompliance ? 1 : 0,
      );
      const employerRefundFundsAvailable = integer(
        'employer_refund_funds_available',
        facts.employerRefundFundsAvailable ? 1 : 0,
      );
      const approvedRefundLimit = integer(
        'revenue_approved_refund_limit_cents',
        facts.revenueApprovedRefundableTaxCents,
      );
      const taxYearSupported = c.And(
        taxYear.ge(rules.supportedTaxYearFrom),
        taxYear.le(rules.supportedTaxYearThrough),
      );
      const limitationStartDate = derived(
        'refund_limitation_start_date_yyyymmdd',
        c.If(
          taxPaymentDate.ge(taxPaymentDueDate),
          taxPaymentDate,
          taxPaymentDueDate,
        ),
      );
      const limitationStartYear = limitationStartDate.div(10000);
      const limitationStartMonth = limitationStartDate.mod(10000).div(100);
      const limitationStartDay = limitationStartDate.mod(100);
      const deadlineYear = limitationStartYear.add(3);
      const deadlineLeapYear = c.Or(
        deadlineYear.mod(400).eq(0),
        c.And(deadlineYear.mod(4).eq(0), deadlineYear.mod(100).neq(0)),
      );
      const deadlineMonthHasThirtyDays = c.Or(
        limitationStartMonth.eq(4),
        limitationStartMonth.eq(6),
        limitationStartMonth.eq(9),
        limitationStartMonth.eq(11),
      );
      const deadlineDaysInMonth = c.If(
        limitationStartMonth.eq(2),
        c.If(deadlineLeapYear, 29, 28),
        c.If(deadlineMonthHasThirtyDays, 30, 31),
      );
      const deadlineDay = c.If(
        limitationStartDay.le(deadlineDaysInMonth),
        limitationStartDay,
        deadlineDaysInMonth,
      );
      const refundPetitionDeadline = derived(
        'refund_petition_deadline_yyyymmdd',
        deadlineYear
          .mul(10000)
          .add(limitationStartMonth.mul(100))
          .add(deadlineDay),
      );
      const refundPetitionTimely = derived(
        'refund_petition_timely',
        c.If(petitionFiledDate.le(refundPetitionDeadline), 1, 0),
      );
      const reducedRateBps = c.If(
        resident.eq(1),
        rules.residentCityRateBps + rules.residentPicaRateBps,
        rules.nonresidentRateBps,
      );
      const taxDue = derived(
        'income_based_tax_due_cents',
        c.If(
          taxYearSupported,
          wageTaxableWages
            .mul(reducedRateBps)
            .add(rules.halfCentRoundingOffset)
            .div(rules.taxRateDenominator),
          0,
        ),
      );
      const statutoryRefund = derived(
        'statutory_refund_cents',
        c.If(taxYearSupported, nonnegative(wageTaxPaid.sub(taxDue)), 0),
      );
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          5,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1)),
            4,
            c.If(
              c.Or(
                taxYear.neq(incomeEvidenceTaxYear),
                supportingDocumentsVerified.eq(0),
                wageTaxableWages.lt(0),
                wageTaxPaid.lt(0),
                approvedRefundLimit.lt(0),
              ),
              4,
              c.If(
                refundPetitionTimely.eq(0),
                8,
                c.If(
                  c.Not(taxYearSupported),
                  7,
                  c.If(
                    c.Or(
                      incomeEligibilityApproved.eq(0),
                      cityTaxCompliance.eq(0),
                      employerRefundFundsAvailable.eq(0),
                      wageTaxableWages.le(0),
                      wageTaxPaid.le(taxDue),
                    ),
                    1,
                    0,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      derived(
        'benefit_amount_cents',
        c.If(
          status.eq(0),
          minExpr(wageTaxPaid, minExpr(statutoryRefund, approvedRefundLimit)),
          zero,
        ),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'income_based_tax_due_cents',
        'statutory_refund_cents',
        'benefit_amount_cents',
        'refund_limitation_start_date_yyyymmdd',
        'refund_petition_deadline_yyyymmdd',
        'refund_petition_timely',
      ];
    } else if (programCode === 'PA_PACE') {
      const pennsylvaniaResident = integer(
        'pennsylvania_resident',
        facts.isPennsylvaniaResident ? 1 : 0,
      );
      const partD = integer(
        'medicare_part_d_enrolled',
        facts.medicarePartDEnrolled ? 1 : 0,
      );
      const disabled = integer(
        'disabled_or_ssd',
        facts.hasDisabilityOrSsd ? 1 : 0,
      );
      const marriedLimit = integer('married_household', facts.married ? 1 : 0);
      const paceLimit = derived(
        'pace_income_limit_dollars',
        c.If(
          marriedLimit.eq(1),
          rules.paceMarriedIncomeLimitDollars,
          rules.paceSingleIncomeLimitDollars,
        ),
      );
      const pacenetLimit = derived(
        'pacenet_income_limit_dollars',
        c.If(
          marriedLimit.eq(1),
          rules.pacenetMarriedIncomeLimitDollars,
          rules.pacenetSingleIncomeLimitDollars,
        ),
      );
      const ageCategory = c.Or(
        age.ge(rules.minimumAge),
        c.And(age.ge(rules.disabledMinimumAge), disabled.eq(1)),
      );
      const programTier = derived(
        'pace_tier',
        c.If(
          annualIncome.le(paceLimit),
          1,
          c.If(annualIncome.le(pacenetLimit), 2, 0),
        ),
      );
      const drugCost = integer(
        'prescription_retail_cost_cents',
        facts.prescriptionRetailCostCents,
      );
      const isBrand = integer('brand_drug', facts.isBrandDrug ? 1 : 0);
      const paceCopay = c.If(
        isBrand.eq(1),
        rules.paceBrandCopayDollars,
        rules.paceGenericCopayDollars,
      );
      const pacenetCopay = c.If(
        isBrand.eq(1),
        rules.pacenetBrandCopayDollars,
        rules.pacenetGenericCopayDollars,
      );
      const copay = derived(
        'prescription_copay_dollars',
        c.If(
          programTier.eq(1),
          paceCopay,
          c.If(programTier.eq(2), pacenetCopay, 0),
        ),
      );
      const status = derived(
        'outcome_code',
        c.If(
          jurisdictionMatches.eq(0),
          6,
          c.If(
            c.Or(verified.eq(0), conflicting.eq(1)),
            5,
            c.If(
              c.Not(ageCategory),
              3,
              c.If(
                c.Or(pennsylvaniaResident.eq(0), partD.eq(0)),
                4,
                c.If(programTier.eq(0), 2, programTier.sub(1)),
              ),
            ),
          ),
        ),
      );
      derived(
        'benefit_amount_cents',
        c.If(
          status.le(1),
          c.If(drugCost.gt(copay.mul(100)), drugCost.sub(copay.mul(100)), 0),
          0,
        ),
      );
      outputs = [
        'outcome_code',
        'jurisdiction_matches',
        'pace_income_limit_dollars',
        'pacenet_income_limit_dollars',
        'pace_tier',
        'prescription_copay_dollars',
        'benefit_amount_cents',
      ];
    } else {
      throw new Error(
        `Unsupported Philadelphia/Pennsylvania program: ${programCode}`,
      );
    }
  } else if (kind === 'phl_city_id') {
    // Philadelphia Municipal ID (PHL City ID): jurisdiction scope, residency, minimum age 13
    // (Regs. Sec. E), and guardian consent under age 14 (Phila. Code Sec. 9-3201(3)-(4); Ch. 21-2700).
    // No income test and no citizenship/immigration documentation requirement.
    const jurisdictionMatches = integer(
      'jurisdiction_matches_phl',
      facts.jurisdictionMatches ? 1 : 0,
    );
    const isResident = integer(
      'is_phl_resident',
      facts.isPhiladelphiaResident ? 1 : 0,
    );
    const residencyVerified = integer(
      'residency_verified',
      facts.residencyVerified ? 1 : 0,
    );
    const age = integer('applicant_age', facts.age);
    const minAge = integer('min_age_required', rules.minAge);
    const guardianConsentUnderAge = integer(
      'guardian_consent_under_age',
      rules.guardianConsentUnderAge,
    );
    const guardianConsentPresent = integer(
      'guardian_consent_present',
      facts.guardianConsentPresent ? 1 : 0,
    );
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflictingOrStale = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );

    const ageMeetsMinimum = age.ge(minAge);
    const guardianConsentSatisfied = c.Or(
      age.ge(guardianConsentUnderAge),
      guardianConsentPresent.eq(1),
    );

    // outcome_code: 0 = eligible, 1 = not_philadelphia_resident, 2 = below_minimum_age,
    // 3 = guardian_consent_required, 4 = additional_info_needed, 5 = out_of_jurisdiction
    derived(
      'outcome_code',
      c.If(
        jurisdictionMatches.eq(0),
        5,
        c.If(
          c.Or(
            conflictingOrStale.eq(1),
            verified.eq(0),
            residencyVerified.eq(0),
          ),
          4,
          c.If(
            isResident.eq(0),
            1,
            c.If(
              c.Not(ageMeetsMinimum),
              2,
              c.If(c.Not(guardianConsentSatisfied), 3, 0),
            ),
          ),
        ),
      ),
    );
    outputs = ['outcome_code'];
  } else if (kind === 'phl_homestead') {
    // Philadelphia Homestead Exemption (Phila. Code 19-1301.1(2)(a); 19-1301.2(2.4)):
    // Owner-occupied primary residence in Philadelphia yields $100,000 assessed value reduction. No income test.
    const jurisdictionMatches = integer(
      'jurisdiction_matches_phl',
      facts.jurisdictionMatches ? 1 : 0,
    );
    const isOwnerOccupied = integer(
      'is_owner_occupied',
      facts.isOwnerOccupied ? 1 : 0,
    );
    const ownerOccupancyVerified = integer(
      'owner_occupancy_verified',
      facts.ownerOccupancyVerified ? 1 : 0,
    );
    const exemptionDollars = integer(
      'exemption_amount_dollars',
      rules.exemptionAmountDollars,
    );
    const exemptionCents = integer(
      'exemption_amount_cents',
      rules.exemptionAmountCents,
    );
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflictingOrStale = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );

    // outcome_code: 0 = eligible, 1 = not_owner_occupied, 2 = additional_info_needed, 3 = out_of_jurisdiction
    const outcome = derived(
      'outcome_code',
      c.If(
        jurisdictionMatches.eq(0),
        3,
        c.If(
          c.Or(
            conflictingOrStale.eq(1),
            verified.eq(0),
            ownerOccupancyVerified.eq(0),
          ),
          2,
          c.If(isOwnerOccupied.eq(1), 0, 1),
        ),
      ),
    );
    derived(
      'applied_exemption_dollars',
      c.If(outcome.eq(0), exemptionDollars, 0),
    );
    derived('applied_exemption_cents', c.If(outcome.eq(0), exemptionCents, 0));
    outputs = [
      'outcome_code',
      'applied_exemption_dollars',
      'applied_exemption_cents',
    ];
  } else if (kind === 'phl_birt_exempt') {
    // Philadelphia BIRT Small Business Exemption (Phila. Code 19-2601; 19-2604):
    // First $100,000 of annual Philadelphia gross receipts is exempt from BIRT.
    const jurisdictionMatches = integer(
      'jurisdiction_matches_phl',
      facts.jurisdictionMatches ? 1 : 0,
    );
    const grossReceipts = integer(
      'annual_gross_receipts_dollars',
      facts.annualGrossReceiptsDollars,
    );
    const threshold = integer(
      'gross_receipts_threshold_dollars',
      rules.grossReceiptsThresholdDollars,
    );
    const isPhlBusiness = integer(
      'is_phl_business',
      facts.isPhiladelphiaBusiness ? 1 : 0,
    );
    const businessVerified = integer(
      'business_verified',
      facts.businessVerified ? 1 : 0,
    );
    const receiptsVerified = integer(
      'gross_receipts_verified',
      facts.grossReceiptsVerified ? 1 : 0,
    );
    const verified = integer(
      'agency_facts_verified',
      facts.agencyFactsVerified ? 1 : 0,
    );
    const conflictingOrStale = integer(
      'conflicting_or_stale',
      facts.conflictingOrStale ? 1 : 0,
    );

    const withinThreshold = grossReceipts.le(threshold);

    // outcome_code: 0 = eligible (fully exempt), 1 = over_gross_receipts_threshold,
    // 2 = not_philadelphia_business, 3 = additional_info_needed, 4 = out_of_jurisdiction
    const outcome = derived(
      'outcome_code',
      c.If(
        jurisdictionMatches.eq(0),
        4,
        c.If(
          c.Or(
            conflictingOrStale.eq(1),
            verified.eq(0),
            businessVerified.eq(0),
            receiptsVerified.eq(0),
          ),
          3,
          c.If(isPhlBusiness.eq(0), 2, c.If(withinThreshold, 0, 1)),
        ),
      ),
    );
    derived(
      'exempt_receipts_dollars',
      c.If(outcome.eq(0), grossReceipts, c.If(outcome.eq(1), threshold, 0)),
    );
    derived(
      'taxable_receipts_dollars',
      c.If(outcome.eq(1), grossReceipts.sub(threshold), 0),
    );
    outputs = [
      'outcome_code',
      'exempt_receipts_dollars',
      'taxable_receipts_dollars',
    ];
  } else {
    throw new Error(`Unsupported Z3 solver job kind: ${kind}`);
  }

  const smtlib = solver.toString();
  const status = await solver.check();
  if (status !== 'sat') {
    return {status, solver: solverVersion, smtlib, model: null};
  }

  const model = solver.model();
  const decoded = Object.fromEntries(
    Object.entries(values).map(([name, expr]) => {
      const evaluated = model.eval(expr);
      if (kind !== 'rule_record') {
        const parsed = parseIntegerValue(evaluated.toString());
        if (
          parsed === null ||
          parsed > BigInt(Number.MAX_SAFE_INTEGER) ||
          parsed < BigInt(Number.MIN_SAFE_INTEGER)
        ) {
          throw new Error(
            'The Z3 worker returned an integer outside the safe range.',
          );
        }
        return [name, Number(parsed)];
      }
      if (job.resultKind === 'Bool')
        return [name, evaluated.toString() === 'true'];
      if (job.resultKind === 'Code') {
        const value = Number(evaluated.toString());
        const code = Object.entries(job.stringCodes || {}).find(
          ([, item]) => item === value,
        );
        if (!code)
          throw new Error(
            'The shared rule solver returned an unknown text code.',
          );
        return [name, code[0]];
      }
      if (job.resultKind === 'Real') return [name, evaluated.toString()];
      const value = Number(evaluated.toString());
      if (!Number.isSafeInteger(value)) {
        throw new Error(
          'The shared rule solver returned an integer outside the safe range.',
        );
      }
      return [name, value];
    }),
  );
  const alternate = c.Or(
    ...outputs.map(name => values[name].neq(model.eval(values[name]))),
  );
  solver.push();
  solver.add(alternate);
  const uniqueness = await solver.check();
  const proof =
    uniqueness === 'unsat' ? (solver.proof()?.toString() ?? null) : null;
  solver.pop();
  if (proof && Buffer.byteLength(proof) > 1024 * 1024) {
    throw new Error('Proof exceeds the supported evidence limit.');
  }
  const analysisDeadline = Date.now() + 3000;
  const denialExplanations = compiledRule
    ? await denialCores(
        c,
        solver,
        ruleAssertions,
        compiledRule.outputs,
        values,
        decoded,
        analysisDeadline,
      )
    : [];
  const counterfactuals = compiledRule
    ? await counterfactualThresholds(
        c,
        ruleAssertions,
        compiledRule.outputs,
        values,
        decoded,
        compiledRule.factSpecs,
        facts,
        analysisDeadline,
      )
    : [];

  return {
    status,
    solver: solverVersion,
    smtlib,
    uniqueness,
    uniquenessAssertion: alternate.toString(),
    proof,
    denialExplanations,
    counterfactuals,
    model: decoded,
  };
}
