import { sameCode } from '../identifiers/codeIdentity.js';

export const IEE_PROGRAMS = Object.freeze(['SNAP', 'MEDICAID']);
// Tax preparation is not an IEE eligibility program, but its records still need
// a distinct retention scope. Keep this catalog separate from agency adapter
// bindings so document policy never implies that a program is enabled.
export const DOCUMENT_RETENTION_PROGRAMS = Object.freeze(['SNAP', 'MEDICAID', 'TAX']);

export const STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA',
  'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK',
  'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
]);
const AGENCY_ID = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const ADAPTER_ID = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const RULE_SET_ID = /^[a-z0-9][a-z0-9-]{1,126}[a-z0-9]$/;
const HEX_COLOR = /^#[\da-fA-F]{6}$/;
const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function contrastOnWhite(hex) {
  const channels = hex.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16) / 255);
  const luminance = channels
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  return 1.05 / (luminance + 0.05);
}

function invalid(message) {
  const error = new TypeError(message);
  error.code = 'invalid_agency_profile';
  return error;
}

function exactKeys(value, allowed, label) {
  if (!isRecord(value)) throw invalid(`${label} must be an object.`);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw invalid(`${label} contains an unsupported field.`);
  }
}

function validateProgramConfig(program, config) {
  exactKeys(config, new Set(['enabled', 'ieeAdapterId', 'ruleSetId']), `${program} configuration`);
  if (typeof config.enabled !== 'boolean') throw invalid(`${program}.enabled must be a boolean.`);
  if (!config.enabled) {
    if (config.ieeAdapterId !== null || config.ruleSetId !== null) {
      throw invalid(`Disabled ${program} must not reference an adapter or rule set.`);
    }
    return { enabled: false, ieeAdapterId: null, ruleSetId: null };
  }
  if (typeof config.ieeAdapterId !== 'string' || !ADAPTER_ID.test(config.ieeAdapterId)) {
    throw invalid(`Enabled ${program} needs a valid adapter ID.`);
  }
  if (typeof config.ruleSetId !== 'string' || !RULE_SET_ID.test(config.ruleSetId)) {
    throw invalid(`Enabled ${program} needs a valid rule set ID.`);
  }
  return { enabled: true, ieeAdapterId: config.ieeAdapterId, ruleSetId: config.ruleSetId };
}

/** Validate and freeze an agency's white-label and program-to-adapter configuration. */
export function createAgencyProfile(value) {
  exactKeys(value, new Set(['agencyId', 'displayName', 'stateCode', 'environment', 'hostnames', 'branding', 'programs']), 'Agency profile');
  if (typeof value.agencyId !== 'string' || !AGENCY_ID.test(value.agencyId)) throw invalid('agencyId must be a lowercase ID.');
  if (typeof value.displayName !== 'string' || value.displayName.trim() === '' || value.displayName.length > 100) {
    throw invalid('displayName must be 1 to 100 characters.');
  }
  if (!Array.isArray(value.hostnames) || value.hostnames.length === 0 || value.hostnames.length > 20
    || value.hostnames.some((hostname) => typeof hostname !== 'string' || hostname !== hostname.toLowerCase() || !HOSTNAME.test(hostname))
    || new Set(value.hostnames).size !== value.hostnames.length) {
    throw invalid('Each agency needs unique, lowercase, exact hostnames without ports or wildcards.');
  }
  if (!['synthetic', 'live'].includes(value.environment)) throw invalid('environment must be synthetic or live.');
  if (value.stateCode !== null && (typeof value.stateCode !== 'string' || !STATE_CODES.has(value.stateCode.toUpperCase()))) {
    throw invalid('stateCode must be a supported US state code or null for a synthetic profile.');
  }
  if (value.environment === 'live' && value.stateCode === null) throw invalid('Live agency profiles must identify a state.');

  exactKeys(value.branding, new Set(['primaryColor', 'accentColor']), 'branding');
  for (const color of [value.branding.primaryColor, value.branding.accentColor]) {
    if (typeof color !== 'string' || !HEX_COLOR.test(color)) throw invalid('Brand colors must be six-digit hexadecimal colors.');
  }
  if (contrastOnWhite(value.branding.primaryColor) < 4.5) {
    throw invalid('branding.primaryColor must have at least 4.5:1 contrast on white.');
  }

  if (!isRecord(value.programs)) throw invalid('programs must be an object.');
  const normalizedPrograms = new Map();
  for (const [inputCode, config] of Object.entries(value.programs)) {
    const program = IEE_PROGRAMS.find((candidate) => sameCode(candidate, inputCode));
    if (!program) throw invalid('programs contains an unsupported program code.');
    if (normalizedPrograms.has(program)) throw invalid(`The ${program} configuration is duplicated with different casing.`);
    normalizedPrograms.set(program, validateProgramConfig(program, config));
  }
  if (IEE_PROGRAMS.some((program) => !normalizedPrograms.has(program))) {
    throw invalid('SNAP and MEDICAID must each have an explicit configuration.');
  }
  const programs = Object.fromEntries(IEE_PROGRAMS.map((program) => [program, normalizedPrograms.get(program)]));
  const profile = {
    agencyId: value.agencyId,
    displayName: value.displayName.trim(),
    stateCode: value.stateCode === null ? null : value.stateCode.toUpperCase(),
    environment: value.environment,
    hostnames: Object.freeze([...value.hostnames]),
    branding: { ...value.branding },
    programs,
  };
  Object.freeze(profile.branding);
  for (const program of Object.values(profile.programs)) Object.freeze(program);
  Object.freeze(profile.programs);
  return Object.freeze(profile);
}

export function listAgencyProfiles(profiles) {
  if (!Array.isArray(profiles) || profiles.length === 0) throw invalid('At least one agency profile is required.');
  const result = profiles.map(createAgencyProfile);
  const ids = new Set();
  const hostnames = new Set();
  for (const profile of result) {
    if (ids.has(profile.agencyId)) throw invalid(`Duplicate agency ID: ${profile.agencyId}.`);
    ids.add(profile.agencyId);
    for (const hostname of profile.hostnames) {
      if (hostnames.has(hostname)) throw invalid(`Hostname ${hostname} is assigned to more than one agency.`);
      hostnames.add(hostname);
    }
  }
  return Object.freeze(result);
}

/** Ensure enabled program bindings refer only to that program's loaded rule sets. */
export function validateAgencyRuleSetBindings(profiles, ruleSetIdsByProgram) {
  if (ruleSetIdsByProgram === null || typeof ruleSetIdsByProgram !== 'object' || Array.isArray(ruleSetIdsByProgram)) {
    throw invalid('Rule set IDs must be supplied separately for each program.');
  }
  const idsByProgram = new Map();
  for (const [inputCode, ruleSets] of Object.entries(ruleSetIdsByProgram)) {
    const program = IEE_PROGRAMS.find((candidate) => sameCode(candidate, inputCode));
    if (!program || idsByProgram.has(program)) throw invalid('Program rule sets must use unique supported program codes.');
    if (!Array.isArray(ruleSets)) throw invalid(`${program} rule sets must be a list.`);
    const byId = new Map();
    for (const ruleSet of ruleSets) {
      exactKeys(ruleSet, new Set(['id', 'stateCodes']), `${program} rule set`);
      if (typeof ruleSet.id !== 'string' || !RULE_SET_ID.test(ruleSet.id)
        || !Array.isArray(ruleSet.stateCodes)
        || ruleSet.stateCodes.some((code) => typeof code !== 'string' || !STATE_CODES.has(code.toUpperCase()))
        || new Set(ruleSet.stateCodes.map((code) => code.toUpperCase())).size !== ruleSet.stateCodes.length) {
        throw invalid(`${program} rule sets need a valid ID and unique state codes.`);
      }
      if (byId.has(ruleSet.id)) throw invalid(`Duplicate ${program} rule set ID: ${ruleSet.id}.`);
      byId.set(ruleSet.id, new Set(ruleSet.stateCodes.map((code) => code.toUpperCase())));
    }
    idsByProgram.set(program, byId);
  }
  if (IEE_PROGRAMS.some((program) => !idsByProgram.has(program))) {
    throw invalid('Rule set IDs must be supplied separately for each program.');
  }
  for (const profile of listAgencyProfiles(profiles)) {
    for (const program of IEE_PROGRAMS) {
      const binding = profile.programs[program];
      if (!binding.enabled) continue;
      const stateCodes = idsByProgram.get(program).get(binding.ruleSetId);
      if (!stateCodes) {
        const error = new TypeError(`Agency ${profile.agencyId} references an unknown ${program} rule set.`);
        error.code = 'agency_ruleset_not_supported';
        throw error;
      }
       if (profile.stateCode !== null && !stateCodes.has(profile.stateCode.toUpperCase())) {
        const error = new TypeError(`Agency ${profile.agencyId}'s ${program} rule set does not cover its state.`);
        error.code = 'agency_ruleset_jurisdiction_mismatch';
        throw error;
      }
    }
  }
  return true;
}
