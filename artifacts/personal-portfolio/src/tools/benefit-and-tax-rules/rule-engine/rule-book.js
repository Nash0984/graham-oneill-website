// The rule engine every app uses to run the rules in this repository. Copy this folder with the rules from a
// tagged release; never edit the copy. It evaluates each rule's formal form with whole numbers of cents,
// SMT-LIB Euclidean integer division (`div`), exact integer percentage rounding (`pct`), progressive tax
// brackets (`brackets`), household list aggregations (`sum`, `count`, `any`, `all`, `filter`, `map`),
// calendar-date math (`addDays`, `addMonths`, `daysBetween`, `ageYears`), period conversion (`convertPeriod`),
// multi-period lookbacks (`lookback`), full decision traces (`trace`), sorted `missingFacts`, binary-search
// `flipPoint` cliff analysis, non-mutating reform overrides (`withOverrides`), and governance checks.
// Only active versions decide outcomes unless `includeDrafts` is set.

export class RuleError extends Error {
  constructor(message, { code = null, missingFacts = null, ruleId = null } = {}) {
    super(message);
    this.name = 'RuleError';
    if (code) this.code = code;
    if (missingFacts) this.missingFacts = missingFacts;
    if (ruleId) this.ruleId = ruleId;
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PERIOD_PER_YEAR = Object.freeze({
  year: 1,
  month: 12,
  semimonth: 24,
  biweek: 26,
  week: 52,
  day: 365,
});

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function assertIsoDate(value, what = 'day') {
  if (!isIsoDate(value)) throw new RuleError(`${what} must be a valid YYYY-MM-DD date, not ${JSON.stringify(value)}`, { code: 'bad_day' });
  return value;
}

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
function number(value, what) {
  if (!isNumber(value)) throw new RuleError(`${what} must be a number, not ${JSON.stringify(value)}`);
  return value;
}
function boolean(value, what) {
  if (typeof value !== 'boolean') throw new RuleError(`${what} must be true or false, not ${JSON.stringify(value)}`);
  return value;
}
function whole(value, what) {
  if (!Number.isInteger(number(value, what))) throw new RuleError(`${what} must be a whole number of cents, not ${value}`);
  return value;
}
function arrayValue(value, what) {
  if (!Array.isArray(value)) throw new RuleError(`${what} must be a list, not ${JSON.stringify(value)}`);
  return value;
}

function divRound(n, d, mode = 'half-up') {
  const bn = BigInt(n);
  const bd = BigInt(d);
  const negative = (bn < 0n) !== (bd < 0n);
  const a = bn < 0n ? -bn : bn;
  const b = bd < 0n ? -bd : bd;
  let q = a / b;
  const r = a - q * b;
  if (r !== 0n) {
    if (mode === 'floor') q += negative ? 1n : 0n;
    else if (mode === 'ceil') q += negative ? 0n : 1n;
    else if (r * 2n >= b) q += 1n;
  }
  const out = Number(negative ? -q : q);
  if (!Number.isSafeInteger(out)) throw new RuleError('integer result exceeds safe integer range');
  return out;
}

function applyPct(x, rate, mode = 'half-up', step = 1) {
  const amt = whole(x, 'pct amount');
  const r = number(rate, 'pct rate');
  const st = whole(step, 'pct step');
  if (st < 1) throw new RuleError('pct step must be a positive whole number');
  const scaled = Math.round(r * 10_000);
  if (Math.abs(scaled / 10_000 - r) > 1e-9) throw new RuleError(`rate ${r} has more than 4 decimal places`);
  return divRound(BigInt(amt) * BigInt(scaled), 1_000_000n * BigInt(st), mode) * st;
}

function addDaysIso(dateStr, days) {
  assertIsoDate(dateStr, 'addDays date');
  const d = whole(days, 'addDays offset');
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + d);
  return parsed.toISOString().slice(0, 10);
}

function addMonthsIso(dateStr, months) {
  assertIsoDate(dateStr, 'addMonths date');
  const m = whole(months, 'addMonths offset');
  const [y, mo, da] = dateStr.split('-').map(Number);
  const total = (y * 12 + (mo - 1)) + m;
  const ny = Math.floor(total / 12);
  const nmo = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(ny, nmo + 1, 0)).getUTCDate();
  const nda = Math.min(da, lastDay);
  return new Date(Date.UTC(ny, nmo, nda)).toISOString().slice(0, 10);
}

function daysBetweenIso(startStr, endStr) {
  assertIsoDate(startStr, 'daysBetween start');
  assertIsoDate(endStr, 'daysBetween end');
  const ms = Date.parse(`${endStr}T00:00:00Z`) - Date.parse(`${startStr}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

function ageYearsIso(birthStr, asOfStr) {
  assertIsoDate(birthStr, 'ageYears birth date');
  assertIsoDate(asOfStr, 'ageYears as-of date');
  const [by, bm, bd] = birthStr.split('-').map(Number);
  const [ay, am, ad] = asOfStr.split('-').map(Number);
  let age = ay - by;
  if (am < bm || (am === bm && ad < bd)) age -= 1;
  return age;
}

function convertPeriodAmount(amount, from, to, mode = 'half-up') {
  const amt = whole(amount, 'convertPeriod amount');
  const fFrom = PERIOD_PER_YEAR[from];
  const fTo = PERIOD_PER_YEAR[to];
  if (!fFrom) throw new RuleError(`unknown period ${JSON.stringify(from)}`);
  if (!fTo) throw new RuleError(`unknown period ${JSON.stringify(to)}`);
  if (from === to) return amt;
  return divRound(BigInt(amt) * BigInt(fFrom), BigInt(fTo), mode);
}

function evaluateBrackets(amount, rawSchedule, { filingStatus = null, mode = 'half-up', step = 1, rateUnit = 'percent' } = {}) {
  const taxable = whole(amount, 'brackets amount');
  if (taxable <= 0) return 0;
  let tiers = rawSchedule;
  if (tiers && typeof tiers === 'object' && !Array.isArray(tiers)) {
    if (typeof filingStatus !== 'string' || !Object.hasOwn(tiers, filingStatus)) {
      throw new RuleError(`brackets schedule has no entry for filingStatus ${JSON.stringify(filingStatus)}`);
    }
    tiers = tiers[filingStatus];
  }
  if (!Array.isArray(tiers) || tiers.length === 0) throw new RuleError('brackets schedule must be a non-empty array');
  let prev = 0;
  let total = 0;
  for (const tier of tiers) {
    if (!tier || typeof tier !== 'object') throw new RuleError('each bracket tier must be an object');
    const upper = tier.upTo !== undefined ? tier.upTo : tier.upperLimit;
    if (upper !== null && upper !== undefined) {
      const u = whole(upper, 'bracket upper limit');
      if (u < prev) throw new RuleError('bracket upper limits must be non-decreasing');
      const slice = Math.max(0, Math.min(taxable, u) - prev);
      const ratePct = rateUnit === 'decimal' ? number(tier.rate, 'bracket rate') * 100 : number(tier.rate, 'bracket rate');
      if (slice > 0) total += applyPct(slice, ratePct, mode, step);
      prev = u;
      if (taxable <= u) break;
    } else {
      const slice = Math.max(0, taxable - prev);
      const ratePct = rateUnit === 'decimal' ? number(tier.rate, 'bracket rate') * 100 : number(tier.rate, 'bracket rate');
      if (slice > 0) total += applyPct(slice, ratePct, mode, step);
      break;
    }
  }
  return total;
}

const same = (a, b) => (typeof a === 'boolean' || typeof b === 'boolean' ? typeof a === 'boolean' && typeof b === 'boolean' && a === b : a === b);

function normalizeOverrides(overrides) {
  if (!overrides) return new Map();
  if (overrides instanceof Map) return new Map(overrides);
  if (typeof overrides !== 'object' || Array.isArray(overrides)) throw new RuleError('overrides must be an object or Map');
  return new Map(Object.entries(overrides));
}

function buildOverrideRule(id, override, baseRule) {
  if (override && typeof override === 'object' && !Array.isArray(override) && override.format === 'rule-record/1') {
    return { ...override, id };
  }
  const base = baseRule ?? { id, title: `Override for ${id}`, program: 'override', jurisdiction: 'US', kind: 'parameter', unit: 'json', period: 'none', versions: [] };
  const isVersionSpec = override && typeof override === 'object' && !Array.isArray(override)
    && (Object.hasOwn(override, 'value') || Object.hasOwn(override, 'logic'));
  const version = {
    effective: { from: '0000-01-01' },
    status: 'active',
    ...(isVersionSpec
      ? (Object.hasOwn(override, 'logic') ? { logic: override.logic } : { value: override.value })
      : { value: override }),
    legal_basis: base.versions?.[0]?.legal_basis ?? [],
    change: { by: 'override', at: '0000-01-01', reason: 'Temporary reform override' },
    overridden: true,
  };
  return { ...base, versions: [version] };
}

export class RuleBook {
  /** records: the rule records to run. includeDrafts: read a draft version when no active one covers the day. overrides: temporary non-mutating rule overrides. */
  constructor(records, { includeDrafts = false, overrides = null } = {}) {
    if (!Array.isArray(records)) throw new RuleError('RuleBook needs an array of rule records');
    this.baseRecords = records;
    this.rules = new Map(records.map((rule) => [rule.id, rule]));
    this.includeDrafts = includeDrafts;
    this.overrides = normalizeOverrides(overrides);
    for (const [id, spec] of this.overrides) {
      this.rules.set(id, buildOverrideRule(id, spec, this.rules.get(id)));
    }
  }

  /** Returns a new RuleBook with additional temporary overrides applied; never mutates this RuleBook. */
  withOverrides(overrides) {
    const merged = new Map(this.overrides);
    for (const [id, spec] of normalizeOverrides(overrides)) merged.set(id, spec);
    return new RuleBook(this.baseRecords, { includeDrafts: this.includeDrafts, overrides: merged });
  }

  rule(id) {
    const rule = this.rules.get(id);
    if (!rule) throw new RuleError(`no rule with id ${id}`, { code: 'unknown_rule', ruleId: id });
    return rule;
  }

  /** The version of a rule in force on a day (YYYY-MM-DD): the active one, or a draft only when includeDrafts is set and no active one covers the day. Fails closed if multiple active versions overlap. */
  versionOn(id, day) {
    assertIsoDate(day, 'day');
    const covering = this.rule(id).versions.filter((v) => v.effective.from <= day && day <= (v.effective.to ?? '9999-12-31'));
    const activeCovering = covering.filter((v) => v.status === 'active');
    if (activeCovering.length > 1) {
      throw new RuleError(`${id} has ${activeCovering.length} overlapping active versions on ${day}`, { code: 'ambiguous_version', ruleId: id });
    }
    const found = activeCovering[0] ?? (this.includeDrafts ? covering.find((v) => v.status === 'draft') : undefined);
    if (!found) throw new RuleError(`${id} has no version in force on ${day}`, { code: 'no_version_in_force', ruleId: id });
    return found;
  }

  /** Evaluates a rule and returns `{ value, trace }` with every rule and fact read along the decision path. */
  trace(id, facts, day) {
    assertIsoDate(day, 'day');
    const trace = [];
    const cache = new Map();
    const value = this._resolveValue(id, facts, day, [], trace, cache);
    return { value, trace };
  }

  /** A rule's value on a day for the given facts. */
  value(id, facts, day, stack = []) {
    assertIsoDate(day, 'day');
    return this._resolveValue(id, facts, day, stack, null, null);
  }

  _resolveValue(id, facts, day, stack, trace, cache) {
    if (cache && cache.has(id)) return cache.get(id);
    if (stack.includes(id)) throw new RuleError(`${id} refers to itself through ${stack.join(' > ')}`, { code: 'cycle', ruleId: id });
    const rule = this.rule(id);
    const version = this.versionOn(id, day);
    const reads = trace ? {} : null;
    let matchedCase = null;
    let out;

    if ('value' in version) {
      out = version.value;
    } else {
      const env = { facts, day, stack: [...stack, id], trace, cache, reads, item: undefined, rule };
      const { logic } = version;
      if ('expr' in logic) {
        out = this.evaluate(logic.expr, env);
      } else {
        const sorted = logic.cases.map((item, index) => ({ item, index })).sort((a, b) => b.item.priority - a.item.priority);
        let hit = false;
        for (const { item, index } of sorted) {
          if (boolean(this.evaluate(item.when, env), 'case condition')) {
            out = this.evaluate(item.then, env);
            matchedCase = {
              index,
              priority: item.priority,
              legalBasis: (item.legal_basis ?? []).map((b) => ({ citation: b.citation, url: b.url ?? null, role: b.role, quoteSha256: b.quote_sha256 ?? null })),
            };
            hit = true;
            break;
          }
        }
        if (!hit) out = this.evaluate(logic.default, env);
      }
    }

    if (cache) cache.set(id, out);
    if (trace) {
      trace.push({
        id,
        title: rule.title,
        jurisdiction: rule.jurisdiction ?? null,
        kind: rule.kind ?? null,
        unit: rule.unit ?? null,
        period: rule.period ?? null,
        effectiveFrom: version.effective.from,
        effectiveTo: version.effective.to ?? null,
        status: version.status,
        overridden: Boolean(version.overridden),
        value: out,
        reads,
        matchedCase,
        sources: (version.legal_basis ?? []).map((b) => ({ citation: b.citation, url: b.url ?? null, role: b.role, quoteSha256: b.quote_sha256 ?? null })),
      });
    }
    return out;
  }

  /** Collects every missing fact needed to evaluate `id` on `day`, sorted alphabetically. */
  missingFacts(id, facts, day) {
    assertIsoDate(day, 'day');
    const missing = new Set();
    const visited = new Set();
    const walkRule = (ruleId, stack) => {
      if (stack.includes(ruleId) || visited.has(ruleId)) return;
      visited.add(ruleId);
      const version = this.versionOn(ruleId, day);
      if ('value' in version) return;
      const nextStack = [...stack, ruleId];
      const { logic } = version;
      if ('expr' in logic) {
        walkExpr(logic.expr, nextStack);
        return;
      }
      for (const item of [...logic.cases].sort((a, b) => b.priority - a.priority)) {
        const before = missing.size;
        walkExpr(item.when, nextStack);
        if (missing.size === before) {
          try {
            if (boolean(this.evaluate(item.when, { facts, day, stack: nextStack }), 'case condition')) {
              walkExpr(item.then, nextStack);
              return;
            }
            continue;
          } catch {
            // fall through to collect from branch
          }
        }
        walkExpr(item.then, nextStack);
      }
      walkExpr(logic.default, nextStack);
    };
    const walkExpr = (node, stack) => {
      if (node === null || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach((c) => walkExpr(c, stack)); return; }
      if (!('op' in node) && 'fact' in node) {
        if (!(node.fact in facts) || facts[node.fact] === undefined) missing.add(node.fact);
        return;
      }
      if ('ref' in node) { walkRule(node.ref, stack); return; }
      if ('field' in node) { walkExpr(node.field, stack); return; }
      if ('item' in node) return;
      const op = node.op;
      if (op === 'and' || op === 'or') {
        for (const a of node.args ?? []) {
          const before = missing.size;
          walkExpr(a, stack);
          if (missing.size === before) {
            try {
              const val = boolean(this.evaluate(a, { facts, day, stack }), `${op} operand`);
              if ((op === 'and' && !val) || (op === 'or' && val)) return;
            } catch { /* keep scanning */ }
          }
        }
        return;
      }
      if (op === 'if') {
        const [cond, whenTrue, whenFalse] = node.args ?? [];
        const before = missing.size;
        walkExpr(cond, stack);
        if (missing.size === before) {
          try {
            walkExpr(boolean(this.evaluate(cond, { facts, day, stack }), 'if condition') ? whenTrue : whenFalse, stack);
            return;
          } catch { /* scan both branches */ }
        }
        walkExpr(whenTrue, stack);
        walkExpr(whenFalse, stack);
        return;
      }
      if (op === 'lookup' || op === 'lookupAddl') {
        walkRule(node.table, stack);
        if (op === 'lookupAddl') walkRule(node.addl, stack);
        walkExpr(node.key, stack);
        return;
      }
      if (op === 'brackets') {
        walkExpr(node.amount, stack);
        if (typeof node.schedule === 'string') walkRule(node.schedule, stack);
        else walkExpr(node.schedule, stack);
        if (node.filingStatus !== undefined) walkExpr(node.filingStatus, stack);
        return;
      }
      if (op === 'lookback') {
        if (!(node.fact in facts) || facts[node.fact] === undefined) missing.add(node.fact);
        return;
      }
      for (const [k, v] of Object.entries(node)) {
        if (k !== 'op') walkExpr(v, stack);
      }
    };
    walkRule(id, []);
    return [...missing].sort();
  }

  /** Smallest change to one numeric fact (in whole multiples of `step`) that changes the rule's output, searching up and down. */
  flipPoint(id, facts, day, factKey, { step = 100, limit = 10_000_000, min = 0 } = {}) {
    assertIsoDate(day, 'day');
    if (typeof factKey !== 'string' || !factKey) throw new RuleError('factKey must be a non-empty string');
    if (!Number.isInteger(step) || step < 1) throw new RuleError('step must be a positive whole number');
    if (!Number.isInteger(limit) || limit < step) throw new RuleError('limit must be a whole number >= step');
    const start = number(facts?.[factKey], `fact ${factKey}`);
    const base = this.value(id, facts, day);
    const sameResult = (a, b) => (typeof a === 'object' && a !== null ? JSON.stringify(a) === JSON.stringify(b) : same(a, b));
    const evalAt = (v) => this.value(id, { ...facts, [factKey]: v }, day);
    const changed = (delta) => {
      const v = start + delta;
      if (v < min) return false;
      return !sameResult(evalAt(v), base);
    };
    const search = (dir) => {
      const maxDist = dir === -1 ? Math.min(limit, Math.floor((start - min) / step) * step) : limit;
      if (maxDist < step) return null;
      let hi = step;
      while (hi <= maxDist && !changed(dir * hi)) hi *= 2;
      if (hi > maxDist) {
        if (!changed(dir * maxDist)) return null;
        hi = maxDist;
      }
      let lo = 0;
      while (hi - lo > step) {
        const mid = lo + Math.floor((hi - lo) / 2 / step) * step || lo + step;
        if (mid >= hi) break;
        if (changed(dir * mid)) hi = mid;
        else lo = mid;
      }
      const nextVal = start + dir * hi;
      return { delta: dir * hi, value: nextVal, from: base, to: evalAt(nextVal) };
    };
    return { fact: factKey, start, base, up: search(1), down: search(-1) };
  }

  /** Checks authority replacement references and bounded_by/limit floor-ceiling constraints across loaded rules on `day`. */
  checkGovernance(day) {
    assertIsoDate(day, 'day');
    const problems = [];
    for (const [id, rule] of this.rules) {
      if (rule.authority?.replaces && !this.rules.has(rule.authority.replaces)) {
        problems.push(`${id}: authority.replaces targets missing rule ${rule.authority.replaces}`);
      }
      if (rule.bounded_by) {
        const boundRule = this.rules.get(rule.bounded_by);
        if (!boundRule) {
          problems.push(`${id}: bounded_by targets missing rule ${rule.bounded_by}`);
          continue;
        }
        if (boundRule.limit !== 'min' && boundRule.limit !== 'max') continue;
        let val;
        let boundVal;
        try {
          const v = this.versionOn(id, day);
          const bv = this.versionOn(rule.bounded_by, day);
          if (!('value' in v) || !('value' in bv)) continue;
          val = v.value;
          boundVal = bv.value;
        } catch {
          continue;
        }
        const violates = (a, b) => (boundRule.limit === 'max' ? a > b : a < b);
        if (isNumber(val) && isNumber(boundVal) && violates(val, boundVal)) {
          problems.push(`${id}: value ${val} violates ${boundRule.limit} bound ${boundVal} of ${rule.bounded_by} on ${day}`);
        } else if (val && typeof val === 'object' && !Array.isArray(val) && boundVal && typeof boundVal === 'object' && !Array.isArray(boundVal)) {
          for (const [k, vItem] of Object.entries(val)) {
            if (Object.hasOwn(boundVal, k) && isNumber(vItem) && isNumber(boundVal[k]) && violates(vItem, boundVal[k])) {
              problems.push(`${id}[${k}]: value ${vItem} violates ${boundRule.limit} bound ${boundVal[k]} of ${rule.bounded_by} on ${day}`);
            }
          }
        }
      }
    }
    return { ok: problems.length === 0, problems };
  }

  _readFact(factName, env) {
    if (!(factName in env.facts) || env.facts[factName] === undefined) {
      throw new RuleError(`no fact ${factName} was given`, { code: 'missing_fact', missingFacts: [factName] });
    }
    const raw = env.facts[factName];
    if (raw !== null && typeof raw === 'object' && !Array.isArray(raw) && Object.hasOwn(raw, 'value') && (Object.hasOwn(raw, 'unit') || Object.hasOwn(raw, 'period'))) {
      if (raw.value === undefined || raw.value === null) {
        throw new RuleError(`no fact ${factName} was given`, { code: 'missing_fact', missingFacts: [factName] });
      }
      const declaredUnit = env.rule?.inputs?.find((input) => input.fact === factName)?.unit;
      if (raw.unit !== undefined && declaredUnit && declaredUnit !== 'unspecified' && raw.unit !== declaredUnit) {
        throw new RuleError(`fact ${factName} unit ${JSON.stringify(raw.unit)} does not match expected unit ${JSON.stringify(declaredUnit)}`, { code: 'fact_type_conflict', ruleId: env.rule?.id ?? null });
      }
      const rulePeriod = env.rule?.period;
      if (raw.period !== undefined && rulePeriod && rulePeriod !== 'none' && raw.period !== 'none' && raw.period !== rulePeriod) {
        throw new RuleError(`fact ${factName} period ${JSON.stringify(raw.period)} does not match rule period ${JSON.stringify(rulePeriod)}`, { code: 'fact_period_conflict', ruleId: env.rule?.id ?? null });
      }
      return raw.value;
    }
    return raw;
  }

  evaluate(e, env) {
    if (e === null || typeof e !== 'object') return e;
    if (!('op' in e) && 'fact' in e) {
      const val = this._readFact(e.fact, env);
      if (env.reads) env.reads[`fact:${e.fact}`] = val;
      return val;
    }
    if ('ref' in e) {
      const val = this._resolveValue(e.ref, env.facts, env.day, env.stack, env.trace, env.cache);
      if (env.reads) env.reads[e.ref] = val;
      return val;
    }
    if ('field' in e) {
      const target = this.evaluate(e.field, env);
      if (target === null || typeof target !== 'object' || Array.isArray(target)) {
        throw new RuleError(`field lookup requires an object, not ${JSON.stringify(target)}`);
      }
      if (!Object.hasOwn(target, e.key)) throw new RuleError(`object has no field ${JSON.stringify(e.key)}`);
      return target[e.key];
    }
    if ('item' in e) {
      if (env.item === undefined) throw new RuleError('item reference is only valid inside a list operator');
      if (e.item === '' || e.item === null) return env.item;
      if (env.item === null || typeof env.item !== 'object' || !Object.hasOwn(env.item, e.item)) {
        throw new RuleError(`list item has no field ${JSON.stringify(e.item)}`);
      }
      return env.item[e.item];
    }

    const name = e.op;
    const ev = (x, subEnv = env) => this.evaluate(x, subEnv);

    if (name === 'pct') {
      return applyPct(ev(e.of), ev(e.rate), e.mode ?? 'half-up', e.step ?? 1);
    }
    if (name === 'lookup' || name === 'lookupAddl') {
      const table = this._resolveValue(e.table, env.facts, env.day, env.stack, env.trace, env.cache);
      if (env.reads) env.reads[e.table] = table;
      let key = Math.trunc(number(ev(e.key), 'lookup key'));
      if (name === 'lookup' && 'clamp' in e) key = Math.min(key, e.clamp);
      if (name === 'lookupAddl' && key > e.from) {
        const addl = number(this._resolveValue(e.addl, env.facts, env.day, env.stack, env.trace, env.cache), e.addl);
        if (env.reads) env.reads[e.addl] = addl;
        return number(table[String(e.from)], e.table) + (key - e.from) * addl;
      }
      if (!(String(key) in table)) throw new RuleError(`${e.table} has no entry for ${key}`);
      return table[String(key)];
    }
    if (name === 'brackets') {
      const schedule = typeof e.schedule === 'string'
        ? this._resolveValue(e.schedule, env.facts, env.day, env.stack, env.trace, env.cache)
        : ev(e.schedule);
      if (typeof e.schedule === 'string' && env.reads) env.reads[e.schedule] = schedule;
      const filingStatus = e.filingStatus !== undefined ? ev(e.filingStatus) : null;
      return evaluateBrackets(ev(e.amount), schedule, {
        filingStatus,
        mode: e.mode ?? 'half-up',
        step: e.step ?? 1,
        rateUnit: e.rateUnit ?? 'percent',
      });
    }
    if (name === 'convertPeriod') {
      return convertPeriodAmount(ev(e.amount), e.from, e.to, e.mode ?? 'half-up');
    }
    if (name === 'lookback') {
      if (!(e.fact in env.facts) || env.facts[e.fact] === undefined) {
        throw new RuleError(`no fact ${e.fact} was given`, { code: 'missing_fact', missingFacts: [e.fact] });
      }
      const series = arrayValue(env.facts[e.fact], `lookback fact ${e.fact}`);
      if (env.reads) env.reads[`fact:${e.fact}`] = series;
      const periods = whole(e.periods, 'lookback periods');
      if (periods < 1) throw new RuleError('lookback periods must be at least 1');
      const slice = series.slice(-periods).map((v) => number(v, `lookback ${e.fact} entry`));
      if (slice.length === 0) throw new RuleError(`lookback fact ${e.fact} has no entries`);
      const agg = e.agg ?? 'sum';
      if (agg === 'sum') return slice.reduce((a, b) => a + b, 0);
      if (agg === 'avg') return divRound(slice.reduce((a, b) => a + b, 0), slice.length, e.mode ?? 'half-up');
      if (agg === 'min') return Math.min(...slice);
      if (agg === 'max') return Math.max(...slice);
      if (agg === 'count') return slice.length;
      if (agg === 'latest') return slice[slice.length - 1];
      throw new RuleError(`unknown lookback aggregation ${JSON.stringify(agg)}`);
    }
    if (name === 'sum' || name === 'count' || name === 'any' || name === 'all' || name === 'filter' || name === 'map') {
      const list = arrayValue(ev(e.list), `${name} list`);
      const withItem = (item) => ({ ...env, item });
      const keep = (item) => (e.where === undefined ? true : boolean(ev(e.where, withItem(item)), `${name} where`));
      if (name === 'count') return list.filter(keep).length;
      if (name === 'filter') return list.filter(keep);
      if (name === 'map') return list.map((item) => ev(e.of, withItem(item)));
      if (name === 'any') return list.some((item) => boolean(ev(e.where, withItem(item)), 'any where'));
      if (name === 'all') return list.every((item) => boolean(ev(e.where, withItem(item)), 'all where'));
      // sum
      let total = 0;
      for (const item of list) {
        if (!keep(item)) continue;
        const v = e.of === undefined ? item : ev(e.of, withItem(item));
        total += number(v, 'sum item');
      }
      return total;
    }

    const args = e.args ?? [];
    switch (name) {
      case 'add': return args.reduce((sum, a) => sum + number(ev(a), 'add operand'), 0);
      case 'sub': {
        const [first, ...rest] = args.map((a) => number(ev(a), 'sub operand'));
        return rest.reduce((out, x) => out - x, first);
      }
      case 'mul': return args.reduce((out, a) => out * number(ev(a), 'mul operand'), 1);
      case 'div': {
        const n = whole(ev(args[0]), 'div dividend');
        const d = whole(ev(args[1]), 'div divisor');
        if (d === 0) throw new RuleError('div divisor must not be zero');
        // Euclidean division, as SMT-LIB's div and Z3 define it: n = d * q + r with 0 <= r < |d|.
        const q = Math.floor(n / Math.abs(d));
        return d < 0 ? -q : q;
      }
      case 'min': return Math.min(...args.map((a) => number(ev(a), 'min operand')));
      case 'max': return Math.max(...args.map((a) => number(ev(a), 'max operand')));
      case 'and': return args.every((a) => boolean(ev(a), 'and operand'));
      case 'or': return args.some((a) => boolean(ev(a), 'or operand'));
      case 'not': return !boolean(ev(args[0]), 'not operand');
      case 'eq': return same(ev(args[0]), ev(args[1]));
      case 'ne': return !same(ev(args[0]), ev(args[1]));
      case 'lt': case 'le': case 'gt': case 'ge': {
        const a = number(ev(args[0]), name);
        const b = number(ev(args[1]), name);
        return { lt: a < b, le: a <= b, gt: a > b, ge: a >= b }[name];
      }
      case 'if': return boolean(ev(args[0]), 'if condition') ? ev(args[1]) : ev(args[2]);
      case 'addDays': return addDaysIso(ev(args[0]), ev(args[1]));
      case 'addMonths': return addMonthsIso(ev(args[0]), ev(args[1]));
      case 'daysBetween': return daysBetweenIso(ev(args[0]), ev(args[1]));
      case 'ageYears': return ageYearsIso(ev(args[0]), args[1] !== undefined ? ev(args[1]) : env.day);
      default: throw new RuleError(`unknown operator ${JSON.stringify(name)}`);
    }
  }

  /** The latest start day among a rule's version in force and every rule it reads: the day its answer took its current form. */
  inForceFrom(id, day, stack = []) {
    assertIsoDate(day, 'day');
    if (stack.includes(id)) return '';
    const version = this.versionOn(id, day);
    const refs = new Set();
    const walk = (node) => {
      if (node === null || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      for (const [key, child] of Object.entries(node)) {
        if ((key === 'ref' || key === 'table' || key === 'addl' || key === 'schedule') && typeof child === 'string') refs.add(child);
        else walk(child);
      }
    };
    walk(version.logic);
    return [...refs].reduce((latest, ref) => {
      const from = this.inForceFrom(ref, day, [...stack, id]);
      return from > latest ? from : latest;
    }, version.effective.from);
  }

  /** What a visitor sees for a rule: its id and title, the version's start date, and each source with its link. */
  explain(id, day) {
    assertIsoDate(day, 'day');
    const rule = this.rule(id);
    const version = this.versionOn(id, day);
    return {
      id,
      title: rule.title,
      statement: rule.statement ?? null,
      versionFrom: version.effective.from,
      inForceFrom: this.inForceFrom(id, day),
      status: version.status,
      sources: (version.legal_basis ?? []).filter((basis) => basis.url).map((basis) => ({ label: basis.citation, url: basis.url, detail: null })),
    };
  }
}
