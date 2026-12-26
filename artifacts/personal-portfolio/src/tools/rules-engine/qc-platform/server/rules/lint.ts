// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Static checks run before a rule can be approved: citation and quote, dates, issuing jurisdiction, override authority, declared inputs; also finds overlapping versions.
 * @module rules/lint
 * @see DE-9.1 and DE-9.5 (docs/TEST_MAP.md)
 * @remarks
 * Data handled: none - works on rule records only.
 * Access: none - pure computation.
 */
import { reads } from "./expr.js";
import { exprProblems } from "./rule_expression_check.js";
import type { RuleSet } from "./ruleset.js";
import { OVERRIDE_AUTHORITIES, type RuleRecord } from "./types.js";

const isoDate = (d: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
/** Kinds that decide who may do what. Only a root jurisdiction may define them; a rule from a jurisdiction below that reuses the id would loosen a control. */
const ROOT_ONLY_KINDS = new Set(["gate", "permission", "transition"]);

/** Where a rule sits in the jurisdiction tree: whether its jurisdiction is known, and the jurisdictions above it. */
interface Place {
  known: boolean;
  isRoot: boolean;
  /** True when a jurisdiction above holds a rule with this id. */
  heldAbove: (id: string) => boolean;
}

function placeOf(r: RuleRecord, rules: RuleSet): Place {
  const known = rules.tree.has(r.jurisdiction);
  const above = known
    ? rules.tree
        .chain(r.jurisdiction)
        .filter((l) => l.distance > 0)
        .map((l) => l.id)
    : [];
  return {
    known,
    isRoot: known && !above.length,
    heldAbove: (id) =>
      rules.versions(id).some((x) => above.includes(x.jurisdiction)),
  };
}

/** The citation, the quote and the effective dates. */
function sourceAndDateProblems(r: RuleRecord): string[] {
  const p: string[] = [];
  if (!r.source.citation.trim()) p.push("A citation is required");
  if (r.source.tier <= 1 && !r.source.snippet)
    p.push("Tier 0 and 1 rules must quote the source passage");
  if (!isoDate(r.effective.from))
    p.push(
      `Effective start "${r.effective.from}" is not a real YYYY-MM-DD date`,
    );
  if (r.effective.to !== undefined && !isoDate(r.effective.to))
    p.push(`Effective end "${r.effective.to}" is not a real YYYY-MM-DD date`);
  if (r.effective.to && r.effective.to < r.effective.from)
    p.push("Effective end is before the start");
  return p;
}

/** The issuing jurisdiction, the kinds only a top jurisdiction may define, and the authority label. */
function jurisdictionProblems(r: RuleRecord, at: Place): string[] {
  const p: string[] = [];
  if (!at.known)
    p.push(
      `Jurisdiction "${r.jurisdiction}" is not in the jurisdiction list, so no rule from it can apply`,
    );
  if (at.known && !at.isRoot && ROOT_ONLY_KINDS.has(r.kind))
    p.push(
      `A ${r.kind} rule can only come from a top jurisdiction; a jurisdiction below it may not override it`,
    );
  if (r.authority && at.isRoot)
    p.push(
      "A top jurisdiction has no rule above it, so it carries no authority label",
    );
  return p;
}

/** floorId names a different rule from a jurisdiction above. */
function floorProblems(r: RuleRecord, at: Place): string[] {
  if (r.floorId === undefined) return [];
  if (at.isRoot)
    return ["A top jurisdiction has no rule above it, so it names no floorId"];
  if (r.floorId === r.id)
    return [
      "A rule that reuses the id of the rule above is already paired with it; leave floorId out",
    ];
  if (at.known && !at.heldAbove(r.floorId))
    return [
      `floorId "${r.floorId}" is not a rule from a jurisdiction above ${r.jurisdiction}`,
    ];
  return [];
}

/** A rule that reuses an id from above says which authority lets it differ. */
function overrideProblems(r: RuleRecord, at: Place): string[] {
  if (!at.known || at.isRoot || !at.heldAbove(r.id)) return [];
  if (!r.authority)
    return [
      "A rule that reuses the id of a rule above must say what authority lets it differ (option, demonstration, waiver, jurisdiction_only or jurisdiction_set_fna_approved)",
    ];
  if (!OVERRIDE_AUTHORITIES.includes(r.authority))
    return [
      `Authority "${r.authority}" records a requirement from above; it cannot override the rule "${r.id}"`,
    ];
  return [];
}

/** A parameter has a value and no expression; any other rule has a well-formed expression. */
function bodyProblems(r: RuleRecord, rules: RuleSet): string[] {
  if (r.kind === "parameter")
    return [
      ...(r.value === undefined ? ["A parameter needs a value"] : []),
      ...(r.expr ? ["A parameter cannot have an expression"] : []),
    ];
  if (!r.expr) return ["A rule needs an expression"];
  const shape = exprProblems(r.expr);
  // inputProblems reads the tree, so it runs only on a well-formed one.
  return shape.length ? shape : inputProblems(r, r.expr, rules);
}

/** The declared inputs match what the expression reads, and every rule it reads exists. */
function inputProblems(
  r: RuleRecord,
  expr: NonNullable<RuleRecord["expr"]>,
  rules: RuleSet,
): string[] {
  const p: string[] = [];
  const used = reads(expr);
  const declared = new Set(r.inputs ?? []);
  for (const f of used.facts)
    if (!declared.has(`fact:${f}`))
      p.push(`Reads fact "${f}" but does not declare it in inputs`);
  for (const x of used.refs) {
    if (!declared.has(x))
      p.push(`Reads "${x}" but does not declare it in inputs`);
    if (!rules.versions(x).length) p.push(`Reads "${x}", which does not exist`);
  }
  return [...p, ...unreadInputs(declared, used)];
}

/** Declared inputs the expression never reads. */
function unreadInputs(
  declared: Set<string>,
  used: ReturnType<typeof reads>,
): string[] {
  return [...declared]
    .filter((d) =>
      d.startsWith("fact:") ? !used.facts.has(d.slice(5)) : !used.refs.has(d),
    )
    .map((d) => `Declares input "${d}" that the expression does not read`);
}

/** Static checks that run before a rule can be approved. Returns problems; empty means the rule record is well formed. */
export function lintRule(r: RuleRecord, rules: RuleSet): string[] {
  const at = placeOf(r, rules);
  return [
    ...sourceAndDateProblems(r),
    ...jurisdictionProblems(r, at),
    ...floorProblems(r, at),
    ...overrideProblems(r, at),
    ...bodyProblems(r, rules),
  ];
}

/** Two active versions of one rule (same id and jurisdiction) whose date ranges overlap: which one applies would depend on start dates alone. */
export function overlaps(
  rules: RuleSet,
): { id: string; a: string; b: string }[] {
  const out: { id: string; a: string; b: string }[] = [];
  for (const id of rules.ids()) {
    const groups = new Map<string, RuleRecord[]>();
    for (const r of rules.versions(id).filter((x) => x.status === "active")) {
      const k = r.jurisdiction;
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    for (const g of groups.values()) {
      g.sort((x, y) => x.effective.from.localeCompare(y.effective.from));
      for (let i = 1; i < g.length; i++) {
        const prev = g[i - 1];
        if (!prev.effective.to || prev.effective.to >= g[i].effective.from)
          out.push({ id, a: prev.effective.from, b: g[i].effective.from });
      }
    }
  }
  return out;
}

export function lintAll(
  rules: RuleSet,
): { id: string; jurisdiction: string; problems: string[] }[] {
  const found: { id: string; jurisdiction: string; problems: string[] }[] =
    rules.all().map((r) => ({
      id: r.id,
      jurisdiction: r.jurisdiction,
      problems: lintRule(r, rules),
    }));
  for (const o of overlaps(rules))
    found.push({
      id: o.id,
      jurisdiction: "any",
      problems: [
        `Versions starting ${o.a} and ${o.b} overlap; end the earlier one the day before the later one starts`,
      ],
    });
  return found.filter((x) => x.problems.length);
}
