import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import {
  checkCitationLinks,
  citationLinkExitCode,
  formatCitationLinkReport,
  runCitationLinkCheck,
} from "./check-citation-links.mjs";
import { CLAIMS, validateOutcomeClaimFreshness } from "../lib/website-claims/src/index.ts";

function fixture(url, status = "source_verified") {
  return {
    "results.test": {
      id: "results.test", display: "100", status, reviewedAt: "2020-01-01",
      sources: [{ type: "public_source", label: "Test source", url }],
    },
  };
}

test("checks public sources only, deduplicates URLs, and never edits evidence", async () => {
  const before = structuredClone(CLAIMS);
  const freshnessBefore = validateOutcomeClaimFreshness(new Date("2030-01-01"));
  const urls = [];
  const results = await checkCitationLinks({
    fetchImpl: async (url, options) => {
      urls.push(url);
      assert.equal(options.method, "HEAD");
      assert.equal(options.redirect, "manual");
      assert.equal(options.credentials, "omit");
      return new Response(null, { status: 200 });
    },
  });
  const sources = Object.entries(CLAIMS).flatMap(([id, claim]) =>
    claim.sources.filter((source) => source.type === "public_source").map((source) => ({ id, url: source.url })),
  );
  assert.deepEqual(urls, [...new Set(sources.map((source) => source.url))]);
  for (const result of results) {
    assert.deepEqual(result.claimIds, [...new Set(sources.filter((source) => source.url === result.url).map((source) => source.id))]);
    assert.equal(result.status, "reachable");
    assert.ok(Number.isFinite(Date.parse(result.checkedAt)));
  }
  assert.deepEqual(CLAIMS, before);
  assert.deepEqual(validateOutcomeClaimFreshness(new Date("2030-01-01")), freshnessBefore);
  assert.deepEqual(await checkCitationLinks({
    claims: { owner: { sources: [{ type: "owner_reported", url: "https://example.org" }] } },
    fetchImpl: () => assert.fail("owner reports must not be fetched"),
  }), []);
});

test("checks public URLs regardless of claim status, separately from freshness", async () => {
  for (const status of ["source_verified", "user_reported", "needs_confirmation", "placeholder"]) {
    const claims = fixture("https://example.org", status);
    const before = structuredClone(claims);
    const [result] = await checkCitationLinks({
      claims, fetchImpl: async () => new Response(null, { status: 404 }),
    });
    assert.equal(result.status, "unreachable");
    assert.deepEqual(claims, before);
  }
});

test("follows HTTPS redirects and associates the result with the original citation", async () => {
  for (const code of [301, 302, 303, 307, 308]) {
    const requests = [];
    const [result] = await checkCitationLinks({
      claims: fixture("https://example.org/start"),
      fetchImpl: async (url) => {
        requests.push(url);
        return requests.length === 1
          ? new Response(null, { status: code, headers: { location: "/final" } })
          : new Response(null, { status: 200 });
      },
    });
    assert.deepEqual(requests, ["https://example.org/start", "https://example.org/final"]);
    assert.equal(result.url, "https://example.org/start");
    assert.equal(result.finalUrl, "https://example.org/final");
    assert.equal(result.status, "reachable");
  }
});

test("classifies missing URLs after redirects as unreachable", async () => {
  for (const code of [404, 410]) {
    let calls = 0;
    const [result] = await checkCitationLinks({
      claims: fixture("https://example.org/start"),
      fetchImpl: async () => ++calls === 1
        ? new Response(null, { status: 302, headers: { location: "/missing" } })
        : new Response(null, { status: code }),
    });
    assert.equal(result.status, "unreachable");
    assert.equal(result.httpStatus, code);
    assert.equal(result.finalUrl, "https://example.org/missing");
  }
});

test("rate limits, server errors, restrictions and network failures are inconclusive", async () => {
  for (const code of [400, 401, 403, 408, 425, 429, 500, 502, 503, 504]) {
    const [result] = await checkCitationLinks({
      claims: fixture("https://example.org"),
      fetchImpl: async () => new Response(null, { status: code }),
    });
    assert.equal(result.status, "inconclusive", String(code));
  }
  const [result] = await checkCitationLinks({
    claims: fixture("https://example.org"),
    fetchImpl: async () => { throw new Error("private network details"); },
  });
  assert.equal(result.status, "inconclusive");
  assert.doesNotMatch(JSON.stringify(result), /private network details/);
});

test("uses a bounded timeout even when the transport does not honor abort", async () => {
  let signal;
  const [result] = await checkCitationLinks({
    claims: fixture("https://example.org"), timeoutMs: 20,
    fetchImpl: async (_url, options) => {
      signal = options.signal;
      return new Promise(() => {});
    },
  });
  assert.equal(result.status, "inconclusive");
  assert.match(result.reason, /Timed out/);
  assert.equal(signal.aborted, true);
});

test("one timeout covers the entire redirect chain and HEAD fallback", async () => {
  const signals = [];
  const [result] = await checkCitationLinks({
    claims: fixture("https://example.org"), timeoutMs: 30,
    fetchImpl: async (_url, options) => {
      signals.push(options.signal);
      if (signals.length === 1) return new Response(null, { status: 302, headers: { location: "/next" } });
      if (signals.length === 2) return new Response(null, { status: 405 });
      return new Promise(() => {});
    },
  });
  assert.equal(signals.length, 3);
  assert.ok(signals.every((signal) => signal === signals[0] && signal.aborted));
  assert.equal(result.status, "inconclusive");
});

test("bounds redirect loops and refuses unsafe or missing redirect destinations", async () => {
  for (const location of ["/loop", "http://example.org", "https://user:pass@example.org", "file:///tmp/source", "http://[", null]) {
    let calls = 0;
    const [result] = await checkCitationLinks({
      claims: fixture("https://example.org"), maxRedirects: 2,
      fetchImpl: async () => {
        calls++;
        return new Response(null, { status: 302, headers: location ? { location } : {} });
      },
    });
    assert.equal(result.status, "inconclusive");
    assert.equal(calls, location === "/loop" ? 3 : 1);
  }
});

test("HEAD fallback requests only a range and cancels the response body", async () => {
  for (const code of [405, 501]) {
    let calls = 0;
    let cancelled = false;
    const [result] = await checkCitationLinks({
      claims: fixture("https://example.org"),
      fetchImpl: async (_url, options) => {
        if (++calls === 1) return new Response(null, { status: code });
        assert.equal(options.method, "GET");
        assert.equal(options.headers.Range, "bytes=0-0");
        return new Response(new ReadableStream({ cancel() { cancelled = true; } }), { status: 206 });
      },
    });
    assert.equal(result.status, "reachable");
    assert.equal(cancelled, true);
    assert.equal(calls, 2);
  }
});

test("invalid citations and options fail explicitly without network access", async () => {
  for (const url of [undefined, "", "not a URL", "http://example.org", "https://user:pass@example.org"]) {
    const [result] = await checkCitationLinks({
      claims: fixture(url), fetchImpl: () => assert.fail("invalid URL must not be fetched"),
    });
    assert.equal(result.status, "unreachable");
  }
  for (const timeoutMs of [0, -1, 30001, NaN, 1.5]) {
    await assert.rejects(checkCitationLinks({ timeoutMs }), /timeoutMs/);
  }
  for (const maxRedirects of [-1, 11, 1.5]) {
    await assert.rejects(checkCitationLinks({ maxRedirects }), /maxRedirects/);
  }
  await assert.rejects(runCitationLinkCheck(["--unknown"]), /Usage/);
});

test("report groups availability separately and uses distinct exit codes", () => {
  const make = (status) => ({
    status, url: "https://example.org", claimIds: ["results.test"],
    checkedAt: "2026-11-13T00:00:00Z", reason: "Test result",
  });
  assert.equal(citationLinkExitCode([make("reachable")]), 0);
  assert.equal(citationLinkExitCode([make("inconclusive")]), 2);
  assert.equal(citationLinkExitCode([make("unreachable"), make("inconclusive")]), 1);
  const output = formatCitationLinkReport(["reachable", "unreachable", "inconclusive"].map(make));
  for (const heading of ["Unreachable citations (1)", "Inconclusive citations (1)", "Reachable citations (1)"]) {
    assert.ok(output.includes(heading));
  }
  assert.match(output, /does not verify source content/);
  assert.match(output, /reviewedAt, and freshness are unchanged/);
  assert.match(output, /results\.test/);
});

test("command reports results and exit codes without live network requests", () => {
  const moduleUrl = new URL("./check-citation-links.mjs", import.meta.url).href;
  for (const [status, expected] of [[200, 0], [404, 1], [429, 2]]) {
    const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
      globalThis.fetch = async () => new Response(null, { status: ${status} });
      const { runCitationLinkCheck } = await import(${JSON.stringify(moduleUrl)});
      process.exitCode = await runCitationLinkCheck([]);
    `], { encoding: "utf8", timeout: 10000 });
    assert.equal(child.status, expected, child.stderr);
    assert.match(child.stdout, /Public citation link health/);
    assert.match(child.stdout, /does not verify source content/);
  }
});

test("import alone never starts a link check", () => {
  const moduleUrl = new URL("./check-citation-links.mjs", import.meta.url).href;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
    globalThis.fetch = () => { throw new Error("unexpected request"); };
    await import(${JSON.stringify(moduleUrl)});
  `], { encoding: "utf8", timeout: 10000 });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, "");
});
