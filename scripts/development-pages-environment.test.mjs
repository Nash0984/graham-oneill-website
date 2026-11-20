import test from "node:test";
import assert from "node:assert/strict";
import { pagesEnvironment } from "./development-pages-environment.mjs";

test("Pages receives only the Gemini secret, never unrelated secrets or loader settings", () => {
  const env = pagesEnvironment({
    PATH: "/bin", HOME: "/home/example", GEMINI_API_KEY: "test-only", SESSION_SECRET: "private",
    REPL_IDENTITY: "private", CLOUDFLARE_API_TOKEN: "private", NODE_OPTIONS: "--inspect",
    LD_LIBRARY_PATH: "/example/toolchain/lib",
  });
  assert.equal(env.GEMINI_API_KEY, "test-only");
  assert.equal(env.CLOUDFLARE_INCLUDE_PROCESS_ENV, "true");
  assert.equal(env.PATH, "/bin");
  for (const name of ["SESSION_SECRET", "REPL_IDENTITY", "CLOUDFLARE_API_TOKEN", "NODE_OPTIONS", "LD_LIBRARY_PATH"]) {
    assert.equal(env[name], undefined);
  }
  assert.equal(pagesEnvironment({}).GEMINI_API_KEY, undefined);
});
