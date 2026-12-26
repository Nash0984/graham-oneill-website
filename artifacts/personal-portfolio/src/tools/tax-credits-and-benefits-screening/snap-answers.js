// The answers the intake offers for the SNAP questions on utilities and on where in Alaska or New York a household lives, kept apart from the SNAP rules so the question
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

/** Alaska has its own SNAP figures, set by area, and its own utility allowances, set by region. */
export const ALASKA = 'AK';
/**
 * Alaska's three SNAP areas, each with a benefit amount of its own, as the shared rule snap.allotment-area names them.
 * `places` lists the places in each from 7 CFR 272.7(b), with the newer name of an area the regulation still calls by its old one.
 */
export const ALASKA_AREAS = [
  {
    id: 'alaska-urban', words: 'Urban',
    places: 'Anchorage, Fairbanks North Star, Juneau and Haines boroughs; Mat-Su except Denali and Skwentna; the Kenai Peninsula except the places in Rural 1; the cities of Kodiak, Valdez, Dayville, Sitka, Skagway, Wrangell, Petersburg, Ketchikan, Saxman, Ward Cove, Craig, Hyder, Metlakatla, Big Delta, Delta Junction, Fort Greely, Cold Bay and Adak.',
  },
  {
    id: 'alaska-rural-1', words: 'Rural 1',
    places: 'Nenana, Skwentna, Seldovia, Port Graham, English Bay, Portlock, Chugach Island, Pt. Gore, Pye Island and places west of Cook Inlet, such as Tyonek and Iliamna; and the places outside the cities listed under Urban in the Kodiak Island, Valdez-Cordova, Southeast Fairbanks, Skagway-Yakutat-Angoon, Sitka, Wrangell-Petersburg, Ketchikan and Prince of Wales areas.',
  },
  {
    id: 'alaska-rural-2', words: 'Rural 2',
    places: 'North Slope, Kobuk (now Northwest Arctic), Nome, Bethel, Wade Hampton (now Kusilvak) and Dillingham-Bristol Bay; the Yukon-Koyukuk area except Nenana; Denali in Mat-Su; and the Aleutian Islands except Cold Bay and Adak.',
  },
];
export const alaskaAreaWords = (id) => ALASKA_AREAS.find((area) => area.id === id)?.words ?? '';
/**
 * Alaska's six utility regions, as the shared rule snap.standard-utility-allowance names them, with the places in each from
 * the Alaska Department of Health's SNAP standards (form FSP 77, revised September 2026).
 */
export const ALASKA_UTILITY_REGIONS = [
  { id: 'central', words: 'Central', places: 'Anchorage, Wasilla, Palmer and the rest of the Mat-Su area.' },
  { id: 'northern', words: 'Northern', places: 'Fairbanks North Star, North Slope, Southeast Fairbanks, Denali, Yukon-Koyukuk and Copper River.' },
  { id: 'northwest', words: 'Northwest', places: 'Nome, Kotzebue and the rest of the Nome and Northwest Arctic areas.' },
  { id: 'southcentral', words: 'South Central', places: 'The Aleutians, the Kenai Peninsula, Kodiak Island, Cordova, Valdez, Whittier, Chenega and Tatitlek.' },
  { id: 'southeast', words: 'Southeastern', places: 'Juneau, Ketchikan, Sitka, Haines, Prince of Wales, Skagway, Hoonah, Angoon, Yakutat, Wrangell and Petersburg.' },
  { id: 'southwest', words: 'Southwestern', places: 'Bethel, Wade Hampton (now Kusilvak), Bristol Bay, Dillingham, and Lake and Peninsula.' },
];
export const alaskaUtilityRegionWords = (id) => ALASKA_UTILITY_REGIONS.find((region) => region.id === id)?.words ?? '';
