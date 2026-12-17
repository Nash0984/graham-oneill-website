import crypto from 'node:crypto';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_INTEGER = Number.MAX_SAFE_INTEGER;

export class RuleRecordCompileError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'RuleRecordCompileError';
    this.code = code;
    this.details = details;
  }
}

function isDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function identifier(prefix, value) {
  const text = String(value);
  const suffix = crypto
    .createHash('sha256')
    .update(text)
    .digest('hex')
    .slice(0, 12);
  return `${prefix}_${suffix}`;
}

function integerLiteral(value) {
  if (!Number.isSafeInteger(value)) {
    throw new RuleRecordCompileError(
      'RULE_NUMBER_INVALID',
      'Rule integer values must be safe integers.',
    );
  }
  return value < 0 ? `(- ${Math.abs(value)})` : String(value);
}

function decimalDigits(value) {
  const [coefficient, exponentText] = String(value).toLowerCase().split('e');
  const exponent = exponentText ? Number(exponentText) : 0;
  const [integerPart, fractionPart = ''] = coefficient.split('.');
  const digits = `${integerPart}${fractionPart}`;
  const decimalPosition = integerPart.length + exponent;
  if (decimalPosition <= 0) return `0.${'0'.repeat(-decimalPosition)}${digits}`;
  if (decimalPosition >= digits.length)
    return `${digits}${'0'.repeat(decimalPosition - digits.length)}.0`;
  return `${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
}

function rationalFromNumber(value) {
  if (!Number.isFinite(value)) {
    throw new RuleRecordCompileError(
      'RULE_NUMBER_INVALID',
      'Rule numbers must be finite.',
    );
  }
  const text = String(Math.abs(value)).toLowerCase();
  const [coefficient, exponentText] = text.split('e');
  const exponent = exponentText ? Number(exponentText) : 0;
  const [integerPart, fractionPart = ''] = coefficient.split('.');
  let numerator = BigInt(`${integerPart}${fractionPart}`);
  let denominator = 10n ** BigInt(fractionPart.length);
  if (exponent > 0) numerator *= 10n ** BigInt(exponent);
  if (exponent < 0) denominator *= 10n ** BigInt(-exponent);
  let divisor = denominator;
  let left = numerator;
  while (divisor !== 0n) {
    const remainder = left % divisor;
    left = divisor;
    divisor = remainder;
  }
  const gcd = left || 1n;
  numerator /= gcd;
  denominator /= gcd;
  return {numerator: value < 0 ? -numerator : numerator, denominator};
}

function expectedFactSort(unit) {
  if (unit === 'bool') return 'Bool';
  if (unit === 'percent') return 'Number';
  if (['cents', 'count', 'days', 'months'].includes(unit)) return 'Int';
  if (['code', 'text', 'date'].includes(unit)) return 'Code';
  return null;
}

function verifyVersionQuotes(version) {
  const basis = Array.isArray(version?.legal_basis) ? version.legal_basis : [];
  const quoteHashes = [];
  for (const source of basis) {
    if (source.quote === undefined) continue;
    if (
      typeof source.quote !== 'string' ||
      typeof source.quote_sha256 !== 'string' ||
      !/^[0-9a-f]{64}$/.test(source.quote_sha256)
    ) {
      return {ok: false, reasonCode: 'RULE_QUOTE_HASH_INVALID'};
    }
    const actual = crypto
      .createHash('sha256')
      .update(source.quote, 'utf8')
      .digest('hex');
    if (
      !crypto.timingSafeEqual(
        Buffer.from(actual, 'hex'),
        Buffer.from(source.quote_sha256, 'hex'),
      )
    ) {
      return {ok: false, reasonCode: 'RULE_QUOTE_HASH_MISMATCH'};
    }
    quoteHashes.push({citation: source.citation, quoteSha256: actual});
  }
  if (version?.evidence?.tier === 0 && !quoteHashes.length) {
    return {ok: false, reasonCode: 'RULE_PRIMARY_QUOTE_MISSING'};
  }
  return {ok: true, quoteHashes};
}

export function selectActiveRuleVersion(record, effectiveOn) {
  if (!isDate(effectiveOn)) {
    return {status: 'unresolved', reasonCode: 'INVALID_EFFECTIVE_DATE'};
  }
  if (
    record?.format !== 'rule-record/1' ||
    typeof record.id !== 'string' ||
    !record.id ||
    !Array.isArray(record.versions)
  ) {
    return {status: 'unresolved', reasonCode: 'RULE_RECORD_INVALID'};
  }
  const activeVersions = record.versions.filter(
    version => version.status === 'active',
  );
  if (
    activeVersions.some(
      version =>
        !isDate(version.effective?.from) ||
        (version.effective.to !== undefined && !isDate(version.effective.to)),
    )
  ) {
    return {status: 'unresolved', reasonCode: 'RULE_VERSION_INVALID'};
  }
  const active = activeVersions.filter(
    version =>
      version.effective.from <= effectiveOn &&
      (version.effective.to === undefined ||
        version.effective.to >= effectiveOn),
  );
  if (!active.length)
    return {status: 'unresolved', reasonCode: 'RULE_VERSION_UNAVAILABLE'};
  if (active.length !== 1)
    return {status: 'unresolved', reasonCode: 'RULE_VERSION_CONFLICT'};
  return {status: 'ready', version: active[0]};
}

class RuleRecordCompiler {
  constructor({record, effectiveOn, facts, resolveRule}) {
    this.record = record;
    this.effectiveOn = effectiveOn;
    this.facts = facts;
    this.resolveRule = resolveRule;
    this.factUnits = new Map();
    this.declarations = [];
    this.assertions = [];
    this.assertionLabels = [];
    this.stringCodes = new Map();
    this.missingFacts = new Set();
    this.factNames = new Set();
    this.factLabels = new Map();
    this.factSorts = new Map();
    this.quoteHashes = [];
    this.rules = new Map([[record.id, record]]);
    this.activeRules = new Set();
    this.compiledRules = new Map();
    this.counter = 0;
    this.expressionCount = 0;
    this.expressionDepth = 0;
    if (record.inputs !== undefined && !Array.isArray(record.inputs)) {
      throw new RuleRecordCompileError(
        'RULE_RECORD_INVALID',
        'Rule inputs must be an array.',
      );
    }
    this.collectFactUnits(record);
  }

  collectFactUnits(record) {
    for (const input of record.inputs || []) {
      if (typeof input.fact !== 'string' || typeof input.unit !== 'string')
        continue;
      const current = this.factUnits.get(input.fact);
      if (current && current !== input.unit) {
        throw new RuleRecordCompileError(
          'RULE_FACT_UNIT_CONFLICT',
          `Fact "${input.fact}" has conflicting units.`,
        );
      }
      this.factUnits.set(input.fact, input.unit);
    }
  }

  symbol(prefix, value) {
    return identifier(prefix, value);
  }

  assertion(expression, label) {
    this.assertions.push(expression);
    this.assertionLabels.push(label);
  }

  stringCode(value) {
    if (!this.stringCodes.has(value))
      this.stringCodes.set(value, this.stringCodes.size + 1);
    return {
      sort: 'Code',
      smtSort: 'Int',
      term: String(this.stringCodes.get(value)),
    };
  }

  numberTerm(value) {
    if (Number.isSafeInteger(value)) {
      return {
        sort: 'Int',
        smtSort: 'Int',
        term: integerLiteral(value),
        ratio: rationalFromNumber(value),
      };
    }
    if (!Number.isFinite(value)) {
      throw new RuleRecordCompileError(
        'RULE_NUMBER_INVALID',
        'Rule numbers must be finite.',
      );
    }
    const negative = value < 0;
    const decimal = decimalDigits(Math.abs(value));
    return {
      sort: 'Real',
      smtSort: 'Real',
      term: negative ? `(- ${decimal})` : decimal,
      ratio: rationalFromNumber(value),
    };
  }

  valueTerm(value) {
    if (typeof value === 'boolean') {
      return {sort: 'Bool', smtSort: 'Bool', term: String(value)};
    }
    if (typeof value === 'number') return this.numberTerm(value);
    if (typeof value === 'string') return this.stringCode(value);
    throw new RuleRecordCompileError(
      'RULE_VALUE_UNSUPPORTED',
      'Rule values must be numbers, booleans, or strings.',
    );
  }

  factTerm(name) {
    if (typeof name !== 'string' || !name) {
      throw new RuleRecordCompileError(
        'RULE_FACT_INVALID',
        'A fact reference must have a name.',
      );
    }
    const symbol = this.symbol('fact', name);
    this.factNames.add(name);
    const unit = this.factUnits.get(name);
    const declaredSort = expectedFactSort(unit);
    const hasValue =
      Object.hasOwn(this.facts, name) && this.facts[name] !== null;
    if (!hasValue) {
      this.missingFacts.add(name);
      return {
        sort: declaredSort || 'Int',
        smtSort: declaredSort === 'Bool' ? 'Bool' : 'Int',
        term: declaredSort === 'Bool' ? 'false' : '0',
      };
    }

    const value = this.facts[name];
    const term = this.valueTerm(value);
    if (
      declaredSort === 'Number'
        ? !['Int', 'Real'].includes(term.sort)
        : declaredSort && declaredSort !== term.sort
    ) {
      throw new RuleRecordCompileError(
        'RULE_FACT_TYPE_INVALID',
        `Fact "${name}" does not match its declared unit.`,
      );
    }
    const smtSort = term.smtSort;
    this.factSorts.set(name, term.sort);
    if (!this.declarations.includes(`(declare-const ${symbol} ${smtSort})`)) {
      this.declarations.push(`(declare-const ${symbol} ${smtSort})`);
      const label = this.symbol('fact_assertion', name);
      this.factLabels.set(name, label);
      this.assertion(`(assert (= ${symbol} ${term.term}))`, label);
    }
    return {...term, term: symbol, smtSort};
  }

  numericPair(left, right, operator) {
    const isNumeric = term => term.sort === 'Int' || term.sort === 'Real';
    if (!isNumeric(left) || !isNumeric(right)) {
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_TYPE_INVALID',
        `Operation "${operator}" requires numeric operands.`,
      );
    }
    const sort = left.sort === 'Real' || right.sort === 'Real' ? 'Real' : 'Int';
    const promote = term =>
      sort === 'Real' && term.sort === 'Int'
        ? `(to_real ${term.term})`
        : term.term;
    return {sort, left: promote(left), right: promote(right)};
  }

  lookupTable(id) {
    const record = this.getRule(id);
    const selected = selectActiveRuleVersion(record, this.effectiveOn);
    if (selected.status !== 'ready') {
      throw new RuleRecordCompileError(
        selected.reasonCode,
        `Rule table "${id}" is unavailable.`,
      );
    }
    const quoteCheck = verifyVersionQuotes(selected.version);
    if (!quoteCheck.ok) {
      throw new RuleRecordCompileError(
        quoteCheck.reasonCode,
        `Rule table "${id}" has invalid quote evidence.`,
      );
    }
    this.quoteHashes.push(...quoteCheck.quoteHashes);
    if (
      !selected.version ||
      !selected.version.value ||
      typeof selected.version.value !== 'object' ||
      Array.isArray(selected.version.value)
    ) {
      throw new RuleRecordCompileError(
        'RULE_TABLE_INVALID',
        `Rule "${id}" is not a value table.`,
      );
    }
    const entries = Object.entries(selected.version.value)
      .map(([key, value]) => [Number(key), value])
      .sort((a, b) => a[0] - b[0]);
    if (
      !entries.length ||
      entries.some(
        ([key, value]) => !Number.isSafeInteger(key) || !Number.isFinite(value),
      )
    ) {
      throw new RuleRecordCompileError(
        'RULE_TABLE_INVALID',
        `Rule table "${id}" has invalid entries.`,
      );
    }
    return entries;
  }

  getRule(id) {
    if (this.rules.has(id)) return this.rules.get(id);
    if (typeof this.resolveRule !== 'function') {
      throw new RuleRecordCompileError(
        'RULE_REFERENCE_UNAVAILABLE',
        `Rule reference "${id}" requires a shared-rule resolver.`,
      );
    }
    const resolved = this.resolveRule(id, this.effectiveOn);
    const record = resolved?.record || resolved;
    if (record?.format !== 'rule-record/1' || typeof record.id !== 'string') {
      throw new RuleRecordCompileError(
        'RULE_REFERENCE_UNAVAILABLE',
        `Rule reference "${id}" could not be resolved.`,
      );
    }
    this.collectFactUnits(record);
    this.rules.set(id, record);
    return record;
  }

  expression(node) {
    this.expressionCount += 1;
    this.expressionDepth += 1;
    if (this.expressionCount > 10_000 || this.expressionDepth > 64) {
      this.expressionDepth -= 1;
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_LIMIT',
        'Rule logic exceeds the supported expression limits.',
      );
    }
    try {
      if (
        typeof node === 'number' ||
        typeof node === 'boolean' ||
        typeof node === 'string'
      ) {
        return this.valueTerm(node);
      }
      if (!node || typeof node !== 'object' || Array.isArray(node)) {
        throw new RuleRecordCompileError(
          'RULE_EXPRESSION_INVALID',
          'Rule expression is malformed.',
        );
      }
      if (Object.hasOwn(node, 'fact')) return this.factTerm(node.fact);
      if (Object.hasOwn(node, 'ref')) return this.referenceTerm(node.ref);
      if (Object.hasOwn(node, 'field')) {
        if (
          node.field &&
          typeof node.field === 'object' &&
          Object.hasOwn(node.field, 'ref')
        ) {
          return this.lookupField(node.field.ref, node.key);
        }
        throw new RuleRecordCompileError(
          'RULE_LOOKUP_UNSUPPORTED',
          'Only fields of a rule table are supported.',
        );
      }
      if (typeof node.op !== 'string') {
        throw new RuleRecordCompileError(
          'RULE_EXPRESSION_INVALID',
          'Rule expression has no operation.',
        );
      }

      switch (node.op) {
        case 'add':
        case 'sub':
        case 'mul':
          return this.arithmetic(node);
        case 'div':
          return this.divide(node);
        case 'min':
        case 'max':
          return this.minMax(node);
        case 'and':
        case 'or':
          return this.booleanJoin(node);
        case 'not':
          return this.booleanNot(node);
        case 'eq':
        case 'ne':
          return this.equality(node);
        case 'lt':
        case 'le':
        case 'gt':
        case 'ge':
          return this.comparison(node);
        case 'if':
          return this.conditional(node);
        case 'pct':
          return this.percent(node);
        case 'lookup':
          return this.lookupTerm(node.table, node);
        case 'lookupAddl':
          return this.lookupAdditional(node);
        default:
          throw new RuleRecordCompileError(
            'RULE_EXPRESSION_UNSUPPORTED',
            `Rule operation "${node.op}" is not supported by the solver compiler.`,
          );
      }
    } finally {
      this.expressionDepth -= 1;
    }
  }

  lookupField(id, key) {
    if (typeof key !== 'string' || !key) {
      throw new RuleRecordCompileError(
        'RULE_LOOKUP_INVALID',
        'Field lookup requires a string key.',
      );
    }
    const record = this.getRule(id);
    const selected = selectActiveRuleVersion(record, this.effectiveOn);
    if (selected.status !== 'ready') {
      throw new RuleRecordCompileError(
        selected.reasonCode,
        `Rule table "${id}" is unavailable.`,
      );
    }
    const quoteCheck = verifyVersionQuotes(selected.version);
    if (!quoteCheck.ok) {
      throw new RuleRecordCompileError(
        quoteCheck.reasonCode,
        `Rule table "${id}" has invalid quote evidence.`,
      );
    }
    this.quoteHashes.push(...quoteCheck.quoteHashes);
    const table = selected.version.value;
    if (
      !table ||
      typeof table !== 'object' ||
      Array.isArray(table) ||
      !Object.hasOwn(table, key)
    ) {
      throw new RuleRecordCompileError(
        'RULE_LOOKUP_INVALID',
        `Rule table "${id}" has no field "${key}".`,
      );
    }
    return this.valueTerm(table[key]);
  }

  args(node, count, operator) {
    if (
      !Array.isArray(node.args) ||
      (count !== null && node.args.length !== count)
    ) {
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_INVALID',
        `Operation "${operator}" has an invalid number of arguments.`,
      );
    }
    return node.args.map(item => this.expression(item));
  }

  arithmetic(node) {
    const terms = this.args(node, null, node.op);
    if (!terms.length)
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_INVALID',
        'Arithmetic needs at least one operand.',
      );
    let type = terms[0].sort;
    for (const term of terms.slice(1)) {
      type = this.numericPair(
        {sort: type, smtSort: type, term: '0'},
        term,
        node.op,
      ).sort;
    }
    const promoted = terms.map(term =>
      type === 'Real' && term.sort === 'Int'
        ? `(to_real ${term.term})`
        : term.term,
    );
    const operator = node.op === 'add' ? '+' : node.op === 'sub' ? '-' : '*';
    const body =
      promoted.length === 1 && node.op === 'sub'
        ? `(- ${promoted[0]})`
        : `(${operator} ${promoted.join(' ')})`;
    return {sort: type, smtSort: type, term: body};
  }

  divide(node) {
    const [left, right] = this.args(node, 2, node.op);
    const pair = this.numericPair(left, right, node.op);
    const zero = pair.sort === 'Real' ? '0.0' : '0';
    this.assertion(
      `(assert (not (= ${pair.right} ${zero})))`,
      this.symbol('divisor', ++this.counter),
    );
    return {
      sort: pair.sort,
      smtSort: pair.sort,
      term:
        pair.sort === 'Int'
          ? `(div ${pair.left} ${pair.right})`
          : `(/ ${pair.left} ${pair.right})`,
    };
  }

  minMax(node) {
    const terms = this.args(node, null, node.op);
    if (terms.length < 2)
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_INVALID',
        'min and max require two or more operands.',
      );
    let result = terms[0];
    for (const next of terms.slice(1)) {
      const pair = this.numericPair(result, next, node.op);
      const comparison = node.op === 'min' ? '<=' : '>=';
      result = {
        sort: pair.sort,
        smtSort: pair.sort,
        term: `(ite (${comparison} ${pair.left} ${pair.right}) ${pair.left} ${pair.right})`,
      };
    }
    return result;
  }

  booleanJoin(node) {
    const terms = this.args(node, null, node.op);
    if (terms.length < 2 || terms.some(term => term.sort !== 'Bool')) {
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_TYPE_INVALID',
        `${node.op} requires at least two boolean operands.`,
      );
    }
    return {
      sort: 'Bool',
      smtSort: 'Bool',
      term: `(${node.op} ${terms.map(term => term.term).join(' ')})`,
    };
  }

  booleanNot(node) {
    const [term] = this.args(node, 1, node.op);
    if (term.sort !== 'Bool')
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_TYPE_INVALID',
        'not requires a boolean operand.',
      );
    return {sort: 'Bool', smtSort: 'Bool', term: `(not ${term.term})`};
  }

  equality(node) {
    const [left, right] = this.args(node, 2, node.op);
    const pair =
      left.sort === right.sort
        ? {left: left.term, right: right.term}
        : (left.sort === 'Int' || left.sort === 'Real') &&
            (right.sort === 'Int' || right.sort === 'Real')
          ? this.numericPair(left, right, node.op)
          : null;
    if (!pair)
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_TYPE_INVALID',
        'Equality operands must have compatible types.',
      );
    const equality = `(= ${pair.left} ${pair.right})`;
    return {
      sort: 'Bool',
      smtSort: 'Bool',
      term: node.op === 'eq' ? equality : `(not ${equality})`,
    };
  }

  comparison(node) {
    const [left, right] = this.args(node, 2, node.op);
    const pair = this.numericPair(left, right, node.op);
    const operator = {lt: '<', le: '<=', gt: '>', ge: '>='}[node.op];
    return {
      sort: 'Bool',
      smtSort: 'Bool',
      term: `(${operator} ${pair.left} ${pair.right})`,
    };
  }

  conditional(node) {
    const [condition, whenTrue, whenFalse] = this.args(node, 3, node.op);
    if (condition.sort !== 'Bool' || whenTrue.sort !== whenFalse.sort) {
      throw new RuleRecordCompileError(
        'RULE_EXPRESSION_TYPE_INVALID',
        'if requires a boolean condition and matching branch types.',
      );
    }
    return {
      sort: whenTrue.sort,
      smtSort: whenTrue.smtSort,
      term: `(ite ${condition.term} ${whenTrue.term} ${whenFalse.term})`,
    };
  }

  percent(node) {
    if (
      !['half-up', 'floor', 'ceil'].includes(node.mode) ||
      (node.step !== undefined &&
        (!Number.isSafeInteger(node.step) || node.step <= 0))
    ) {
      throw new RuleRecordCompileError(
        'RULE_PERCENT_INVALID',
        'Percent rules require a supported rounding mode and positive step.',
      );
    }
    const amount = this.expression(node.of);
    const rate = this.expression(node.rate);
    if (amount.sort !== 'Int' || !['Int', 'Real'].includes(rate.sort)) {
      throw new RuleRecordCompileError(
        'RULE_PERCENT_UNSUPPORTED',
        'Percent rules require an integer amount and numeric rate.',
      );
    }
    const step = node.step ?? 1;
    const scaledRate =
      rate.sort === 'Int'
        ? `(* ${rate.term} 10000)`
        : `(to_int (* ${rate.term} 10000.0))`;
    if (rate.sort === 'Real') {
      this.assertion(
        `(assert (= (* ${rate.term} 10000.0) (to_real ${scaledRate})))`,
        this.symbol('percent_rate_precision', ++this.counter),
      );
    }
    const numerator = `(* ${amount.term} ${scaledRate})`;
    const denominator = 1_000_000n * BigInt(step);
    if (denominator > BigInt(SAFE_INTEGER)) {
      throw new RuleRecordCompileError(
        'RULE_PERCENT_INVALID',
        'Percent rule denominator exceeds the supported integer range.',
      );
    }
    const d = String(denominator);
    let rounded;
    if (node.mode === 'floor') {
      rounded = `(div ${numerator} ${d})`;
    } else if (node.mode === 'ceil') {
      rounded = `(- (div (- ${numerator}) ${d}))`;
    } else {
      rounded = `(ite (>= ${numerator} 0) (div (+ (* 2 ${numerator}) ${d}) ${2n * denominator}) (- (div (+ (* (- 2) ${numerator}) ${d}) ${2n * denominator})))`;
    }
    return {sort: 'Int', smtSort: 'Int', term: `(* ${rounded} ${step})`};
  }

  resolveTable(id) {
    const entries = this.lookupTable(id);
    return entries;
  }

  lookupTerm(id, node) {
    const entries = this.resolveTable(id);
    const key = this.expression(node.key);
    if (key.sort !== 'Int')
      throw new RuleRecordCompileError(
        'RULE_LOOKUP_INVALID',
        'Table lookup keys must be integers.',
      );
    let lookupKey = key.term;
    if (node.clamp !== undefined) {
      if (!Number.isSafeInteger(node.clamp)) {
        throw new RuleRecordCompileError(
          'RULE_LOOKUP_INVALID',
          'Table lookup clamp must be an integer.',
        );
      }
      lookupKey = `(ite (<= ${lookupKey} ${node.clamp}) ${lookupKey} ${node.clamp})`;
    }
    const cases = entries.map(([entryKey, value]) => [
      entryKey,
      this.numberTerm(value),
    ]);
    let term = cases[cases.length - 1][1].term;
    let sort = cases[cases.length - 1][1].sort;
    for (let index = cases.length - 2; index >= 0; index -= 1) {
      const pair =
        cases[index][1].sort === sort
          ? {left: cases[index][1].term, right: term, sort}
          : this.numericPair(
              cases[index][1],
              {sort, term, smtSort: sort},
              'lookup',
            );
      sort = pair.sort;
      term = `(ite (= ${lookupKey} ${cases[index][0]}) ${pair.left} ${pair.right})`;
    }
    return {sort, smtSort: sort, term};
  }

  lookupAdditional(node) {
    if (!Number.isSafeInteger(node.from)) {
      throw new RuleRecordCompileError(
        'RULE_LOOKUP_INVALID',
        'lookupAddl requires an integer base threshold.',
      );
    }
    const entries = this.resolveTable(node.table);
    const base = entries.find(([key]) => key === node.from);
    if (!base)
      throw new RuleRecordCompileError(
        'RULE_LOOKUP_INVALID',
        'lookupAddl base threshold is missing from its table.',
      );
    const key = this.expression(node.key);
    const addl = this.referenceTerm(node.addl);
    if (key.sort !== 'Int' || addl.sort !== 'Int') {
      throw new RuleRecordCompileError(
        'RULE_LOOKUP_INVALID',
        'lookupAddl requires integer keys and increments.',
      );
    }
    const below = this.lookupTerm(node.table, {key: node.key});
    return {
      sort: 'Int',
      smtSort: 'Int',
      term: `(ite (<= ${key.term} ${node.from}) ${below.term} (+ ${integerLiteral(base[1])} (* (- ${key.term} ${node.from}) ${addl.term})))`,
    };
  }

  referenceTerm(id) {
    if (typeof id !== 'string' || !id) {
      throw new RuleRecordCompileError(
        'RULE_REFERENCE_INVALID',
        'Rule references must use a rule id.',
      );
    }
    if (this.activeRules.has(id)) {
      throw new RuleRecordCompileError(
        'RULE_REFERENCE_CYCLE',
        `Rule reference cycle includes "${id}".`,
      );
    }
    if (this.compiledRules.has(id)) return this.compiledRules.get(id);
    const record = this.getRule(id);
    const selected = selectActiveRuleVersion(record, this.effectiveOn);
    if (selected.status !== 'ready') {
      throw new RuleRecordCompileError(
        selected.reasonCode,
        `Rule reference "${id}" is unavailable.`,
      );
    }
    const quoteCheck = verifyVersionQuotes(selected.version);
    if (!quoteCheck.ok)
      throw new RuleRecordCompileError(
        quoteCheck.reasonCode,
        `Rule reference "${id}" has invalid quote evidence.`,
      );
    this.quoteHashes.push(...quoteCheck.quoteHashes);

    this.activeRules.add(id);
    try {
      const value = this.versionTerm(record, selected.version);
      if (value.sort === 'Table') {
        throw new RuleRecordCompileError(
          'RULE_REFERENCE_TABLE',
          'A table reference must be used with lookup.',
        );
      }
      const symbol = this.symbol('rule', id);
      this.declarations.push(
        `(define-fun ${symbol} () ${value.smtSort} ${value.term})`,
      );
      const term = {...value, term: symbol};
      this.compiledRules.set(id, term);
      return term;
    } finally {
      this.activeRules.delete(id);
    }
  }

  versionTerm(record, version) {
    if (Object.hasOwn(version, 'value')) {
      if (
        version.value &&
        typeof version.value === 'object' &&
        !Array.isArray(version.value)
      ) {
        return {sort: 'Table', smtSort: 'Int', term: ''};
      }
      return this.valueTerm(version.value);
    }
    if (version.logic?.expr !== undefined)
      return this.expression(version.logic.expr);
    if (version.logic?.cases && version.logic.default !== undefined)
      return this.casesTerm(version.logic);
    throw new RuleRecordCompileError(
      'RULE_VERSION_INVALID',
      `Rule "${record.id}" has no value or supported logic.`,
    );
  }

  casesTerm(logic) {
    const cases = [...logic.cases].sort((a, b) => a.priority - b.priority);
    if (cases.some(item => !Number.isSafeInteger(item.priority))) {
      throw new RuleRecordCompileError(
        'RULE_CASE_INVALID',
        'Rule cases require integer priorities.',
      );
    }
    const compiled = cases.map(item => {
      const when = this.expression(item.when);
      const then = this.expression(item.then);
      if (when.sort !== 'Bool')
        throw new RuleRecordCompileError(
          'RULE_CASE_INVALID',
          'Rule case conditions must be boolean.',
        );
      return {priority: item.priority, when, then};
    });
    const fallback = this.expression(logic.default);
    if (
      compiled.some(
        item =>
          item.then.sort !== fallback.sort &&
          !(
            ['Int', 'Real'].includes(item.then.sort) &&
            ['Int', 'Real'].includes(fallback.sort)
          ),
      )
    ) {
      throw new RuleRecordCompileError(
        'RULE_CASE_INVALID',
        'Rule case results and defaults must have matching types.',
      );
    }
    const outputSort =
      compiled.some(item => item.then.sort === 'Real') ||
      fallback.sort === 'Real'
        ? 'Real'
        : fallback.sort;
    const promote = term =>
      outputSort === 'Real' && term.sort === 'Int'
        ? {
            ...term,
            sort: 'Real',
            smtSort: 'Real',
            term: `(to_real ${term.term})`,
          }
        : term;
    const defaultTerm = promote(fallback);
    for (let first = 0; first < compiled.length; first += 1) {
      for (let second = first + 1; second < compiled.length; second += 1) {
        const a = compiled[first];
        const b = compiled[second];
        if (a.priority !== b.priority) continue;
        const name = this.symbol(
          'case_tie',
          `${a.priority}:${first}:${second}`,
        );
        const aThen = promote(a.then);
        const bThen = promote(b.then);
        this.assertion(
          `(assert (=> (and ${a.when.term} ${b.when.term}) (= ${aThen.term} ${bThen.term})))`,
          name,
        );
      }
    }
    let result = defaultTerm;
    for (const item of compiled) {
      const then = promote(item.then);
      result = {
        ...then,
        term: `(ite ${item.when.term} ${then.term} ${result.term})`,
      };
    }
    return result;
  }
}

export function compileRuleRecordToSmtLib(
  record,
  {effectiveOn, facts = {}, resolveRule} = {},
) {
  const selected = selectActiveRuleVersion(record, effectiveOn);
  if (selected.status !== 'ready') {
    return {status: 'unresolved', reasonCode: selected.reasonCode};
  }
  const quoteCheck = verifyVersionQuotes(selected.version);
  if (!quoteCheck.ok) {
    return {status: 'unresolved', reasonCode: quoteCheck.reasonCode};
  }
  if (!facts || typeof facts !== 'object' || Array.isArray(facts)) {
    return {status: 'unresolved', reasonCode: 'RULE_FACTS_INVALID'};
  }

  const compiler = new RuleRecordCompiler({
    record,
    effectiveOn,
    facts,
    resolveRule,
  });
  compiler.quoteHashes.push(...quoteCheck.quoteHashes);
  compiler.activeRules.add(record.id);
  let result;
  try {
    result = compiler.versionTerm(record, selected.version);
  } finally {
    compiler.activeRules.delete(record.id);
  }
  if (result.sort === 'Table') {
    return {status: 'unresolved', reasonCode: 'RULE_TABLE_NOT_A_RESULT'};
  }
  const symbol = 'rule_result';
  compiler.declarations.push(`(declare-const ${symbol} ${result.smtSort})`);
  compiler.assertion(
    `(assert (= ${symbol} ${result.term}))`,
    identifier('rule', record.id),
  );
  if (compiler.missingFacts.size) {
    return {
      status: 'unresolved',
      reasonCode: 'REQUIRED_FACTS_MISSING_OR_INVALID',
      missingFacts: [...compiler.missingFacts].sort(),
    };
  }

  return {
    status: 'ready',
    effectiveOn,
    ruleId: record.id,
    resultSymbol: symbol,
    resultSort: result.smtSort,
    resultKind: result.sort,
    quoteHashes: compiler.quoteHashes,
    stringCodes: Object.fromEntries(compiler.stringCodes),
    assertionLabels: compiler.assertionLabels,
    factNames: [...compiler.factNames].sort(),
    factSpecs: [...compiler.factNames].sort().map(name => {
      const unitSort = expectedFactSort(compiler.factUnits.get(name));
      const actualSort = compiler.factSorts.get(name);
      const effectiveSort = unitSort || actualSort;
      return {
        name,
        unit: compiler.factUnits.get(name),
        label: compiler.factLabels.get(name),
        symbol: compiler.symbol('fact', name),
        type:
          effectiveSort === 'Bool'
            ? 'boolean'
            : ['Int', 'Number', 'Real'].includes(effectiveSort)
              ? 'integer'
              : 'string',
      };
    }),
    script: [
      '(set-logic ALL)',
      ...compiler.declarations,
      ...compiler.assertions,
    ].join('\n'),
  };
}
