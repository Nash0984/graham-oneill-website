import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findWorkspacePackagesWithoutTestScript } from "./check-workspace-tests.mjs";
import { findUncoveredTests } from "./check-test-coverage.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeFixture(t) {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "workspace-test-guards-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.writeFileSync(path.join(fixture, "package.json"), JSON.stringify({ name: "fixture-root", private: true }));
  return fixture;
}

test("test coverage matching detects a file omitted by a package command", (t) => {
  const fixture = makeFixture(t);
  const packageDir = path.join(fixture, "package");
  fs.mkdirSync(path.join(packageDir, "tests", "nested"), { recursive: true });
  fs.mkdirSync(path.join(packageDir, "misc"), { recursive: true });
  for (const file of [
    "tests/unit.test.mjs",
    "tests/nested/omitted.test.mjs",
    "misc/another-omitted.test.mjs",
  ]) {
    fs.writeFileSync(path.join(packageDir, file), "");
  }

  assert.deepEqual(
    findUncoveredTests(packageDir, 'node --test "tests/*.test.mjs"'),
    ["misc/another-omitted.test.mjs", "tests/nested/omitted.test.mjs"],
  );
  assert.deepEqual(
    findUncoveredTests(packageDir, 'node --test "tests/**/*.test.mjs"'),
    ["misc/another-omitted.test.mjs"],
  );
  assert.deepEqual(
    findUncoveredTests(packageDir, 'node --test "tests/**/*.test.mjs"', { commandScoped: true }),
    [],
  );
  assert.deepEqual(
    findUncoveredTests(packageDir, "vitest run"),
    [],
    "package-specific runners without Node's explicit test globs remain unchanged",
  );
});

test("test coverage check reports only configured packages with test files but no test script", (t) => {
  const fixture = makeFixture(t);
  fs.writeFileSync(path.join(fixture, "pnpm-workspace.yaml"), [
    "packages:",
    "  - 'packages/*'",
    "  - 'packages/container/nested'",
    "  - '!packages/excluded'",
    "  - '!packages/container/nested'",
    "",
  ].join("\n"));

  const createPackage = (directory, { name, scripts } = {}) => {
    const packageDir = path.join(fixture, directory);
    fs.mkdirSync(packageDir, { recursive: true });
    fs.writeFileSync(path.join(packageDir, "package.json"), JSON.stringify({
      name: name ?? `@fixture/${directory.replaceAll("/", "-")}`,
      scripts: scripts ?? {},
    }));
    return packageDir;
  };
  const missingScript = createPackage("packages/missing-script");
  fs.mkdirSync(path.join(missingScript, "tests"));
  fs.writeFileSync(path.join(missingScript, "tests", "smoke.mjs"), "");

  const withScript = createPackage("packages/with-script", {
    scripts: { test: "node --test" },
  });
  fs.writeFileSync(path.join(withScript, "suite.test.mjs"), "");
  createPackage("packages/no-tests");

  const excluded = createPackage("packages/excluded");
  fs.writeFileSync(path.join(excluded, "hidden.test.mjs"), "");
  createPackage("packages/container");
  const nestedExcluded = createPackage("packages/container/nested");
  fs.mkdirSync(path.join(nestedExcluded, "tests"));
  fs.writeFileSync(path.join(nestedExcluded, "tests", "hidden.mjs"), "");
  const unconfigured = createPackage("outside/unconfigured");
  fs.writeFileSync(path.join(unconfigured, "hidden.test.mjs"), "");

  const missing = findWorkspacePackagesWithoutTestScript(fixture);
  assert.deepEqual(missing, [{
    name: "@fixture/packages-missing-script",
    manifest: "packages/missing-script/package.json",
    testFile: "packages/missing-script/tests/smoke.mjs",
  }]);

  fs.mkdirSync(path.join(fixture, "scripts"));
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-workspace-tests.mjs"),
    path.join(fixture, "scripts/check-workspace-tests.mjs"),
  );
  fs.copyFileSync(
    path.join(rootDir, "scripts/resolve-executable.mjs"),
    path.join(fixture, "scripts/resolve-executable.mjs"),
  );
  const result = spawnSync(process.execPath, ["scripts/check-workspace-tests.mjs"], {
    cwd: fixture,
    encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stdout);
  assert.match(
    result.stderr,
    /@fixture\/packages-missing-script .*contains packages\/missing-script\/tests\/smoke\.mjs/u,
  );
  assert.doesNotMatch(result.stderr, /packages\/excluded|outside\/unconfigured/u);
});

test("the test coverage check reports omitted package tests and honors workspace exclusions", (t) => {
  const fixture = makeFixture(t);
  fs.writeFileSync(path.join(fixture, "pnpm-workspace.yaml"), [
    "packages:",
    "  - 'packages/*'",
    "  - '!packages/excluded'",
    "",
  ].join("\n"));
  const checker = path.join(fixture, "scripts", "check-test-coverage.mjs");
  fs.mkdirSync(path.dirname(checker), { recursive: true });
  fs.copyFileSync(path.join(rootDir, "scripts/check-test-coverage.mjs"), checker);
  fs.copyFileSync(path.join(rootDir, "scripts/resolve-executable.mjs"), path.join(fixture, "scripts", "resolve-executable.mjs"));

  const addPackage = (directory, command) => {
    const packageDir = path.join(fixture, directory);
    fs.mkdirSync(path.join(packageDir, "tests"), { recursive: true });
    fs.writeFileSync(path.join(packageDir, "package.json"), JSON.stringify({
      name: `@fixture/${directory.replaceAll("/", "-")}`,
      scripts: { test: command },
    }));
    fs.writeFileSync(path.join(packageDir, "tests", "included.test.mjs"), "");
    fs.writeFileSync(path.join(packageDir, "tests", "omitted.test.mjs"), "");
  };

  addPackage("packages/audited", "node --test tests/included.test.mjs");
  addPackage("packages/excluded", "node --test tests/included.test.mjs");
  addPackage("outside-workspace", "node --test tests/included.test.mjs");
  const runCheck = () => spawnSync(process.execPath, [checker], {
    cwd: fixture,
    encoding: "utf8",
    timeout: 15_000,
  });

  const failed = runCheck();
  assert.equal(failed.status, 1, `${failed.stdout}\n${failed.stderr}`);
  assert.match(failed.stderr, /packages\/audited\/package\.json: test file "tests\/omitted\.test\.mjs"/u);
  assert.doesNotMatch(failed.stderr, /packages\/excluded|outside-workspace/u);

  const auditedManifest = path.join(fixture, "packages/audited/package.json");
  const audited = JSON.parse(fs.readFileSync(auditedManifest, "utf8"));
  audited.scripts.test = "node --test tests/*.test.mjs";
  fs.writeFileSync(auditedManifest, JSON.stringify(audited));
  const passed = runCheck();
  assert.equal(passed.status, 0, `${passed.stdout}\n${passed.stderr}`);
  assert.equal(passed.stderr, "");
});

test("the root test command runs both guards before every package's tests", () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const steps = scripts.test.split("&&").map((step) => step.trim());
  const guards = steps.indexOf("node scripts/check-workspace-tests.mjs");
  const coverage = steps.indexOf("node scripts/check-test-coverage.mjs");
  const packages = steps.findIndex((step) => /^pnpm -r\b.*\brun test$/u.test(step));
  assert.ok(guards >= 0 && coverage > guards && packages > coverage, scripts.test);
});
