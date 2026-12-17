const IDENTIFIER = /^[a-z][a-z0-9_]{0,63}$/;

function integerTerm(value) {
  if (!Number.isSafeInteger(value))
    throw new Error('Rule constants must be safe integers.');
  return value < 0 ? `(- ${Math.abs(value)})` : String(value);
}

function requireIdentifier(value) {
  if (typeof value !== 'string' || !IDENTIFIER.test(value)) {
    throw new Error(
      'Rule identifiers must use the supported lowercase format.',
    );
  }
  return value;
}

function compileExpression(expression, factSpecs) {
  if (
    !expression ||
    typeof expression !== 'object' ||
    Array.isArray(expression)
  ) {
    throw new Error('Rule expression is malformed.');
  }
  const compilePair = () => [
    compileExpression(expression.left, factSpecs),
    compileExpression(expression.right, factSpecs),
  ];
  const requireSort = (term, sort) => {
    if (term.sort !== sort)
      throw new Error(`Rule operation requires ${sort} operands.`);
  };

  switch (expression.op) {
    case 'fact': {
      const name = requireIdentifier(expression.name);
      const fact = factSpecs.get(name);
      if (!fact)
        throw new Error('Rule expression references an undeclared fact.');
      return fact.type === 'boolean'
        ? {sort: 'Bool', term: `(= fact_${name} 1)`}
        : {sort: 'Int', term: `fact_${name}`};
    }
    case 'const': {
      if (
        expression.type === 'boolean' &&
        typeof expression.value === 'boolean'
      ) {
        return {sort: 'Bool', term: expression.value ? 'true' : 'false'};
      }
      if (expression.type === 'enum' && Array.isArray(expression.values)) {
        const value = expression.values.indexOf(expression.value);
        if (value < 0)
          throw new Error(
            'Rule enum constant is not in its declared value set.',
          );
        return {sort: 'Int', term: String(value)};
      }
      if (expression.type === 'integer')
        return {sort: 'Int', term: integerTerm(expression.value)};
      throw new Error('Rule constant has an unsupported type or value.');
    }
    case 'not': {
      const value = compileExpression(expression.value, factSpecs);
      requireSort(value, 'Bool');
      return {sort: 'Bool', term: `(not ${value.term})`};
    }
    case 'and':
    case 'or': {
      if (
        !Array.isArray(expression.values) ||
        expression.values.length < 2 ||
        expression.values.length > 32
      ) {
        throw new Error(
          'Rule conjunctions and disjunctions require 2 to 32 operands.',
        );
      }
      const values = expression.values.map(value =>
        compileExpression(value, factSpecs),
      );
      for (const value of values) requireSort(value, 'Bool');
      return {
        sort: 'Bool',
        term: `(${expression.op} ${values.map(value => value.term).join(' ')})`,
      };
    }
    case 'add':
    case 'sub':
    case 'min':
    case 'max':
    case 'eq':
    case 'ne':
    case 'lt':
    case 'lte':
    case 'gt':
    case 'gte': {
      const [left, right] = compilePair();
      if (left.sort !== right.sort)
        throw new Error('Rule comparison operands must have the same type.');
      const comparison = {
        eq: '=',
        ne: 'distinct',
        lt: '<',
        lte: '<=',
        gt: '>',
        gte: '>=',
      }[expression.op];
      if (comparison) {
        if (['<', '<=', '>', '>='].includes(comparison)) {
          requireSort(left, 'Int');
        }
        return {
          sort: 'Bool',
          term: `(${comparison} ${left.term} ${right.term})`,
        };
      }
      requireSort(left, 'Int');
      if (expression.op === 'add')
        return {sort: 'Int', term: `(+ ${left.term} ${right.term})`};
      if (expression.op === 'sub')
        return {sort: 'Int', term: `(- ${left.term} ${right.term})`};
      const condition = expression.op === 'min' ? '<=' : '>=';
      return {
        sort: 'Int',
        term: `(ite (${condition} ${left.term} ${right.term}) ${left.term} ${right.term})`,
      };
    }
    case 'scale': {
      if (
        !Number.isSafeInteger(expression.numerator) ||
        !Number.isSafeInteger(expression.denominator) ||
        expression.denominator <= 0
      ) {
        throw new Error(
          'Rule scaling requires an integer numerator and positive denominator.',
        );
      }
      const value = compileExpression(expression.value, factSpecs);
      requireSort(value, 'Int');
      return {
        sort: 'Int',
        term: `(div (* ${value.term} ${integerTerm(expression.numerator)}) ${expression.denominator})`,
      };
    }
    case 'floor_div': {
      if (
        !Number.isSafeInteger(expression.divisor) ||
        expression.divisor <= 0
      ) {
        throw new Error('Rule division requires a positive integer divisor.');
      }
      const value = compileExpression(expression.value, factSpecs);
      requireSort(value, 'Int');
      return {sort: 'Int', term: `(div ${value.term} ${expression.divisor})`};
    }
    case 'if': {
      const condition = compileExpression(expression.condition, factSpecs);
      const whenTrue = compileExpression(expression.then, factSpecs);
      const whenFalse = compileExpression(expression.else, factSpecs);
      requireSort(condition, 'Bool');
      if (whenTrue.sort !== whenFalse.sort) {
        throw new Error('Rule conditional branches must have the same type.');
      }
      return {
        sort: whenTrue.sort,
        term: `(ite ${condition.term} ${whenTrue.term} ${whenFalse.term})`,
      };
    }
    default:
      throw new Error('Rule expression uses an unsupported operation.');
  }
}

function collectFactNames(expression, names = new Set()) {
  if (!expression || typeof expression !== 'object') return names;
  if (Array.isArray(expression)) {
    for (const value of expression) collectFactNames(value, names);
    return names;
  }
  if (expression.op === 'fact' && typeof expression.name === 'string')
    names.add(expression.name);
  for (const value of Object.values(expression)) collectFactNames(value, names);
  return names;
}

export function compilePolicyPackageToSmtLib(definition, facts) {
  if (
    !definition ||
    !Array.isArray(definition.facts) ||
    !Array.isArray(definition.outputs) ||
    !definition.expressions ||
    !facts ||
    typeof facts !== 'object' ||
    Array.isArray(facts)
  ) {
    throw new Error('The compiled rule package is malformed.');
  }

  const factSpecs = new Map();
  const declarations = [];
  const assertions = [];
  const assertionLabels = [];

  for (const fact of definition.facts) {
    const name = requireIdentifier(fact?.name);
    if (factSpecs.has(name))
      throw new Error('The compiled rule package has duplicate fact names.');
    const value = facts[name];
    let encodedValue;
    if (fact.type === 'boolean' && typeof value === 'boolean') {
      encodedValue = value ? 1 : 0;
    } else if (fact.type === 'enum' && Array.isArray(fact.values)) {
      encodedValue = fact.values.indexOf(value);
      if (encodedValue < 0)
        throw new Error('The compiled rule package has an invalid enum fact.');
    } else if (fact.type === 'integer' && Number.isSafeInteger(value)) {
      encodedValue = value;
    } else {
      throw new Error(
        'The compiled rule package has an invalid or missing fact.',
      );
    }
    factSpecs.set(name, fact);
    declarations.push(`(declare-const fact_${name} Int)`);
    assertions.push(`(assert (= fact_${name} ${integerTerm(encodedValue)}))`);
    assertionLabels.push(`fact_${name}`);
  }
  if (Object.keys(facts).some(name => !factSpecs.has(name))) {
    throw new Error('The compiled rule package has undeclared facts.');
  }

  const outputs = [];
  const outputNames = new Set();
  for (const output of definition.outputs) {
    const name = requireIdentifier(output?.name);
    if (outputNames.has(name))
      throw new Error('The compiled rule package has duplicate output names.');
    outputNames.add(name);
    const expression = definition.expressions[name];
    const compiled = compileExpression(expression, factSpecs);
    if (output.type === 'boolean') {
      if (compiled.sort !== 'Bool')
        throw new Error('Boolean rule outputs require boolean expressions.');
      compiled.term = `(ite ${compiled.term} 1 0)`;
    } else if (compiled.sort !== 'Int') {
      throw new Error(
        'Integer and enum rule outputs require integer expressions.',
      );
    }
    declarations.push(`(declare-const out_${name} Int)`);
    assertions.push(`(assert (= out_${name} ${compiled.term}))`);
    assertionLabels.push(`rule_${name}`);
    outputs.push({
      name,
      type: output.type,
      factNames: [...collectFactNames(expression)],
    });
  }

  return {
    script: ['(set-logic QF_LIA)', ...declarations, ...assertions].join('\n'),
    assertionLabels,
    outputs,
  };
}
