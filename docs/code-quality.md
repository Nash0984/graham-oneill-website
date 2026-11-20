# Code quality

## Bottom line

Both sites have repeatable checks, including browser regressions. Semaphore is
the approved replacement for GitHub Actions. The obsolete `Engineering quality`
Actions workflow is removed from the current tree; its prior definition remains
in Git history. The replacement definition is `.semaphore/semaphore.yml`; its
latest execution and activation limits are recorded in
[repository verification](repository-verification.md). A pipeline definition is
not proof of a successful run or an enforced merge restriction.

## Run the same checks locally and in CI

Use Node 26 and pnpm 10.26.1. The `.nvmrc` and root `packageManager` select the
package-manager version. Do not use npm to install workspace dependencies or
regenerate the dependency graph. The isolated CI tool bootstrap is not a
workspace install.

```sh
pnpm install --frozen-lockfile
# Ubuntu runner prerequisites for existing PDF/archive tests:
# sudo apt-get update && sudo apt-get install --yes poppler-utils unzip
# On a fresh Linux CI runner, install the browser matching the locked Playwright:
pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
pnpm run ci
pnpm run check:dependencies
pnpm run licenses:report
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
| `apps/staticGFO` | Local-only script-free HTML build and separation from LLC branding |
| `artifacts/personal-portfolio` | Software filtering, evidence/copy rules, résumé exports, keyboard navigation, clipboard and downloads |
| LLC browser smoke | Real public routes at 390px and 1280px, one main/title, runtime errors and horizontal overflow |
| `artifacts/api-server` | Built service startup, `/api/healthz` contract and absent routes |
| Root scripts | Documentation sync, retention script safety, development wiring, memory rules and dependency-license policy |

The API artifact's development entrypoint delegates to the Cloudflare Pages
development harness; it serves the LLC contact/AI handlers locally and includes
the approved development mail gateway. Those handlers live in the LLC's Pages
Functions and deploy to Cloudflare. The separate Express service currently
serves only health; its process test does not verify the Pages deployment or a
mobile client contract. This workspace does not identify its intended consumer.
Security lint includes the real development entrypoint and gateway scripts.
Boundary tests compose site middleware
with handlers/AI middleware; they do not prove production bindings exist.
Browser tests use synthetic data and must not send real email, consume paid AI
quota, or exercise destructive operations.

## CI and security

`.semaphore/semaphore.yml` defines three independent blocks, a 30-minute
execution limit and cancellation of superseded queued runs. It uses native
Semaphore checkout and artifact handling, receives no application credentials,
and has no deployment commands. `scripts/ci/run.sh` dispatches its jobs. The
bootstrap downloads the latest patch of the declared Node major from the
official distribution, verifies its SHA-256 checksum, selects the repository's
exact pnpm version outside the workspace, and enforces the existing runtime
guard before a frozen install. This does not modify the Replit shell runtime.
Its blocks check:

- Typechecks, tests and builds, with Chromium provisioned before browser tests.
- Source-security lint against the shipped application code; its rules have a
  regression test that deliberately supplies unsafe code and checks rejection.
- Dependency advisories (high/critical fail). A license inventory is attached
  for review but does not block CI.
- Trivy filesystem vulnerability, secret and configuration scans (high/critical
  fail, including unfixed advisories). This scans the checked-out tree, **not**
  historical commits or deployed environments; it is not a full SAST/dataflow
  analysis.

The scanner binary is the reviewed Trivy 0.70.0 release (Apache-2.0), verified
against its official release checksums. Logs contain finding identifiers,
severity and file locations, not raw secret matches or source snippets. Raw
scan results are not uploaded. The license inventory is retained as a native
Semaphore job artifact for two weeks; it remains non-blocking, matching the
previous workflow's behavior.

Branches matching `ci/*` are excluded from previews on both Cloudflare Pages
projects; production `main` and previews for other branches are unchanged.
Do not push unpublished local application changes to `main` just to enable CI.
The owner separately authorized a CI-only merge: its isolated main-based branch
contains only the pipeline, CI helpers, Node validator and CI documentation.
The merge retains Cloudflare's specific deployment-skip marker, not Semaphore's
CI-skip marker. See the verification record for main-run and weekly-task status.

GitHub's protection/ruleset APIs currently return a private-repository plan
restriction even with repository administrator access. Reported CI statuses
must therefore not be described as GitHub-enforced merge protection. No
repository visibility or billing setting was changed to bypass this.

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

`pnpm run licenses:report` inventories **all** installed dependencies, including
devDependencies: Vite client packages can be shipped even when listed there.
It writes `generated-artifacts/quality/licenses.json`. CI preserves the report
for 14 days as a non-blocking review artifact. The stricter, manual
`pnpm run check:licenses` command remains available for license review, but it is
not a required validation or CI gate.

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
