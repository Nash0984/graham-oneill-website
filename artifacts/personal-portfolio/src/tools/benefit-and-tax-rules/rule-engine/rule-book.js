// The rule engine every app uses to run the rules in this repository. Copy this folder with the rules from a
// tagged release; never edit the copy. It evaluates each rule's formal form the way qc_platform's
// server/rules/expr.ts does: whole numbers of cents, `div` is SMT-LIB integer division (the Euclidean division
// Z3 checks: the remainder is never negative, so it rounds toward minus infinity for a positive divisor and
// toward plus infinity for a negative one), and `pct` takes a rate
// with up to 4 decimals and rounds with its stated mode ("floor", "ceil", anything else half up) to its `step`.
// A `ref` reads the referenced rule's version in force on the same day. Only active versions decide outcomes
// (rule-format/rule-format.md): a draft is read only when `includeDrafts` is set, as the worked-example checks do.
// rule-checks/check-worked-examples.mjs runs every rule's worked examples through this file, and
// rule-checks/check-worked-examples.py runs them through a separate Python copy; both must pass.

export class RuleError extends Error {}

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
function divRound(n, d, mode) {
  const negative = (n < 0) !== (d < 0);
  const a = Math.abs(n);
  const b = Math.abs(d);
  let q = Math.floor(a / b);
  const r = a - q * b;
  if (r) {
    if (mode === 'floor') q += negative ? 1 : 0;
    else if (mode === 'ceil') q += negative ? 0 : 1;
    else if (r * 2 >= b) q += 1;
  }
  return negative ? -q : q;
}
const same = (a, b) => (typeof a === 'boolean' || typeof b === 'boolean' ? typeof a === 'boolean' && typeof b === 'boolean' && a === b : a === b);

export class RuleBook {
  /** records: the rule records to run. includeDrafts: read a draft version when no active one covers the day. */
  constructor(records, { includeDrafts = false } = {}) {
    if (!Array.isArray(records)) throw new RuleError('RuleBook needs an array of rule records');
    this.rules = new Map(records.map((rule) => [rule.id, rule]));
    this.includeDrafts = includeDrafts;
  }

  rule(id) {
    const rule = this.rules.get(id);
    if (!rule) throw new RuleError(`no rule with id ${id}`);
    return rule;
  }

  /** The version of a rule in force on a day (YYYY-MM-DD): the active one, or a draft only when includeDrafts is set and no active one covers the day. */
  versionOn(id, day) {
    const covering = this.rule(id).versions.filter((v) => v.effective.from <= day && day <= (v.effective.to ?? '9999-12-31'));
    const found = covering.find((v) => v.status === 'active') ?? (this.includeDrafts ? covering.find((v) => v.status === 'draft') : undefined);
    if (!found) throw new RuleError(`${id} has no version in force on ${day}`);
    return found;
  }

  /** A rule's value on a day for the given facts. */
  value(id, facts, day, stack = []) {
    if (stack.includes(id)) throw new RuleError(`${id} refers to itself through ${stack.join(' > ')}`);
    const version = this.versionOn(id, day);
    if ('value' in version) return version.value;
    const env = { facts, day, stack: [...stack, id] };
    const { logic } = version;
    if ('expr' in logic) return this.evaluate(logic.expr, env);
    for (const item of [...logic.cases].sort((a, b) => b.priority - a.priority)) {
      if (boolean(this.evaluate(item.when, env), 'case condition')) return this.evaluate(item.then, env);
    }
    return this.evaluate(logic.default, env);
  }

  evaluate(e, env) {
    if (e === null || typeof e !== 'object') return e;
    if ('fact' in e) {
      if (!(e.fact in env.facts)) throw new RuleError(`no fact ${e.fact} was given`);
      return env.facts[e.fact];
    }
    if ('ref' in e) return this.value(e.ref, env.facts, env.day, env.stack);
    const name = e.op;
    const ev = (x) => this.evaluate(x, env);
    if (name === 'pct') {
      const x = whole(ev(e.of), 'pct amount');
      const rate = number(ev(e.rate), 'pct rate');
      const step = e.step ?? 1;
      const scaled = Math.round(rate * 10_000);
      if (Math.abs(scaled / 10_000 - rate) > 1e-9) throw new RuleError(`rate ${rate} has more than 4 decimal places`);
      return divRound(x * scaled, 1_000_000 * step, e.mode ?? 'half-up') * step;
    }
    if (name === 'lookup' || name === 'lookupAddl') {
      const table = this.value(e.table, env.facts, env.day, env.stack);
      let key = Math.trunc(number(ev(e.key), 'lookup key'));
      if (name === 'lookup' && 'clamp' in e) key = Math.min(key, e.clamp);
      if (name === 'lookupAddl' && key > e.from) {
        return number(table[String(e.from)], e.table) + (key - e.from) * number(this.value(e.addl, env.facts, env.day, env.stack), e.addl);
      }
      if (!(String(key) in table)) throw new RuleError(`${e.table} has no entry for ${key}`);
      return table[String(key)];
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
      // and/or stop at the first operand that settles the answer, as the Python check does, so an operand
      // after it (which may read a fact the caller did not give) is never evaluated.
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
      default: throw new RuleError(`unknown operator ${JSON.stringify(name)}`);
    }
  }

  /** The latest start day among a rule's version in force and every rule it reads: the day its answer took its current form. */
  inForceFrom(id, day, stack = []) {
    if (stack.includes(id)) return '';
    const version = this.versionOn(id, day);
    const refs = new Set();
    const walk = (node) => {
      if (node === null || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      for (const [key, child] of Object.entries(node)) {
        if ((key === 'ref' || key === 'table' || key === 'addl') && typeof child === 'string') refs.add(child);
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
    const rule = this.rule(id);
    const version = this.versionOn(id, day);
    return {
      id,
      title: rule.title,
      statement: rule.statement ?? null,
      versionFrom: version.effective.from,
      inForceFrom: this.inForceFrom(id, day),
      evidenceTier: version.evidence?.tier ?? null,
      sources: (version.legal_basis ?? []).filter((basis) => basis.url).map((basis) => ({ label: basis.citation, url: basis.url, detail: null })),
    };
  }
}
