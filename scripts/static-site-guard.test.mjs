import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignoredDirs = new Set([".git", "node_modules", "dist", "build", "generated-artifacts", ".cache", ".local"]);
const forbiddenDeps = new Set([
  "drizzle-orm",
  "pg",
  "express",
  "fastify",
  "koa",
  "hono",
  "prisma",
  "@prisma/client",
  "mongoose",
  "better-sqlite3",
  "mysql2",
]);

function walk(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(rootDir, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (ignoredDirs.has(entry.name)) continue;
      found.push({ rel, isDir: true, name: entry.name });
      walk(full, found);
    } else if (entry.isFile()) {
      found.push({ rel, isDir: false, name: entry.name });
    }
  }
  return found;
}

const entries = walk(rootDir);

test("static site contains no .env secret files", () => {
  const envFiles = entries
    .filter((e) => !e.isDir && /^\.env(?:\..+)?$/i.test(e.name) && e.name !== ".env.example")
    .map((e) => e.rel);
  assert.deepEqual(envFiles, [], `Unexpected .env file(s) in static site: ${envFiles.join(", ")}`);
});

test("static site contains no server functions or API server artifacts", () => {
  const serverDirs = entries
    .filter(
      (e) =>
        e.isDir &&
        (e.rel === "artifacts/personal-portfolio/functions" ||
          e.rel === "functions" ||
          e.rel === "artifacts/api-server"),
    )
    .map((e) => e.rel);
  assert.deepEqual(serverDirs, [], `Unexpected server directory in static site: ${serverDirs.join(", ")}`);
});

test("workspace packages declare no database or server runtime dependencies", () => {
  const manifests = entries.filter((e) => !e.isDir && e.name === "package.json");
  const hits = [];
  for (const { rel } of manifests) {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, rel), "utf8"));
    for (const section of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const dep of Object.keys(pkg[section] ?? {})) {
        if (forbiddenDeps.has(dep)) hits.push(`${rel} (${section}): ${dep}`);
      }
    }
  }
  assert.deepEqual(hits, [], `Unexpected server/database dependencies: ${hits.join("; ")}`);
});

test("release security scanner refuses to run without CF_PAGES=1 or --local", () => {
  const env = { ...process.env };
  delete env.CF_PAGES;
  const result = spawnSync("bash", [path.join(rootDir, "scripts/ci/scan.sh")], {
    cwd: rootDir,
    env,
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--local|Cloudflare Pages/i);
});
