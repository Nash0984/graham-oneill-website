// Fetches a pinned release's rules from the rules API and checks them. Rule-files.js (the screening) and the Benefits By
// Immigration Status tool both load their pinned rules through this, so there is one loader and one set of checks.
const FETCH_SECONDS = 5;
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/**
 * The rule records of the pinned release from the rules API, checked against `release` (a release.json): the pack comes
 * from the pinned release, every rule's SHA-256 is the pinned one, and the pack holds exactly the pinned rules. A pin
 * with no roots asks for its prefixes alone.
 */
export async function recordsFromApi(release, fetchRules = fetch) {
  const asked = [release.roots.length ? `roots=${release.roots.join(',')}` : '', `prefixes=${release.prefixes.join(',')}`, 'view=running'].filter(Boolean).join('&');
  const response = await fetchRules(`${release.api}/v1/releases/${encodeURIComponent(release.commit)}/pack?${asked}`, { signal: AbortSignal.timeout(FETCH_SECONDS * 1000), credentials: 'omit' });
  if (!response.ok) throw new Error(`The rules API answered ${response.status}.`);
  const pack = await response.json();
  if (pack.release?.commit !== release.commit || pack.release?.manifestSha256 !== release.manifestSha256) throw new Error('The pack is not from the pinned release.');
  const pinned = release.runningSha256;
  const checked = await Promise.all(pack.rules.map(async (rule) => pinned[rule.id] === rule.sha256 && rule.sha256 === await sha256(JSON.stringify(rule.record))));
  if (checked.includes(false)) throw new Error('A rule in the pack does not match the pinned release.');
  const ids = pack.rules.map((rule) => rule.id);
  if (ids.length !== Object.keys(pinned).length || ids.some((id) => !(id in pinned))) throw new Error('The pack does not hold the pinned rules.');
  return pack.rules.map((rule) => rule.record);
}

/** Reads the bundled JSON asset used when the pinned rules API is unavailable. */
export async function recordsFromBundledAsset(url, fetchRules = fetch) {
  const response = await fetchRules(url, { signal: AbortSignal.timeout(FETCH_SECONDS * 1000), credentials: 'same-origin' });
  if (!response.ok) throw new Error(`The bundled rules answered ${response.status}.`);
  const records = await response.json();
  if (!Array.isArray(records)) throw new Error('The bundled rules are not a list.');
  return records;
}

/**
 * Loads a tool's pinned rules: from the API when `inBrowser` and `release` pins a published release, else (or when that
 * fails) from `bundled`. `fromApi(release, fetchRules)` turns the checked records into the shape the tool reads, and
 * `empty` is that shape with nothing in it. Returns { files, source }, source null when neither loaded.
 */
export async function loadPinned({ release, inBrowser, fetchRules, fromApi, bundled, empty }) {
  if (inBrowser && release.api && release.runningSha256) {
    try { return { files: await fromApi(release, fetchRules), source: 'rules API' }; } catch (error) { console.warn(`Rules from the rules API did not load (${error.message}); using the bundled copy.`); }
  }
  try { return { files: await bundled(), source: 'bundled copy' }; } catch (error) {
    console.error(`The bundled rules did not load either (${error.message}).`);
    return { files: empty, source: null };
  }
}
