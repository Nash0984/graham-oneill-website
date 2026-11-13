import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { NODE_VERSION_FILES, validateNodeRuntime } from "./check-node-runtime.mjs";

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

test("the current workspace runtime configuration is aligned on Node 24", () => {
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
    versions: { "apps/portfolio/.nvmrc": "26" },
  });
  assert.match(
    validateNodeRuntime(rootDir).join("\n"),
    /apps\/portfolio\/\.nvmrc must specify Node 24/u,
  );
});
