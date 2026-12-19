# Technical debt register

Audit of the whole repository on 2026-12-04, run on Node 26.14.0 and pnpm 10.26.1 from `main` at `0b81f22`. Evidence is marked **ran** (a command was run and its result read), **read** (found by reading files or searching them) or **unexamined**. Nothing here is a decision. Each row has a proposed call for the owner: keep, fix or delete.

The repository has no formal debt standard, so debt here means a gap between what the repo says and what it does, plus code and configuration nothing uses. The rules that are the owner's own are `AGENTS.md`, `.agents/memory/`, `docs/website-voice.md`, `docs/design-system.md` and the license review policy. Rules inherited from a project template are listed separately and are not treated as owner decisions.

**Status review 2026-12-19**, from `main` at `057a502`. Each row below was checked against the files on `main`, and the proposed-call and finding cells were updated where the repository had changed. The audit text and the baseline table are as written on 2026-12-04. Commit `090e25b` (2026-12-15) removed several checks and notes this register relies on; rows it affects say so. Rechecked the same day from `main` at `d2b27a8`: D3, the baseline note and the unexamined list were corrected, and every other row still matches.

## Baseline

| Check | Result | Evidence |
| --- | --- | --- |
| `pnpm run typecheck` | pass | ran |
| `pnpm run lint` | pass | ran |
| `pnpm run build` | pass | ran |
| `pnpm run check:agent-memory` | pass (structure only) | ran |
| `pnpm test` | 28 failures, all `browserType.launch` errors | ran |
| `pnpm run check:dependencies` | fail, 1 high and 1 moderate | ran |
| `pnpm run check:licenses` | fail, 3 packages | ran |

The 28 test failures come from this audit sandbox having Playwright chromium build 1243 where the lockfile needs 1255. They are not a repository defect. Run the browser tests with `playwright install` on a clean machine before relying on them. Since 2026-11-23 the root `pnpm test` script runs `playwright install chromium` before the tests, so a machine that can download the browser gets the build the lockfile needs (checked 2026-12-19).

## Register

| ID | Item | Evidence | Proposed call |
| --- | --- | --- | --- |
| D1 | `dompurify` 3.4.17 (through `jspdf`) fails the dependency audit, GHSA-hrxw-jjj6-2g2j, and blocks every Cloudflare build | ran | Done. `pnpm-workspace.yaml` overrides `dompurify@^3` to 3.5.1 (checked 2026-12-19). |
| D2 | License gate fails because Dependabot moved `axe-core` to 4.14.1 and `lightningcss` plus `lightningcss-linux-x64-gnu` to 1.33.0. `scripts/license-reviews.json` approves only 4.14.0 and 1.32.0 | ran | Superseded 2026-12-15: `scripts/license-reviews.json` and the license check were removed in `090e25b`, so there is no gate left to fail. Resolved in pull request #86 before that. |
| D3 | `check:licenses`, `check:agent-memory` and `claims:check-links` were in neither `ci` nor `ci:cloudflare`, so D2 never failed a build | read | Partly fixed 2026-12-05: `ci` now runs `check:licenses` and `check:agent-memory`, both offline. `claims:check-links` stays out because it fetches external URLs and would fail builds on a remote outage. Superseded 2026-12-15: `check:licenses` and `check:agent-memory` no longer exist (removed in `090e25b`), so `ci` does not run them. `ci:cloudflare` still runs `check:dependencies` (`pnpm audit --audit-level=high`) and `scripts/ci/scan.sh`. Since 2026-12-12 (`d95fba4`) it also starts with `rules:fetch`, which copies the screening's rules from the rules API's published release. A timeout or any failure other than an API that is not set up yet fails the build, which is the remote-outage risk this row gives for leaving out `claims:check-links` (checked 2026-12-19). |
| D4 | No GitHub Actions workflow. The only automated check is the Cloudflare Pages build. The pull request checklist is manual | read | Closed 2026-12-05, owner decision: no second CI. The Cloudflare Pages build already runs `ci:cloudflare` on every pull request. To block merges on a failure, require the Cloudflare check in GitHub branch protection. |
| D5 | `docs/getting-started.md` told the reader to run `pnpm --filter @workspace/applied-policy-systems exec wrangler login`. That package is not in this workspace | read | Done. The sentence is gone from `docs/getting-started.md` (checked 2026-12-19). |
| D6 | `scripts/src/hello.ts` and the `hello` script print one line and are template leftovers. The file is also the only input to the `scripts` typecheck, so deleting it fails `pnpm run typecheck` (error TS18003) | ran | Reduced 2026-12-05 to an empty module with a comment. The file stays because `typecheck` needs one input. The `hello` script now prints nothing. |
| D7 | `pnpm-workspace.yaml` catalog listed `drizzle-orm`, which no package uses. The `react` and `react-dom` comments said Expo requires the exact version, and no package uses Expo | read | Done. `pnpm-workspace.yaml` no longer lists `drizzle-orm` or the Expo comments (checked 2026-12-19). |
| D8 | The `body-parser` override matched no package in `pnpm-lock.yaml` | read | Done. `pnpm-workspace.yaml` no longer has the `body-parser` override (checked 2026-12-19). |
| D9 | Six dependencies of `artifacts/personal-portfolio` appear nowhere in `src`, `index.html`, `vite.config.ts`, `scripts` or `tests`: `@hookform/resolvers`, `@tailwindcss/typography`, `@tanstack/react-query`, `date-fns`, `framer-motion`, `react-icons` | read | Done 2026-12-05: all six removed with the other dependencies that D10 freed. |
| D10 | `src/components/ui` has 55 files. Only 11 are imported by name from outside that folder (`button`, `dialog`, `input`, `label`, `separator`, `sheet`, `skeleton`, `textarea`, `toast`, `toggle`, `tooltip`). Up to 44 are unused, and some Radix packages exist only for them | read | Done 2026-12-05. The register's count was wrong: none of the 55 files was imported from outside the folder, so all were deleted, with `use-toast.ts`, `use-mobile.tsx` and 44 packages. Typecheck, lint, tests and build pass. `components.json` was deleted afterwards (checked 2026-12-19). |
| D11 | `apps/staticGFO` is retired and unpublished, yet `pnpm test` builds and tests it and `pnpm run coverage` measures it. About 608 KB | read | Done 2026-12-05, owner decision: deleted. Git history keeps it. The `coverage` and `build:static-gfo` scripts went with it, since they only served this package. No `.codacy` file mentions `staticGFO` now (checked 2026-12-19). |
| D12 | `docs/website-review` holds 2.7 MB of retained evidence that `AGENTS.md` tells every design or copy change to cite | read | Keep. Review for stale records only when a change cites one. |

## Rules audit

| Rule | Where | Enforced by | Finding |
| --- | --- | --- | --- |
| No Google Drive links | `AGENTS.md` | `scripts/no-google-drive-links.test.mjs` | Enforced. |
| No Replit files or packages | `AGENTS.md`, memory | nothing | Unenforced since 2026-12-15. `scripts/platform-portability.test.mjs` and its memory note were removed in `090e25b`, and no test in `scripts` or the portfolio mentions Replit. |
| Node 26 on every package command | `package.json` | `engines` field only | Declared as `>=26 <27`. `scripts/check-node-runtime.mjs` was removed in `090e25b`, and `.npmrc` sets no `engine-strict`. |
| No secrets, database or server functions | `AGENTS.md` | `scripts/static-site-guard.test.mjs` | Enforced. The test fails on `.env` files, server directories (`functions`, `artifacts/api-server`) and database or server runtime dependencies in any `package.json` (checked 2026-12-19). |
| Shared claims match across both sites | `AGENTS.md` | `claims:check` for this repo only | Half enforced. The copy in `Nash0984/apsllccode` is not checked from here. On 2026-12-19 that copy held 3 claims, and the 2 it shares with this register (`identity.founder-name`, `career.experience-years`) had identical display text. |
| Memory notes are structured and current | `.agents/memory/README.md` | nothing | The `check:agent-memory` script was removed in `090e25b`, so nothing checks the notes now. `.agents/memory/` still holds the notes and its README. |
| Owner-reviewed licenses | none | nothing | Unenforced since 2026-12-15. `scripts/license-reviews.json`, `check:licenses` and the license rule in `AGENTS.md` were removed in `090e25b`. |
| Published `CLAUDE.md` command list | `CLAUDE.md` | nothing | The first draft listed `pnpm run claims:check`, which is not a root script. Corrected. |

## Inherited template defaults

These came with the project template and no record shows the owner chose them. They need a keep or drop decision, not a fix.

- The `minimumReleaseAge: 1440` setting in `pnpm-workspace.yaml`. It delayed no fix here, because `dompurify` 3.5.1 was published two days before the override. The "DO NOT DISABLE" comment that the audit quoted is no longer in the file (checked 2026-12-19).
- The `allowBuilds` list and the version-pinning overrides for transitive packages.
- The Expo and Replit-era comments in the catalog (D7) were removed. The `minimumReleaseAge` and `allowBuilds` settings are still in `pnpm-workspace.yaml` (checked 2026-12-19).

## Unexamined

`artifacts/personal-portfolio/public` (17 MB of assets on 2026-12-04, 38 MB on 2026-12-19), the `.codacy` configuration, page and data code quality under `src/pages` and `src/data`, accessibility, whether the `.agents/memory` notes are still true, and dependency age beyond the audit.
