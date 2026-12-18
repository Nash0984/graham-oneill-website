import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { resolveExecutable } from "./resolve-executable.mjs";

const ignoredDirectories = new Set([
  "node_modules", "dist", "build", "coverage", "generated-artifacts",
  "out-tsc", "tmp", ".git", ".cache", ".next", ".nuxt", ".output",
  ".svelte-kit", ".turbo", ".vercel", ".expo", ".expo-shared", ".wrangler",
]);
const testDirectoryNames = new Set(["test", "tests", "__tests__"]);
const testFilePattern = /\.(?:test|spec)\.[cm]?[jt]sx?$/iu;
const sourceFilePattern = /\.[cm]?[jt]sx?$/iu;

function getWorkspacePackages(rootDir) {
  const result = spawnSync(resolveExecutable("pnpm"), ["list", "--recursive", "--depth", "-1", "--json"], {
    cwd: rootDir,
    encoding: "utf8",
    timeout: 15_000,
  });
  if (result.error) {
    throw new Error(`Could not discover pnpm workspace packages: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`Could not discover pnpm workspace packages:\n${result.stderr}`);
  }

  return JSON.parse(result.stdout)
    .map((pkg) => path.resolve(rootDir, pkg.path))
    .filter((directory) => directory !== rootDir)
    .map((directory) => ({
      directory,
      manifestPath: path.join(directory, "package.json"),
      relativeDirectory: path.relative(rootDir, directory).split(path.sep).join("/"),
    }));
}

function findAnyFile(directory, packageDirectory, nestedPackages) {
  if (
    directory !== packageDirectory &&
    (nestedPackages.has(directory) || fs.existsSync(path.join(directory, "package.json")))
  ) return null;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (ignoredDirectories.has(entry.name)) continue;
      const nested = findAnyFile(
        path.join(directory, entry.name), packageDirectory, nestedPackages,
      );
      if (nested) return path.posix.join(entry.name, nested);
    } else if (entry.isFile() && sourceFilePattern.test(entry.name)) {
      return entry.name;
    }
  }
  return null;
}

function findTestFile(packageDirectory, nestedPackages) {
  function visit(directory, relativeParts = []) {
    if (
      directory !== packageDirectory &&
      (nestedPackages.has(directory) || fs.existsSync(path.join(directory, "package.json")))
    ) return null;

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (ignoredDirectories.has(entry.name)) continue;
        const childParts = [...relativeParts, entry.name];
        if (testDirectoryNames.has(entry.name)) {
          const testFile = findAnyFile(fullPath, packageDirectory, nestedPackages);
          if (testFile) return path.posix.join(...childParts, testFile);
        }
        const result = visit(fullPath, childParts);
        if (result) return result;
      } else if (entry.isFile() && testFilePattern.test(entry.name)) {
        return path.posix.join(...relativeParts, entry.name);
      }
    }
    return null;
  }

  return visit(packageDirectory);
}

export function findWorkspacePackagesWithoutTestScript(rootDir) {
  const packages = getWorkspacePackages(rootDir);
  const nestedPackages = new Set(packages.map(({ directory }) => directory));
  const missing = [];

  for (const workspacePackage of packages) {
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(workspacePackage.manifestPath, "utf8"));
    } catch (error) {
      throw new Error(
        `Could not read ${workspacePackage.relativeDirectory}/package.json: ${error.message}`,
      );
    }
    if (typeof manifest.scripts?.test === "string" && manifest.scripts.test.trim()) continue;

    const testFile = findTestFile(workspacePackage.directory, nestedPackages);
    if (testFile) {
      missing.push({
        name: manifest.name ?? workspacePackage.relativeDirectory,
        manifest: `${workspacePackage.relativeDirectory}/package.json`,
        testFile: `${workspacePackage.relativeDirectory}/${testFile}`,
      });
    }
  }

  return missing;
}

const scriptPath = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const rootDir = path.resolve(path.dirname(scriptPath), "..");
  try {
    const missing = findWorkspacePackagesWithoutTestScript(rootDir);
    if (missing.length) {
      console.error([
        "Workspace packages contain tests but do not define a package-level scripts.test:",
        ...missing.map(({ name, manifest, testFile }) =>
          `- ${name} (${manifest}) contains ${testFile}`,
        ),
        "Add a test script, or remove intentionally excluded packages from pnpm-workspace.yaml.",
      ].join("\n"));
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
