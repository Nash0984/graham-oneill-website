// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Holds all versions of all rules and resolves which one applies on a date: the rule from the jurisdiction nearest the one in scope wins, then the latest start date; also compares each rule with the rule it stands in for in a jurisdiction above.
 * @module rules/ruleset
 * @see DE-9.1, DE-9.2 and DE-9.4 (docs/TEST_MAP.md; DE-9.4 is named in this file)
 * @remarks
 * Data handled: none - rule records only.
 * Access: none - pure computation.
 */
import {
  currentJurisdictions,
  JurisdictionError,
  type JurisdictionTree,
} from "./jurisdictions.js";
import { RuleError, type RuleRecord, type Scope } from "./types.js";
import { comparePaths } from "../reference_data_storage/reference_manifest.js";

function stableJson(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? "undefined";
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value)
    .sort(comparePaths)
    .map(
      (key) =>
        `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`,
    )
    .join(",")}}`;
}

const inForce = (r: RuleRecord, rulesInForceOn: string) =>
  r.status === "active" &&
  r.effective.from <= rulesInForceOn &&
  (!r.effective.to || r.effective.to >= rulesInForceOn);

/** All versions of all rules. Resolution walks the jurisdiction tree: a rule from the jurisdiction in scope beats one from its parent, and so on up; within one jurisdiction the latest start date in force wins. */
export class RuleSet {
  private byId = new Map<string, RuleRecord[]>();
  constructor(
    rules: RuleRecord[] = [],
    readonly tree: JurisdictionTree = currentJurisdictions(),
  ) {
    for (const r of rules) this.add(r);
  }
  add(r: RuleRecord): void {
    const list = this.byId.get(r.id) ?? [];
    const duplicate = list.some((x) => stableJson(x) === stableJson(r));
    if (!duplicate) list.push(r);
    this.byId.set(r.id, list);
  }
  all(): RuleRecord[] {
    return [...this.byId.values()].flat();
  }
  ids(): string[] {
    return [...this.byId.keys()].sort(comparePaths);
  }
  /** Every version of a rule, from the top of the tree down, then by start date. A rule whose jurisdiction is not in the tree sorts last. */
  versions(id: string): RuleRecord[] {
    const depth = (r: RuleRecord) =>
      this.tree.has(r.jurisdiction)
        ? this.tree.depth(r.jurisdiction)
        : Number.MAX_SAFE_INTEGER;
    return [...(this.byId.get(id) ?? [])].sort(
      (a, b) =>
        depth(a) - depth(b) ||
        a.jurisdiction.localeCompare(b.jurisdiction) ||
        a.effective.from.localeCompare(b.effective.from),
    );
  }

  /** Jurisdictions that apply in a scope, with their distance from it. With no jurisdiction in scope, only the roots apply. */
  private applicable(s: Pick<Scope, "jurisdiction">) {
    if (s.jurisdiction === undefined)
      return new Map(this.tree.roots().map((id) => [id, 0]));
    try {
      return new Map(
        this.tree.chain(s.jurisdiction).map((l) => [l.id, l.distance]),
      );
    } catch (e) {
      if (e instanceof JurisdictionError)
        throw new RuleError("unknown_jurisdiction", e.message);
      throw e;
    }
  }

  /** The rule in force, plus the versions from farther jurisdictions it overrides. Two jurisdictions at the same distance that both issued the rule are refused: the tree does not say which one wins. */
  resolve(id: string, s: Scope): { rule: RuleRecord; overrides: RuleRecord[] } {
    return this.pick(id, s.rulesInForceOn, this.applicable(s), s.jurisdiction);
  }

  private pick(
    id: string,
    rulesInForceOn: string,
    reach: Map<string, number>,
    where: string | undefined,
  ): { rule: RuleRecord; overrides: RuleRecord[] } {
    const cands = (this.byId.get(id) ?? []).filter(
      (r) => inForce(r, rulesInForceOn) && reach.has(r.jurisdiction),
    );
    if (!cands.length)
      throw new RuleError(
        "no_rule",
        `No rule "${id}" is in force on ${rulesInForceOn}${where ? ` for ${where}` : ""}`,
        id,
      );
    const near = (r: RuleRecord) => reach.get(r.jurisdiction)!;
    cands.sort(
      (a, b) =>
        near(a) - near(b) || b.effective.from.localeCompare(a.effective.from),
    );
    const [rule, ...rest] = cands;
    const rivals = new Set(
      cands.filter((x) => near(x) === near(rule)).map((x) => x.jurisdiction),
    );
    const sameStartVersions = cands.filter(
      (x) =>
        near(x) === near(rule) &&
        x.jurisdiction === rule.jurisdiction &&
        x.effective.from === rule.effective.from,
    );
    if (new Set(sameStartVersions.map(stableJson)).size > 1)
      throw new RuleError(
        "ambiguous",
        `Rule "${id}" has different active versions for ${rule.jurisdiction} beginning ${rule.effective.from}. Resolve the source conflict before using it.`,
        id,
      );
    if (rivals.size > 1)
      throw new RuleError(
        "ambiguous",
        `Rule "${id}" is in force from ${[...rivals].sort(comparePaths).join(" and ")}, which are equally near ${where ?? "the top"}. Say which one wins before this rule can be used`,
        id,
      );
    return {
      rule: rule,
      overrides: rest.filter((x) => near(x) > near(rule)),
    };
  }

  /** Ids that have at least one rule in force at `s`. */
  activeIds(s: Scope): string[] {
    return this.ids().filter((id) => {
      try {
        this.resolve(id, s);
        return true;
      } catch {
        return false;
      }
    });
  }

  /** The rule a jurisdiction's own rule stands in for: found in the jurisdictions above it, nearest first. Null when none is in force. */
  private floorOf(
    own: RuleRecord,
    id: string,
    rulesInForceOn: string,
  ): RuleRecord | null {
    const above = new Map(
      this.tree
        .chain(own.jurisdiction)
        .filter((l) => l.distance > 0)
        .map((l) => [l.id, l.distance - 1]),
    );
    try {
      return this.pick(id, rulesInForceOn, above, own.jurisdiction).rule;
    } catch {
      return null;
    }
  }

  /** DE-9.4: every rule from a jurisdiction that has a parent, in force at `s`, beside the rule above it that it stands in for, by shared id or by its floorId.
   *  `floor` is null when no such rule is in force that day; `differs` is judged on parameter values only. */
  compare(s: Scope): FloorComparison[] {
    const out: FloorComparison[] = [];
    for (const id of this.ids()) {
      let own: RuleRecord;
      try {
        own = this.resolve(id, s).rule;
      } catch {
        continue;
      }
      if (!this.tree.get(own.jurisdiction).parents.length) continue;
      const fid = own.floorId ?? id;
      const floor = this.floorOf(own, fid, s.rulesInForceOn);
      const sv = own.kind === "parameter" ? own.value : undefined,
        fv = floor && floor.kind === "parameter" ? floor.value : undefined;
      out.push({
        id,
        title: own.title,
        jurisdiction: own.jurisdiction,
        authority: own.authority ?? null,
        unit: own.unit,
        value: sv ?? null,
        floorId: floor ? fid : null,
        floorTitle: floor?.title ?? null,
        floorJurisdiction: floor?.jurisdiction ?? null,
        floorValue: fv ?? null,
        floorCitation: floor?.source.citation ?? null,
        differs:
          sv !== undefined && fv !== undefined
            ? JSON.stringify(sv) !== JSON.stringify(fv)
            : null,
        floorLimit: floor?.limit ?? null,
        breach: breaches(floor?.limit, sv, fv),
        citation: own.source.citation,
        tier: own.source.tier,
      });
    }
    return out
      .filter((c) => c.floorId !== null)
      .sort((a, b) => a.id.localeCompare(b.id));
  }
}

/** Whether `own` breaks the limit: below a `min`, above a `max`. Null when there is no limit or either value is not a number. */
function breaches(
  limit: "min" | "max" | undefined,
  own: unknown,
  above: unknown,
): boolean | null {
  if (!limit || typeof own !== "number" || typeof above !== "number")
    return null;
  return limit === "min" ? own < above : own > above;
}

export interface FloorComparison {
  id: string;
  title: string;
  jurisdiction: string;
  authority: string | null;
  unit: string;
  value: unknown;
  floorId: string | null;
  floorTitle: string | null;
  floorJurisdiction: string | null;
  floorValue: unknown;
  floorCitation: string | null;
  differs: boolean | null;
  /** `min` or `max` when the rule above is a federal limit on this one (see `RuleRecord.limit`); null when it sets a default only. */
  floorLimit: "min" | "max" | null;
  /** True when this rule's value is on the wrong side of a limit above it; false when inside it; null when there is no limit or a value is not a number. A breach is a data error to resolve before the rule is used. */
  breach: boolean | null;
  citation: string;
  tier: number;
}
