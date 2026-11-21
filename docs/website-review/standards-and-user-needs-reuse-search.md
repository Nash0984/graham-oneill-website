# Existing standards, user-needs and comparison research

17 November 2026 · Recursive reuse search · Supporting the original-software journey map

## Finding

**Substantial relevant work already exists. Reconcile it before commissioning or writing a new assessment.** The earlier statement that a standards/user-needs assessment was simply a missing deliverable was too broad. What remains unestablished is a consolidated, current applicability-and-evidence assessment for the exact experiences selected in the journey map—not an absence of standards research, competitive analysis or usability work.

This search identifies reusable inputs. It does not certify their conclusions, erase their original qualifications, or claim that every matching file was read in full.

## Scope actually searched

Authenticated GitHub account enumeration returned eight owned repositories. Seven current default-branch trees were captured and recursively searched as text, with no directory-depth cutoff. `ogqc1` and its equivalent embedded archive remain excluded under the existing direction.

| Origin | Freshly captured default-branch identity | Candidate matching files |
| --- | --- | --- |
| Current workspace, including retained research and nested restored material | Working files; not a remote snapshot | 1,065 |
| `Nash0984/apsllccode` | `git clone HEAD: 3e3509d62c055ace140b03d8f4fd93062ae576ac` | 182 |
| `Nash0984/income-verification-screens` | `FETCH_HEAD: 5019aa0ddddefbb77626fdf037708dbe9904b6f8` | 209 |
| `Nash0984/jawnarch` | `FETCH_HEAD: a68b9b4f2b2729495d70ad7beb16fdc8c4d61e89` | 1,414 |
| `Nash0984/JAWNmono1` | `FETCH_HEAD: 09aaa591140bddbbc02ff50018860e80388f34c4` | 1,532 |
| `Nash0984/qc_platform` | `FETCH_HEAD: f648cf27b41d8ba75bc2c52e6c344e7c2ca44b16` | 401 |
| `Nash0984/qc_platform_ag` | `git clone HEAD: d0a01ca6428f3ca7a58c10522eaadb9bafc7e336` | 0 |
| `Nash0984/og2` | `FETCH_HEAD: 584310cb36bb774e987e2658d8c7f95f871de42f` | 8 |

The remote trees were not truncated. These are broad keyword matches, including source/test references, not counts of assessments, features, applicable standards or reviewed documents. Exact-byte reconciliation found **4,811 matching occurrences, 3,898 distinct matching payloads and 434 duplicate groups**. Some duplicate groups contain more than two copies; these figures must not be added as independent evidence.

Search terms covered named standards (including WCAG, USWDS, Section 508, ISO 9241, NIST and OWASP), user needs/research, usability, human-centered design, service blueprints, journey maps, personas, comparative/competitive analysis, benchmarks, scorecards, conformance and evidence/traceability matrices. A term match is discovery, not semantic acceptance.

Scope limits:

- This is current **default-branch** text discovery, not every historical branch, commit or Replit runtime.
- Git internals, installed dependencies/toolchains/skills, build outputs, environment files, lock files and private tool configuration are not treated as product research.
- Binary attachments and compressed payload contents were not newly decoded as part of this pass. Already-restored textual evidence was searched. The excluded `og2/jawn-qc-sidecar.tar.gz` was not reopened.
- No-depth-limit traversal does not mean every file type was semantically reviewed.
- `qc_platform_ag` exposed one README at the checked branch. Its zero matches say nothing about uninspected Replit contents.
- No new Drive, Miro, Figma or Library-wide completeness claim is made by this repository search.

## Highest-value existing records

Paths below are relative to the named repository unless marked workspace. Inspection levels distinguish content checked from search-only leads.

| Existing material | What the actual inspected content contributes | Reuse and limits |
| --- | --- | --- |
| Workspace `docs/website-review/tools-and-integrations.md`, `cross-site-stress-test.md`; `docs/demos/comparative-review.md` | Existing standards/tool rationale, USWDS and domain sources, audience-specific practice checks, comparison methodology and original-software demonstration requirements. Content checked. | Start the website-specific crosswalk here. Prior controlled tests, visual references and expert judgments retain their dates and limits; none is participant research or full conformance. |
| `qc_platform/research/qc-platform-competitive-analysis.md` | Direct comparisons with Maximus, Gainwell, SAS, Kyyba, consulting/manual alternatives and tax-review tools; distinguishes vendor claims, customer-specific evidence, implementation and measured outcomes. It recommends matching workflows rather than feature-name counts. Comparison and conclusion sections checked. | Primary QC comparative input, not a reason to start another generic competitor survey. It explicitly rejects both unsupported superiority and treating implemented capabilities as hypothetical merely because deployment evidence is limited. Source assertions still require their recorded evidence level. |
| `qc_platform/research/competitive-verification-ledger.md` | Existing verification narrative, source-to-claim context, targeted tests/UI results, retained failures and unresolved questions. Selected sections checked. | Follow its sources and qualifiers rather than re-create its work. Historical test results are not newly executed tests; a recorded header failure must not be converted to either universal failure or a clean pass. |
| `qc_platform/docs/COPY_STANDARD.md` | Source-numbered rules covering federal plain language, 18F, USWDS, GOV.UK, statistical uncertainty, WCAG 2.2 AA, ADA Title II, USDA statements and AI decision-support disclosures; distinguishes house rules. Source list and initial rules checked. | Reuse the sourced writing/control inventory. Verify current legal applicability and exact normative wording before adopting it. Word-count, title-length and reading-level targets must not silently become WCAG or statutory requirements. The document also records an unresolved terminology conflict. |
| `income-verification-screens/docs/brand/civic-references.md` | Content checked in full. Connects dignity, content-first tasks, provenance, truthful state, human authority and recovery to Code for America, Aspen, Brookings, Better Government Lab, Nava and archived 18F practice. Separates observations from interpretations. | Reuse directly for participant-centered presentation requirements. It explicitly says automated style checks do not validate lived experience, and reference organizations are not partners or endorsements. |
| `income-verification-screens/docs/brand/marketing.md` and `sources.json` | Related current-source records were located and retained; source search identifies human-centered guidance and the distinction between design review and user research. Not fully assessed in this pass. | Supporting source trail to follow after the civic-reference document, not yet another approved standards assessment. |
| `jawnarch/research/agent-reports/jawn-north-star-usability-evaluation-2026-10-25.md` | Browser-evaluation summary, task narratives, analogue table and explicit limitations checked. It records a static specification, six product/task narratives, twelve comparisons and an observed deep-link problem. | Reuse its product/analogue mapping and historical interaction evidence. It explicitly says it is **not** real-user acceptance or live-product-readiness evaluation. Its dated defect is not automatically a current defect. |
| `JAWNmono1/docs/compliance/COMPLIANCE_CROSSWALK.md` | Initial content and row structure checked; maps regulatory references to implementation locations. | Existing domain traceability, not automatic proof of legal accuracy, complete enforcement or conformance. Preserve exact product/source identity and check applicable rows rather than importing a blanket “met” status. |
| `JAWNmono1/docs/reference/PLAIN_LANGUAGE_COMPETITIVE_ANALYSIS.md` | Initial federal/health-literacy and civic-tech comparison sections checked. Includes implementation assertions and an explicit gap between a user-test schema and an active comprehension-testing protocol. | Useful existing comparison and user-validation lead. Do not adopt blanket legal-compliance, reading-grade or claims about other organizations without checking the underlying sources. A database table is not participant research. |
| `JAWNmono1/docs/local-files/research/civic-tech-best-practices-landscape.md` | Summary, findings, limitations and source structure checked. Includes whole-service needs, mobile, authentication friction, service-design practice, AI governance and security-framework leads. | Reuse its bibliography and questions. Treat time-sensitive policy/framework claims and statements that architecture meets all requirements as claims to reconcile, not certified findings. |
| `JAWNmono1/docs/archive/research/deliverables/competitive/` | Search located `COMP-01-vendor-teardowns.md` through `COMP-05-state-profiles-synthesis.md` and `README-competitive.md`, plus parent synthesis/mined records. Contents not fully assessed here. | Existing deeper competitive corpus: follow parent documents and evidence before a new market review. Archive location does not make the research irrelevant or current by default. |
| `JAWNmono1/docs/compliance/ADA_WCAG_ACCESSIBILITY.md`, `docs/reference/ACCESSIBILITY_AUDIT.md`, `docs/archive/research/mined/ui-ux.md`, `docs/specifications/BENCHMARK.md` | Content-search leads located, including USDS/GOV.UK references in the UI/UX material. Not full assessment credit. | Follow these before creating a new accessibility/UX/benchmark checklist; verify the standard/version, assessed surface and evidence behind each result. |

## What changes in the next step

1. **Reuse, do not restart.** Use the existing cross-site/demo comparison, QC analysis/ledger, copy standard, civic-reference record, usability report and compliance materials as the initial evidence set.
2. **Reconcile by selected journey.** Attach each applicable requirement to an exact person/task, repository/artifact, source version, UI state and piece of evidence. Keep integrated and standalone implementations distinct.
3. **Separate obligation from guidance.** Identify binding program/legal/security requirements, accessibility conformance criteria, design-system guidance, research findings and house rules separately. Do not declare all cited frameworks mandatory for both marketing sites and every product.
4. **Preserve competing evidence.** A fresh source file can preserve a historical research report. Its presence today does not update the report's research date, re-run tests or validate its conclusions.
5. **Ask only for a real remaining gap.** The examined records do not establish current participant validation for every selected demo, but that is not a finding that no such research exists anywhere. Follow the located parent/source references before proposing new studies.
6. **Do not infer new work from marketing.** A competitor's advertised feature is not automatically proven; an absent public claim is not proof the competitor lacks it. Compare the same task, operational setting and evidence level.

No website, sibling application, account configuration or external service was modified. The original-app integration task remains incomplete. This finding narrows the next work to reconciliation of existing evidence, rather than a new assessment from scratch.

## Search receipts

Ignored working receipts are under `generated-artifacts/standards-reuse-search/`: fresh repository trees and identities, per-origin candidate lists, `search-summary.json`, exact-byte duplicate groups and a manifest of thirteen selected source records. Those thirteen records were retained for selective inspection; retention is not full semantic assessment.

The archive download route for the sibling website returned 403. The existing authenticated Git route successfully captured and searched its current source instead. No reconnect, new credential, access-control bypass or original-application startup was needed.

## Reconciliation against the proposed journeys

### Standards and frameworks

**Decision:** reuse these standards and source references by domain, but do not
present every cited item as a legal obligation on both websites or as evidence
that a product complies. No customer contract, deployment jurisdiction, agency
role or procurement requirement has been established here. The table is an
applicability map for the demo work, not legal advice.

| Standard or reference | Where it belongs | Existing evidence and what it actually establishes | Status for the journey map |
| --- | --- | --- | --- |
| **WCAG 2.2 AA** | Project quality target for applicant, taxpayer, operational and visitor-facing web flows, including the source-faithful adaptations. | `qc_platform/docs/COPY_STANDARD.md` targets 2.2 AA and cites selected criteria. Current portfolio/APS review records cover specific desktop/mobile, keyboard and error states, with manual screen-reader/zoom review still open. | **Target identified; whole-flow conformance not established.** Run current route/interaction audits and manual keyboard, focus, zoom and assistive-technology checks on each selected journey. Automated axe results alone are not certification. |
| **WCAG 2.1 AA, ADA Title II web rule and Section 508** | Consider when the relevant public entity, federal procurement, controlled content or contract makes the requirement applicable. Do not transfer an agency's obligation wholesale to a private website or software vendor. | `JAWNmono1/docs/reference/ACCESSIBILITY_AUDIT.md` reports May 2026 axe-core scans of 72 public and authenticated routes with zero critical/serious findings; it explicitly leaves manual checks. Its `ADA_WCAG_ACCESSIBILITY.md` makes broad applicability/compliance statements. These are dated, repository-specific records—not fresh scans of `jawnarch`, the separate `qc_platform`, APS, or the portfolio. | **Applicability and current conformance unresolved.** The broad legal conclusion in the old JAWN reference was not independently verified. Do not repeat its “fully compliant” or across-entity interpretation on either website. |
| **USWDS** | APS's existing design language and public-service interaction patterns; also a useful reference for relevant task-based components. It is not a universal law or a requirement to restyle the personal portfolio. | The existing site and review records establish a USWDS-aligned APS implementation and selected component/type/form guidance. The current APS review preserves that identity. | **Use as the APS design baseline; no blanket USWDS certification claimed.** Keep the portfolio's own current system. Evaluate behavior and content, not visual resemblance alone. |
| **Federal Plain Language Guidelines, Plain Writing Act, 18F, GOV.UK and related health/statistical guidance** | Plain, scannable and understandable public-service content. Statutory duties attach to covered government communications and contexts; the private-site use here is a quality practice unless contract/legal context says otherwise. | `qc_platform/docs/COPY_STANDARD.md` provides a cited standard and internal rules. `JAWNmono1` has a comprehension protocol, but a reading-grade score or internal policy does not prove users understand a notice. `income-verification-screens/docs/brand/civic-references.md` explicitly distinguishes guidance from lived-experience validation. | **Copy rules exist; participant comprehension is not established.** Reuse the exact task, terminology, date/source and uncertainty guidance; validate important instructions with actual people before claims of comprehension. |
| **SNAP program and QC authorities** (applicable CFR/FNS handbooks and jurisdictional procedures) | Only the benefits/QC workflows and specific programs, periods and jurisdictions represented. Distinguish applicant eligibility from official sampled QC and corrective action. | The QC competitive report uses federal rules, FNS/Westat research, procurement evidence and a source-to-claim ledger. It separates official sampled QC from risk-ranked prevention. The journey-map source tests and routes do not verify every rule, jurisdiction or agency procedure. | **Use as domain constraints, not an umbrella compliance claim.** Validate the exact rule/version and accountable agency/human step for each selected fixture. No official sampling, agency acceptance or payment-error impact is claimed. |
| **IRS/VITA/TCE and tax-return privacy/filing authorities** (including the identified IRS publications and IRC §7216 where relevant) | Taxpayer intake, VITA preparation/review, exact-content signature and any real return-information use or filing. Actual applicability depends on the service/provider and contract. | Existing JAWN research and source tests identify VITA review, signature, MeF refusal/retry and IRS program materials. They do not establish IRS provider authority, current-year completeness, live filing or real-user comprehension. | **Synthetic document/review only.** Keep the original refusal and correction behavior. No real returns, external filing, IRS acceptance or blanket tax-law compliance assertion. |
| **NIST AI RMF / Generative AI Profile and OMB AI policy** | Model-assisted public-sector workflows when the framework, agency policy, procurement or contract applies; especially risk governance, human authority, evidence, monitoring and correction. | Existing source reports map governance and technical controls; the QC report explicitly separates implemented methods from proposed agent orchestration and disclaims independent model-outcome evidence. `qc_platform` copy guidance cites OMB M-25-21 for disclosures. | **Use as a governance checklist, not proof of conformity.** Keep a prediction separate from an official finding; demonstrate unavailable/mismatched-model and human-review states. No accuracy, fairness or federal-policy approval claim. |
| **NIST security/privacy controls and other contract-specific requirements** | Only after buyer, service boundary, information type, hosting and contract are known. | Existing research includes security, privacy, tenant/isolation and compliance crosswalks; many are repository-specific or dated. This journey-map pass did not assess a deployed system or a buyer's authorization package. | **Applicability not determined.** Synthetic-only demo data is a release boundary, not a certification. Do not imply HIPAA, FISMA, FedRAMP or other certification from architecture labels or references. |
| **USDS Digital Services Playbook, 18F Methods, GOV.UK and civic-tech practices** | Useful service-design and end-to-end experience benchmarks, not mandatory conformance standards. | Existing landscape and civic-reference documents identify whole-service, content-first and research-with-users practices. `jawnarch`'s North Star evaluation applies some of them to a static specification. | **Use to shape the task flow and research plan.** Attribute them as guidance; do not label a local implementation “compliant.” |

**Version and applicability conflicts retained:** the QC copy standard sets a
WCAG 2.2 AA internal target, while JAWNmono1 accessibility audits report
WCAG 2.1 AA. The latter's source documents contain legal-applicability
statements that were not substantiated for every vendor or website. Keep both
facts visible; do not silently “upgrade” the older scan to 2.2 or treat a
design-system target as statutory coverage.

### Actual-user needs and validation

| Audience / journey | Real need to preserve | Existing material | Evidence status |
| --- | --- | --- | --- |
| Applicant / household member | Understand the program/date and evidence request; enter/correct only their facts; know whether staff has the case, what was decided and what to do after missing or stale evidence. | R01–R03, R05, R14–R18; J01/J02/J06/J08 and the income application's executed synthetic slice. | **Source-backed slice plus expert requirements, not participant validation.** The source run establishes one behavior; it does not establish comprehension, language access or success for representative applicants. |
| Taxpayer | Prepare/review the right return, correct facts, consent to the exact document and understand signature, filing and rejection/recovery status. | R06/J03; integrated signature tests; standalone VITA failure-flow source tests. | **Source/test evidence is bounded.** Tests do not establish real taxpayer usability or live tax authority. No participant study result was found in the searched records. |
| Caseworker, VITA preparer/reviewer and site coordinator | Know the next actionable work item, authority, missing input, return/rework reason and stored result; avoid confusing reviewer, preparer and final decision roles. | R07/R08/R10/R17; J04/J05; QC research, route/test inspections and browser reviews. | **Operational source and expert-review evidence exists.** It is not representative staff observation or an outcome comparison. |
| QC supervisor/director/agency client | Distinguish sampled QC, advisory prediction and household eligibility; trace evidence, return for rework, approve only the supported stage and understand export/deployment limits. | QC copy standard, competitive analysis/verification ledger, federal benchmark research and QC findings. | **Strong source/comparison material, not controlled agency acceptance.** No product-vs-product outcome benchmark or live-agency acceptance evidence is established. |
| Portfolio hiring/collaboration reader | Quickly understand Graham's individual contribution, the actual software and the evidence/limits. | J10/R23, portfolio review and prior NNG portfolio guidance. | **Expert review and adjacent hiring research.** Not research with APS buyers or Graham's target hiring audience. |
| APS prospective client | Recognize the problem, affected people, deliverables, accountability, integration boundaries and next engagement step. | J09/R21, APS review and existing QC market analysis. | **Service/design judgment and competitor research.** No direct APS-client interviews, procurement validation or conversion evidence established. |

**What counts as user research here:** the 25 October 2026 JAWN North Star
evaluation is a browser evaluation of a static specification at desktop and
390×844, with an observed reload/deep-link defect. Its report explicitly says
it was not real-user acceptance or live product readiness. The current
`JAWNmono1/docs/reference/COMPREHENSION_TEST_PROTOCOL.md` specifies three
applicant content flows and quarterly sessions with at least five participants
per flow. Its neighboring competitive analysis still says the protocol was
not active, showing the documentation itself has a status inconsistency. The
current source's `plainLanguageUserTests.seed.ts` seeds **planned templates
with participant_count=0**; the manager UI has “No User Tests Yet” /
“No User Tests Scheduled” empty states. These establish a study plan and
planned records, not completed interviews, comprehension scores or observed
participant outcomes. No production or shared database was queried, so this
pass does not claim the live store contains no subsequent results.

Other browser, accessibility, visual and synthetic-fixture reviews are useful
expert/automated evidence. They are not substitutes for direct research with
people who apply, file, review and buy these services. Existing 18F/Nava
references are practice comparisons, not evidence that those organizations
tested this software or endorse it.

### Comparison against real-world alternatives

1. **Reuse the current QC comparison first.** It compares categories and named
   vendors, distinguishes public claims from deployed/evaluated evidence, and
   identifies what a fair same-task comparison would need. The included
   FNS/Westat report is a sector/program benchmark, not a head-to-head test of
   the user's software or competitors.
2. **Reuse JAWN North Star's 12 analogue mappings with limitations.** They
   cover integrated eligibility, resident portals/mobile, federal QC,
   VITA/tax, and policy/rules references. They are useful for scope and
   boundary decisions; the report itself is a static specification, not
   product parity or market-performance proof.
3. **Keep Lazyweb/Miro/Figma in the right evidence class.** Their screens and
   boards are design and interaction references. They can inform task
   structure, visual clarity and related-product relationships; they do not
   prove that a feature works, that a source UI has a given state, or that a
   real user can complete a task.
4. **Do not claim superiority by feature count.** A fair product comparison
   must use the same user task, program/period, inputs, role, outcome and
   failure case, and distinguish vendor claims, source implementation, test
   output and independent operational outcome. The existing QC report already
   recommends this and records that pricing and causal/performance comparisons
   were not established.

### Disposition for Task 119

- **Keep the journey map's user-task acceptance gates.** They remain an
  appropriate requirements model, not validated personas or participant
  findings.
- **Use WCAG 2.2 AA as the project's accessibility target for the adapted
  web experiences**, while labeling statutory and procurement applicability
  conditional until the buyer/deployment context is known. Preserve current
  USWDS-aligned APS identity and do not force USWDS onto the personal site.
- **Do not start another general competitor review or claim every standard
  is met.** Reuse the existing source references and comparison research above.
- **Keep “real-user validation not established” visible.** No participant
  testing is part of the current website implementation approval. If the owner
  later authorizes a study, adapt the existing comprehension protocol instead
  of inventing one, resolve its status/source conflicts, collect informed
  consent, minimize sensitive data and keep the sampled participant and
  jurisdiction fit clear.
- **Before release**, map each chosen interaction to the exact applicable
  standard/criterion, current source/UI, verification method and result.
  Anything not tested stays open; no compliance badge or real-world
  effectiveness claim follows from this reconciliation.

This is the reconciliation I proposed and performed: it narrows the real gaps
to journey-specific conformance evidence, contract/jurisdiction applicability
and direct user validation. It does not transfer or overwrite another
repository's findings, or assign this work to the user.
