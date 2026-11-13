import { pathToFileURL } from "node:url";
import { CLAIMS } from "../lib/website-claims/src/index.ts";

const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const NOTICE = "Link availability only: a reachable URL does not verify source content. Evidence status, reviewedAt, and freshness are unchanged.";

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

async function probeCitation(url, { fetchImpl, timeoutMs, maxRedirects }) {
  if (!httpsUrl(url)) {
    return { status: "unreachable", reason: "Invalid public citation: an HTTPS URL without credentials is required." };
  }
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ status: "inconclusive", reason: `Timed out after ${timeoutMs} ms; retry later.` });
    }, timeoutMs);
  });
  const request = async () => {
    let current = url;
    let method = "HEAD";
    let redirects = 0;
    while (true) {
      const response = await fetchImpl(current, {
        method,
        redirect: "manual",
        signal: controller.signal,
        credentials: "omit",
        headers: method === "GET" ? { Range: "bytes=0-0" } : {},
      });
      // Do not download citation PDFs or retain response bodies.
      if (response.body) await response.body.cancel();
      if (controller.signal.aborted) {
        return { status: "inconclusive", reason: "Request timed out; retry later." };
      }
      const httpStatus = response.status;
      const details = { httpStatus, finalUrl: current };
      if (REDIRECTS.has(httpStatus)) {
        const location = response.headers.get("location");
        let next;
        try {
          next = location ? new URL(location, current).href : null;
        } catch {
          next = null;
        }
        if (!next || !httpsUrl(next) || redirects >= maxRedirects) {
          return { ...details, status: "inconclusive", reason: "Redirect could not be safely resolved within the redirect limit; inspect manually." };
        }
        current = next;
        redirects += 1;
        continue;
      }
      if (method === "HEAD" && (httpStatus === 405 || httpStatus === 501)) {
        method = "GET";
        continue;
      }
      if (httpStatus >= 200 && httpStatus < 300) {
        return { ...details, status: "reachable", reason: "URL responded successfully; source content has not been verified." };
      }
      if (httpStatus === 404 || httpStatus === 410) {
        return { ...details, status: "unreachable", reason: `HTTP ${httpStatus}: citation is unavailable; inspect or replace the source manually.` };
      }
      return { ...details, status: "inconclusive", reason: `HTTP ${httpStatus}: access restrictions, rate limits, or temporary failures may apply; retry or inspect manually.` };
    }
  };
  try {
    return await Promise.race([request(), timeout]);
  } catch {
    // Do not expose provider error bodies, credentials, or network internals.
    return { status: "inconclusive", reason: "Network request failed; retry later before deciding the citation is broken." };
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

/** Explicit, read-only check. Importing this module performs no network requests. */
export async function checkCitationLinks({
  claims = CLAIMS,
  fetchImpl = globalThis.fetch,
  timeoutMs = 5000,
  maxRedirects = 5,
} = {}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) {
    throw new Error("timeoutMs must be an integer between 1 and 30000.");
  }
  if (!Number.isInteger(maxRedirects) || maxRedirects < 0 || maxRedirects > 10) {
    throw new Error("maxRedirects must be an integer between 0 and 10.");
  }
  const citations = new Map();
  for (const [id, record] of Object.entries(claims)) {
    for (const source of record.sources) {
      if (source.type !== "public_source") continue;
      const url = source.url ?? "";
      if (!citations.has(url)) citations.set(url, new Set());
      citations.get(url).add(id);
    }
  }
  const results = [];
  // One request at a time, and one probe per distinct URL, to limit source load.
  for (const [url, claimIds] of citations) {
    const result = await probeCitation(url, { fetchImpl, timeoutMs, maxRedirects });
    results.push({ url, claimIds: [...claimIds], checkedAt: new Date().toISOString(), ...result });
  }
  return results;
}

export function formatCitationLinkReport(results) {
  const lines = ["Public citation link health (explicit check)", NOTICE];
  for (const [status, title] of [
    ["unreachable", "Unreachable citations"],
    ["inconclusive", "Inconclusive citations"],
    ["reachable", "Reachable citations"],
  ]) {
    const entries = results.filter((result) => result.status === status);
    lines.push(`\n${title} (${entries.length})`);
    for (const result of entries) {
      lines.push(`- ${result.url || "(missing URL)"} [${result.claimIds.join(", ")}]`,
        `  Checked ${result.checkedAt}. ${result.reason}`);
      if (result.finalUrl && result.finalUrl !== result.url) lines.push(`  Final URL: ${result.finalUrl}`);
    }
  }
  return lines.join("\n");
}

export function citationLinkExitCode(results) {
  if (results.some((result) => result.status === "unreachable")) return 1;
  return results.some((result) => result.status === "inconclusive") ? 2 : 0;
}

export async function runCitationLinkCheck(args = process.argv.slice(2)) {
  if (args.length) throw new Error("Usage: pnpm run claims:check-links (no arguments)");
  const results = await checkCitationLinks();
  console.log(formatCitationLinkReport(results));
  return citationLinkExitCode(results);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await runCitationLinkCheck();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
