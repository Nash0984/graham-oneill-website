# Repository map for the website review

> Scope of this map: the earlier LLC review checkpoint. The portfolio review has since been delivered in [PORT-01–06](portfolio-site-review.md); statements below that describe it as later/not part of the LLC pass are historical, not its current delivery status. See the [Task 99 goal audit](task-99-goal-audit.html) for current completion limits.

Reviewed 14 November 2026. This is a structural map, not a claim that every line of every archived repository was re-audited.

## Bottom line

The folders in the owner's screenshot serve different purposes. **Do not delete them as apparent duplicates.** The LLC has one current source tree reached through two paths. The portfolio has two genuinely different implementations retained for different build paths. Review records and generated captures are not application source.

The map was checked against tracked paths, the workspace manifest, package/build commands, route definitions, imports, the actual symlink and project instructions—not inferred from folder titles alone. The enumeration contained 777 tracked files before this review's new records. Ignored local material is additional and is not automatically a durable backup.

## Application and shared-code ownership

| Path | Actual purpose and connection | Review consequence |
| --- | --- | --- |
| `artifacts/applied-policy-systems/` | Current React/Vite LLC site, USWDS theme, browser demos, Pages Functions and supporting server code. Its artifact preview is `/`. | Canonical source for the LLC visitor review. |
| `apps/llc` | Actual symlink to `../artifacts/applied-policy-systems`. | An alternate path to the same files, not a second implementation. Editing either changes the same source. |
| `artifacts/personal-portfolio/` | Interactive portfolio application with its own artifact, preview, source, tests and build. | Separate product identity and later page-by-page review; not reviewed as part of this LLC pass. |
| `apps/staticGFO/` | Preserved static portfolio generator: `build.mjs`, HTML page inputs, static assets and its own tests. Build locally with `pnpm run build:static-gfo`. | Genuinely different code, not a redundant alias. Preserve its script-free build and content security policy. Do not deploy it. |
| `artifacts/api-server/` | Its managed development command runs `dev.mjs`, which imports `scripts/dev-llc.mjs`: a Pages-development gateway with the approved development contact adapter. Its separate Express service currently exposes only a health route; no client relationship is established in this workspace. | The Express health check does not verify the managed Pages/contact runtime or a mobile client contract. |
| `apps/mailer/` | Contact-delivery Worker, budget/replay enforcement and monitoring support, with separate tests. | Shared contact infrastructure, not another website. No real delivery was authorized for this review. |
| `artifacts/mockup-sandbox/` | Component/design previews. | Not the LLC's customer-facing application. Do not mistake a mockup for implemented behavior. |
| `packages/shared/` | Shared HTTP/input/encoding helpers used by the API implementation. | Follow actual imports when assessing validation; do not duplicate helpers in each app. |
| `lib/website-claims/` | Shared factual claims and their qualifications. | Preserve factual consistency while company and personal narrative voices differ. |
| Other `lib/` packages | API specification, generated clients/schema utilities and database scaffolding. | Their presence does not establish that either website stores contact forms in a database. Do not add or migrate a database on that assumption. |

### Within the current LLC artifact

| Directory | Responsibility |
| --- | --- |
| `src/pages/` | Home, Services, About, Demos, Contact, Privacy, Terms and recovery page. |
| `src/components/` | Shared shell/identity, notices, verification, AI experiments and modal. |
| `src/components/demos/` | Income-verification and SNAP-QC interfaces, shared roles/records/downloads and optional AI session-log review. |
| `src/demos/` | Deterministic fixture calculation and role/stage transition functions. |
| `src/config/` | Curated rule/ontology and prompt-reference configuration; not independent legal validation. |
| `src/content/` | Service definitions and interface strings. |
| `src/context/` | Browser session/log and toast state. |
| `src/services/` | API clients and fixed-label interaction logging. |
| `src/styles/`, `src/index.css`, `src/assets/`, `public/` | USWDS settings, brand/layout styling and delivered visual assets. |
| `functions/api/`, `functions/api/ai/` | Contact/configuration/health and AI HTTP entry points, including shared AI edge limits. |
| `server/` | Server-side provider, validation/configuration, mail/verification and safe-observability support. |
| `tests/`, `tests/functions/` | Fixture, contract, source-presentation and server tests. Passing tests are not a substitute for interacting with the rendered pages. |
| `.replit-artifact/` | Artifact metadata managed by the platform, not a second source tree. |

## Documentation, preservation and generated output

| Path | Role | Handling |
| --- | --- | --- |
| `docs/website-review/` | Current ordered website review, findings, evidence boundaries and owner decisions. | One index; keep inspection, remediation, verification and acceptance distinct. |
| `docs/demos/` | Demo-specific design, architecture/evidence notes and limitations. | Supporting technical records, not a competing website review. |
| `docs/software-capability-review/` | Retained prior software assessments, component findings, sources and handoff records. | Historical research with its recorded limits. Do not treat a preserved source snapshot as a newly checked current branch. |
| `docs/software-evidence-corpus/` | Preserved evidence package with its own start-here, source/coverage and decision records. | Keep its limitations authoritative. This website pass does not complete an exhaustive software mapping. |
| Other `docs/*.md` | Getting-started, deployment, code-quality, API, voice and operational instructions. | Cross-links matter; some runtime advice is stale, as noted below. |
| `generated-artifacts/website-review/` | Local screenshots and browser-review evidence. | Ignored generated output, not a delivered backup by itself. |
| Other `generated-artifacts/` subdirectories | Prior design/quality/repository/software-review outputs and restored working copies. | Do not infer contents or completeness from names; retain until preservation ownership is resolved. Not live app source. |
| `.migration-backup/` (removed) | Historical import snapshot, deleted on 2026-11-20 because it held a direct email address. | Recover any file with `git show f72490c:.migration-backup/<path>`. |
| `attached_assets/` | Owner-supplied reference material. | The supplied file-tree screenshot initiated this map; uploaded references are not automatically deployment inputs. |
| `ops/` | Contact-retention instructions/Apps Script and monitoring procedures. | A script's existence does not prove it is enabled. No new Gmail automation is required by this review. |
| `scripts/` | Development adapters, checks, smoke tests, reporting and documentation/reconciliation helpers. | Inspect the actual command before claiming a workflow exercises a given runtime. |
| `.github/`, `.codacy/`, `.codacy.yaml` | CI and scan configuration. | Configuration is not proof of a successful current remote run. |
| `.agents/` | Durable project lessons and evidence pointers. | Not a substitute for the design record or the source corpus. |
| `.local/` | Platform-local skills/tasks and execution support. | Not customer-facing site content. |
| `.cache/`, `.config/`, `node_modules/`, `dist/`, `.wrangler/` | Tool/environment/install/build/runtime outputs where present. | Do not count generated copies as additional products or delete them indiscriminately. |

Root workspace/package/TypeScript/ESLint files define orchestration. `AGENTS.md` and `replit.md` provide collaborator instructions; `.gitignore` and `.replitignore` separate retained source from generated/deployment-excluded material.

## Confirmed organization and engineering findings

1. **Runtime context must be distinguished:** `.replit` retains Replit's `nodejs-24` base module, while `.nvmrc` and the root engine range target Node 26. Replit's interactive startup loads the project `.config/bashrc`, which activates Node 26.13.1; a fresh interactive-shell check confirmed it. Managed project workflows also use the Node-26 launcher. Noninteractive Agent commands can still resolve the base Node 24, so do not treat their output as the editor-shell runtime or as evidence that Replit prohibits Node 26. See the current runtime verification in [repository-verification.md](https://github.com/Nash0984/apsllccode/blob/main/docs/repository-verification.md#runtime-installation-limitation-resolved-in-the-same-preparation).
2. **A reproducible lint gate fails:** the APS-scoped ESLint invocation flags `tests/docs.test.ts:48` under `security/detect-unsafe-regex`. This is a documentation-test expression; the finding is a failing engineering gate, not proof of an exploitable production regular-expression vulnerability. Triage and resolve it without globally disabling the rule.
3. **Ownership is explainable, but not obvious from the tree.** Keep this map linked from the review index. A later cleanup should follow actual build/deployment ownership and preservation rules, not folder-name similarity.
4. **No restructuring was performed.** No migration, folder deletion, dependency replacement, production configuration change or historical-evidence rewrite was needed to conduct the review.

## Verification boundary

The LLC's 205 tests passed; its TypeScript check passed. The scoped lint failure above remains open. The live development gateway returned HTTP 200 for `/api/health` and `{"mode":"development"}` for contact configuration. Those observations do not establish live provider/mail readiness or production configuration. The browser review intercepts contact and AI submissions.
