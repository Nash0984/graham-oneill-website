// The answers the intake offers for the SNAP questions on utilities, kept apart from the SNAP rules so the question
// screens and the quality review show them without loading the rules. Each utility kind is a value the shared rule
// snap.standard-utility-allowance takes for `snap_utility_allowance_kind` (7 CFR 273.9(d)(6)(iii)); `none` is the
// intake's own answer for a household that pays no utilities apart from its rent or mortgage, and reads no rule.
export const UTILITY_KINDS = [
  { id: 'heating-and-cooling', words: 'Heating or cooling, billed apart from rent' },
  { id: 'limited', words: 'Two or more other utilities, such as electricity, cooking gas, water, sewer, trash or a phone' },
  { id: 'electricity', words: 'Electricity alone' },
  { id: 'gas-and-fuel', words: 'Gas or other fuel alone' },
  { id: 'water', words: 'Water alone' },
  { id: 'sewage', words: 'Sewer alone' },
  { id: 'trash', words: 'Trash collection alone' },
  { id: 'telephone', words: 'A phone alone' },
  { id: 'none', words: 'No utilities apart from rent or mortgage' },
];
const KIND_IDS = new Set(UTILITY_KINDS.map((kind) => kind.id));
export const isUtilityKind = (id) => KIND_IDS.has(id);
export const utilityKindWords = (id) => UTILITY_KINDS.find((kind) => kind.id === id)?.words ?? '';

/** Where in New York the household lives: the State's allowances differ for New York City and for Nassau and Suffolk. */
export const NEW_YORK_AREAS = [
  { id: 'new-york-city', words: 'New York City' },
  { id: 'nassau-or-suffolk', words: 'Nassau or Suffolk County' },
  { id: 'rest-of-state', words: 'Anywhere else in New York' },
];
export const newYorkAreaWords = (id) => NEW_YORK_AREAS.find((area) => area.id === id)?.words ?? '';
/** The jurisdiction whose allowance rule reads where in it the household lives. */
export const NEW_YORK = 'NY';
