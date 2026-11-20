# Portability and technical closeout

**Date:** 14 November 2026, America/New_York.
**Disposition:** owner-directed closeout with redesign explicitly deferred.

## Bottom line

The active application, test, build and CI dependency graph no longer contains
Replit packages or calls requiring its CLI, connector identity or browser
installation. Workspace/editor configuration and historical evidence remain;
this is not a claim that every historical file contains no platform references.
No GitHub push, production deployment or real email send was performed.

The development backup was replaced, not intentionally retired: the API
workflow requests `--email=cloudflare`, using the existing private `aps-mailer`
through the already-installed Wrangler API. **Cloudflare rejected the current
authentication for remote-worker sessions.** The option is implemented and
unit-tested, but delivery is not operationally verified or claimed enabled.
The API stays available and returns an honest unavailable result rather than
false delivery success while that connection is unavailable.

## What was inspected and changed

- Inspected all tracked live workspace package manifests, root catalog and
  lockfile, application/shared source, scripts, browser tooling and CI files.
  Reviewed remaining platform references to separate executable coupling from
  documentation, editor configuration, test fixtures and archived material.
  At closeout the tracked repository contained 803 files and 14 live package
  manifests; the installed license inventory contained zero platform packages.
- Removed the three platform-specific Vite plugins from all three frontend
  manifests, their active configuration imports, catalog entries, resolved
  lockfile graph and platform-specific release-age exemptions.
- Removed hardcoded platform Chromium paths. Browser checks now use standard
  Playwright installation or explicit `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` /
  `CHROMIUM_PATH` overrides. The tool launcher can also discover standard
  Chromium/Chrome commands from `PATH`, without a platform-specific path.
- Removed CLI identity creation, connector proxy requests and platform auth
  headers from the development mail helper. The old helper filename is kept
  for compatibility; its remaining mail transport is explicitly injected and
  uses standard JavaScript interfaces.
- Reused existing Cloudflare tooling for the backup; added no package or
  dependency version. Wrangler's existing `MIT OR Apache-2.0` license remains
  permissive. Existing owner approvals for other exact package versions were
  preserved, not broadened.
- Added `scripts/platform-portability.test.mjs` to the existing root test glob,
  so the same live-code and manifest checks run with the existing CI tests.

## Deliberately retained, not application dependencies

- `.replit`, artifact registration and workspace workflow metadata let this
  editor run previews; they do not supply an imported application SDK.
- `.migration-backup/` (removed 2026-11-20; still in Git history at `f72490c`), historical corpus/documents, license-approval history
  and synthetic license-test fixtures remain intact. Their references are not
  installed dependencies or live identity calls.
- Ignored research copies, generated evidence, downloaded toolchains and
  package-manager caches are not the shipping workspace dependency graph.
  They were not deleted or represented as independently audited products.
- Standard `PORT` / `BASE_PATH` options, generic PostgreSQL interfaces and the
  existing Cloudflare deployment/mail bindings remain portable across hosts
  that implement their documented interfaces. Cloudflare remains an explicit
  chosen service dependency; “no Replit dependency” does not mean no provider.

## Verification and limits

- Full workspace typecheck passed.
- APS and portfolio production builds, API build and mockup-sandbox build passed.
- All 18 targeted portability, development contact and mail-adapter tests passed;
  logs: `generated-artifacts/website-review/portability-tests.log`.
- License inventory: **617 packages, 5 existing explicit owner approvals,
  0 requiring new review**.
- Dependency audit: **no known vulnerabilities found**.
- Standard workspace lint passed; the separately scoped historical test-file
  lint finding is not included in that command and remains open.
- Backup live connection: **failed authentication before sending**. This is
  not a successful delivery check and does not identify whether the current
  token is invalid or lacks a required permission.
- A readiness GET is designed to receive the mailer's 405 response before
  body parsing, recipient budgeting or sending. No real message was sent.
- UI semantics, content and layout were not redesigned in this closeout.
  Existing keyboard/export, accessibility, editorial and source-fidelity
  findings remain open. No new WCAG conformance claim is made.
- The separate original-software solver-test failure and scoped test-file
  ESLint finding recorded in the recommendations were not fixed by removing
  platform dependencies. No full-suite or release-readiness pass is asserted.
- The first closeout validation reported eight browser-test launch failures
  because Playwright's downloaded Chromium was missing. Standard command
  discovery now makes the already-installed browser available to the tests
  without restoring a hardcoded platform path. That failed run remains
  historical; the final closeout validation records whether the rerun passed.
- All four application/design/API workflows restarted successfully; both
  website home pages rendered in fresh preview screenshots without browser
  errors. The API logged mail mode `unavailable`, consistent with the failed
  live authentication check.

## Backup activation and later redesign

The server needs Cloudflare authentication accepted for a remote session to
the existing private mailer. Do not reconnect an unrelated integration, add
a connector SDK, expose the private Worker publicly or silently bypass this
check. If replacing a token, preserve permissions needed by existing
deployment operations. Credentials belong only in the secure secrets flow.

After authentication is corrected, restart the API and repeat the non-sending
readiness probe. A real end-to-end email delivery check needs explicit approval.
Development sends use the real Worker's recipient budget; this is not
independent outage redundancy if Cloudflare itself is unavailable.

For the later coordinated redesign, use [the delivery index](README.md) and
the retained page/cross-site records. All substantive unfinished requirements
remain deferred, not implicitly accepted or removed.
