// When a tool video is out of date: a file it shows differs from the copy it was recorded from, or it is older
// than the age limit. Works in a shallow clone, because it compares file hashes, not git history.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** Turns a path pattern into a regular expression. `*` matches any characters, including `/`. */
function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/gu, '\\$&').replace(/\*/gu, '.*');
  return new RegExp(`^${escaped}$`, 'u');
}

/** The files that any pattern matches. */
export function matchingFiles(files, patterns) {
  const expressions = patterns.map(globToRegExp);
  return files.filter((file) => expressions.some((expression) => expression.test(file)));
}

/** SHA-256 of each file, keyed by its path from the repository root. */
export function hashFiles(root, files) {
  return Object.fromEntries(
    [...files].sort().map((file) => [file, createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex')]),
  );
}

/** The files a video shows, hashed. `tracked` is every file git tracks, from `git ls-files`. Files matching `ignore` are left out. */
export function sourceHashes({ root, tracked, sources, video }) {
  const shown = matchingFiles(tracked, [...sources.shared, ...sources.videos[video]]);
  const ignored = new Set(matchingFiles(shown, sources.ignore ?? []));
  return hashFiles(root, shown.filter((file) => !ignored.has(file)));
}

/** Why a video is stale, as a list of lines; empty when it is current. */
export function staleReasons({ recorded, current, recordedOn, today, maxAgeDays }) {
  const reasons = [];
  for (const file of Object.keys(current).sort()) {
    if (!(file in recorded)) reasons.push(`new: ${file}`);
    else if (recorded[file] !== current[file]) reasons.push(`changed: ${file}`);
  }
  for (const file of Object.keys(recorded).sort()) if (!(file in current)) reasons.push(`removed: ${file}`);
  const days = Math.floor((Date.parse(today) - Date.parse(recordedOn)) / 86_400_000);
  if (days > maxAgeDays) reasons.push(`recorded ${days} days ago, over the ${maxAgeDays} day limit`);
  return reasons;
}
