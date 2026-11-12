# Code quality

## Bottom line

Both sites have repeatable checks, including browser regressions. The repository
contains a GitHub Actions workflow for pull requests, pushes to `main`, manual
runs, and weekly dependency/security checks. A workflow file is not proof that
GitHub has run it or that merges are blocked: verify the checks on the actual
pull request before merging.

## Run the same checks locally and in CI

Use Node 24 and pnpm 10.26.1. The lockfile and root `packageManager` pin the
package-manager version. Do not use npm or regenerate the dependency graph.

```sh
pnpm install --frozen-lockfile
# On a fresh Linux CI runner, install the browser matching the locked Playwright:
pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
pnpm run ci
pnpm run check:dependencies
pnpm run check:licenses
```

`pnpm run ci` runs the full workspace typecheck, the existing lint command,
tests, both current website builds, and the shared API build. `lint` combines
TypeScript checking with `lint:security`: a focused ESLint security baseline
covering both sites, their servers, the shared API, mailer and shared helpers.
It rejects dynamic execution, unsafe regular expressions and unsafe legacy
buffer operations, with zero warnings allowed. It is not a full style or
accessibility lint configuration. The post-merge setup also runs full typechecking, lint, tests, and both
website builds. It is a local integration check, not a remote merge restriction.

| Area | Executable coverage |
| --- | --- |
| `artifacts/applied-policy-systems` | Pages Functions, validation, origin/security headers, AI budgets, mocked model/email failures, demo logic, copy and documentation |
| `apps/mailer` | Private mail Worker validation and send behavior |
| `apps/portfolio` | Legacy script-free HTML build and separation from LLC branding |
| `artifacts/personal-portfolio` | Software filtering, evidence/copy rules, résumé exports, keyboard navigation, clipboard and downloads |
| LLC browser smoke | Real public routes at 390px and 1280px, one main/title, runtime errors and horizontal overflow |
| `artifacts/api-server` | Built service startup, `/api/healthz` contract and absent routes |
| Root scripts | Documentation sync, retention script safety, development wiring, memory rules and dependency-license policy |

The API artifact's development entrypoint delegates to the Cloudflare Pages
development harness; it serves the LLC contact/AI handlers locally and includes
the approved development mail gateway. Those handlers live in the LLC's Pages
Functions and deploy to Cloudflare. The separate compiled Express entrypoint
currently serves only health; its new test does not verify the Pages deployment.
Security lint includes the real development entrypoint and gateway scripts.
Boundary tests compose site middleware
with handlers/AI middleware; they do not prove production bindings exist.
Browser tests use synthetic data and must not send real email, consume paid AI
quota, or exercise destructive operations.

## CI and security

`.github/workflows/quality.yml` uses read-only repository permissions,
commit-pinned actions, frozen installs, timeouts and cancellation of superseded
runs. It does not receive application credentials and does not publish either
site. Its independent jobs check:

- Typechecks, tests and builds, with Chromium provisioned before browser tests.
- Source-security lint against the shipped application code; its rules have a
  regression test that deliberately supplies unsafe code and checks rejection.
- Dependency advisories (high/critical fail) and unresolved dependency licenses.
- Trivy filesystem vulnerability, secret and configuration scans (high/critical
  fail, including unfixed advisories). This scans the checked-out tree, **not**
  historical commits or deployed environments; it is not a full SAST/dataflow
  analysis.

Dependabot is configured for weekly package and action update pull requests.
Updates still require review and passing tests; they are not automatically merged.

Replit's dependency, SAST and privacy-dataflow scanners can be run for an
independent snapshot. A clean scan is not proof of security or compliance.
They are not invoked by the GitHub YAML. Keep scanner results, scope and known
limitations in the engineering review record.

The existing `.codacy/codacy.config.json` specifies ESLint9, Stylelint,
Opengrep, Trivy, Checkov, complexity and documentation checks. Local configuration
does not prove that Codacy Cloud is installed, synchronized or posting required
checks. Verify the service's result on the target commit before treating it as
active continuous source analysis.

## Dependency licenses

`pnpm run check:licenses` inventories **all** installed dependencies, including
devDependencies: Vite client packages can be shipped even when listed there.
It writes `generated-artifacts/quality/licenses.json` and fails on unknown or
non-permissive licenses. CI preserves this inventory for 14 days, including when
the gate fails. `pnpm run licenses:report` generates the same report without a
blocking exit code; use it for investigation, not release approval.

Conditional or attribution licenses are review flags, not a finding of unlawful
use. Investigate usage/distribution and obtain appropriate approval or replace
the package. Do not silently allow-list unknown licenses or treat a tooling
license as automatically applying to the generated website.

## Coverage, reviews and release decisions

`pnpm run coverage` is a legacy, partial Node coverage report. It omits code
never imported by those tests and does not describe whole-site or browser
coverage. Do not cite its percentage as total product coverage.

Use the pull-request template to record tests, accessibility checks, data/security
risks and rollback. An independent code review is an additional assessment, not
third-party certification. Repository permissions and branch/ruleset settings
determine whether any check actually prevents merging.

Release is no-go while high-risk findings, unresolved license decisions,
unverified essential deployment configuration, or failing checks remain.
