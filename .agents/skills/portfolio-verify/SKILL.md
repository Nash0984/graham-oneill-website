---
name: portfolio-verify
description: >-
  Use this skill when running typechecks, ESLint security checks, unit tests,
  Playwright browser tests, or full CI verification in graham-oneill-website.
---

# Portfolio Verification & Browser Testing

Run verification commands from the repository root using `pnpm` on Node 26.

## Fast Iteration Checks

- **Typecheck + security lint** (`--max-warnings=0` on `artifacts/personal-portfolio/src`):
  ```bash
  pnpm run lint
  ```
- **Single portfolio test or Playwright browser test**:
  ```bash
  pnpm --filter @workspace/personal-portfolio exec node --experimental-strip-types --test tests/<name>.test.mjs
  ```
  Add `--test-name-pattern="<pattern>"` to target one test case. Each `*-browser.test.mjs` file starts its own ephemeral Vite server on `127.0.0.1` and launches headless Chromium (honoring `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` or `CHROMIUM_PATH` when set).
- **Single repo-wide guard test**:
  ```bash
  node --experimental-strip-types --test scripts/<name>.test.mjs
  ```
  Key guards: `scripts/static-site-guard.test.mjs`, `scripts/no-google-drive-links.test.mjs`, `scripts/workspace-test-guards.test.mjs`.

## Full Pre-Push Gate

```bash
pnpm run ci
```

Runs `typecheck`, `lint`, `test` (Playwright Chromium provisioning, `check-workspace-tests.mjs`, `check-test-coverage.mjs`, and all workspace test suites), and `build` (`BASE_PATH=/` -> `artifacts/personal-portfolio/dist/public`).

For Cloudflare parity (adds `pnpm audit --audit-level=high` and Trivy local scan):

```bash
pnpm run ci && pnpm run check:dependencies && pnpm run check:security
```

## Rules for New Tests & Browser Tests

1. Every new test file must be reachable from its package's `test` script, or `scripts/check-workspace-tests.mjs` / `scripts/check-test-coverage.mjs` will fail `pnpm test`.
2. In Playwright browser tests, wait for the page's own rendered content (such as its heading) before scrolling or pressing keys—`page.goto()` resolves before hydration and layout settle.
3. For SPA metadata changes (`lib/website-metadata` or `use-page-meta`), test both static fallback metadata and rendered route metadata.
4. Never skip, disable, or quarantine a test to get green.
