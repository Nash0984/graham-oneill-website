// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Evaluates non-financial and resource SNAP eligibility for a household and its members from rule records, and returns pass/fail by rule id with a trace.
 * @module domain/eligibility
 * @see settings/rules/snap-eligibility.json; 7 CFR 273.11
 * @remarks
 * Data handled: household and member facts supplied by the caller (no names or SSN); nothing is stored here.
 * Access: enforced by caller.
 */
/**
 * No policy number lives here. The block of facts is optional on a case: when it is absent calc() behaves as before
 * and reports the non-financial tests as not evaluated.
 *
 * Scope note: a member who fails a member-level test (alien status, ABAWD time limit, disqualification, and so on) is reported
 * in `members`, and the household is ineligible only when no member passes. Removing that member from household size and income
 * (7 CFR 273.11) is NOT done here: the household size and income in the case inputs must already reflect it.
 */
import { z } from "zod";
import { evaluate } from "../rules/evaluate.js";
import { RuleError, type Facts, type TraceEntry } from "../rules/types.js";
import { DomainError } from "./errors.js";
import type { RuleContext } from "./calc.js";

const fact = z.union([z.boolean(), z.number().finite(), z.string()]);
const prefixed = (p: string) =>
  z
    .record(z.string(), fact)
    .refine(
      (o) => Object.keys(o).every((k) => k.startsWith(p)),
      `Every key must start with "${p}"`,
    );
const cents = z.number().int().nonnegative();

/** Household facts are hh.* keys, member facts m.* keys, vehicle facts v.* keys. Keys are the fact names the rules read. */
export const eligibilitySchema = z.object({
  household: prefixed("hh.").refine(
    (o) => !("hh.countable_resources" in o),
    "hh.countable_resources is computed from otherCountableResources and vehicles",
  ),
  members: z
    .array(z.object({ id: z.string().min(1), facts: prefixed("m.") }))
    .min(1)
    .max(30)
    .refine(
      (rows) => new Set(rows.map((m) => m.id)).size === rows.length,
      "Household member ids must be distinct",
    ),
  vehicles: z.array(prefixed("v.")).max(30).default([]),
  /** Countable resources other than vehicles (cash, accounts, other property), in whole cents. */
  otherCountableResources: cents,
});
export type EligibilityBlock = z.infer<typeof eligibilitySchema>;

export interface MemberResult {
  id: string;
  ok: boolean;
  failed: string[];
}
export interface EligibilityResult {
  /** Categorical eligibility, derived from the rules. Replaces the raw `cat` input when the block is present. */
  cat: boolean;
  countableResources: number;
  /** Household-level tests that failed, as rule ids. */
  householdFailed: string[];
  members: MemberResult[];
  /** True when every household test passes and at least one member passes. */
  ok: boolean;
  trace: TraceEntry[];
}

export const HOUSEHOLD_ROOT = "snap.elig.hh.non_financial_ok";
export const MEMBER_ROOT = "snap.elig.member.all_ok";

/** The tests a root rule is made of, read from the rule's own inputs so this list cannot drift from the rules. */
function parts(ctx: RuleContext, root: string): string[] {
  return (
    ctx.rules
      .resolve(root, ctx.scope)
      .rule.inputs?.filter((x) => !x.startsWith("fact:")) ?? []
  );
}

function run(ctx: RuleContext, facts: Facts, targets: string[], what: string) {
  try {
    return evaluate(ctx.rules, facts, ctx.scope, targets, {
      minTier: ctx.minTier,
      enforceTier: ctx.enforceTier,
      record: ctx.record,
    });
  } catch (e) {
    if (e instanceof RuleError && e.code === "missing_fact")
      throw new DomainError(
        "eligibility_input_missing",
        `${what}: ${e.message}`,
        422,
      );
    throw e;
  }
}

export function evaluateEligibility(
  block: EligibilityBlock,
  ed: boolean,
  ctx: RuleContext,
): EligibilityResult {
  const trace: TraceEntry[] = [];
  const seen = new Set<string>();
  const keep = (t: TraceEntry[]) => {
    for (const x of t)
      if (!seen.has(x.id)) {
        seen.add(x.id);
        trace.push(x);
      }
  };

  let vehicles = 0;
  block.vehicles.forEach((v, i) => {
    const ev = run(ctx, v, ["snap.elig.vehicle_countable"], `Vehicle ${i + 1}`);
    vehicles += ev.values["snap.elig.vehicle_countable"] as number;
    keep(ev.trace);
  });
  const countableResources = block.otherCountableResources + vehicles;

  const hhFacts: Facts = {
    ...block.household,
    ed,
    "hh.countable_resources": countableResources,
  };
  const hhParts = parts(ctx, HOUSEHOLD_ROOT);
  const hh = run(
    ctx,
    hhFacts,
    ["snap.elig.hh.categorically_eligible", HOUSEHOLD_ROOT, ...hhParts],
    "Household",
  );
  keep(hh.trace);
  const householdFailed = hhParts.filter((id) => hh.values[id] === false);

  const memberParts = parts(ctx, MEMBER_ROOT);
  const members: MemberResult[] = block.members.map((m) => {
    const ev = run(
      ctx,
      m.facts,
      [MEMBER_ROOT, ...memberParts],
      `Member ${m.id}`,
    );
    keep(ev.trace);
    return {
      id: m.id,
      ok: ev.values[MEMBER_ROOT] === true,
      failed: memberParts.filter((id) => ev.values[id] === false),
    };
  });

  return {
    cat: hh.values["snap.elig.hh.categorically_eligible"] as boolean,
    countableResources,
    householdFailed,
    members,
    ok: hh.values[HOUSEHOLD_ROOT] === true && members.some((m) => m.ok),
    trace,
  };
}
