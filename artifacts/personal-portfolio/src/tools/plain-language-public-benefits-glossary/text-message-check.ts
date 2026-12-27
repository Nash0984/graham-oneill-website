// The text message check: will a benefits text fit in two messages, does it say who sent it and what to do, and
// does it stay clear of what scam texts do. It is the audit_sms_message check from Graham's glossary v6.0.0,
// ported to run on its own in the browser. It reads text-message-rules.json and the v3 glossary already on the
// page. Nothing is sent: the check uses no network and no outside model. v6's notice rewriter, which can send
// text to outside models, is left out on purpose.
import RULES from './text-message-rules.json' with { type: 'json' };
import LINT_SPEC from './schema/lint_spec.json' with { type: 'json' };
import { TEXT_SOURCES as SOURCES, TEXT_SOURCES_CHECKED_ON } from './text-message-sources.ts';
import { JURISDICTIONS, checkText, jurisdictionName, todayIso, type Citation } from './glossary.ts';

export type Language = 'en' | 'es';
export type Encoding = 'GSM-7' | 'UCS-2';
export type CheckId = 'fits' | 'alphabet' | 'sender' | 'action' | 'no-short-link' | 'no-pin' | 'no-account-alarm' | 'not-a-notice' | 'official-site';

export interface TextMessageCheck {
  id: CheckId;
  name: string;
  passed: boolean;
  /** What the check found in this text, in a sentence. */
  detail: string;
  /** What to change when the check does not pass. */
  fix: string;
  sources: Citation[];
}

export interface MessageCount {
  encoding: Encoding;
  /** Characters outside the standard text alphabet, each listed once. */
  nonStandard: string[];
  /** What one message holds in this alphabet, and what each part of a longer one holds. */
  singleLimit: number;
  partLimit: number;
  /** Units used: 7-bit characters (two for the extension characters) or 16-bit code units. */
  units: number;
  messages: number;
}

export interface TextMessageReport extends MessageCount {
  empty: boolean;
  characters: number;
  programs: string[];
  websites: string[];
  unofficialWebsites: string[];
  checks: TextMessageCheck[];
  failed: number;
  passed: boolean;
  /** What the text does that scam texts do, one phrase for each failed check. For someone who got the text, these are reasons not to act on it. */
  scamSigns: string[];
  /** True when the text does something scam texts do: a short link, a PIN request, a card or account alarm, a claim to be a notice, or a link that is not official. A missing sender alone does not count. */
  looksLikeScam: boolean;
}

/** The checks whose failure is a sign of a scam to someone who got the text, as the scam alerts and the FTC describe, each with the sign in words. */
const SCAM_SIGNS: Partial<Record<CheckId, string>> = {
  sender: 'it does not say which agency sent it',
  'no-short-link': 'it uses a shortened link',
  'no-pin': 'it asks for a PIN, password, card number or Social Security number',
  'no-account-alarm': 'it says a card or account has a problem',
  'not-a-notice': 'it calls itself an official notice',
  'official-site': 'it links a site that is not an official one',
};
const SCAM_SIGN_CHECKS = Object.keys(SCAM_SIGNS) as CheckId[];

export const MAX_MESSAGES = 2;
export const CHECKED_ON = TEXT_SOURCES_CHECKED_ON;
/** What one message holds, and each part of a longer one, in each alphabet (3GPP TS 23.038 and 23.040). */
const LIMITS: Record<Encoding, { single: number; part: number; words: string }> = RULES.messageLimits;
/** An extension character, such as { or the euro sign, takes an escape code plus itself. */
const EXTENSION_UNITS = 2;
const NON_STANDARD_SHOWN = 6;
const BASIC = new Set(Array.from(RULES.gsm7Basic));
const EXTENSION = new Set(Array.from(RULES.gsm7Extension));

// Builds a case-insensitive pattern from the rules data. For example, the agency pattern matches
// "From the Department of Human Services" and rejects "Your PIN is locked".
// Try it: https://regex101.com/?regex=%28%3F%3C%21%5BA-Za-z%5D%29%28%3F%3ADepartment%20of%7CDHS%29%28%3F%21%5BA-Za-z%5D%29&testString=From%20the%20Department%20of%20Human%20Services&flavor=javascript&flags=i
const compile = (pattern: string) => new RegExp(pattern, 'i');
const AGENCY_CUE = compile(RULES.agencyCue);
const ACTION_CUE = compile(RULES.actionCue);
const ACCOUNT_ALARM = compile(RULES.accountAlarmCue);
const DATE_PATTERN = compile(LINT_SPEC.preservation_patterns.date);
const NUMBER_PATTERN = compile(LINT_SPEC.preservation_patterns.number);
const PROGRAM_CONTEXTS = Object.entries(LINT_SPEC.program_contexts as Record<string, string>).map(([name, pattern]) => ({ name, pattern: compile(pattern) }));
const PLACES = JURISDICTIONS
  .filter((j) => j.jurisdiction_code !== 'ALL' && j.jurisdiction_code !== 'US')
  .map((j) => jurisdictionName(j.jurisdiction_code));
const OFFICIAL_HOSTS = new Set(RULES.officialNonGovHosts.map((host) => withoutWww(host)));
const SHORT_LINK_HOSTS = new Set(RULES.shortLinkHosts);
const PROGRAM_NAMES: Record<string, string> = {
  SNAP: 'SNAP', MEDICAID_CHIP: 'Medicaid or CHIP', TANF: 'TANF', LIHEAP: 'LIHEAP', WIC: 'WIC',
  HOUSING: 'housing', CHILD_CARE: 'child care', SSI: 'SSI', TAX: 'tax credits', ACA: 'the health plan marketplace',
};
const SHOWN_CHARACTERS: Record<string, string> = { '\u00a0': 'a no-break space', '\t': 'a tab' };

// A break between sentences: space after . ! or ?, or a line break. "Renew now. Never send your PIN." splits
// into two; "dhs.pa.gov" does not split, since no space follows the dots.
// Try it: https://regex101.com/?regex=%28%3F%3C%3D%5B.%21%3F%5D%29%5Cs%2B%7C%5Cn%2B&testString=Renew%20now.%20Never%20send%20your%20PIN.&flavor=javascript
const SENTENCE_BREAK = /(?<=[.!?])\s+|\n+/;
// The host part of a word, the letters before any / \ ? or #. A browser reads a backslash in a web address as a
// slash, so "fake-benefits.com\renew" gives "fake-benefits.com", as "dhs.pa.gov/snap" gives "dhs.pa.gov"; "Renew"
// has no dot, so the host test below rejects it.
// Try it: https://regex101.com/?regex=%5B%2F%5C%5C%3F%23%5D&testString=dhs.pa.gov%2Fsnap%0Afake-benefits.com%5Crenew&flavor=javascript
const PATH_START = /[/\\?#]/;
// A host name: letters, digits, dots and hyphens only. "www.dhs.pa.gov" matches; "mail@agency.gov" does not.
// Try it: https://regex101.com/?regex=%5E%5Ba-z0-9.-%5D%2B%24&testString=www.dhs.pa.gov%0Amail%40agency.gov&flavor=javascript&flags=i
const HOST_CHARACTERS = /^[a-z0-9.-]+$/i;
// A host's last part is at least two letters: "bit.ly" matches; "e.g" and "3.5" do not.
// Try it: https://regex101.com/?regex=%5B%5E.%5D%5C.%5Ba-z%5D%7B2%2C%7D%24&testString=bit.ly%0Ae.g%0A3.5&flavor=javascript&flags=i
const HOST_ENDING = /[^.]\.[a-z]{2,}$/i;
const PROTOCOLS = ['http://', 'https://'];
// A port at the end of a host: "fake-benefits.com:443" becomes "fake-benefits.com"; "dhs.pa.gov" has none.
// Try it: https://regex101.com/?regex=%3A%5Cd%2B%24&testString=fake-benefits.com%3A443&flavor=javascript
const PORT = /:\d+$/;
/** A host in punycode, the form a browser gives a look-alike letter such as a Cyrillic a. */
const PUNYCODE_LABEL = 'xn--';
// Punctuation that can open or close a word around a web address. Trimmed with string steps, not a pattern, so a
// long run of punctuation costs no backtracking.
const OPENING_MARKS = new Set(Array.from('("\'[<'));
const CLOSING_MARKS = new Set(Array.from('.,;:!?)"\']>'));

/** The word without opening or closing punctuation: "(www.dhs.pa.gov)." becomes "www.dhs.pa.gov". */
function withoutEdgePunctuation(word: string): string {
  const chars = Array.from(word);
  const start = chars.findIndex((ch) => !OPENING_MARKS.has(ch));
  const fromEnd = [...chars].reverse().findIndex((ch) => !CLOSING_MARKS.has(ch));
  if (start < 0 || fromEnd < 0) return '';
  return chars.slice(start, chars.length - fromEnd).join('');
}
// A State's own host: "compass.state.pa.us" matches; "state.example.com" does not.
// Try it: https://regex101.com/?regex=%5C.state%5C.%5Ba-z%5D%7B2%7D%5C.us%24&testString=compass.state.pa.us%0Astate.example.com&flavor=javascript
const STATE_HOST = /\.state\.[a-z]{2}\.us$/;

interface ScamRule { all_of: string[]; none_of_in_sentence: string[] }
const scamRule = (rule: ScamRule) => ({ all: rule.all_of.map(compile), none: rule.none_of_in_sentence.map(compile) });
const SHORT_LINK = scamRule(RULES.scamRules.shortLink);
const PIN_RULES = [scamRule(RULES.scamRules.pin), scamRule(RULES.scamRules.pinSpanish)];

function withoutWww(host: string) {
  return host.startsWith('www.') ? host.slice('www.'.length) : host;
}
const sentences = (text: string) => text.split(SENTENCE_BREAK).map((part) => part.trim()).filter(Boolean);
/** True when one sentence has every pattern of the rule and none of its exceptions. */
const matchesRule = (text: string, rule: ReturnType<typeof scamRule>) =>
  sentences(text).some((sentence) => rule.all.every((rx) => rx.test(sentence)) && !rule.none.some((rx) => rx.test(sentence)));
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const shown = (ch: string) => SHOWN_CHARACTERS[ch] ?? `"${ch}"`;
const listOf = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const cite = (...keys: (keyof typeof SOURCES)[]): Citation[] => keys.map((key) => SOURCES[key]);

/**
 * How many messages a text takes. One message holds 160 standard characters or 70 others. A longer text is sent
 * in parts of 153 or 67, since each part carries a short header, and a character is never split across two parts.
 */
export function countMessages(text: string): MessageCount {
  const chars = Array.from(text);
  const nonStandard = [...new Set(chars.filter((ch) => !BASIC.has(ch) && !EXTENSION.has(ch)))];
  const encoding: Encoding = nonStandard.length === 0 ? 'GSM-7' : 'UCS-2';
  const limit = LIMITS[encoding];
  const unitsOf = (ch: string) => (encoding === 'GSM-7' && EXTENSION.has(ch) ? EXTENSION_UNITS : ch.length);
  const sizes = chars.map(unitsOf);
  const units = sizes.reduce((sum, size) => sum + size, 0);
  // Fill parts in order; a character that does not fit in what is left of a part starts the next one.
  const packed = sizes.reduce((acc, size) => (size > acc.room ? { parts: acc.parts + 1, room: limit.part - size } : { parts: acc.parts, room: acc.room - size }), { parts: 0, room: 0 });
  const fitsInOne = units > 0 && units <= limit.single;
  const messages = fitsInOne ? 1 : packed.parts;
  return { encoding, nonStandard, singleLimit: limit.single, partLimit: limit.part, units, messages };
}

/** The text with curly quotes, long dashes and the like swapped for their standard keys, so more of it fits. */
export function toStandardCharacters(text: string): { text: string; count: number } {
  return RULES.standardSwaps.reduce(
    (acc, swap) => {
      const parts = acc.text.split(swap.from);
      return { text: parts.join(swap.to), count: acc.count + parts.length - 1 };
    },
    { text, count: 0 },
  );
}

/** The host a browser would open for a link, or null when the link cannot be read. */
function browserHost(link: string): string | null {
  try {
    return new URL(link).hostname.toLowerCase() || null;
  } catch {
    return null;
  }
}

/**
 * The host of one word, when the word is a web address. A link that starts with http:// or https:// always counts,
 * and its host is the one a browser would open, so a port, an @ or a look-alike letter cannot hide it; a link that
 * cannot be read counts as it is, so it fails the official site check. A bare word counts when it reads as a host.
 * A bare name@domain with no path is an email address and is left out.
 */
function hostOf(word: string): string | null {
  const token = withoutEdgePunctuation(word);
  if (PROTOCOLS.some((start) => token.toLowerCase().startsWith(start))) return browserHost(token) ?? token.toLowerCase();
  const beforePath = token.split(PATH_START)[0];
  if (beforePath.includes('@') && !PATH_START.test(token)) return null;
  const host = beforePath.slice(beforePath.lastIndexOf('@') + 1).replace(PORT, '');
  if (!host.includes('.')) return null;
  const opened = browserHost(`https://${token}`);
  if (!opened || !HOST_ENDING.test(opened)) return null;
  // Letters outside a-z count only when the browser turns them into a punycode host, as with a look-alike letter.
  return HOST_CHARACTERS.test(host) || opened.includes(PUNYCODE_LABEL) ? opened : null;
}

// Space between words: "go to bit.ly/x" splits into "go", "to" and "bit.ly/x"; "bit.ly/x" alone does not split.
// Try it: https://regex101.com/?regex=%5Cs%2B&testString=go%20to%20bit.ly%2Fx&flavor=javascript&flags=g
const WORD_BREAK = /\s+/;

/** Web addresses in the text, by host, each once. */
export const websitesIn = (text: string): string[] => [...new Set(text.split(WORD_BREAK).map(hostOf).filter((host): host is string => host !== null))];

/** A host only a government can hold (.gov, or a State's .state.xx.us), or a State portal on the official list. */
export const isOfficialHost = (host: string) => {
  const bare = withoutWww(host);
  if (bare.includes(PUNYCODE_LABEL)) return false;
  return bare.endsWith('.gov') || STATE_HOST.test(bare) || OFFICIAL_HOSTS.has(bare);
};

function officialSiteDetail(websites: string[], unofficial: string[]) {
  if (websites.length === 0) return 'It has no web address.';
  if (unofficial.length === 1) return `${unofficial[0]} is not a .gov site or a known State benefits portal.`;
  if (unofficial.length > 1) return `${listOf(unofficial)} are not .gov sites or known State benefits portals.`;
  return websites.length === 1 ? `${websites[0]} is an official site.` : `${listOf(websites)} are official sites.`;
}

function alphabetDetail(count: MessageCount, language: Language) {
  if (count.encoding === 'GSM-7') return 'Every character is in the standard alphabet, so one message holds 160.';
  const named = listOf(count.nonStandard.slice(0, NON_STANDARD_SHOWN).map(shown)) + (count.nonStandard.length > NON_STANDARD_SHOWN ? ' and others' : '');
  const verb = count.nonStandard.length === 1 ? 'is' : 'are';
  const spanish = language === 'es' ? ' Spanish needs some of these, so this is a note, not a problem.' : '';
  return `${named} ${verb} outside it, so one message holds only 70.${spanish}`;
}

export function checkTextMessage(input: string, language: Language): TextMessageReport {
  const text = input.normalize('NFC').trim();
  const count = countMessages(text);
  const limit = LIMITS[count.encoding];
  // A sentence that warns about link shorteners, such as "Never click bit.ly links", names one without using it.
  const warned = new Set(sentences(text).filter((sentence) => SHORT_LINK.none.some((rx) => rx.test(sentence))).flatMap(websitesIn));
  const isShortLink = (host: string) => SHORT_LINK_HOSTS.has(withoutWww(host));
  const websites = websitesIn(text).filter((host) => !(isShortLink(host) && warned.has(host)));
  const unofficialWebsites = websites.filter((host) => !isOfficialHost(host));
  const shortLinks = websites.filter(isShortLink);
  const programs = PROGRAM_CONTEXTS.filter((context) => context.pattern.test(text)).map((context) => PROGRAM_NAMES[context.name] ?? context.name);
  const place = PLACES.find((name) => text.toLowerCase().includes(name.toLowerCase()));
  const officialSite = websites.length > 0 && unofficialWebsites.length === 0;
  // A program name alone does not say who sent the text: scam texts name SNAP too (USDA's SNAP scam alerts).
  const senderClues = [
    AGENCY_CUE.test(text) ? 'names an agency' : '',
    place ? `names ${place}` : '',
    officialSite ? 'links an official site' : '',
  ].filter(Boolean);
  const programOnly = programs.length > 0 ? ` It names ${listOf(programs)}, but anyone can type a program name.` : '';
  const hasAction = ACTION_CUE.test(text) || DATE_PATTERN.test(text) || NUMBER_PATTERN.test(text) || officialSite;
  const shortLink = shortLinks.length > 0 || matchesRule(text, SHORT_LINK);
  const asksForPin = PIN_RULES.some((rule) => matchesRule(text, rule));
  const accountAlarm = ACCOUNT_ALARM.test(text);
  const findings = checkText(text, 'resident', language, null, 'ALL', todayIso()).findings as { category?: string }[];
  const NOTICE_HEADER_CUE = /\b(?:legal|official)\s+notice\b|\bnotificaci[o\u00f3]n\s+(?:legal|oficial)\b/i;
  const callsItANotice = findings.some((finding) => finding.category === 'legal_conflation') || NOTICE_HEADER_CUE.test(text);
  // Spanish needs letters, such as an a or o with an acute accent, that the standard alphabet lacks, so for Spanish the alphabet is a note.
  const alphabetOk = count.encoding === 'GSM-7' || language === 'es';
  const perMessage = count.messages > 1 ? limit.part : limit.single;

  const checks: TextMessageCheck[] = [
    {
      id: 'fits',
      name: `Fits in ${MAX_MESSAGES} text messages`,
      passed: count.messages > 0 && count.messages <= MAX_MESSAGES,
      detail: `It takes ${plural(count.messages, 'message', 'messages')}. Each holds ${perMessage} ${limit.words} characters.`,
      fix: 'Cut it to the one thing the person needs to do. Put the rest in the letter or on the website.',
      sources: cite('segments'),
    },
    {
      id: 'alphabet',
      name: 'Uses the standard text alphabet',
      passed: alphabetOk,
      detail: alphabetDetail(count, language),
      fix: 'Use straight quotes and a plain hyphen. A phone sends curly quotes, long dashes and emoji only in the smaller format.',
      sources: cite('alphabet'),
    },
    {
      id: 'sender',
      name: 'Says who it is from',
      passed: senderClues.length > 0,
      detail: senderClues.length ? `It ${listOf(senderClues)}.` : `It names no agency, place or official site.${programOnly}`,
      fix: 'Start with the agency\'s name, such as "County Assistance Office:" or "PA DHS:", and link its .gov site.',
      sources: cite('scams'),
    },
    {
      id: 'action',
      name: 'Says what to do or what changed',
      passed: hasAction,
      detail: hasAction ? 'It gives a step, a date or a number.' : 'It gives no step, date or number to act on.',
      fix: 'Say the one step and its date, such as "Renew by January 15."',
      sources: [],
    },
    {
      id: 'no-short-link',
      name: 'No shortened links',
      passed: !shortLink,
      detail: shortLink ? `It uses ${shortLinks.length ? listOf(shortLinks) : 'a link shortener'}, which hides where the link goes. Scam texts do the same.` : 'No shortened link.',
      fix: 'Write out the agency\'s own web address, so the person can see where it goes.',
      sources: cite('scams'),
    },
    {
      id: 'no-pin',
      name: 'Does not ask for a PIN, password, card number or Social Security number',
      passed: !asksForPin,
      detail: asksForPin ? 'It asks for a PIN, password, card number or full Social Security number. Scam texts ask for these.' : 'It asks for no PIN, password, card number or full Social Security number.',
      fix: 'Send the person to sign in on the official site, or to call the number on their letter.',
      sources: cite('scams'),
    },
    {
      id: 'no-account-alarm',
      name: 'Does not say a card or account has a problem',
      passed: !accountAlarm,
      detail: accountAlarm ? 'It says a card or account is locked, has a problem or shows suspicious activity, or that the person was chosen for benefits. Scam texts say these things to get a reply.' : 'It does not say a card or account has a problem.',
      fix: 'Say what the person needs to do and where to check, such as their benefits account or the number on their letter.',
      sources: cite('scams', 'ftcSpam'),
    },
    {
      id: 'not-a-notice',
      name: 'Does not call itself a notice',
      passed: !callsItANotice,
      detail: callsItANotice ? 'It calls the text an official or legal notice. Only a written notice gives notice rights and starts appeal deadlines.' : 'It does not call itself a notice.',
      fix: 'Call it a reminder, and say the official letter has the details.',
      sources: cite('notice', 'medicaidNotice'),
    },
    {
      id: 'official-site',
      name: 'Links only official sites',
      passed: unofficialWebsites.length === 0,
      detail: officialSiteDetail(websites, unofficialWebsites),
      fix: 'Link the agency\'s .gov site. Only a U.S. government organization can hold a .gov address.',
      sources: cite('dotGov'),
    },
  ];
  const failed = checks.filter((check) => !check.passed).length;
  const scamSigns = checks.filter((check) => !check.passed && SCAM_SIGN_CHECKS.includes(check.id)).map((check) => SCAM_SIGNS[check.id] ?? check.name);
  const looksLikeScam = checks.some((check) => !check.passed && check.id !== 'sender' && SCAM_SIGN_CHECKS.includes(check.id));
  return { empty: text.length === 0, characters: Array.from(text).length, ...count, programs, websites, unofficialWebsites, checks, failed, passed: failed === 0, scamSigns, looksLikeScam };
}

export const TEXT_SAMPLES = {
  reminder: 'SNAP reminder from the Department of Human Services: Your renewal is due January 15. Sign in to your benefits account to renew, or call the number on your letter.',
  risky: 'URGENT: Your EBT card is locked. This text is your official notice. Don\u2019t lose your benefits! Reply with your EBT PIN or go to bit.ly/ebt-help today.',
};
