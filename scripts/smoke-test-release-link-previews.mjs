import { pathToFileURL } from "node:url";
import { parse } from "parse5";
import { APS_METADATA } from "../artifacts/applied-policy-systems/src/content/page-metadata.ts";
import { PORTFOLIO_METADATA } from "../artifacts/personal-portfolio/src/data/site.ts";

const SITES = [
  { metadata: PORTFOLIO_METADATA, project: "grahamoneill", route: "/work" },
  { metadata: APS_METADATA, project: "apsllccode", route: "/services" },
];
const UNKNOWN_PATH = "/release-link-preview-check/does-not-exist";
const TIMEOUT_MS = 10_000;
const GROUPS = [
  ["custom", "Custom domains"],
  ["pages", "Pages deployment URLs"],
];
const USAGE = "Usage: pnpm run smoke:release-link-previews --approved-target <public HTTPS origin> [--approved-target <public HTTPS origin> ...]";

function approvedTargets(args) {
  if (!args.length || args.length % 2 !== 0) throw new Error(USAGE);
  const targets = [];
  const seen = new Set();
  for (let i = 0; i < args.length; i += 2) {
    if (args[i] !== "--approved-target") throw new Error(USAGE);
    const origin = args[i + 1].replace(/\/$/, "");
    if (URL.parse(origin)?.origin !== origin) throw new Error("Pass a bare public HTTPS origin.");
    const custom = SITES.find(({ metadata }) => origin === metadata.origin);
    const deployment = /^https:\/\/[0-9a-f]{8}\.(grahamoneill|apsllccode)\.pages\.dev$/.exec(origin);
    const site = custom ?? SITES.find(({ project }) => project === deployment?.[1]);
    if (!site) {
      throw new Error("Targets must be a listed custom domain or a deployment-specific HTTPS URL for grahamoneill or apsllccode on Pages.");
    }
    const group = custom ? "custom" : "pages";
    const key = `${site.project}:${group}`;
    if (seen.has(key)) throw new Error("Approve at most one target of each kind per site.");
    seen.add(key);
    targets.push({ site, group, origin });
  }
  return targets;
}

function headMetadataProblems(html, site, route) {
  const { title, description } = route === null ? site.notFound : site.pages[route];
  const publicUrl = route === null ? null : new URL(route, site.origin).href;
  const image = new URL("/og-image.png", site.origin).href;
  // Share the release's copy, not the renderer: missing generated tags must fail the check.
  const expectedTags = {
    name: {
      description,
      robots: publicUrl ? "index, follow" : "noindex",
      "twitter:card": "summary_large_image",
      "twitter:title": title,
      "twitter:description": description,
      "twitter:image": image,
    },
    property: {
      "og:title": title,
      "og:description": description,
      "og:type": "website",
      "og:image": image,
      "og:image:width": "1200",
      "og:image:height": "630",
      "og:image:alt": site.imageAlt,
      "og:site_name": site.siteName ?? null,
      "og:url": publicUrl,
    },
  };
  const document = parse(html);
  const head = document.childNodes
    .find((node) => node.nodeName === "html")?.childNodes
    .find((node) => node.nodeName === "head");
  const children = head?.childNodes ?? [];
  const attr = (node, name) => node.attrs?.find((entry) => entry.name === name)?.value;
  const problems = [];

  function expectValues(field, values, expectedValue) {
    const count = expectedValue === null ? 0 : 1;
    if (values.length !== count) problems.push(`${field}: expected ${count}, found ${values.length}`);
    else if (count && values[0] !== expectedValue) problems.push(`${field}: did not match release metadata`);
  }

  expectValues("title", children.filter((node) => node.nodeName === "title")
    .map((node) => node.childNodes.map((child) => child.value).join("").trim()), title);

  const metaNodes = children.filter((node) => node.nodeName === "meta");
  for (const [attribute, tags] of Object.entries(expectedTags)) {
    for (const [key, value] of Object.entries(tags)) {
      const nodes = metaNodes.filter((node) =>
        ["name", "property"].some((name) => attr(node, name)?.toLowerCase() === key));
      expectValues(key, nodes.map((node) =>
        attr(node, attribute)?.toLowerCase() === key ? attr(node, "content") : undefined), value);
    }
  }
  expectValues("canonical", children
    .filter((node) => node.nodeName === "link" && attr(node, "rel")?.toLowerCase().split(/\s+/).includes("canonical"))
    .map((node) => attr(node, "href")), publicUrl);
  return problems;
}

async function checkPath({ site, origin }, { path, route, status, slash }, fetchImpl) {
  const url = `${origin}${path}`;
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "manual",
      credentials: "omit",
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const hints = ["cf-cache-status", "age", "cf-ray"].flatMap((name) => {
      const value = response.headers.get(name);
      return value && /^[a-z0-9-]{1,40}$/i.test(value) ? [`${name}=${value}`] : [];
    });
    const http = `HTTP ${response.status}${hints.length ? `; ${hints.join(", ")}` : ""}`;
    if (slash && [301, 308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get("location");
      if (location && URL.parse(location, url)?.href === `${origin}${site.route}`) {
        // The slash-free destination is checked independently on this exact origin.
        return { ok: true, url, detail: `${http}; redirects to ${site.route}` };
      }
      return { ok: false, url, detail: `${http}; expected a same-origin redirect to ${site.route}` };
    }
    if (response.status !== status) {
      await response.body?.cancel();
      return { ok: false, url, detail: `${http}; expected ${status}${slash ? ", 301 or 308" : ""}` };
    }
    if (!/^text\/html(?:\s*;|\s*$)/i.test(response.headers.get("content-type") ?? "")) {
      await response.body?.cancel();
      return { ok: false, url, detail: `${http}; expected HTML` };
    }
    const problems = headMetadataProblems(await response.text(), site.metadata, route);
    return { ok: !problems.length, url, detail: `${http}; ${problems.join("; ") || "release metadata matches"}` };
  } catch (error) {
    const detail = error?.name === "TimeoutError" || error?.name === "AbortError"
      ? `request timed out after ${TIMEOUT_MS} ms`
      : "could not read HTTP response";
    return { ok: false, url, detail };
  }
}

export async function runReleaseLinkPreviewSmokeTest(
  args,
  { fetchImpl = globalThis.fetch, write = console.log } = {},
) {
  // Validate the entire approval list before making any requests.
  const targets = approvedTargets(args);
  const results = await Promise.all(targets.map(async (target) => {
    const route = target.site.route;
    const checks = await Promise.all([
      { path: route, route, status: 200 },
      { path: `${route}/`, route, status: 200, slash: true },
      { path: UNKNOWN_PATH, route: null, status: 404 },
    ].map((probe) => checkPath(target, probe, fetchImpl)));
    return { group: target.group, checks };
  }));

  const report = GROUPS.map(([group, label]) => {
    const checks = results.filter((result) => result.group === group).flatMap((result) => result.checks);
    return [`${label}:`, ...(checks.length
      ? checks.map(({ ok, url, detail }) => `${ok ? "PASS" : "FAIL"} ${url} — ${detail}`)
      : ["NOT RUN — no approved targets in this group"])].join("\n");
  }).join("\n\n");
  write(report);
  return results.every(({ checks }) => checks.every(({ ok }) => ok)) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await runReleaseLinkPreviewSmokeTest(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
