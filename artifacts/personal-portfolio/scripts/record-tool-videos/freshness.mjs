// When a tool video is out of date: a file it shows changed after the commit it was recorded from, or it is
// older than the age limit. Used by check-video-freshness.mjs and by the recorder, which writes recordings.json.

/** Turns a path pattern into a regular expression. `*` matches any characters, including `/`. */
function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/gu, '\\$&').replace(/\*/gu, '.*');
  return new RegExp(`^${escaped}$`, 'u');
}

/** The changed files that any pattern matches. */
export function matchingFiles(changed, patterns) {
  const expressions = patterns.map(globToRegExp);
  return changed.filter((file) => expressions.some((expression) => expression.test(file)));
}

/** Why a video is stale, as a list of lines; empty when it is current. */
export function staleReasons({ video, changed, recordedOn, today, sources }) {
  const patterns = [...sources.shared, ...sources.videos[video]];
  const reasons = matchingFiles(changed, patterns).map((file) => `changed: ${file}`);
  const days = Math.floor((Date.parse(today) - Date.parse(recordedOn)) / 86_400_000);
  if (days > sources.maxAgeDays) reasons.push(`recorded ${days} days ago, over the ${sources.maxAgeDays} day limit`);
  return reasons;
}
