import fs from "node:fs";
import path from "node:path";

/**
 * Finds a command in the absolute directories of PATH and returns its full path. Relative and empty PATH entries are
 * skipped, so a command cannot resolve to a file in the current directory. Callers pass the returned path to spawnSync.
 */
export function resolveExecutable(name, searchPath = process.env.PATH ?? "") {
  for (const directory of searchPath.split(path.delimiter)) {
    if (!path.isAbsolute(directory)) continue;
    const candidate = path.join(directory, name);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      continue;
    }
  }
  throw new Error(`${name} was not found in an absolute PATH directory.`);
}
