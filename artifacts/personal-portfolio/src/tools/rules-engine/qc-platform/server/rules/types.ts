// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Types and constants for rule records: evidence tiers, units, expressions, override authorities, evaluation results and the rule error. Free of Node APIs so the server and browser share it.
 * @module rules/types
 * @see 7 CFR 272.3(c), 273 and 274; FNS State Options Report 17 (named in this file); docs/rules-layout.md
 * @remarks
 * Data handled: none - types only.
 * Access: none - pure definitions.
 */
import type { GoverningSource } from "./governing.js";

/** Evidence tier. 0 = checked against the primary source (regulation, Handbook, FNS or FNA notice) for this project; 1 = taken from a secondary
 *  source that quotes the primary one; 2 = seeded or recalled, not checked; 3 = citation only, no text seen. */
export type Tier = 0 | 1 | 2 | 3;
export type Unit =
  | "cents"
  | "percent"
  | "count"
  | "days"
  | "months"
  | "bool"
  | "code"
  | "text"
  | "date"
  | "json";
export type RuleKind =
  | "parameter"
  | "computation"
  | "test"
  | "validation"
  | "deadline"
  | "gate"
  | "transition"
  | "permission";
export type Rounding = "half-up" | "ceil" | "floor";
/** What lets a rule differ from the rule above it (FNS State Options Report 17; 7 CFR 272.3(c), 273, 274; Act s.17(b)(1)(A)).
 *  Only the first five may override a rule of the same id from a jurisdiction above. `federal_restatement` and `federal_mandatory` record a State copy of a federal requirement: it can never override. */
export const AUTHORITIES = [
  "option",
  "demonstration",
  "waiver",
  "jurisdiction_only",
  "jurisdiction_set_fna_approved",
  "federal_restatement",
  "federal_mandatory",
] as const;
export type Authority = (typeof AUTHORITIES)[number];
export const OVERRIDE_AUTHORITIES: readonly Authority[] = [
  "option",
  "demonstration",
  "waiver",
  "jurisdiction_only",
  "jurisdiction_set_fna_approved",
];

export interface RuleSource {
  citation: string;
  /** Quoted passage the rule is based on. */
  snippet?: string;
  /** SHA-256 of the snippet, so a change to the underlying text can be detected. */
  snippetHash?: string;
  url?: string;
  tier: Tier;
  verifiedBy?: string;
  verifiedAt?: string;
  /** Every document that sets, implements, changes, explains or excepts the requirement, each with a reviewer-assigned role. Required on new and revised tier 0-1 rules; rules seeded before this field existed are left as they were. */
  governing?: GoverningSource[];
}

import type { RuleOrigin } from "./provenance.js";
export type {
  RuleOrigin,
  RuleSourceOccurrence,
  RuleSourceCopy,
} from "./provenance.js";

/** Expression tree stored as JSON so it can be shown, diffed, tested and edited without running code. */
export type Expr =
  | number
  | boolean
  | string
  | { fact: string }
  | { ref: string }
  | { field: Expr; key: string }
  | {
      op: "add" | "sub" | "mul" | "div" | "min" | "max" | "and" | "or";
      args: Expr[];
    }
  | { op: "not"; args: [Expr] }
  | { op: "eq" | "ne" | "lt" | "le" | "gt" | "ge"; args: [Expr, Expr] }
  | { op: "if"; args: [Expr, Expr, Expr] }
  /** x * rate / 100, rounded to a multiple of `step` cents with an explicit mode. The only way to take a fraction of an amount. */
  | { op: "pct"; of: Expr; rate: Expr; mode: Rounding; step?: number }
  /** table[key], where key is clamped to `clamp` if given. */
  | { op: "lookup"; table: string; key: Expr; clamp?: number }
  /** table[key] up to `from`, then table[from] + (key - from) * addl. */
  | { op: "lookupAddl"; table: string; addl: string; key: Expr; from: number };

export interface RuleRecord {
  /** Stable across jurisdictions and versions. A rule with the same id as a rule in a jurisdiction above it overrides that rule for the jurisdictions below. */
  id: string;
  /** The jurisdiction that issued the rule: an id in the jurisdiction tree (reference_data/jurisdictions.json). */
  jurisdiction: string;
  program: string;
  kind: RuleKind;
  title: string;
  description?: string;
  /** Inclusive ISO dates. */
  effective: { from: string; to?: string };
  unit: Unit;
  /** Parameters carry `value`; everything else carries `expr`. */
  value?: unknown;
  expr?: Expr;
  /** Rule ids and fact keys the expression reads. Checked against the expression by lintRules. */
  inputs?: string[];
  source: RuleSource;
  /** Imported source identity; never upgrades the source evidence tier. */
  origin?: RuleOrigin;
  status: "active" | "draft" | "retired";
  /** Rules from a jurisdiction that has a parent only: the authority under which this differs from, or restates, the rule above it. Required when the rule reuses the id of a rule in a jurisdiction above. */
  authority?: Authority;
  /** Rules from a jurisdiction that has a parent only: the rule in a jurisdiction above that this one stands in for when the ids differ, so the two values can be shown side by side. A rule that reuses an id from above is already paired by id. */
  floorId?: string;
  /** A parameter that is a federal limit on what a jurisdiction below it may set: `min` means no lower value is allowed (a resource limit a State may not tighten), `max` means no higher value is allowed (a certification period a State may not lengthen). Leave out when the rule above sets a default a State may move either way. `compare` reports a lower rule on the wrong side as a breach. */
  limit?: "min" | "max";
  /** What a person needs to know to read the rule (rounding choice, scope, known limits). */
  notes?: string;
  changedBy?: string;
  changedAt?: string;
  reason?: string;
}

export type FactValue = number | boolean | string | null;
export type Facts = Record<string, FactValue>;

export interface Scope {
  rulesInForceOn: string;
  /** The jurisdiction the answer is for. Rules from this jurisdiction and from every jurisdiction above it apply; the nearest one wins. Left out, only rules from root jurisdictions apply. */
  jurisdiction?: string;
}
export interface TraceEntry {
  id: string;
  title: string;
  jurisdiction: string;
  kind: RuleKind;
  effectiveFrom: string;
  effectiveTo?: string;
  unit: Unit;
  value: unknown;
  reads: Record<string, unknown>;
  citation: string;
  tier: Tier;
  /** Who checked this rule, in their own words, when the record names them. */
  verifiedBy?: string;
  belowTier: boolean;
  overrides?: { jurisdiction: string }[];
}
export interface Evaluation {
  values: Record<string, unknown>;
  trace: TraceEntry[];
}

export class RuleError extends Error {
  constructor(
    public code:
      | "no_rule"
      | "cycle"
      | "missing_fact"
      | "bad_type"
      | "tier"
      | "bad_rule"
      | "unknown_jurisdiction"
      | "ambiguous",
    message: string,
    public ruleId?: string,
  ) {
    super(message);
    this.name = "RuleError";
  }
}
