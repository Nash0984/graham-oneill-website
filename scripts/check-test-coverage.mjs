import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveExecutable } from "./resolve-executable.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignoredDirectories = new Set([
  "node_modules", "dist", "build", "coverage", "generated-artifacts",
  "out-tsc", "tmp", ".git", ".cache", ".next", ".nuxt", ".output",
  ".svelte-kit", ".turbo", ".vercel", ".expo", ".expo-shared", ".wrangler", ".site-dev",
]);
const testFilePattern = /(?:\.test|\.spec)\.[cm]?[jt]sx?$/u;
const shellOperators = new Set(["&&", "||", ";", "|"]);

function tokenizeShell(command) {
  const tokens = [];
  const pattern = /'([^']*)'|"((?:\\.|[^"])*)"|(\\.)|(\S+)/gu;
  for (const match of command.matchAll(pattern)) {
    tokens.push(match[1] ?? match[2]?.replaceAll('\\"', '"') ?? match[3]?.slice(1) ?? match[4]);
  }
  return tokens;
}

function globToRegExp(pattern) {
  let source = "^";
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (character === "*" && pattern[index + 1] === "*") {
      index += 1;
      if (pattern[index + 1] === "/") {
        index += 1;
        source += "(?:.*/)?";
      } else {
        source += ".*";
      }
    } else if (character === "*") {
      source += "[^/]*";
    } else if (character === "?") {
      source += "[^/]";
    } else {
      source += character.replace(/[|\\{}()[\]^$+?.]/gu, "\\$&");
    }
  }
  return new RegExp(`${source}$`, "u");
}

function nodeTestPatterns(command) {
  const tokens = tokenizeShell(command);
  const patterns = [];
  let discoversAutomatically = false;

  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index] !== "--test") continue;
    const argumentsAfterTest = [];
    for (let next = index + 1; next < tokens.length && !shellOperators.has(tokens[next]); next += 1) {
      argumentsAfterTest.push(tokens[next]);
    }
    const files = argumentsAfterTest.filter((argument) =>
      !argument.startsWith("-") &&
      (testFilePattern.test(argument) || /[*?]/u.test(argument)),
    );
    if (files.length === 0) discoversAutomatically = true;
    patterns.push(...files);
  }

  return { patterns, discoversAutomatically };
}

function collectTestFiles(packageDir, scopes) {
  const files = [];
  const packageRoot = path.resolve(packageDir);
  const visit = (directory, relativeDirectory = "", isScopeRoot = false) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
      const relativePath = relativeDirectory
        ? `${relativeDirectory}/${entry.name}`
        : entry.name;
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!isScopeRoot && fs.existsSync(path.join(fullPath, "package.json"))) continue;
        visit(fullPath, relativePath);
      }
      else if (entry.isFile() && testFilePattern.test(entry.name)) files.push(relativePath);
    }
  };
  for (const scope of scopes) {
    const scopePath = path.resolve(packageRoot, scope);
    if (scopePath !== packageRoot && !scopePath.startsWith(`${packageRoot}${path.sep}`)) continue;
    if (!fs.existsSync(scopePath) || !fs.statSync(scopePath).isDirectory()) continue;
    visit(scopePath, path.relative(packageRoot, scopePath).split(path.sep).join("/"), true);
  }
  return files.toSorted((a, b) => a.localeCompare(b));
}

export function findUncoveredTests(packageDir, command, { commandScoped = false } = {}) {
  const { patterns, discoversAutomatically } = nodeTestPatterns(command);
  if (patterns.length === 0 || discoversAutomatically) return [];
  const normalizedPatterns = patterns.map((pattern) => pattern.replaceAll("\\", "/").replace(/^\.\//u, ""));
  const scopes = commandScoped ? new Set(normalizedPatterns.map((pattern) => {
    const wildcardIndex = pattern.search(/[*?]/u);
    if (wildcardIndex === -1) return path.posix.dirname(pattern);
    const prefix = pattern.slice(0, wildcardIndex);
    const separator = prefix.lastIndexOf("/");
    return separator === -1 ? "." : prefix.slice(0, separator) || ".";
  })) : new Set(["."]);
  const matchers = normalizedPatterns.map(globToRegExp);
  return collectTestFiles(packageDir, scopes)
    .filter((file) => !matchers.some((matcher) => matcher.test(file)));
}

export function checkTestCoverage(workspaceDir = rootDir) {
  const discovery = spawnSync(resolveExecutable("pnpm"), ["list", "--recursive", "--depth", "-1", "--json"], {
    cwd: workspaceDir,
    encoding: "utf8",
    timeout: 15_000,
  });
  if (discovery.error || discovery.status !== 0) {
    throw new Error(
      `Workspace discovery failed:\n${discovery.stderr || discovery.error?.message || "unknown error"}`,
    );
  }

  const manifests = new Set(["package.json"]);
  for (const pkg of JSON.parse(discovery.stdout)) {
    const relativeDirectory = path.relative(workspaceDir, pkg.path)
      .split(path.sep).join("/");
    if (relativeDirectory.split("/").some((part) => ignoredDirectories.has(part))) continue;
    manifests.add(path.posix.join(relativeDirectory, "package.json"));
  }

  const errors = [];
  for (const manifest of [...manifests].toSorted((a, b) => a.localeCompare(b))) {
    const manifestPath = path.join(workspaceDir, manifest);
    const { scripts = {} } = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (typeof scripts.test !== "string") continue;
    const uncovered = findUncoveredTests(path.dirname(manifestPath), scripts.test, {
      commandScoped: manifest === "package.json",
    });
    for (const file of uncovered) {
      errors.push(`${manifest}: test file "${file}" is not matched by its node --test command`);
    }
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = checkTestCoverage();
  if (errors.length > 0) {
    console.error(`Test coverage check failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
    process.exitCode = 1;
  }
}
