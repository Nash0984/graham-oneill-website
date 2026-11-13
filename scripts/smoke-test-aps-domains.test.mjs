import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  APS_PRODUCTION_DOMAINS,
  formatApsSmokeTestReport,
  smokeTestApsDomains,
} from "./smoke-test-aps-domains.mjs";

const LLC_PAGE = `<!doctype html>
<title>Applied Policy Systems | Tax filing and public-benefit systems</title>
<meta property="og:site_name" content="Applied Policy Systems" />`;

describe("smokeTestApsDomains", () => {
  test("requests both production domains and accepts the expected LLC page", async () => {
    const requested = [];
    const results = await smokeTestApsDomains({
      fetchImpl: async (url, options) => {
        requested.push(url);
        assert.equal(options.method, "GET");
        assert.equal(options.redirect, "follow");
        return new Response(LLC_PAGE, { status: 200 });
      },
    });

    assert.deepEqual(requested, APS_PRODUCTION_DOMAINS);
    assert.deepEqual(results.map((result) => result.ok), [true, true]);
  });

  test("reports the affected domain for HTTP and unexpected-content failures", async () => {
    const results = await smokeTestApsDomains({
      fetchImpl: async (url) => url === APS_PRODUCTION_DOMAINS[0]
        ? new Response("unavailable", { status: 503 })
        : new Response("<title>Different site</title>", { status: 200 }),
    });

    assert.deepEqual(results.map((result) => result.ok), [false, false]);
    const report = formatApsSmokeTestReport(results);
    assert.match(report, /FAIL https:\/\/appliedpolicysystems\.com\/ — HTTP 503/);
    assert.match(report, /FAIL https:\/\/www\.appliedpolicysystems\.com\/ — HTTP 200, but the Applied Policy Systems LLC page markers were missing/);
  });

  test("keeps a network failure attached to its domain and checks the other host", async () => {
    const results = await smokeTestApsDomains({
      fetchImpl: async (url) => {
        if (url === APS_PRODUCTION_DOMAINS[0]) throw new Error("network details");
        return new Response(LLC_PAGE, { status: 200 });
      },
    });

    assert.deepEqual(results.map((result) => result.ok), [false, true]);
    assert.match(formatApsSmokeTestReport(results), /FAIL https:\/\/appliedpolicysystems\.com\/ — request failed/);
  });
});
