import assert from "node:assert/strict";
import test from "node:test";

import { retryTransient, TransientError } from "./rules-loading/retry-transient.mjs";

const noPause = async () => {};

test("returns the first answer without any pause", async () => {
  const pauses = [];
  const result = await retryTransient(async () => "ok", { sleep: async (ms) => pauses.push(ms) });
  assert.equal(result, "ok");
  assert.deepEqual(pauses, []);
});

test("tries again after a transient failure and returns the later answer", async () => {
  let calls = 0;
  const pauses = [];
  const retries = [];
  const result = await retryTransient(async () => {
    calls += 1;
    if (calls < 3) throw new TransientError(`failure ${calls}`);
    return "ok";
  }, { delaysMs: [10, 20], sleep: async (ms) => pauses.push(ms), onRetry: (error, attempt) => retries.push([error.message, attempt]) });
  assert.equal(result, "ok");
  assert.equal(calls, 3);
  assert.deepEqual(pauses, [10, 20]);
  assert.deepEqual(retries, [["failure 1", 1], ["failure 2", 2]]);
});

test("throws the last transient failure once the pauses are used up", async () => {
  let calls = 0;
  await assert.rejects(retryTransient(async () => {
    calls += 1;
    throw new TransientError(`failure ${calls}`);
  }, { delaysMs: [1, 1], sleep: noPause }), /failure 3/);
  assert.equal(calls, 3);
});

test("does not retry an error that is not transient", async () => {
  let calls = 0;
  await assert.rejects(retryTransient(async () => {
    calls += 1;
    throw new Error("answered 403");
  }, { sleep: noPause }), /answered 403/);
  assert.equal(calls, 1);
});
