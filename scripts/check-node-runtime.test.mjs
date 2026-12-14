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
const manifests = [
  "package.json",
  "artifacts/personal-portfolio/package.json",
  "scripts/package.json",
];
const checkCommands = manifests.flatMap((manifest) => {
  const { name: packageName, scripts } = JSON.parse(
    fs.readFileSync(path.join(rootDir, manifest), "utf8"),
  );
  return Object.keys(scripts)
    .filter((name) => /^(?:lint|typecheck)(?::|$)|^codegen$/u.test(name))
    .map((name) => ({
      manifest,
      name,
      args: manifest === "package.json"
        ? ["run", name]
        : ["--filter", packageName, "run", name],
    }));
});

// Only child processes receive the simulated version; production has no override.
function versionArgs(version) {
  const source = `Object.defineProperty(process.versions, "node", { value: ${JSON.stringify(version)} });`;
  return ["--import", `data:text/javascript,${encodeURIComponent(source)}`];
}

function readDeclaredMajor(workspaceRoot) {
  const { engines } = JSON.parse(
    fs.readFileSync(path.join(workspaceRoot, "package.json"), "utf8"),
  );
  const range = typeof engines?.node === "string" ? engines.node.trim() : "";
  const match = /^>=(\d+)(?:\.0\.0)?\s+<(\d+)(?:\.0\.0)?$/u.exec(range);
  assert.ok(
    match && Number(match[2]) === Number(match[1]) + 1,
    `Expected package.json engines.node to declare a single major range, found ${JSON.stringify(engines?.node)}`,
  );
  return Number(match[1]);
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
    versions: { ".nvmrc": "26" },
  });
  assert.match(
    validateNodeRuntime(rootDir).join("\n"),
    /\.nvmrc must specify Node 24/u,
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

test("the full runtime CLI reports version-file drift and confirms aligned files", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, {
    engine: manifest.engines.node,
    versions: { ".nvmrc": String(major + 1) },
  });
  const scriptsDirectory = path.join(fixture, "scripts");
  fs.mkdirSync(scriptsDirectory);
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(scriptsDirectory, "check-node-runtime.mjs"),
  );

  const runFullCheck = (activeVersion) => spawnSync(process.execPath, [
    ...versionArgs(activeVersion),
    "scripts/check-node-runtime.mjs",
  ], { cwd: fixture, encoding: "utf8" });

  const mismatch = runFullCheck(`${major}.0.0`);
  assert.equal(mismatch.status, 1, mismatch.stderr);
  assert.match(mismatch.stderr, new RegExp(`\\.nvmrc must specify Node ${major};`, "u"));
  assert.equal(mismatch.stdout, "");

  fs.writeFileSync(path.join(fixture, ".nvmrc"), `${major}\n`);
  const unsupportedActiveRuntime = runFullCheck(`${major + 1}.0.0`);
  assert.equal(unsupportedActiveRuntime.status, 1, unsupportedActiveRuntime.stderr);
  assert.match(
    unsupportedActiveRuntime.stderr,
    new RegExp(`Unsupported Node\\.js runtime "${major + 1}\\.0\\.0"`, "u"),
  );
  assert.equal(unsupportedActiveRuntime.stdout, "");

  const aligned = runFullCheck(`${major}.0.0`);
  assert.equal(aligned.status, 0, aligned.stderr);
  assert.equal(aligned.stderr, "");
  assert.match(
    aligned.stdout,
    /Node runtime configuration is aligned with package\.json engines\.node\./u,
  );
});

test("the full runtime CLI validates its fixture when invoked from another directory", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, {
    engine: manifest.engines.node,
    versions: { ".nvmrc": String(major) },
  });
  const scriptsDirectory = path.join(fixture, "scripts");
  fs.mkdirSync(scriptsDirectory);
  const checkerPath = path.join(scriptsDirectory, "check-node-runtime.mjs");
  fs.copyFileSync(path.join(rootDir, "scripts/check-node-runtime.mjs"), checkerPath);

  const callerDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "node-runtime-caller-"));
  t.after(() => fs.rmSync(callerDirectory, { recursive: true, force: true }));
  fs.writeFileSync(
    path.join(callerDirectory, "package.json"),
    JSON.stringify({ engines: { node: ">=24 <25" } }),
  );
  fs.writeFileSync(path.join(callerDirectory, ".nvmrc"), "24\n");

  const runFromCallerDirectory = () => spawnSync(
    process.execPath,
    [...versionArgs(`${major}.0.0`), checkerPath],
    { cwd: callerDirectory, encoding: "utf8" },
  );

  const aligned = runFromCallerDirectory();
  assert.equal(aligned.status, 0, aligned.stderr);
  assert.equal(aligned.stderr, "");
  assert.match(
    aligned.stdout,
    /Node runtime configuration is aligned with package\.json engines\.node\./u,
  );

  fs.writeFileSync(path.join(fixture, ".nvmrc"), `${major + 1}\n`);
  const mismatch = runFromCallerDirectory();
  assert.equal(mismatch.status, 1, mismatch.stderr);
  assert.match(
    mismatch.stderr,
    new RegExp(`\\.nvmrc must specify Node ${major};`, "u"),
  );
  assert.equal(mismatch.stdout, "");
});

test("the full runtime CLI explains an invalid engines.node range", (t) => {
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, {
    engine: `>=${major} <${major + 2}`,
    versions: { ".nvmrc": String(major) },
  });
  const scriptsDirectory = path.join(fixture, "scripts");
  fs.mkdirSync(scriptsDirectory);
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(scriptsDirectory, "check-node-runtime.mjs"),
  );

  const result = spawnSync(process.execPath, [
    ...versionArgs(`${major}.0.0`),
    "scripts/check-node-runtime.mjs",
  ], { cwd: fixture, encoding: "utf8" });

  assert.equal(result.status, 1, result.stderr);
  assert.match(
    result.stderr,
    /package\.json engines\.node must allow one full Node major/u,
  );
  assert.equal(result.stdout, "");
});

test("the full runtime CLI reports missing and malformed .nvmrc files", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, {
    engine: manifest.engines.node,
    versions: { ".nvmrc": String(major) },
  });
  const scriptsDirectory = path.join(fixture, "scripts");
  fs.mkdirSync(scriptsDirectory);
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(scriptsDirectory, "check-node-runtime.mjs"),
  );

  const runFullCheck = () => spawnSync(process.execPath, [
    ...versionArgs(`${major}.0.0`),
    "scripts/check-node-runtime.mjs",
  ], { cwd: fixture, encoding: "utf8" });
  const versionFile = path.join(fixture, ".nvmrc");

  fs.rmSync(versionFile);
  const missing = runFullCheck();
  assert.equal(missing.status, 1, missing.stderr);
  assert.match(missing.stderr, /Could not read \.nvmrc/u);
  assert.equal(missing.stdout, "");

  fs.writeFileSync(versionFile, "not-a-version\n");
  const malformed = runFullCheck();
  assert.equal(malformed.status, 1, malformed.stderr);
  assert.match(
    malformed.stderr,
    new RegExp(`\\.nvmrc must specify Node ${major}; found "not-a-version"`, "u"),
  );
  assert.equal(malformed.stdout, "");
});

test("the full runtime CLI reports missing and invalid package manifests", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const cases = [
    {
      name: "a missing package.json",
      engine: manifest.engines.node,
      removeManifest: true,
      diagnostic: /Could not read package\.json/u,
    },
    {
      name: "an invalid engines.node range",
      engine: `>=${major} <${major + 2}`,
      removeManifest: false,
      diagnostic: /package\.json engines\.node must allow one full Node major/u,
    },
    {
      name: "malformed package.json JSON",
      engine: manifest.engines.node,
      malformedManifest: true,
      diagnostic: /Could not read package\.json/u,
    },
  ];

  for (const scenario of cases) {
    const fixture = makeFixture(t, {
      engine: scenario.engine,
      versions: { ".nvmrc": String(major) },
    });
    const scriptsDirectory = path.join(fixture, "scripts");
    fs.mkdirSync(scriptsDirectory);
    fs.copyFileSync(
      path.join(rootDir, "scripts/check-node-runtime.mjs"),
      path.join(scriptsDirectory, "check-node-runtime.mjs"),
    );

    if (scenario.removeManifest) {
      fs.rmSync(path.join(fixture, "package.json"));
    }
    if (scenario.malformedManifest) {
      fs.writeFileSync(path.join(fixture, "package.json"), "{");
    }

    const result = spawnSync(process.execPath, [
      ...versionArgs(`${major}.0.0`),
      "scripts/check-node-runtime.mjs",
    ], { cwd: fixture, encoding: "utf8" });
    assert.equal(result.status, 1, `${scenario.name}: ${result.stderr}`);
    assert.match(result.stderr, scenario.diagnostic, scenario.name);
    assert.equal(result.stdout, "", scenario.name);
  }
});

test("the root pnpm runtime command rejects an invalid .nvmrc", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, {
    engine: manifest.engines.node,
    versions: { ".nvmrc": "not-a-version" },
  });
  const fixtureManifest = JSON.parse(
    fs.readFileSync(path.join(fixture, "package.json"), "utf8"),
  );
  fixtureManifest.packageManager = manifest.packageManager;
  fixtureManifest.scripts = {
    "check:node-runtime": manifest.scripts["check:node-runtime"],
  };
  fs.writeFileSync(
    path.join(fixture, "package.json"),
    JSON.stringify(fixtureManifest),
  );
  fs.mkdirSync(path.join(fixture, "scripts"));
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(fixture, "scripts/check-node-runtime.mjs"),
  );

  const preloader = path.join(fixture, "version.mjs");
  fs.writeFileSync(
    preloader,
    `Object.defineProperty(process.versions, "node", { value: ${JSON.stringify(`${major}.0.0`)} });`,
  );
  const result = spawnSync("pnpm", ["run", "check:node-runtime"], {
    cwd: fixture,
    encoding: "utf8",
    timeout: 15_000,
    env: { ...process.env, NODE_OPTIONS: `--import=${preloader}` },
  });

  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 1, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /> node scripts\/check-node-runtime\.mjs/u);
  assert.match(
    result.stderr,
    new RegExp(`\\.nvmrc must specify Node ${major}; found "not-a-version"`, "u"),
  );
});

test("the root pnpm runtime command rejects an unsupported active Node", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, {
    engine: manifest.engines.node,
    versions: Object.fromEntries(
      NODE_VERSION_FILES.map((relativePath) => [relativePath, String(major)]),
    ),
  });
  const fixtureManifest = JSON.parse(
    fs.readFileSync(path.join(fixture, "package.json"), "utf8"),
  );
  fixtureManifest.packageManager = manifest.packageManager;
  fixtureManifest.scripts = {
    "check:node-runtime": manifest.scripts["check:node-runtime"],
  };
  fs.writeFileSync(
    path.join(fixture, "package.json"),
    JSON.stringify(fixtureManifest),
  );
  fs.mkdirSync(path.join(fixture, "scripts"));
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(fixture, "scripts/check-node-runtime.mjs"),
  );
  assert.deepEqual(validateNodeRuntime(fixture), []);

  const preloader = path.join(fixture, "version.mjs");
  for (const unsupportedVersion of [`${major - 1}.0.0`, `${major + 1}.0.0`]) {
    fs.writeFileSync(
      preloader,
      `Object.defineProperty(process.versions, "node", { value: ${JSON.stringify(unsupportedVersion)} });`,
    );
    const result = spawnSync("pnpm", ["run", "check:node-runtime"], {
      cwd: fixture,
      encoding: "utf8",
      timeout: 15_000,
      env: { ...process.env, NODE_OPTIONS: `--import=${preloader}` },
    });

    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 1, `${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /> node scripts\/check-node-runtime\.mjs/u);
    assert.doesNotMatch(
      result.stdout,
      /Node runtime configuration is aligned with package\.json engines\.node\./u,
    );
    assert.ok(
      result.stderr.includes(`Unsupported Node.js runtime "${unsupportedVersion}"`),
      result.stderr,
    );
    assert.match(result.stderr, new RegExp(`requires Node ${major}\\b`, "u"));
  }
});

test("every CI, development, test, build, lint, typecheck, codegen, and root standalone command starts with the preflight", () => {
  for (const manifest of manifests) {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(rootDir, manifest), "utf8"));
    const relativeGuard = path.posix.relative(
      path.posix.dirname(manifest), "scripts/check-node-runtime.mjs",
    );
    const guard = relativeGuard.includes("/") ? relativeGuard : `./${relativeGuard}`;
    for (const [name, command] of Object.entries(scripts)) {
      if (manifest === "package.json") {
        if (name === "preinstall") continue;
        if (name === "check:node-runtime") {
          assert.equal(command, `node ${guard}`);
          continue;
        }
      } else if (!/^(?:dev|test|build|lint|typecheck|ci)(?::|$)|^(?:coverage|codegen)$/u.test(name)) {
        continue;
      }
      assert.ok(
        command.startsWith(`node ${guard} --preflight && `),
        `${manifest} script "${name}" must stop before running tools on an unsupported Node version`,
      );
    }
  }
});

test("pnpm root and filtered commands reject an unsupported active Node before starting work", (t) => {
  const expectedMajor = readDeclaredMajor(rootDir);
  const unsupportedVersion = `${expectedMajor - 1}.0.0`;
  const fixture = makeFixture(t);
  const preloader = path.join(fixture, "version.mjs");
  fs.writeFileSync(preloader,
    `Object.defineProperty(process.versions, "node", { value: ${JSON.stringify(unsupportedVersion)} });`);
  const commands = [
    ["run", "dev"],
    ["test"],
    ["run", "build"],
    ["run", "ci:cloudflare"],
    ["run", "check:licenses"],
    ["run", "check:agent-memory"],
    ["run", "check:dependencies"],
    ["run", "licenses:report"],
    ["run", "rules:fetch"],
    ["run", "claims:check-links"],
    ["--filter", "@workspace/personal-portfolio", "test"],
    ...checkCommands.map(({ args }) => args),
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
    assert.ok(
      result.stderr.includes(`Unsupported Node.js runtime "${unsupportedVersion}"`),
      result.stderr,
    );
    assert.match(result.stderr, new RegExp(`requires Node ${expectedMajor}\\b`, "u"));
  }
});

test("root CI stops at a failed prerequisite and run in order on success", (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const fixture = makeFixture(t, { engine: manifest.engines.node });
  const scriptsDirectory = path.join(fixture, "scripts");
  fs.mkdirSync(scriptsDirectory, { recursive: true });
  fs.copyFileSync(path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(scriptsDirectory, "check-node-runtime.mjs"));
  fs.writeFileSync(path.join(scriptsDirectory, "record-stage.mjs"), `
    import { appendFileSync } from "node:fs";
    const stage = process.argv[2];
    appendFileSync(process.env.STAGE_LOG, stage + "\\n");
    if (stage === process.env.STAGE_TO_FAIL) {
      console.error("Intentional failure: " + stage);
      process.exitCode = 29;
    }
  `);
  fs.writeFileSync(path.join(fixture, "pnpm-workspace.yaml"),
    "packages:\n  - artifacts/*\n");
  const stages = [
    "typecheck",
    "lint",
    "check:licenses",
    "check:agent-memory",
    "test",
    "build",
  ];
  fs.writeFileSync(path.join(fixture, "package.json"), JSON.stringify({
    name: manifest.name,
    engines: manifest.engines,
    packageManager: manifest.packageManager,
    private: true,
    scripts: {
      ci: manifest.scripts.ci,
      ...Object.fromEntries(
        stages.map((stage) => [stage, `node scripts/record-stage.mjs ${stage}`]),
      ),
    },
  }));

  const cases = [
    ...stages.map((stage, index) => ["ci", stage, stages.slice(0, index + 1)]),
    ["ci", "", stages],
  ];
  for (const [index, [command, failStage, expectedStages]] of cases.entries()) {
    const marker = path.join(fixture, `stages-${index}.log`);
    const result = spawnSync("pnpm", ["run", command], {
      cwd: fixture,
      encoding: "utf8",
      timeout: 15_000,
      env: { ...process.env, STAGE_LOG: marker, STAGE_TO_FAIL: failStage },
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    const output = `${result.stdout}\n${result.stderr}`;
    if (failStage) {
      assert.notEqual(result.status, 0, output);
      assert.ok(output.includes(`Intentional failure: ${failStage}`), output);
    } else {
      assert.equal(result.status, 0, output);
    }
    assert.deepEqual(fs.readFileSync(marker, "utf8").trimEnd().split("\n"), expectedStages);
  }
});

test("lint, typecheck, and codegen invoke tools only on supported Node versions", (t) => {
  // Use the actual manifest commands in an isolated workspace. Tool stand-ins
  // prove reachability without regenerating API files or compiling the repo.
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const major = readDeclaredMajor(rootDir);
  const fixture = makeFixture(t, { engine: manifest.engines.node });
  for (const relativePath of manifests) {
    const destination = path.join(fixture, relativePath);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    const { name, scripts } = JSON.parse(
      fs.readFileSync(path.join(rootDir, relativePath), "utf8"),
    );
    fs.writeFileSync(destination, JSON.stringify({
      name, scripts, private: true,
      ...(relativePath === "package.json" ? { engines: manifest.engines } : {}),
    }));
  }
  fs.writeFileSync(path.join(fixture, "pnpm-workspace.yaml"),
    "packages:\n  - artifacts/*\n  - apps/*\n  - lib/*\n  - scripts\n");
  fs.copyFileSync(
    path.join(rootDir, "scripts/check-node-runtime.mjs"),
    path.join(fixture, "scripts/check-node-runtime.mjs"),
  );
  const binDir = path.join(fixture, "bin");
  fs.mkdirSync(binDir);
  const marker = path.join(fixture, "tools-ran");
  for (const tool of ["tsc", "eslint", "orval"]) {
    fs.writeFileSync(path.join(binDir, tool),
      `#!/bin/sh\nprintf '%s\\n' '${tool}' >> "$NODE_RUNTIME_TOOL_MARKER"\n`,
      { mode: 0o755 });
  }
  const preloader = path.join(fixture, "version.mjs");
  for (const version of [`${major - 1}.0.0`, `${major + 1}.0.0`, `${major}.0.0`, `${major}.99.99`]) {
    fs.writeFileSync(preloader,
      `Object.defineProperty(process.versions, "node", { value: ${JSON.stringify(version)} });`);
    const supported = version.split(".")[0] === String(major);
    for (const { args } of checkCommands) {
      fs.rmSync(marker, { force: true });
      const result = spawnSync("pnpm", args, {
        cwd: fixture,
        encoding: "utf8",
        timeout: 15_000,
        env: {
          ...process.env,
          PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
          NODE_OPTIONS: `--import=${preloader}`,
          NODE_RUNTIME_TOOL_MARKER: marker,
        },
      });
      const context = `Node ${version}: pnpm ${args.join(" ")}\n${result.stdout}\n${result.stderr}`;
      assert.ifError(result.error);
      if (supported) {
        assert.equal(result.status, 0, context);
        assert.ok(fs.existsSync(marker), `Tools must run: ${context}`);
        if (args.at(-1) === "codegen") {
          assert.equal(fs.readFileSync(marker, "utf8"), "orval\ntsc\n", context);
        }
      } else {
        assert.notEqual(result.status, 0, context);
        assert.match(result.stderr, /Unsupported Node.js runtime/u, context);
        assert.equal(fs.existsSync(marker), false, `Tools must not run: ${context}`);
      }
    }
  }
});
