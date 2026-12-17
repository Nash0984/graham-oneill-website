import crypto from 'node:crypto';

export const POLICY_RULE_FAMILIES = [
  'benefit_eligibility',
  'benefit_amount',
  'tax_calculation',
  'cross_enrollment',
  'document_sufficiency',
];

const IDENTIFIER = /^[a-z][a-z0-9_]{0,63}$/;
const UNIT = /^[A-Z][A-Z0-9_]{0,31}$/;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const PACKAGE_KEY = /^[a-z][a-z0-9._-]{0,63}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PACKAGE_BYTES = 500_000;
const MAX_FACTS = 128;
const MAX_OUTPUTS = 64;
const MAX_EXAMPLES = 100;
const MAX_EXPRESSION_NODES = 4_000;
const MAX_EXPRESSION_DEPTH = 32;

export const POLICY_PACKAGE_SCHEMA = [
  `create table if not exists policy_rule_packages (
     id serial primary key,
     package_key text not null,
     version text not null,
     family text not null,
     program_code text not null,
     jurisdiction_code text not null,
     effective_from date not null,
     effective_to date,
     precedence integer not null default 0,
     definition jsonb not null,
     content_digest text not null,
     status text not null default 'draft'
       check (status in ('draft','approved','published','withdrawn')),
     created_by text not null,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     approved_by text,
     approved_at timestamptz,
     published_by text,
     published_at timestamptz,
     withdrawn_by text,
     withdrawn_at timestamptz,
     withdrawal_reason text,
     unique (package_key, version),
     check (effective_to is null or effective_to >= effective_from))`,
  `create index if not exists policy_rule_packages_lookup
     on policy_rule_packages (family, program_code, jurisdiction_code, status, effective_from, effective_to, precedence)`,
  `create table if not exists policy_rule_publication_lock (
     id integer primary key check (id = 1),
     touched_at timestamptz not null default now())`,
  'insert into policy_rule_publication_lock (id) values (1) on conflict (id) do nothing',
  `create table if not exists policy_rule_sources (
     id serial primary key,
     package_id integer not null references policy_rule_packages(id),
     source_url text not null,
     issuer text not null,
     title text not null,
     citation text not null,
     exact_excerpt text not null,
     published_on date,
     effective_from date,
     effective_to date,
     excerpt_digest text not null,
     status text not null default 'pending'
       check (status in ('pending','verified','rejected')),
     verified_by text,
     verified_at timestamptz,
     verification_reason text,
     created_by text not null,
     created_at timestamptz not null default now())`,
  'create index if not exists policy_rule_sources_package on policy_rule_sources (package_id, id)',
  `create table if not exists policy_rule_validations (
     id serial primary key,
     package_id integer not null references policy_rule_packages(id),
     content_digest text not null,
     results jsonb not null,
     all_passed boolean not null,
     solver_version text,
     validated_by text not null,
     validated_at timestamptz not null default now())`,
  'create index if not exists policy_rule_validations_package on policy_rule_validations (package_id, validated_at desc)',
  'alter table vita_returns add column if not exists rule_package_id integer references policy_rule_packages(id)',
  'alter table vita_returns add column if not exists decision_evidence jsonb',
];

export function isPolicyDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map(key => [key, stableValue(value[key])]),
  );
}

export function digestValue(value) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(stableValue(value)))
    .digest('hex');
}

export function sha256Text(value) {
  if (typeof value !== 'string')
    throw new TypeError('Quote text must be a string.');
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function verifyQuoteHash(quote, expectedHash) {
  if (
    typeof quote !== 'string' ||
    typeof expectedHash !== 'string' ||
    !/^[0-9a-f]{64}$/.test(expectedHash)
  ) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(sha256Text(quote), 'hex'),
    Buffer.from(expectedHash, 'hex'),
  );
}

export function policyPackageDigest(definition) {
  return digestValue(definition);
}

function exactKeys(value, keys) {
  return (
    isPlainObject(value) &&
    Object.keys(value).every(key => keys.includes(key)) &&
    keys.every(key => Object.hasOwn(value, key))
  );
}

function scalarType(type, unit) {
  if (type === 'boolean') return unit === 'BOOLEAN';
  if (type === 'enum') return unit === 'ENUM';
  return type === 'integer' && typeof unit === 'string' && UNIT.test(unit);
}

function validEnumValues(values) {
  return (
    Array.isArray(values) &&
    values.length > 0 &&
    values.length <= 128 &&
    values.every(
      value =>
        typeof value === 'string' && value.length > 0 && value.length <= 128,
    ) &&
    new Set(values).size === values.length
  );
}

function specFor(item) {
  return {
    type: item.type,
    unit: item.unit,
    ...(item.type === 'enum' ? {values: item.values} : {}),
  };
}

function inferExpressionType(
  expression,
  factMap,
  errors,
  path,
  state,
  depth = 0,
) {
  state.nodes += 1;
  if (state.nodes > MAX_EXPRESSION_NODES) {
    errors.push(`${path} contains too many expression nodes.`);
    return null;
  }
  if (depth > MAX_EXPRESSION_DEPTH) {
    errors.push(`${path} exceeds the maximum expression depth.`);
    return null;
  }
  if (!isPlainObject(expression) || typeof expression.op !== 'string') {
    errors.push(`${path} must be an expression object with an op.`);
    return null;
  }

  const child = (value, key) =>
    inferExpressionType(
      value,
      factMap,
      errors,
      `${path}.${key}`,
      state,
      depth + 1,
    );
  const sameType = (left, right, where) => {
    if (
      !left ||
      !right ||
      left.type !== right.type ||
      left.unit !== right.unit ||
      (left.type === 'enum' &&
        JSON.stringify(left.values) !== JSON.stringify(right.values))
    ) {
      errors.push(`${where} operands must have the same type and unit.`);
      return false;
    }
    return true;
  };

  switch (expression.op) {
    case 'fact': {
      if (
        !exactKeys(expression, ['op', 'name']) ||
        typeof expression.name !== 'string' ||
        !factMap.has(expression.name)
      ) {
        errors.push(`${path} refers to an undeclared fact.`);
        return null;
      }
      return factMap.get(expression.name);
    }
    case 'const': {
      const expectedKeys =
        expression.type === 'enum'
          ? ['op', 'type', 'unit', 'values', 'value']
          : ['op', 'type', 'unit', 'value'];
      if (
        !exactKeys(expression, expectedKeys) ||
        !scalarType(expression.type, expression.unit)
      ) {
        errors.push(`${path} has an invalid constant type or unit.`);
        return null;
      }
      const validValue =
        expression.type === 'boolean'
          ? typeof expression.value === 'boolean'
          : expression.type === 'enum'
            ? validEnumValues(expression.values) &&
              expression.values.includes(expression.value)
            : Number.isSafeInteger(expression.value);
      if (!validValue) {
        errors.push(`${path}.value must match its declared type.`);
        return null;
      }
      return {
        type: expression.type,
        unit: expression.unit,
        ...(expression.type === 'enum' ? {values: expression.values} : {}),
      };
    }
    case 'not': {
      if (!exactKeys(expression, ['op', 'value'])) {
        errors.push(`${path} has invalid fields for not.`);
        return null;
      }
      const value = child(expression.value, 'value');
      if (value?.type !== 'boolean')
        errors.push(`${path}.value must be boolean.`);
      return value?.type === 'boolean'
        ? {type: 'boolean', unit: 'BOOLEAN'}
        : null;
    }
    case 'and':
    case 'or': {
      if (
        !exactKeys(expression, ['op', 'values']) ||
        !Array.isArray(expression.values) ||
        expression.values.length < 2 ||
        expression.values.length > 32
      ) {
        errors.push(`${path}.values must contain 2 to 32 expressions.`);
        return null;
      }
      const values = expression.values.map((value, index) =>
        child(value, `values[${index}]`),
      );
      if (values.some(value => value?.type !== 'boolean'))
        errors.push(`${path}.values must all be boolean.`);
      return values.every(value => value?.type === 'boolean')
        ? {type: 'boolean', unit: 'BOOLEAN'}
        : null;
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
      if (!exactKeys(expression, ['op', 'left', 'right'])) {
        errors.push(`${path} has invalid fields for ${expression.op}.`);
        return null;
      }
      const left = child(expression.left, 'left');
      const right = child(expression.right, 'right');
      if (!sameType(left, right, path)) return null;
      if (['eq', 'ne', 'lt', 'lte', 'gt', 'gte'].includes(expression.op)) {
        if (
          ['lt', 'lte', 'gt', 'gte'].includes(expression.op) &&
          left.type !== 'integer'
        ) {
          errors.push(`${path} ordered comparisons require integer operands.`);
          return null;
        }
        return {type: 'boolean', unit: 'BOOLEAN'};
      }
      if (left.type !== 'integer') {
        errors.push(`${path} arithmetic requires integer operands.`);
        return null;
      }
      return left;
    }
    case 'scale': {
      if (
        !exactKeys(expression, ['op', 'value', 'numerator', 'denominator']) ||
        !Number.isSafeInteger(expression.numerator) ||
        !Number.isSafeInteger(expression.denominator) ||
        expression.denominator <= 0
      ) {
        errors.push(
          `${path} requires integer numerator and positive denominator values.`,
        );
        return null;
      }
      const value = child(expression.value, 'value');
      if (value?.type !== 'integer') {
        errors.push(`${path}.value must be an integer expression.`);
        return null;
      }
      return value;
    }
    case 'floor_div': {
      if (
        !exactKeys(expression, ['op', 'value', 'divisor']) ||
        !Number.isSafeInteger(expression.divisor) ||
        expression.divisor <= 0
      ) {
        errors.push(`${path} requires a positive integer divisor.`);
        return null;
      }
      const value = child(expression.value, 'value');
      if (value?.type !== 'integer') {
        errors.push(`${path}.value must be an integer expression.`);
        return null;
      }
      return value;
    }
    case 'if': {
      if (!exactKeys(expression, ['op', 'condition', 'then', 'else'])) {
        errors.push(`${path} has invalid fields for if.`);
        return null;
      }
      const condition = child(expression.condition, 'condition');
      const whenTrue = child(expression.then, 'then');
      const whenFalse = child(expression.else, 'else');
      if (condition?.type !== 'boolean')
        errors.push(`${path}.condition must be boolean.`);
      return sameType(whenTrue, whenFalse, path) ? whenTrue : null;
    }
    default:
      errors.push(`${path}.op is not supported.`);
      return null;
  }
}

function validateFactsObject(values, definitions, label, errors) {
  if (!isPlainObject(values)) {
    errors.push(`${label} must be an object.`);
    return;
  }
  const expectedNames = new Set(definitions.map(fact => fact.name));
  for (const key of Object.keys(values)) {
    if (!expectedNames.has(key))
      errors.push(`${label} contains undeclared field "${key}".`);
  }
  for (const fact of definitions) {
    const value = values[fact.name];
    if (!Object.hasOwn(values, fact.name)) {
      errors.push(
        `${label}.${fact.name} is required; missing facts must not be defaulted.`,
      );
    } else if (
      fact.type === 'boolean'
        ? typeof value !== 'boolean'
        : fact.type === 'enum'
          ? !Array.isArray(fact.values) || !fact.values.includes(value)
          : !Number.isSafeInteger(value)
    ) {
      errors.push(`${label}.${fact.name} must be ${fact.type}.`);
    }
  }
}

export function validatePolicyPackageDefinition(definition) {
  const errors = [];
  if (!isPlainObject(definition))
    return ['Package definition must be an object.'];
  const required = [
    'name',
    'packageKey',
    'family',
    'programCode',
    'jurisdictionCode',
    'version',
    'effectiveFrom',
    'effectiveTo',
    'precedence',
    'facts',
    'outputs',
    'expressions',
    'examples',
  ];
  for (const key of Object.keys(definition)) {
    if (!required.includes(key))
      errors.push(`Package definition has unsupported field "${key}".`);
  }
  for (const key of required) {
    if (!Object.hasOwn(definition, key))
      errors.push(`Package definition is missing "${key}".`);
  }
  if (
    typeof definition.name !== 'string' ||
    !definition.name.trim() ||
    definition.name.length > 160
  )
    errors.push('name must be 1 to 160 characters.');
  if (
    typeof definition.packageKey !== 'string' ||
    !PACKAGE_KEY.test(definition.packageKey)
  )
    errors.push('packageKey must be a short lowercase identifier.');
  if (!POLICY_RULE_FAMILIES.includes(definition.family))
    errors.push(`family must be one of ${POLICY_RULE_FAMILIES.join(', ')}.`);
  if (
    typeof definition.programCode !== 'string' ||
    !/^[A-Z][A-Z0-9_]{0,31}$/.test(definition.programCode)
  )
    errors.push(
      'programCode must use uppercase letters, numbers, and underscores.',
    );
  if (
    typeof definition.jurisdictionCode !== 'string' ||
    !/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(definition.jurisdictionCode)
  )
    errors.push(
      'jurisdictionCode must be an explicit uppercase jurisdiction code.',
    );
  if (
    typeof definition.version !== 'string' ||
    !VERSION.test(definition.version)
  )
    errors.push('version must be a short version identifier.');
  if (!isPolicyDate(definition.effectiveFrom))
    errors.push('effectiveFrom must be a real date in YYYY-MM-DD form.');
  if (definition.effectiveTo !== null && !isPolicyDate(definition.effectiveTo))
    errors.push('effectiveTo must be null or a real date in YYYY-MM-DD form.');
  if (
    isPolicyDate(definition.effectiveFrom) &&
    isPolicyDate(definition.effectiveTo) &&
    definition.effectiveTo < definition.effectiveFrom
  )
    errors.push('effectiveTo cannot precede effectiveFrom.');
  if (
    !Number.isSafeInteger(definition.precedence) ||
    definition.precedence < 0 ||
    definition.precedence > 10_000
  )
    errors.push('precedence must be a whole number from 0 to 10000.');

  if (
    !Array.isArray(definition.facts) ||
    definition.facts.length < 1 ||
    definition.facts.length > MAX_FACTS
  ) {
    errors.push(`facts must contain 1 to ${MAX_FACTS} entries.`);
  } else {
    const names = new Set();
    for (const [index, fact] of definition.facts.entries()) {
      const factKeys =
        fact?.type === 'enum'
          ? ['name', 'type', 'unit', 'values', 'description']
          : ['name', 'type', 'unit', 'description'];
      if (!exactKeys(fact, factKeys)) {
        errors.push(
          `facts[${index}] has fields that do not match its declared type.`,
        );
        continue;
      }
      if (typeof fact.name !== 'string' || !IDENTIFIER.test(fact.name))
        errors.push(`facts[${index}].name is invalid.`);
      else if (names.has(fact.name))
        errors.push(`facts contains duplicate name "${fact.name}".`);
      else names.add(fact.name);
      if (!scalarType(fact.type, fact.unit))
        errors.push(`facts[${index}] has an invalid type or unit.`);
      if (fact.type === 'enum' && !validEnumValues(fact.values))
        errors.push(
          `facts[${index}].values must contain unique string values.`,
        );
      if (
        typeof fact.description !== 'string' ||
        !fact.description.trim() ||
        fact.description.length > 240
      )
        errors.push(`facts[${index}].description must be 1 to 240 characters.`);
    }
  }

  if (
    !Array.isArray(definition.outputs) ||
    definition.outputs.length < 1 ||
    definition.outputs.length > MAX_OUTPUTS
  ) {
    errors.push(`outputs must contain 1 to ${MAX_OUTPUTS} entries.`);
  } else {
    const names = new Set();
    for (const [index, output] of definition.outputs.entries()) {
      const outputKeys =
        output?.type === 'enum'
          ? ['name', 'type', 'unit', 'values', 'description']
          : ['name', 'type', 'unit', 'description'];
      if (!exactKeys(output, outputKeys)) {
        errors.push(
          `outputs[${index}] has fields that do not match its declared type.`,
        );
        continue;
      }
      if (typeof output.name !== 'string' || !IDENTIFIER.test(output.name))
        errors.push(`outputs[${index}].name is invalid.`);
      else if (names.has(output.name))
        errors.push(`outputs contains duplicate name "${output.name}".`);
      else names.add(output.name);
      if (!scalarType(output.type, output.unit))
        errors.push(`outputs[${index}] has an invalid type or unit.`);
      if (output.type === 'enum' && !validEnumValues(output.values))
        errors.push(
          `outputs[${index}].values must contain unique string values.`,
        );
      if (
        typeof output.description !== 'string' ||
        !output.description.trim() ||
        output.description.length > 240
      )
        errors.push(
          `outputs[${index}].description must be 1 to 240 characters.`,
        );
    }
  }

  const factMap = new Map(
    (Array.isArray(definition.facts) ? definition.facts : [])
      .filter(fact => fact && typeof fact.name === 'string')
      .map(fact => [fact.name, specFor(fact)]),
  );
  const outputList = Array.isArray(definition.outputs)
    ? definition.outputs
    : [];
  const outputNames = new Set(
    outputList
      .filter(output => output && typeof output.name === 'string')
      .map(output => output.name),
  );
  for (const name of outputNames)
    if (factMap.has(name))
      errors.push(`Output "${name}" cannot reuse a fact name.`);
  if (!isPlainObject(definition.expressions))
    errors.push('expressions must map every output to one expression.');
  else {
    for (const name of Object.keys(definition.expressions)) {
      if (!outputNames.has(name))
        errors.push(`expressions contains undeclared output "${name}".`);
    }
    for (const output of outputList) {
      if (!output || typeof output.name !== 'string') continue;
      if (!Object.hasOwn(definition.expressions, output.name)) {
        errors.push(`expressions is missing output "${output.name}".`);
        continue;
      }
      const type = inferExpressionType(
        definition.expressions[output.name],
        factMap,
        errors,
        `expressions.${output.name}`,
        {nodes: 0},
      );
      if (
        type &&
        (type.type !== output.type ||
          type.unit !== output.unit ||
          (output.type === 'enum' &&
            JSON.stringify(type.values) !== JSON.stringify(output.values)))
      ) {
        errors.push(
          `expressions.${output.name} does not match its declared output type, unit, or enum values.`,
        );
      }
    }
  }

  if (
    !Array.isArray(definition.examples) ||
    definition.examples.length < 1 ||
    definition.examples.length > MAX_EXAMPLES
  ) {
    errors.push(`examples must contain 1 to ${MAX_EXAMPLES} boundary cases.`);
  } else {
    for (const [index, example] of definition.examples.entries()) {
      if (!exactKeys(example, ['name', 'facts', 'expectedOutputs'])) {
        errors.push(
          `examples[${index}] must have only name, facts, and expectedOutputs.`,
        );
        continue;
      }
      if (
        typeof example.name !== 'string' ||
        !example.name.trim() ||
        example.name.length > 160
      )
        errors.push(`examples[${index}].name must be 1 to 160 characters.`);
      validateFactsObject(
        example.facts,
        Array.isArray(definition.facts) ? definition.facts : [],
        `examples[${index}].facts`,
        errors,
      );
      if (!isPlainObject(example.expectedOutputs)) {
        errors.push(`examples[${index}].expectedOutputs must be an object.`);
      } else {
        for (const key of Object.keys(example.expectedOutputs)) {
          if (!outputNames.has(key))
            errors.push(
              `examples[${index}].expectedOutputs has undeclared output "${key}".`,
            );
        }
        for (const output of outputList) {
          if (!output || typeof output.name !== 'string') continue;
          const value = example.expectedOutputs[output.name];
          if (!Object.hasOwn(example.expectedOutputs, output.name))
            errors.push(
              `examples[${index}].expectedOutputs is missing "${output.name}".`,
            );
          else if (
            output.type === 'boolean'
              ? typeof value !== 'boolean'
              : output.type === 'enum'
                ? !Array.isArray(output.values) ||
                  !output.values.includes(value)
                : !Number.isSafeInteger(value)
          ) {
            errors.push(
              `examples[${index}].expectedOutputs.${output.name} must be ${output.type}.`,
            );
          }
        }
      }
    }
  }

  try {
    if (
      Buffer.byteLength(JSON.stringify(definition), 'utf8') > MAX_PACKAGE_BYTES
    )
      errors.push('Package definition exceeds the supported size.');
  } catch {
    errors.push('Package definition cannot be serialized.');
  }
  return [...new Set(errors)];
}

export function validatePolicySourceInput(body) {
  const errors = [];
  if (!isPlainObject(body)) return ['Send a source object.'];
  const keys = [
    'sourceUrl',
    'issuer',
    'title',
    'citation',
    'exactExcerpt',
    'publishedOn',
    'effectiveFrom',
    'effectiveTo',
  ];
  for (const key of Object.keys(body))
    if (!keys.includes(key))
      errors.push(`Source has unsupported field "${key}".`);
  for (const key of [
    'sourceUrl',
    'issuer',
    'title',
    'citation',
    'exactExcerpt',
  ]) {
    if (typeof body[key] !== 'string' || !body[key].trim())
      errors.push(`${key} is required.`);
  }
  if (typeof body.sourceUrl === 'string') {
    try {
      const url = new URL(body.sourceUrl);
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.href.length > 2048
      )
        errors.push(
          'sourceUrl must be a public HTTPS URL without embedded credentials.',
        );
    } catch {
      errors.push('sourceUrl must be a valid HTTPS URL.');
    }
  }
  if (typeof body.issuer === 'string' && body.issuer.length > 160)
    errors.push('issuer must be 160 characters or fewer.');
  if (typeof body.title === 'string' && body.title.length > 240)
    errors.push('title must be 240 characters or fewer.');
  if (typeof body.citation === 'string' && body.citation.length > 500)
    errors.push('citation must be 500 characters or fewer.');
  if (
    typeof body.exactExcerpt === 'string' &&
    (!body.exactExcerpt.trim() || body.exactExcerpt.length > 10_000)
  )
    errors.push('exactExcerpt must be 1 to 10000 characters.');
  for (const key of ['publishedOn', 'effectiveFrom', 'effectiveTo']) {
    if (
      body[key] !== undefined &&
      body[key] !== null &&
      !isPolicyDate(body[key])
    )
      errors.push(`${key} must be null or a real date in YYYY-MM-DD form.`);
  }
  if (
    isPolicyDate(body.effectiveFrom) &&
    isPolicyDate(body.effectiveTo) &&
    body.effectiveTo < body.effectiveFrom
  )
    errors.push('Source effectiveTo cannot precede effectiveFrom.');
  return errors;
}

export function validateRuleFacts(definition, facts) {
  const errors = [];
  validateFactsObject(facts, definition.facts, 'facts', errors);
  return errors;
}

export function policyExampleOutputMap(outputs, model) {
  return Object.fromEntries(
    outputs.map(output => {
      const value = model?.[output.name];
      if (output.type === 'boolean') return [output.name, value === 1];
      if (output.type === 'enum')
        return [output.name, output.values[value] ?? null];
      return [output.name, value];
    }),
  );
}
