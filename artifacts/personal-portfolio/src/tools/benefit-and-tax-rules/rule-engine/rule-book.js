// The rule engine every app uses to run the rules in this repository. Copy this folder with the rules from a
// tagged release; never edit the copy. It evaluates each rule's formal form with whole numbers of cents,
// SMT-LIB Euclidean integer division (`div`), exact integer percentage rounding (`pct`), progressive tax
// brackets (`brackets`), household list aggregations (`sum`, `count`, `any`, `all`, `filter`, `map`),
// calendar-date math (`addDays`, `addMonths`, `daysBetween`, `ageYears`), period conversion (`convertPeriod`),
// multi-period lookbacks (`lookback`), full decision traces (`trace`), sorted `missingFacts`, binary-search
// `flipPoint` cliff analysis, non-mutating reform overrides (`withOverrides`), and governance checks.
// Only active versions decide outcomes unless `includeDrafts` is set.
// Deterministic federal assistance-unit derivation from a single person-level household roster.
// Zero external dependencies so it runs identically in Node, Cloudflare Workers, and browsers.
//
// Legal authorities for baseline federal unit composition:
// - tax_unit: 26 U.S.C. §§ 1, 152 (tax filer, joint spouse, and claimed tax dependents)
// - snap_unit: 7 CFR § 273.1(a)-(b) (spouses, parents + children under 22 mandatory; plus shared meal purchase/prep)
// - medicaid_household: 42 CFR § 435.603(f) (tax-filer MAGI household vs non-filer rule; unborn children +1 per 435.603(b))
// - tanf_unit: 45 CFR § 260 / 42 U.S.C. § 608 (minor children under 18 with custodial parents and spouse)
// - spm_unit: U.S. Census Supplemental Poverty Measure (related family + cohabiting partners & their children)
// - household: all individuals sharing the residence
// - person: each individual member

export const VALID_ENTITIES = Object.freeze([
  'person',
  'tax_unit',
  'snap_unit',
  'medicaid_household',
  'tanf_unit',
  'spm_unit',
  'household',
]);

const VALID_ENTITY_SET = new Set(VALID_ENTITIES);

export class RosterError extends Error {
  constructor(message, { code = 'bad_roster' } = {}) {
    super(message);
    this.name = 'RosterError';
    this.code = code;
  }
}

function numCents(v, fallback = 0) {
  if (v === undefined || v === null) return fallback;
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new RosterError(`member income must be a finite number of cents, not ${JSON.stringify(v)}`);
  }
  return Math.trunc(v);
}

/** Validates and normalizes a person-level household roster. */
export function normalizeRoster(roster) {
  if (!isPlainObject(roster) || !Array.isArray(roster.members) || roster.members.length === 0) {
    throw new RosterError('roster must be an object with a non-empty members array.');
  }
  const seenIds = new Set();
  const members = roster.members.map((raw, idx) => {
    if (!isPlainObject(raw)) throw new RosterError(`roster.members[${idx}] must be an object.`);
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `p${idx + 1}`;
    if (seenIds.has(id)) throw new RosterError(`duplicate roster member id ${JSON.stringify(id)}.`);
    seenIds.add(id);
    if (typeof raw.age !== 'number' || !Number.isFinite(raw.age) || raw.age < 0 || raw.age > 130) {
      throw new RosterError(`roster member ${id} must have a valid numeric age (0-130).`);
    }
    const monthlyEarned = numCents(raw.monthly_earned_income ?? raw.earned_monthly_income, 0);
    const monthlyUnearned = numCents(raw.monthly_unearned_income ?? raw.unearned_monthly_income, 0);
    const monthlyTotal = raw.gross_monthly_income !== undefined ? numCents(raw.gross_monthly_income, 0) : monthlyEarned + monthlyUnearned;
    const annualMagi = raw.annual_magi !== undefined ? numCents(raw.annual_magi, 0) : monthlyTotal * 12;
    const annualIncome = raw.annual_income !== undefined ? numCents(raw.annual_income, 0) : monthlyTotal * 12;
    return {
      id,
      age: Math.trunc(raw.age),
      relationship: typeof raw.relationship === 'string' && raw.relationship.trim() ? raw.relationship.trim().toLowerCase() : (idx === 0 ? 'self' : 'other'),
      monthly_earned_income: monthlyEarned,
      monthly_unearned_income: monthlyUnearned,
      gross_monthly_income: monthlyTotal,
      annual_income: annualIncome,
      annual_magi: annualMagi,
      purchases_and_prepares_meals_together: raw.purchases_and_prepares_meals_together !== false,
      tax_filing_status: typeof raw.tax_filing_status === 'string' ? raw.tax_filing_status.trim().toLowerCase() : null,
      claimed_as_dependent_by: typeof raw.claimed_as_dependent_by === 'string' && raw.claimed_as_dependent_by.trim() ? raw.claimed_as_dependent_by.trim() : null,
      spouse_id: typeof raw.spouse_id === 'string' && raw.spouse_id.trim() ? raw.spouse_id.trim() : null,
      parent_ids: Array.isArray(raw.parent_ids) ? raw.parent_ids.filter((p) => typeof p === 'string' && p.trim()).map((p) => p.trim()) : [],
      is_disabled: raw.is_disabled === true,
      is_pregnant: raw.is_pregnant === true,
      is_student: raw.is_student === true,
      social_security_monthly_benefit: numCents(raw.social_security_monthly_benefit, 0),
      facts: isPlainObject(raw.facts) ? { ...raw.facts } : {},
    };
  });

  const byId = new Map(members.map((m) => [m.id, m]));
  // Auto-link symmetric spouse_id and relationship === 'spouse' / 'child' when unambiguous
  const selfMember = members.find((m) => m.relationship === 'self') ?? members[0];
  for (const m of members) {
    if (m.spouse_id && !byId.has(m.spouse_id)) {
      throw new RosterError(`member ${m.id} references unknown spouse_id ${JSON.stringify(m.spouse_id)}.`);
    }
    if (m.claimed_as_dependent_by && !byId.has(m.claimed_as_dependent_by)) {
      throw new RosterError(`member ${m.id} references unknown claimed_as_dependent_by ${JSON.stringify(m.claimed_as_dependent_by)}.`);
    }
    if (m.spouse_id && byId.has(m.spouse_id)) {
      const sp = byId.get(m.spouse_id);
      if (!sp.spouse_id) sp.spouse_id = m.id;
    } else if (m.relationship === 'spouse' && selfMember && selfMember.id !== m.id) {
      m.spouse_id = selfMember.id;
      if (!selfMember.spouse_id) selfMember.spouse_id = m.id;
    }
    if (m.relationship === 'child' && m.parent_ids.length === 0 && selfMember && selfMember.id !== m.id) {
      m.parent_ids = [selfMember.id];
      if (selfMember.spouse_id && selfMember.spouse_id !== m.id) m.parent_ids.push(selfMember.spouse_id);
    }
  }

  const sharedFacts = isPlainObject(roster.facts) ? { ...roster.facts } : {};
  return { members, byId, selfMember, sharedFacts };
}

function summarizeGroup(entity, unitId, groupMembers, basis, extraFacts = {}) {
  const memberIds = groupMembers.map((m) => m.id);
  const head = groupMembers[0];
  const earned = groupMembers.reduce((s, m) => s + m.monthly_earned_income, 0);
  const unearned = groupMembers.reduce((s, m) => s + m.monthly_unearned_income, 0);
  const grossMonthly = groupMembers.reduce((s, m) => s + m.gross_monthly_income, 0);
  const annualIncome = groupMembers.reduce((s, m) => s + m.annual_income, 0);
  const annualMagi = groupMembers.reduce((s, m) => s + m.annual_magi, 0);
  // The household fact social_security_monthly_benefit is the sum over the unit's members. A tax dependent's benefits are
  // that person's own income, so the filer's tax unit and the Medicaid household leave them out (26 U.S.C. 86 taxes the
  // beneficiary; 42 CFR 435.603(d)(2)(ii) leaves out a dependent not expected to be required to file).
  const countsBenefits = (m) => !((entity === 'tax_unit' || entity === 'medicaid_household') && m.claimed_as_dependent_by);
  const socialSecurity = groupMembers.filter(countsBenefits).reduce((s, m) => s + m.social_security_monthly_benefit, 0);
  const unbornCount = entity === 'medicaid_household' ? groupMembers.filter((m) => m.is_pregnant).length : 0;
  const size = groupMembers.length + unbornCount;
  const hasElderlyOrDisabled = groupMembers.some((m) => m.age >= 60 || m.is_disabled);
  const hasMinorChild = groupMembers.some((m) => m.age < 18);
  const qualifyingChildren = groupMembers.filter((m) => m.id !== head.id && m.id !== head.spouse_id && (m.age < 19 || (m.age < 24 && m.is_student))).length;

  let filingStatus = head.tax_filing_status;
  if (!filingStatus) {
    const hasSpouseInUnit = Boolean(head.spouse_id && memberIds.includes(head.spouse_id));
    if (hasSpouseInUnit) filingStatus = 'married_filing_jointly';
    else if (groupMembers.length > 1) filingStatus = 'head_of_household';
    else filingStatus = 'single';
  }

  const facts = {
    household_size: size,
    gross_monthly_income: grossMonthly,
    earned_monthly_income: earned,
    unearned_monthly_income: unearned,
    annual_household_income: annualIncome,
    gross_annual_income: annualIncome,
    annual_magi: annualMagi,
    modified_adjusted_gross_income: annualMagi,
    adjusted_gross_income: annualIncome,
    has_elderly_or_disabled: hasElderlyOrDisabled,
    has_minor_child: hasMinorChild,
    social_security_monthly_benefit: socialSecurity,
    ...(entity === 'tax_unit' || entity === 'medicaid_household' ? { agi_before_social_security: annualIncome, tax_exempt_interest: 0, filing_status: filingStatus } : {}),
    ...(entity === 'medicaid_household' ? { magi_household_size: size } : {}),
    ...(entity === 'snap_unit' ? { hh: size, earned, unearned, ed: hasElderlyOrDisabled } : {}),
    ...(entity === 'tax_unit' ? {
      tax_unit_size: size,
      filing_status: filingStatus,
      qualifying_children_count: qualifyingChildren,
      earned_income: earned * 12,
      eitc_qualifying_children: qualifyingChildren,
    } : {}),
    ...(entity === 'person' ? {
      age: head.age,
      is_disabled: head.is_disabled,
      is_pregnant: head.is_pregnant,
      is_student: head.is_student,
      relationship: head.relationship,
      ...head.facts,
    } : {}),
    ...extraFacts,
  };

  return {
    id: unitId,
    entity,
    headId: head.id,
    memberIds,
    size,
    basis,
    facts,
  };
}

function connectedComponents(members, edges) {
  const adj = new Map(members.map((m) => [m.id, new Set()]));
  for (const [a, b] of edges) {
    if (adj.has(a) && adj.has(b) && a !== b) {
      adj.get(a).add(b);
      adj.get(b).add(a);
    }
  }
  const byId = new Map(members.map((m) => [m.id, m]));
  const visited = new Set();
  const comps = [];
  for (const m of members) {
    if (visited.has(m.id)) continue;
    const queue = [m.id];
    const group = [];
    visited.add(m.id);
    while (queue.length) {
      const cur = queue.shift();
      group.push(byId.get(cur));
      for (const nxt of adj.get(cur)) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    // Preserve roster order inside each component
    const order = new Map(members.map((x, i) => [x.id, i]));
    group.sort((a, b) => order.get(a.id) - order.get(b.id));
    comps.push(group);
  }
  return comps;
}

/**
 * Derives all 7 legal entity / assistance-unit groupings from one person-level household roster.
 * Returns `{ units, memberUnits, sharedFacts, trace }`.
 */
export function deriveAssistanceUnits(roster) {
  const { members, byId, sharedFacts } = normalizeRoster(roster);
  const trace = [];

  // 1. person
  const personUnits = members.map((m) => summarizeGroup(
    'person',
    `person:${m.id}`,
    [m],
    { citation: 'Individual person record', reason: `Individual record for ${m.id} (age ${m.age}).` },
  ));

  // 2. household (everyone sharing the residence)
  const householdUnits = [summarizeGroup(
    'household',
    'household:1',
    members,
    { citation: 'Shared residence household', reason: `All ${members.length} members sharing the residence.` },
  )];

  // 3. tax_unit (26 U.S.C. §§ 1, 152)
  const taxAssigned = new Set();
  const taxUnits = [];
  for (const m of members) {
    if (taxAssigned.has(m.id)) continue;
    if (m.claimed_as_dependent_by && byId.has(m.claimed_as_dependent_by)) continue;
    const group = [m];
    taxAssigned.add(m.id);
    const jointSpouse = m.spouse_id && !taxAssigned.has(m.spouse_id) && m.tax_filing_status !== 'married_filing_separately'
      ? byId.get(m.spouse_id)
      : null;
    if (jointSpouse && !jointSpouse.claimed_as_dependent_by) {
      group.push(jointSpouse);
      taxAssigned.add(jointSpouse.id);
    }
    const filerIds = new Set(group.map((x) => x.id));
    for (const dep of members) {
      if (!taxAssigned.has(dep.id) && dep.claimed_as_dependent_by && filerIds.has(dep.claimed_as_dependent_by)) {
        group.push(dep);
        taxAssigned.add(dep.id);
      }
    }
    const uid = `tax_unit:${taxUnits.length + 1}`;
    const basis = {
      citation: '26 U.S.C. §§ 1, 152',
      reason: `Tax filer ${m.id}${jointSpouse ? ` + joint spouse ${jointSpouse.id}` : ''} with ${group.length - (jointSpouse ? 2 : 1)} claimed dependent(s).`,
    };
    taxUnits.push(summarizeGroup('tax_unit', uid, group, basis));
    trace.push({ entity: 'tax_unit', unitId: uid, memberIds: group.map((x) => x.id), ...basis });
  }
  for (const m of members) {
    if (!taxAssigned.has(m.id)) {
      const uid = `tax_unit:${taxUnits.length + 1}`;
      const basis = { citation: '26 U.S.C. § 1', reason: `Standalone tax unit for ${m.id}.` };
      taxUnits.push(summarizeGroup('tax_unit', uid, [m], basis));
      trace.push({ entity: 'tax_unit', unitId: uid, memberIds: [m.id], ...basis });
    }
  }

  // 4. snap_unit (7 CFR § 273.1(a)-(b))
  const snapEdges = [];
  for (const m of members) {
    // Mandatory spouse inclusion: 7 CFR § 273.1(b)(1)(i)
    if (m.spouse_id) snapEdges.push([m.id, m.spouse_id]);
    // Mandatory parent + child under 22 inclusion: 7 CFR § 273.1(b)(1)(ii)
    if (m.age < 22) {
      for (const pid of m.parent_ids) snapEdges.push([m.id, pid]);
    }
  }
  // Voluntary shared meal purchase & preparation: 7 CFR § 273.1(a)(3)
  const sharedMealMembers = members.filter((m) => m.purchases_and_prepares_meals_together);
  for (let i = 1; i < sharedMealMembers.length; i += 1) {
    snapEdges.push([sharedMealMembers[0].id, sharedMealMembers[i].id]);
  }
  const snapUnits = connectedComponents(members, snapEdges).map((group, idx) => {
    const uid = `snap_unit:${idx + 1}`;
    const hasUnder22Mandatory = group.some((m) => m.age < 22 && m.parent_ids.some((pid) => group.some((p) => p.id === pid)) && !m.purchases_and_prepares_meals_together);
    const basis = {
      citation: '7 CFR § 273.1(a)-(b)',
      reason: hasUnder22Mandatory
        ? 'Includes members who purchase/prepare meals together plus mandatory under-22 child living with parent (7 CFR § 273.1(b)(1)(ii)).'
        : 'Members who purchase and prepare meals together plus mandatory spouses and children under 22.',
    };
    trace.push({ entity: 'snap_unit', unitId: uid, memberIds: group.map((x) => x.id), ...basis });
    return summarizeGroup('snap_unit', uid, group, basis);
  });

  // 5. medicaid_household (42 CFR § 435.603(f))
  // Tax filers & claimed dependents follow the tax unit (+ spouse living together); non-filers use 435.603(f)(3).
  const medicaidUnits = taxUnits.map((tu, idx) => {
    const uid = `medicaid_household:${idx + 1}`;
    const group = tu.memberIds.map((id) => byId.get(id));
    const head = group[0];
    const isNonFiler = head.tax_filing_status === 'non_filer';
    const unborn = group.filter((m) => m.is_pregnant).length;
    const basis = {
      citation: isNonFiler ? '42 CFR § 435.603(f)(3)' : '42 CFR § 435.603(f)(1)',
      reason: isNonFiler
        ? `Non-filer MAGI household for ${head.id}${unborn ? ` (+${unborn} unborn child per 42 CFR § 435.603(b))` : ''}.`
        : `Tax-filer MAGI household for ${head.id} and claimed tax dependents${unborn ? ` (+${unborn} unborn child per 42 CFR § 435.603(b))` : ''}.`,
    };
    trace.push({ entity: 'medicaid_household', unitId: uid, memberIds: group.map((x) => x.id), ...basis });
    return summarizeGroup('medicaid_household', uid, group, basis);
  });

  // 6. tanf_unit (45 CFR § 260 / 42 U.S.C. § 608 — minor children under 18 + custodial parents + spouse)
  const tanfEdges = [];
  for (const m of members) {
    if (m.age < 18) {
      for (const pid of m.parent_ids) {
        tanfEdges.push([m.id, pid]);
        const parent = byId.get(pid);
        if (parent?.spouse_id) tanfEdges.push([pid, parent.spouse_id]);
      }
    }
  }
  const tanfGroups = connectedComponents(members, tanfEdges).filter((g) => g.some((m) => m.age < 18));
  const tanfUnits = (tanfGroups.length ? tanfGroups : [[members[0]]]).map((group, idx) => {
    const uid = `tanf_unit:${idx + 1}`;
    const hasChild = group.some((m) => m.age < 18);
    const basis = {
      citation: '42 U.S.C. § 608; 45 CFR § 260.31',
      reason: hasChild
        ? 'Minor child(ren) under 18 with custodial parent(s) and spouse in the home.'
        : 'No minor child in household; fallback single-adult unit for non-eligible screening.',
    };
    trace.push({ entity: 'tanf_unit', unitId: uid, memberIds: group.map((x) => x.id), ...basis });
    return summarizeGroup('tanf_unit', uid, group, basis);
  });

  // 7. spm_unit (Census Supplemental Poverty Measure: related family + cohabiting partners, excluding roommates)
  const spmEdges = [];
  const related = members.filter((m) => m.relationship !== 'roommate' && m.relationship !== 'other');
  for (let i = 1; i < related.length; i += 1) {
    spmEdges.push([related[0].id, related[i].id]);
  }
  for (const m of members) {
    if (m.spouse_id) spmEdges.push([m.id, m.spouse_id]);
    for (const pid of m.parent_ids) spmEdges.push([m.id, pid]);
  }
  const spmUnits = connectedComponents(members, spmEdges).map((group, idx) => {
    const uid = `spm_unit:${idx + 1}`;
    const basis = {
      citation: 'U.S. Census Bureau Supplemental Poverty Measure (SPM) Resource Unit',
      reason: 'Related family members and cohabiting partners sharing resources (unrelated roommates form separate SPM units).',
    };
    trace.push({ entity: 'spm_unit', unitId: uid, memberIds: group.map((x) => x.id), ...basis });
    return summarizeGroup('spm_unit', uid, group, basis);
  });

  const units = {
    person: personUnits,
    tax_unit: taxUnits,
    snap_unit: snapUnits,
    medicaid_household: medicaidUnits,
    tanf_unit: tanfUnits,
    spm_unit: spmUnits,
    household: householdUnits,
  };

  const memberUnits = {};
  for (const m of members) {
    memberUnits[m.id] = {};
    for (const ent of VALID_ENTITIES) {
      const found = units[ent].find((u) => u.memberIds.includes(m.id));
      memberUnits[m.id][ent] = found ? found.id : null;
    }
  }

  return { units, memberUnits, sharedFacts, trace };
}

/**
 * Selects the unit for `entity` (by explicit `unitId`, `memberId`, or primary/first unit)
 * and returns `{ unit, facts }` merging shared household facts, derived unit facts, and explicit caller overrides.
 */
/**
 * The roster income totals that include Social Security, by entity. Each feed names the rule that says how much of the
 * household fact social_security_monthly_benefit that program counts, and the roster facts it is added to. SSI is not
 * fed: its rule ssi-social-security-countable-income already applies the $20 exclusion, which the SSI income rules
 * apply again to a total, so a caller reads that rule directly.
 */
export const SOCIAL_SECURITY_INCOME_FEEDS = Object.freeze({
  snap_unit: Object.freeze([{ rule: 'snap-social-security-counted-income', adds: Object.freeze(['gross_monthly_income', 'unearned_monthly_income', 'unearned']) }]),
  tax_unit: Object.freeze([{ rule: 'social-security-taxable-benefits', adds: Object.freeze(['adjusted_gross_income']) }]),
  medicaid_household: Object.freeze([
    { rule: 'social-security-taxable-benefits', adds: Object.freeze(['annual_magi', 'modified_adjusted_gross_income']) },
    { rule: 'medicaid-magi-social-security-addition', adds: Object.freeze(['annual_magi', 'modified_adjusted_gross_income']) },
  ]),
});

/** Every rule id a Social Security feed can run, for callers that load only part of a release. */
export const SOCIAL_SECURITY_FEED_RULE_IDS = Object.freeze([...new Set(Object.values(SOCIAL_SECURITY_INCOME_FEEDS).flat().map((f) => f.rule))]);

/** Adds each feed rule's value to the unit's income totals. Returns the new facts and what each feed added, for the cited result. */
export function applySocialSecurityIncome(book, entity, facts, day) {
  const feeds = SOCIAL_SECURITY_INCOME_FEEDS[entity] ?? [];
  if (!book || !day || feeds.length === 0 || !(facts.social_security_monthly_benefit > 0)) return { facts, feeds: [] };
  const next = { ...facts };
  const applied = [];
  for (const feed of feeds) {
    if (!book.rules.has(feed.rule)) throw new RosterError(`Social Security income rule ${feed.rule} is not loaded, so benefits cannot be counted for ${entity}.`, { code: 'bad_roster' });
    let value;
    try {
      value = book.value(feed.rule, facts, day);
    } catch (error) {
      if (error instanceof RuleError) throw new RosterError(`Social Security income rule ${feed.rule} could not run: ${error.message}`, { code: 'bad_roster' });
      throw error;
    }
    for (const name of feed.adds) next[name] = (next[name] ?? 0) + value;
    applied.push({ rule: feed.rule, status: 'applied', value, adds: [...feed.adds] });
  }
  return { facts: next, feeds: applied };
}

export function factsForEntity(derived, entity, { unitId = null, memberId = null, baseFacts = {}, book = null, day = null } = {}) {
  if (!VALID_ENTITY_SET.has(entity)) {
    throw new RosterError(`unknown entity ${JSON.stringify(entity)}; expected one of ${VALID_ENTITIES.join(', ')}.`);
  }
  const list = derived.units[entity] ?? [];
  if (list.length === 0) {
    throw new RosterError(`no derived ${entity} unit exists in this roster.`);
  }
  let unit = null;
  if (unitId) {
    unit = list.find((u) => u.id === unitId);
    if (!unit) throw new RosterError(`no ${entity} unit with id ${JSON.stringify(unitId)}.`);
  } else if (memberId) {
    unit = list.find((u) => u.memberIds.includes(memberId));
    if (!unit) throw new RosterError(`member ${JSON.stringify(memberId)} is not in any ${entity} unit.`);
  } else {
    unit = list[0];
  }
  const merged = { ...derived.sharedFacts, ...unit.facts, ...baseFacts };
  const { facts, feeds } = applySocialSecurityIncome(book, entity, merged, day);
  return { unit, facts, socialSecurity: feeds };
}

/** Returns normalized person-level facts for a member already selected into an assistance unit. */
export function factsForMember(derived, memberId) {
  if (typeof memberId !== 'string' || !memberId) {
    throw new RosterError('member id must be a non-empty string.');
  }
  const memberUnit = derived.units.person?.find((unit) => unit.memberIds.includes(memberId));
  if (!memberUnit) throw new RosterError(`member ${JSON.stringify(memberId)} is not in this roster.`);
  return { memberId, facts: { ...memberUnit.facts } };
}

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

export function isTypedFact(raw) {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    && Object.hasOwn(raw, 'value')
    && (Object.hasOwn(raw, 'unit') || Object.hasOwn(raw, 'period'));
}

function unwrapFactValue(raw) {
  return isTypedFact(raw) ? raw.value : raw;
}

/** Resolves a fact from `facts` directly by its unified primary name. */
export function resolveFactEntry(facts, factName) {
  if (!facts || typeof facts !== 'object') return { found: false, key: factName, raw: undefined };
  if (Object.hasOwn(facts, factName) && facts[factName] !== undefined) {
    return { found: true, key: factName, raw: facts[factName] };
  }
  return { found: false, key: factName, raw: undefined };
}

export const PERIOD_PER_YEAR = Object.freeze({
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

/** True when `parent` is US and `child` is not, or `parent` is the State that `child` sits in (a code "XX" or "XX-..."). Same rule as rule-checks/check-quotes-and-solver.py. */
function jurisdictionIsAbove(parent, child) {
  if (typeof parent !== 'string' || typeof child !== 'string' || parent === child) return false;
  return parent === 'US' || (parent.length === 2 && child.startsWith(`${parent}-`));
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
  if (mode !== 'half-up' && mode !== 'floor' && mode !== 'ceil') {
    throw new RuleError(`unknown rounding mode ${JSON.stringify(mode)}`);
  }
  const bn = BigInt(n);
  const bd = BigInt(d);
  if (bd === 0n) throw new RuleError('div divisor must not be zero');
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
  return out === 0 ? 0 : out;
}

function euclideanDiv(n, d) {
  const bn = BigInt(n);
  const bd = BigInt(d);
  if (bd === 0n) throw new RuleError('div divisor must not be zero');
  const absD = bd < 0n ? -bd : bd;
  let q = bn / absD;
  if (bn % absD < 0n) q -= 1n;
  const out = Number(bd < 0n ? -q : q);
  if (!Number.isSafeInteger(out)) throw new RuleError('integer result exceeds safe integer range');
  return out === 0 ? 0 : out;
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

const VALID_HIT_POLICIES = new Set(['FIRST', 'UNIQUE', 'COLLECT']);
const VALID_COLLECT_AGGREGATIONS = new Set(['sum', 'min', 'max', 'count', 'list']);
export const DEFAULT_GEO_LEVELS = Object.freeze(['zip', 'municipality', 'county_fips', 'metro_area', 'rating_area', 'state', 'US']);
const GEO_LEVEL_FACTS = Object.freeze({
  zip: 'zip_code',
  municipality: 'municipality',
  county_fips: 'county_fips',
  metro_area: 'metro_area',
  rating_area: 'rating_area',
  state: 'state',
});
const GEO_NAMESPACE_KEYS = new Set(['zip', 'municipality', 'county_fips', 'metro_area', 'rating_area', 'state']);
const GEO_EQUIVALENTS = Object.freeze({
  municipality: Object.freeze({
    PHL: ['4260000'],
    '4260000': ['PHL'],
    CHI: ['1714000'],
    '1714000': ['CHI'],
    NYC: ['3651000'],
    '3651000': ['NYC'],
  }),
  county_fips: Object.freeze({
    COOK: ['17031'],
    '17031': ['COOK'],
    PHL: ['42101'],
    '42101': ['PHL'],
  }),
});

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function geoCandidates(level, raw) {
  if (raw === null || raw === undefined || typeof raw === 'boolean' || typeof raw === 'object') {
    throw new RuleError(`geoLookup ${level} key must be a string or number, not ${JSON.stringify(raw)}`);
  }
  const s = String(raw).trim();
  if (!s) return [];
  const upper = s.toUpperCase();
  const out = [s];
  if (upper !== s) out.push(upper);
  const eq = GEO_EQUIVALENTS[level];
  if (eq && Object.hasOwn(eq, upper)) {
    for (const alt of eq[upper]) {
      if (!out.includes(alt)) out.push(alt);
    }
  }
  return out;
}

function isLevelNamespacedGeoTable(table) {
  for (const k of Object.keys(table)) {
    if (GEO_NAMESPACE_KEYS.has(k) && isPlainObject(table[k])) return true;
  }
  return false;
}

function findInBucket(bucket, candidates) {
  if (!isPlainObject(bucket)) return null;
  for (const cand of candidates) {
    if (Object.hasOwn(bucket, cand)) return { key: cand, value: bucket[cand] };
  }
  return null;
}

function applyUpratingValue(value, { baseIndex, targetIndex, roundingStep = 1, roundingMode = 'half-up' }) {
  const b = number(baseIndex, 'uprating base index');
  const t = number(targetIndex, 'uprating target index');
  if (b <= 0 || t <= 0) throw new RuleError('uprating index values must be positive numbers', { code: 'invalid_uprating' });
  const step = whole(roundingStep, 'uprating rounding_step');
  if (step < 1) throw new RuleError('uprating rounding_step must be a positive whole number', { code: 'invalid_uprating' });
  const baseScaled = Math.round(b * 10_000);
  const targetScaled = Math.round(t * 10_000);
  if (Math.abs(baseScaled / 10_000 - b) > 1e-9 || Math.abs(targetScaled / 10_000 - t) > 1e-9) {
    throw new RuleError('uprating index values may have at most 4 decimal places', { code: 'invalid_uprating' });
  }
  const scaleNum = (raw) => {
    const amt = whole(raw, 'uprated parameter value');
    return divRound(BigInt(amt) * BigInt(targetScaled), BigInt(baseScaled) * BigInt(step), roundingMode) * step;
  };
  const scaleDeep = (node) => {
    if (isNumber(node)) return scaleNum(node);
    if (isPlainObject(node)) {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = isNumber(v) || isPlainObject(v) ? scaleDeep(v) : v;
      }
      return out;
    }
    throw new RuleError('uprating is only supported for numeric or numeric-map parameter values', { code: 'invalid_uprating' });
  };
  return scaleDeep(value);
}

function aggregateCollectedValues(values, aggregation, ruleId) {
  const agg = aggregation ?? 'list';
  if (!VALID_COLLECT_AGGREGATIONS.has(agg)) {
    throw new RuleError(`unknown COLLECT aggregation ${JSON.stringify(agg)}`, { code: 'invalid_hit_policy', ruleId });
  }
  if (agg === 'list') return values;
  if (agg === 'count') return values.length;
  const nums = values.map((v) => number(v, `COLLECT ${agg} value`));
  if (agg === 'sum') return nums.reduce((acc, x) => acc + x, 0);
  if (agg === 'min') return Math.min(...nums);
  return Math.max(...nums);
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

  /** The version of a rule in force on a day (YYYY-MM-DD): official active version first (or draft when includeDrafts is set), falling back to opt-in parameter uprating only when no official version covers the day. Fails closed if multiple active versions overlap. */
  versionOn(id, day) {
    assertIsoDate(day, 'day');
    const versions = this.rule(id).versions;
    const covering = versions.filter((v) => v.effective.from <= day && day <= (v.effective.to ?? '9999-12-31'));
    const activeCovering = covering.filter((v) => v.status === 'active');
    if (activeCovering.length > 1) {
      throw new RuleError(`${id} has ${activeCovering.length} overlapping active versions on ${day}`, { code: 'ambiguous_version', ruleId: id });
    }
    const found = activeCovering[0] ?? (this.includeDrafts ? covering.find((v) => v.status === 'draft') : undefined);
    if (found) return found;

    // Opt-in parameter uprating: only when no official version covers `day`, pick the latest prior version declaring `uprating`.
    const prior = versions
      .filter((v) => 'value' in v && v.uprating && v.effective.to && v.effective.to < day
        && (v.status === 'active' || (this.includeDrafts && v.status === 'draft')))
      .sort((a, b) => (a.effective.from < b.effective.from ? 1 : a.effective.from > b.effective.from ? -1 : 0));
    const priorActive = prior.find((v) => v.status === 'active');
    const baseVersion = priorActive ?? (this.includeDrafts ? prior[0] : undefined);
    if (baseVersion) return { ...baseVersion, uprated: true };

    throw new RuleError(`${id} has no version in force on ${day}`, { code: 'no_version_in_force', ruleId: id });
  }

  /** Evaluates a rule from a person-level household roster, scoping facts to the rule's declared `entity`. */
  evaluateRoster(id, roster, day, { facts = {}, unitId = null, memberId = null, trace = false } = {}) {
    assertIsoDate(day, 'day');
    const rule = this.rule(id);
    const entity = rule.entity ?? 'household';
    const derived = deriveAssistanceUnits(roster);
    const { unit, facts: scopedFacts, socialSecurity } = factsForEntity(derived, entity, { unitId, memberId, baseFacts: facts, book: this, day });
    if (trace) {
      const traced = this.trace(id, scopedFacts, day);
      return { value: traced.value, entity, unit, derivedUnits: derived.units, unitTrace: derived.trace, trace: traced.trace, socialSecurity };
    }
    const value = this.value(id, scopedFacts, day);
    return { value, entity, unit, derivedUnits: derived.units, unitTrace: derived.trace, socialSecurity };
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
    let matchedCases = null;
    let upratingInfo = null;
    let out;

    if ('value' in version) {
      if (version.uprated && version.uprating) {
        const { index, base_date: baseDate, rounding_step: roundingStep = 1, rounding_mode: roundingMode = 'half-up' } = version.uprating;
        const nextStack = [...stack, id];
        const baseIndex = this._resolveValue(index, facts, baseDate, nextStack, null, null);
        const targetIndex = this._resolveValue(index, facts, day, nextStack, trace, cache);
        out = applyUpratingValue(version.value, { baseIndex, targetIndex, roundingStep, roundingMode });
        upratingInfo = { index, baseDate, baseIndex, targetIndex, roundingStep, roundingMode };
        if (reads) reads[`ref:${index}`] = targetIndex;
      } else {
        out = version.value;
      }
    } else {
      const env = { facts, day, stack: [...stack, id], trace, cache, reads, item: undefined, rule };
      const { logic } = version;
      if ('expr' in logic) {
        out = this.evaluate(logic.expr, env);
      } else {
        const hitPolicy = logic.hitPolicy;
        if (!VALID_HIT_POLICIES.has(hitPolicy)) {
          throw new RuleError(`${id}: decision table must declare hitPolicy FIRST, UNIQUE, or COLLECT`, { code: 'invalid_hit_policy', ruleId: id });
        }
        const sorted = logic.cases.map((item, index) => ({ item, index })).sort((a, b) => b.item.priority - a.item.priority);
        const toTraceCase = (item, index) => ({
          index,
          priority: item.priority,
          legalBasis: (item.legal_basis ?? []).map((b) => ({ citation: b.citation, url: b.url ?? null, role: b.role, quoteSha256: b.quote_sha256 ?? null })),
        });

        if (hitPolicy === 'FIRST') {
          let hit = false;
          for (const { item, index } of sorted) {
            if (boolean(this.evaluate(item.when, env), 'case condition')) {
              out = this.evaluate(item.then, env);
              matchedCase = toTraceCase(item, index);
              matchedCases = [matchedCase];
              hit = true;
              break;
            }
          }
          if (!hit) out = this.evaluate(logic.default, env);
        } else if (hitPolicy === 'UNIQUE') {
          const hits = [];
          for (const { item, index } of sorted) {
            if (boolean(this.evaluate(item.when, env), 'case condition')) {
              hits.push({ item, index });
            }
          }
          if (hits.length > 1) {
            throw new RuleError(
              `${id}: UNIQUE decision table matched multiple rows (${hits.map((h) => h.index).join(', ')})`,
              { code: 'dmn_unique_overlap', ruleId: id },
            );
          }
          if (hits.length === 1) {
            out = this.evaluate(hits[0].item.then, env);
            matchedCase = toTraceCase(hits[0].item, hits[0].index);
            matchedCases = [matchedCase];
          } else {
            out = this.evaluate(logic.default, env);
          }
        } else {
          // COLLECT
          const hits = [];
          const collected = [];
          for (const { item, index } of sorted) {
            if (boolean(this.evaluate(item.when, env), 'case condition')) {
              collected.push(this.evaluate(item.then, env));
              hits.push(toTraceCase(item, index));
            }
          }
          if (hits.length === 0) {
            out = this.evaluate(logic.default, env);
          } else {
            out = aggregateCollectedValues(collected, logic.aggregation, id);
            matchedCase = hits[0];
            matchedCases = hits;
          }
        }
      }
    }

    if (cache) cache.set(id, out);
    if (trace) {
      trace.push({
        id,
        title: rule.title,
        jurisdiction: rule.jurisdiction ?? null,
        kind: rule.kind ?? null,
        entity: rule.entity ?? null,
        unit: rule.unit ?? null,
        period: rule.period ?? null,
        effectiveFrom: version.effective.from,
        effectiveTo: version.effective.to ?? null,
        status: version.status,
        overridden: Boolean(version.overridden),
        uprated: upratingInfo,
        value: out,
        reads,
        matchedCase,
        ...(matchedCases ? { matchedCases } : {}),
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
    const isFactMissing = (factName) => {
      try {
        const resolved = resolveFactEntry(facts, factName);
        if (!resolved.found) return true;
        if (isTypedFact(resolved.raw) && (resolved.raw.value === undefined || resolved.raw.value === null)) return true;
        return false;
      } catch {
        return false;
      }
    };
    const walkRule = (ruleId, stack) => {
      if (stack.includes(ruleId) || visited.has(ruleId)) return;
      visited.add(ruleId);
      const rule = this.rule(ruleId);
      const version = this.versionOn(ruleId, day);
      if ('value' in version) return;
      const nextStack = [...stack, ruleId];
      const { logic } = version;
      if ('expr' in logic) {
        walkExpr(logic.expr, nextStack, rule);
        return;
      }
      const shortCircuit = logic.hitPolicy === 'FIRST';
      let anyMatched = false;
      for (const item of [...logic.cases].sort((a, b) => b.priority - a.priority)) {
        const before = missing.size;
        walkExpr(item.when, nextStack, rule);
        if (missing.size === before) {
          try {
            if (boolean(this.evaluate(item.when, { facts, day, stack: nextStack, rule }), 'case condition')) {
              anyMatched = true;
              walkExpr(item.then, nextStack, rule);
              if (shortCircuit) return;
              continue;
            }
            continue;
          } catch {
            // fall through to collect from branch
          }
        }
        walkExpr(item.then, nextStack, rule);
      }
      if (!anyMatched || missing.size > 0) walkExpr(logic.default, nextStack, rule);
    };
    const walkExpr = (node, stack, rule) => {
      if (node === null || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach((c) => walkExpr(c, stack, rule)); return; }
      if (!('op' in node) && 'fact' in node) {
        if (isFactMissing(node.fact)) missing.add(node.fact);
        return;
      }
      if ('ref' in node) { walkRule(node.ref, stack); return; }
      if ('field' in node) { walkExpr(node.field, stack, rule); return; }
      if ('item' in node) return;
      const op = node.op;
      if (op === 'and' || op === 'or') {
        for (const a of node.args ?? []) {
          const before = missing.size;
          walkExpr(a, stack, rule);
          if (missing.size === before) {
            try {
              const val = boolean(this.evaluate(a, { facts, day, stack, rule }), `${op} operand`);
              if ((op === 'and' && !val) || (op === 'or' && val)) return;
            } catch { /* keep scanning */ }
          }
        }
        return;
      }
      if (op === 'if') {
        const [cond, whenTrue, whenFalse] = node.args ?? [];
        const before = missing.size;
        walkExpr(cond, stack, rule);
        if (missing.size === before) {
          try {
            walkExpr(boolean(this.evaluate(cond, { facts, day, stack, rule }), 'if condition') ? whenTrue : whenFalse, stack, rule);
            return;
          } catch { /* scan both branches */ }
        }
        walkExpr(whenTrue, stack, rule);
        walkExpr(whenFalse, stack, rule);
        return;
      }
      if (op === 'lookup' || op === 'lookupAddl') {
        walkRule(node.table, stack);
        if (op === 'lookupAddl') walkRule(node.addl, stack);
        walkExpr(node.key, stack, rule);
        return;
      }
      if (op === 'geoLookup') {
        walkRule(node.table, stack);
        if (node.subKey !== undefined) walkExpr(node.subKey, stack, rule);
        const levels = Array.isArray(node.levels) && node.levels.length ? node.levels : DEFAULT_GEO_LEVELS;
        let hasAnyGeoFact = false;
        const missingGeoFacts = [];
        for (const lvl of levels) {
          if (lvl === 'US') continue;
          if (node.keys && Object.hasOwn(node.keys, lvl)) {
            const before = missing.size;
            walkExpr(node.keys[lvl], stack, rule);
            if (missing.size === before) hasAnyGeoFact = true;
          } else {
            const fName = GEO_LEVEL_FACTS[lvl];
            if (fName) {
              if (!isFactMissing(fName)) hasAnyGeoFact = true;
              else missingGeoFacts.push(fName);
            }
          }
        }
        const hasFallback = levels.includes('US') || node.default !== undefined;
        if (!hasAnyGeoFact && !hasFallback && missingGeoFacts.length) {
          missing.add(missingGeoFacts[0]);
        }
        return;
      }
      if (op === 'brackets') {
        walkExpr(node.amount, stack, rule);
        if (typeof node.schedule === 'string') walkRule(node.schedule, stack);
        else walkExpr(node.schedule, stack, rule);
        if (node.filingStatus !== undefined) walkExpr(node.filingStatus, stack, rule);
        return;
      }
      if (op === 'lookback') {
        if (isFactMissing(node.fact)) missing.add(node.fact);
        if (node.periods && typeof node.periods === 'object') walkExpr(node.periods, stack, rule);
        return;
      }
      for (const [k, v] of Object.entries(node)) {
        if (k !== 'op') walkExpr(v, stack, rule);
      }
    };
    walkRule(id, []);
    return [...missing].sort((a, b) => a.localeCompare(b));
  }

  /** Smallest change to one numeric fact (in whole multiples of `step`) that changes the rule's output, searching up and down. */
  flipPoint(id, facts, day, factKey, { step = 100, limit = 10_000_000, min = 0 } = {}) {
    assertIsoDate(day, 'day');
    if (typeof factKey !== 'string' || !factKey) throw new RuleError('factKey must be a non-empty string');
    if (!Number.isInteger(step) || step < 1) throw new RuleError('step must be a positive whole number');
    if (!Number.isInteger(limit) || limit < step) throw new RuleError('limit must be a whole number >= step');
    const resolved = resolveFactEntry(facts, factKey);
    const rawStart = resolved.found ? resolved.raw : undefined;
    const start = number(unwrapFactValue(rawStart), `fact ${factKey}`);
    const targetKey = resolved.found ? resolved.key : factKey;
    const wrapValue = (v) => (isTypedFact(rawStart) ? { ...rawStart, value: v } : v);
    const base = this.value(id, facts, day);
    const sameResult = (a, b) => (typeof a === 'object' && a !== null ? JSON.stringify(a) === JSON.stringify(b) : same(a, b));
    const evalAt = (v) => {
      const nextFacts = { ...facts, [targetKey]: wrapValue(v) };
      return this.value(id, nextFacts, day);
    };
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
      const replaces = rule.authority?.replaces;
      if (replaces) {
        const replaced = this.rules.get(replaces);
        if (!replaced) {
          problems.push(`${id}: authority.replaces targets missing rule ${replaces}`);
        } else if (!jurisdictionIsAbove(replaced.jurisdiction, rule.jurisdiction)) {
          problems.push(`${id}: authority.replaces targets ${replaces} of jurisdiction ${replaced.jurisdiction}, which is not above ${rule.jurisdiction} (a rule replaces a rule of US or of its own State)`);
        }
        if (typeof rule.authority.type !== 'string' || !rule.authority.type.trim()) {
          problems.push(`${id}: a rule that replaces ${replaces} must name its authority type`);
        }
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
    const resolved = resolveFactEntry(env.facts, factName);
    if (!resolved.found) {
      throw new RuleError(`no fact ${factName} was given`, { code: 'missing_fact', missingFacts: [factName] });
    }
    const raw = resolved.raw;
    if (isTypedFact(raw)) {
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
      if (table === null || typeof table !== 'object' || Array.isArray(table)) {
        throw new RuleError(`${e.table} must be a lookup table object`);
      }
      if (env.reads) env.reads[e.table] = table;
      let key = Math.trunc(number(ev(e.key), 'lookup key'));
      if (name === 'lookup' && 'clamp' in e) key = Math.min(key, e.clamp);
      if (name === 'lookupAddl' && key > e.from) {
        if (!Object.hasOwn(table, String(e.from))) throw new RuleError(`${e.table} has no entry for ${e.from}`);
        const addl = number(this._resolveValue(e.addl, env.facts, env.day, env.stack, env.trace, env.cache), e.addl);
        if (env.reads) env.reads[e.addl] = addl;
        return number(table[String(e.from)], e.table) + (key - e.from) * addl;
      }
      if (!Object.hasOwn(table, String(key))) throw new RuleError(`${e.table} has no entry for ${key}`);
      return table[String(key)];
    }
    if (name === 'geoLookup') {
      const tableRule = this.rule(e.table);
      const table = this._resolveValue(e.table, env.facts, env.day, env.stack, env.trace, env.cache);
      if (!isPlainObject(table)) {
        throw new RuleError(`${e.table} must be a geographic lookup table object`);
      }
      if (env.reads) env.reads[e.table] = table;
      const levels = Array.isArray(e.levels) && e.levels.length ? e.levels : DEFAULT_GEO_LEVELS;
      const namespaced = isLevelNamespacedGeoTable(table);
      let matched = null;
      let providedAny = false;
      const askedFor = [];
      const missingGeo = [];
      for (const lvl of levels) {
        if (lvl === 'US') {
          if (Object.hasOwn(table, 'US')) {
            matched = { level: 'US', key: 'US', value: table.US };
            break;
          }
          if (namespaced && isPlainObject(table.state) && Object.hasOwn(table.state, 'US')) {
            matched = { level: 'US', key: 'US', value: table.state.US };
            break;
          }
          continue;
        }
        if (!Object.hasOwn(GEO_LEVEL_FACTS, lvl)) {
          throw new RuleError(`unknown geoLookup level ${JSON.stringify(lvl)}`);
        }
        let rawVal;
        try {
          if (e.keys && Object.hasOwn(e.keys, lvl)) {
            rawVal = ev(e.keys[lvl]);
          } else {
            const fName = GEO_LEVEL_FACTS[lvl];
            rawVal = this._readFact(fName, env);
            if (env.reads) env.reads[`fact:${fName}`] = rawVal;
          }
        } catch (err) {
          if (err instanceof RuleError && err.code === 'missing_fact') {
            missingGeo.push(...(err.missingFacts ?? []));
            continue;
          }
          throw err;
        }
        providedAny = true;
        askedFor.push(rawVal);
        const cands = geoCandidates(lvl, rawVal);
        let hit = null;
        if (namespaced) {
          hit = findInBucket(table[lvl], cands);
        } else if (!tableRule.geoLevel || tableRule.geoLevel === lvl) {
          hit = findInBucket(table, cands);
        }
        if (hit) {
          matched = { level: lvl, key: hit.key, value: hit.value };
          break;
        }
      }
      if (!matched) {
        if (e.default !== undefined) {
          if (env.reads) env.reads[`geo:${e.table}`] = { level: 'default', key: null };
          return ev(e.default);
        }
        if (!providedAny && missingGeo.length) {
          const uniqueMissing = [...new Set(missingGeo)];
          throw new RuleError(`no geographic fact (${uniqueMissing.join(', ')}) was given for ${e.table}`, {
            code: 'missing_fact',
            missingFacts: uniqueMissing,
          });
        }
        throw new RuleError(`Figure not available: "${tableRule.title}" holds none for ${askedFor.join(', ')} on ${env.day} (${e.table} has no geographic entry matching levels ${levels.join(' -> ')})`, {
          code: 'geo_lookup_miss',
          ruleId: env.rule?.id ?? null,
        });
      }
      if (env.reads) env.reads[`geo:${e.table}`] = { level: matched.level, key: matched.key };
      let result = matched.value;
      if (e.subKey !== undefined) {
        if (!isPlainObject(result)) {
          throw new RuleError(`${e.table}[${matched.level}:${matched.key}] must be a nested map for subKey lookup`);
        }
        const rawSub = ev(e.subKey);
        const subStr = 'clamp' in e
          ? String(Math.min(Math.trunc(number(rawSub, 'geoLookup subKey')), e.clamp))
          : String(isNumber(rawSub) ? Math.trunc(rawSub) : rawSub);
        if (!Object.hasOwn(result, subStr)) {
          throw new RuleError(`${e.table}[${matched.level}:${matched.key}] has no entry for ${subStr}`);
        }
        result = result[subStr];
      }
      return result;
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
      const series = arrayValue(this._readFact(e.fact, env), `lookback fact ${e.fact}`);
      if (env.reads) env.reads[`fact:${e.fact}`] = series;
      const periods = whole(ev(e.periods), 'lookback periods');
      if (periods < 1) throw new RuleError('lookback periods must be at least 1');
      if (series.length < periods) {
        throw new RuleError(`lookback fact ${e.fact} requires ${periods} values; received ${series.length}`);
      }
      const slice = series.slice(-periods).map((v) => number(v, `lookback ${e.fact} entry`));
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
        if (args.length === 0) throw new RuleError('sub requires at least one operand');
        const [first, ...rest] = args.map((a) => number(ev(a), 'sub operand'));
        return rest.reduce((out, x) => out - x, first);
      }
      case 'mul': return args.reduce((out, a) => out * number(ev(a), 'mul operand'), 1);
      case 'div': {
        const n = whole(ev(args[0]), 'div dividend');
        const d = whole(ev(args[1]), 'div divisor');
        // Euclidean division, as SMT-LIB's div and Z3 define it: n = d * q + r with 0 <= r < |d|.
        return euclideanDiv(n, d);
      }
      case 'min': {
        if (args.length === 0) throw new RuleError('min requires at least one operand');
        return Math.min(...args.map((a) => number(ev(a), 'min operand')));
      }
      case 'max': {
        if (args.length === 0) throw new RuleError('max requires at least one operand');
        return Math.max(...args.map((a) => number(ev(a), 'max operand')));
      }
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
    if (version.uprated && typeof version.uprating?.index === 'string') refs.add(version.uprating.index);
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
