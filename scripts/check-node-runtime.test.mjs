import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  NODE_VERSION_FILES,
  validateActiveNodeRuntime,
  validateNodeRuntime,
} from "./check-node-runtime.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Only child processes receive the simulated version; production has no override.
function versionArgs(version) {
  const source = `Object.defineProperty(process.versions, "node", { value: ${JSON.stringify(version)} });`;
  return ["--import", `data:text/javascript,${encodeURIComponent(source)}`];
}

function makeFixture(t, { engine = ">=24 <25", versions = {} } = {}) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "node-runtime-check-"));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  fs.writeFileSync(
    path.join(rootDir, "package.json"),
    JSON.stringify({ engines: { node: engine } }),
  );

  for (const relativePath of NODE_VERSION_FILES) {
    const filePath = path.join(rootDir, relativePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `${versions[relativePath] ?? "24"}\n`);
  }
  return rootDir;
}

test("the current workspace version files match the declared engine major", () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  assert.deepEqual(validateNodeRuntime(rootDir), []);
});

test("the runtime launcher runs pnpm itself on the declared Node major", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = fs.readFileSync(path.join(rootDir, ".nvmrc"), "utf8").trim();
  const assertion = `if (process.versions.node.split(".")[0] !== ${JSON.stringify(major)}) throw new Error("Wrong package-manager runtime");`;
  const result = spawnSync("bash", ["scripts/with-node-runtime.sh", "pnpm", "--version"], {
    cwd: rootDir,
    encoding: "utf8",
    timeout: 15_000,
    env: { ...process.env, NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(assertion)}` },
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), manifest.packageManager.split("@").at(-1));
});

test("accepts a major-wide range and patch-specific version files", (t) => {
  const rootDir = makeFixture(t, {
    engine: ">=24.0.0 <25.0.0",
    versions: { ".nvmrc": "v24.12.3" },
  });
  assert.deepEqual(validateNodeRuntime(rootDir), []);
});

test("reports an engine range that does not cover the full expected major", (t) => {
  const rootDir = makeFixture(t, { engine: "24.0.0" });
  assert.match(validateNodeRuntime(rootDir).join("\n"), /engines\.node/u);
});

test("reports a version file on a different major", (t) => {
  const rootDir = makeFixture(t, {
    versions: { "apps/portfolio/.nvmrc": "26" },
  });
  assert.match(
    validateNodeRuntime(rootDir).join("\n"),
    /apps\/portfolio\/\.nvmrc must specify Node 24/u,
  );
});

test("accepts the full supported major, not just one patch", (t) => {
  const fixture = makeFixture(t);
  for (const version of ["24.0.0", "24.22.1", "24.99.99"]) {
    assert.deepEqual(validateActiveNodeRuntime(fixture, version), []);
  }
});

test("rejects older, newer, and unrecognized active versions clearly", (t) => {
  const fixture = makeFixture(t);
  for (const version of ["22.22.0", "23.0.0", "25.0.0", "26.0.0", "unknown"]) {
    const errors = validateActiveNodeRuntime(fixture, version);
    assert.equal(errors.length, 1);
    assert.ok(errors[0].includes(version));
    assert.match(errors[0], /requires Node 24 \(>=24 <25\)/u);
    assert.match(errors[0], /nvm use 24/u);
  }
});

test("reads the supported major from engines.node rather than hardcoding it", (t) => {
  const fixture = makeFixture(t, { engine: ">=26.0.0 <27.0.0" });
  assert.deepEqual(validateActiveNodeRuntime(fixture, "26.1.0"), []);
  assert.match(validateActiveNodeRuntime(fixture, "24.22.1")[0], /requires Node 26/u);
  for (const relativePath of NODE_VERSION_FILES) {
    fs.writeFileSync(path.join(fixture, relativePath), "26\n");
  }
  assert.deepEqual(validateNodeRuntime(fixture), []);
});

test("fails closed when the declared runtime is missing, invalid, or unreadable", (t) => {
  for (const engine of [null, "", "24", ">=24 <26", ">=24.1.0 <25"]) {
    const fixture = makeFixture(t, { engine });
    assert.match(validateActiveNodeRuntime(fixture, "24.22.1")[0], /Cannot check/u);
  }
  const fixture = makeFixture(t);
  fs.writeFileSync(path.join(fixture, "package.json"), "{");
  assert.match(validateActiveNodeRuntime(fixture)[0], /Could not read package.json/u);
  fs.rmSync(path.join(fixture, "package.json"));
  assert.match(validateActiveNodeRuntime(fixture)[0], /Could not read package.json/u);
});

test("the preflight CLI is silent on success and exits before the next command on failure", (t) => {
  const fixture = makeFixture(t);
  fs.mkdirSync(path.join(fixture, "scripts"));
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(fixture, "scripts/check-node-runtime.mjs"),
  );
  for (const version of ["24.0.0", "24.22.1", "22.22.0", "26.0.0"]) {
    const result = spawnSync(process.execPath, [
      ...versionArgs(version), "scripts/check-node-runtime.mjs", "--preflight",
    ], { cwd: fixture, encoding: "utf8" });
    assert.equal(result.status, version.startsWith("24.") ? 0 : 1, result.stderr);
    assert.equal(result.stdout, "");
    if (result.status === 0) assert.equal(result.stderr, "");
    else assert.match(result.stderr, /Unsupported Node.js runtime/u);
  }
  const marker = path.join(fixture, "command-ran");
  for (const version of ["22.22.0", "24.22.1"]) {
    const preloader = path.join(fixture, "version.mjs");
    fs.writeFileSync(preloader, `Object.defineProperty(process.versions, "node", { value: "${version}" });`);
    const result = spawnSync("sh", ["-c",
      'node scripts/check-node-runtime.mjs --preflight && node -e "require(\'node:fs\').writeFileSync(\'command-ran\', \'yes\')"',
    ], {
      cwd: fixture,
      encoding: "utf8",
      env: { ...process.env, NODE_OPTIONS: `--import=${preloader}` },
    });
    assert.equal(result.status, version.startsWith("24.") ? 0 : 1, result.stderr);
    assert.equal(fs.existsSync(marker), version.startsWith("24."));
  }
});

test("every development, test, and build package command starts with the preflight", () => {
  const manifests = [
    "package.json",
    "artifacts/api-server/package.json",
    "artifacts/applied-policy-systems/package.json",
    "artifacts/personal-portfolio/package.json",
    "artifacts/mockup-sandbox/package.json",
    "apps/mailer/package.json",
    "apps/portfolio/package.json",
  ];
  for (const manifest of manifests) {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(rootDir, manifest), "utf8"));
    const prefix = manifest === "package.json" ? "" : "../../";
    for (const [name, command] of Object.entries(scripts)) {
      if (!/^(?:dev|test|build)(?::|$)|^(?:ci|coverage)$/u.test(name)) continue;
      assert.ok(
        command.startsWith(`node ${prefix}scripts/check-node-runtime.mjs --preflight && `),
        `${manifest} script "${name}" must stop before running tools on an unsupported Node version`,
      );
    }
  }
});

test("pnpm root and filtered commands reject an unsupported active Node before starting work", (t) => {
  const fixture = makeFixture(t);
  const preloader = path.join(fixture, "version.mjs");
  fs.writeFileSync(preloader,
    'Object.defineProperty(process.versions, "node", { value: "22.22.0" });');
  const commands = [
    ["run", "dev:llc"],
    ["test"],
    ["run", "build"],
    ["--filter", "@workspace/api-server", "run", "dev"],
    ["--filter", "@workspace/personal-portfolio", "test"],
    ["--filter", "@aps/portfolio", "run", "build"],
  ];
  for (const args of commands) {
    const result = spawnSync("pnpm", args, {
      cwd: rootDir,
      encoding: "utf8",
      timeout: 10_000,
      env: { ...process.env, NODE_OPTIONS: `--import=${preloader}` },
    });
    assert.ifError(result.error);
    assert.notEqual(result.status, 0, `pnpm ${args.join(" ")} must fail`);
    assert.match(result.stderr, /Unsupported Node.js runtime "22.22.0"/u);
    assert.match(result.stderr, /requires Node 26/u);
  }
});
