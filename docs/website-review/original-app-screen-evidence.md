# Original-app screen evidence and access

17 November 2026 · Evidence gathering only; no demo replacement or publication

## Owner confirmation

- The owner reiterated that IEE + Portal + Mobile is JAWN's **main model**, with
  related functionality also present as independent standalones. Start the JAWN
  workflow assessment from the integrated bundle, then compare the variants;
  the supplied standalone VITA preview is not the governing model.
- The owner cautions that the implementation is imperfect. This informs
  evidence handling, not a waiver of functional verification: distinguish
  intended relationships, source implementation, executed behavior and
  readiness, without treating one variant's issue as proof about every variant.
- The owner clarified that this task concerns demonstration workflows, not
  replacing either website. Preserve current website design and approved
  language; older original-app designs/copy are evidence, not instructions to
  regress the websites.
- The response to the runtime-choice question did not select or authorize an
  isolated JAWN instance. Continue source/workflow review without treating that
  unanswered choice as approval or changing the original applications.
- The owner identifies the first preview below as the QC platform and confirms
  it is not currently being edited.
- The owner authorizes inspection of their software and related GitHub, Miro
  and Drive material, including all design variants and nested contents.
- The owner subsequently identified the second preview as
  `income-verification-screens`. This identifies the app, not verified
  GitHub/Replit parity.
- The owner identified the JAWN VITA preview as only one artifact in `jawnarch`,
  with about eight more. Do not use that single artifact as JAWN's whole scope.

| Owner-provided preview | Read-only observation |
| --- | --- |
| `https://28f5b2dc-f89a-414c-aa06-63ba88302227-00-1xhiicgdwopiv.sisko.replit.dev/#/` | Request redirected through Replit's preview protection to sign-in. No original QC screen or application state was inspected through this URL. |
| `https://8a0a40f7-e955-431d-9eae-2d975eca6adc-00-air3cxpwd67x.sisko.replit.dev/?nativeBrowserPresentationStyle=fullScreen` | Owner-confirmed `income-verification-screens`; request reached Replit's silent-auth page, not verified application UI. |
| `https://3855e926-7544-4cae-93b9-5aa23f10343f-00-1xmaiqz0e33vb.janeway.replit.dev/jawn-vita-efile-diy/?nativeBrowserPresentationStyle=fullScreen#/` | Owner-confirmed one artifact in `jawnarch`. Read-only request returned VITA application HTML and its Vite module entry without a preview-protection redirect. Not rendered-screen or signed-in journey verification. |

These observations concern this chat's requests, not the owner's signed-in
browser. They do not establish an application failure or permission the owner
has failed to grant.

A subsequent fresh unsigned-in Chromium check captured these entry states:

- **Income:** redirected to Replit preview protection, which rendered a
  Cloudflare “Sorry, you have been blocked” page. This is an access boundary in
  this browser, not an income-application screen or proof the owner's app fails.
- **Separate `qc_platform`:** the supplied URL rendered Replit's “This project
  isn't available right now” page, which says the project may be stopped or the
  link may be out of date. No specific cause was established; do not infer an
  application defect or that it is being edited.

These later browser observations supplement, rather than erase, the earlier
HTTP redirect observations. No sign-in, protection bypass, startup or original
application changes were attempted. Captures and bounded text observations
remain in ignored evidence storage, not public website assets.

## Alternative access actually checked

- Native cross-project discovery remains unavailable in this chat.
- GitHub API attachment succeeded but supplied no runtime connection.
- The existing authenticated Git proxy successfully read
  `Nash0984/qc_platform/main`; the current branch was fetched on this date as
  `4d43d74bfe3b76f84119bc282955245d5f387910`. This is current source access, not
  verification of parity with the owner-provided Replit instance.
- Miro space listing returned “Access forbidden.” Content search and explicit
  board reads subsequently succeeded without reconnection. Do not describe
  Miro as unavailable.
- Drive folder listing and selected file reads succeeded.

### GitHub account and code scope confirmation

The owner reiterated that actual code must be reviewed, not only screens,
designs or a small set of demo-related files. An authenticated, paginated GitHub
CLI request to `/user/repos?affiliation=owner` returned eight repositories:
`Nash0984/apsllccode`, `Nash0984/income-verification-screens`,
`Nash0984/jawnarch`, `Nash0984/JAWNmono1`, `Nash0984/og2`,
`Nash0984/ogqc1`, `Nash0984/qc_platform` and `Nash0984/qc_platform_ag`.
The standing exclusion of `ogqc1` remains in force; listing it does not reopen
inspection or its equivalent embedded sidecar.

The GitHub CLI and authenticated Git proxy work even though the separately
attached GitHub API connector supplied no runtime connection. No additional
Admin API access or credentials are required for these source reads.

This establishes repository discovery and source access, **not completion of
the code assessment**. Preserve inspected/uninspected boundaries at individual
workflow and file level, including nested code, tests, configuration and
supporting documents. Earlier catalogues and file counts are navigation aids,
not semantic review credit.

## Current JAWN artifact and entry-route check

Fetched `Nash0984/jawnarch/main` on this date and read current Git objects at
`a68b9b4f2b2729495d70ad7beb16fdc8c4d61e89`, not the older checkout.
Nine artifact manifests were located and their kind, title and preview path
read:

| Manifest artifact | Declared title | Declared kind / preview path |
| --- | --- | --- |
| `jawn-benefits-portal` | `jawn_portal` | web · `/` |
| `jawn-benefits-mobile` | `jawn_mobile` | mobile · `/jawn-benefits-mobile/` |
| `jawn-iee` | `jawn_iee` | API · `/api` |
| `jawn-quality-control` | `jawn_qc` | web · `/jawn-quality-control/` |
| `jawn-vita-efile-diy` | `jawn_vita_efile_diy` | web · `/jawn-vita-efile-diy/` |
| `jawn-policy-reference` | `jawn_policy_reference` | web · `/jawn-policy-reference/` |
| `jawn-north-star` | JAWN North Star | data-app · `/jawn-north-star/` |
| `jawn-architecture-review` | `jawn_architecture_review (retired)` | design · `/jawn-architecture-review/` |
| `jawn-canvas` | `jawn_canvas (retired)` | design · `/jawn-canvas/` |

This establishes source structure, not nine independent products or nine
working journeys.

Read-only HTTP requests to the owner-provided JAWN host returned application
entry HTML with status 200 at four paths:

- `/jawn-vita-efile-diy/`: “VITA Tax Filing,” with artifact-prefixed
  `source/main.tsx`.
- `/`: “JAWN — Apply for SNAP, Medicaid & TANF Online,” with `source/main.tsx`.
- `/jawn-quality-control/`: “QcPolicyControl,” with artifact-prefixed
  `source/main.tsx`.
- `/jawn-north-star/`: “JAWN North Star technical specification,” with
  artifact-prefixed `src/main.tsx`.

These establish distinct served entry points, not complete asset loading,
visual fidelity, private-case access or GitHub/Replit parity. No authenticated
data requests, live mutations, retired-app startup or policy-reference service
activation were performed. Route observations are retained in the ignored
original-app evidence directory.

Read the current standalone VITA `source/App.tsx` in full. It registers public
login/help/accessibility and initial-admin views; signed-in taxpayer
dashboard/intake/documents; taxpayer consent; staff calculator/e-file;
coordinator site administration/onboarding; review, counselor/chat, reference
and post-filing routes. Client guards distinguish signed-in and role-specific
views. This does not verify server authorization, full handoffs, live
integrations, initial-admin safety or rendered states. Standalone VITA and
integrated Portal VITA remain separate.

### Live rendered entry screens

Subsequently opened those four original routes in a fresh unsigned-in Chromium
session and visually inspected saved viewport captures. This establishes the
original entry-screen appearance, not authenticated downstream states:

- **Standalone VITA:** rendered sign-in, Help, Accessibility and first-admin
  setup link. A prominent banner states that development data operations are
  paused while the persistence layer is replaced, that reads and writes are
  unavailable and no data is being changed.
- **Portal:** rendered the public benefits home with eligibility, tax,
  application-status and document-upload navigation. The same persistence-pause
  banner is visible. Other home-page text includes “System Active,”
  “HIPAA Compliant” and “AI-Verified Determinations.” These are observed UI
  claims, not endorsed findings; do not transfer them to either website as
  verified capabilities or compliance.
- **QC artifact within `jawnarch`:** rendered JAWN Meridian sign-in with
  authorized-role explanation and a human-verification control, plus the same
  persistence-pause banner. This is not the separate owner-provided
  `qc_platform` project and does not contradict the owner's statement that that
  separate project is not being edited.
- **North Star:** rendered “The published model cannot be loaded,” an explicit
  refusal to substitute an older/partial model and a retry control.

No credentials were entered, accounts initialized, cases opened or mutations
performed. No challenge bypass was attempted. Initial network-idle waits for
Portal/QC/North Star timed out despite ongoing page activity; a bounded
DOMContentLoaded-plus-seven-seconds capture then rendered these states without
reported uncaught page errors. Do not classify that initial wait timeout alone
as an application failure.

The live pause prevents this pass from establishing a connected data-backed
applicant/taxpayer/staff journey on the supplied JAWN runtime. It does not prove
that the source lacks those workflows. Original-source inspection and isolated
synthetic verification remain distinct available evidence routes; neither
authorizes lifting the pause or repairing the original application.

### Integrated bundle checked after the owner's clarification

Re-fetched current `jawnarch/main` on this date; observed identity remained
`a68b9b4f2b2729495d70ad7beb16fdc8c4d61e89`. Read the current integrated Portal
`vitaRoutes.tsx` and `qcRoutes.tsx` in full, plus the taxpayer-entry portion
of `applicantRoutes.tsx`. The integrated paths are not the standalone
artifact-prefixed paths:

- Taxpayer routes include `/taxpayer`, documents, messages, signature, document
  requests and tax preparation. The signature route additionally wraps the
  page in `RequireAAL level={2}`. Client declarations are not proof of server
  enforcement.
- VITA routes include `/vita/intake`, `/vita/review-queue`, documents,
  calculator, site administration, onboarding and `/efile`, with differing
  client-side role lists. Do not simplify those lists into a claim that only
  one role can perform each operation.
- Integrated QC includes `/qc/home`, supervisor home, case review,
  `/quality-control`, corrective-action-plan routes and operations/rate
  dashboards. Their registered pages are not fresh execution of the complete
  reviewer/supervisor/director handoff.

Read the integrated IEE `form8879.returnSnapshot.ts` and its existing test file
in full. Extracted those two unchanged current-source files to ignored working
storage, bundled the test with the already-installed esbuild and ran it with
Node. **All five existing tests passed:**

1. Deterministic snapshot despite object-key order.
2. Amendment snapshot includes original return amounts and filing date; missing
   or changed original context refuses the signature binding.
3. Lifecycle-only status changes do not change signed return content, while a
   tax-content change does.
4. Taxpayer identity, current content and exact consent text must match.
5. An exact rollback to the original content makes the prior signature current
   again. Do not replace this behavior with an invented rule that every edit
   permanently invalidates approval.

This is pure integrated-domain execution, not a new application instance,
database, signature operation, taxpayer login, legal-compliance finding or
end-to-end tax journey. It does not prove that every UI/server caller uses the
same binding correctly. No dependencies were installed or source files edited.

Also inspected the integrated taxpayer signature page's loading/query/mutation
and pending-signature sections. Source concern for recovery assessment: it
renders “No documents pending signature” for both query error and an empty
result. Its legal/compliance assertions are unverified page copy, not approved
website claims. Do not silently copy that recovery ambiguity or those
assertions into a demonstration; do not repair the original product under this
task without separate authorization.

## Current income workflow execution

Fetched `Nash0984/income-verification-screens/main` on November 17, 2026 as
`ab22d24dfbc581f42df478ea0047fcd90fc1eaef`, confirmed that the selected
program-case UI and test source are present in that revision, and extracted a
fresh ignored source copy. Reused the installed `acorn` and `z3-solver`
dependencies; the latter reports version 5.4.1. No sibling database,
original-app credentials or production records were copied.

Ran two **existing original-source tests**, not replacement website logic:

1. `imported encoding boundary checks produce actual Z3 proof and preserve
   non-executable source requirements`
2. `program-specific applicant facts reach staff evaluation, explicit decision,
   idempotent synthetic submission and retained corrections`

Both passed under the bounded launch described below. Together they exercise
actual Z3 evaluation and the program-case applicant/staff path:

- Reject submission before a current evaluation and decision.
- Issue synthetic applicant access and accept applicant attestation.
- Refuse applicant changes to authoritative policy inputs and applicant staff
  decisions.
- Evaluate actual stored facts, retain solver proof and require human action.
- Store a synthetic, non-authority receipt; an idempotent retry does not create
  a second receipt.
- On changed facts, clear the decision, mark the earlier evaluation stale and
  retain the prior receipt.
- Reject a stale version instead of overwriting later changes.

Rendered the original `/program-cases.html` applicant and staff UI in Chromium
using the same current source revision and an ephemeral SQLite database. The
isolated applicant signed in with a test-issued access code, saved their own
income fact and filed for staff review. The isolated staff session supplied a
staff-verified input, ran the named-rule check and recorded an explicit human
decision. The staff screen then forwarded one synthetic development receipt
with `authorityReceipt=false`. Correcting the facts afterward removed the
current decision, marked the former review stale and retained exactly one
receipt. Screenshots retain the applicant facts/filed states and staff
evaluation/decision/correction states in ignored
`generated-artifacts/research-review-status/income-ui-browser/`.

**Launch qualification:** the first ordinary launch failed at the solver.
A direct original solver test isolated Node worker rejection of expanded
process startup flags (`ERR_WORKER_INVALID_EXEC_ARGV`). Re-running with a
test-process preload that clears inherited `process.execArgv` passed both tests.
The original application and its tests were not edited. Retain the initial
failure and this environment qualification; do not claim the ordinary startup
command passed or that the owner's live app has the same failure.

The browser run uses the original source's in-memory/test-authentication
harness, not the owner's live Clerk sign-in, current `income-verification-screens`
preview, deployed database or operating agency. It verifies one
program-specific journey and UI, not the separate SNAP `/apply.html` workflow,
every program package, access across a server restart or agency
receipt/acceptance. Passing this slice does not approve the website adaptation.

## Miro material located

| Source | What was retrieved | What remains unverified |
| --- | --- | --- |
| [QC Platform Screen Map](https://miro.com/app/board/uXjVEUytc1k=/) | All 29 board items in an SVG representation; a thirteen-step cross-role review journey and links into Figma file `cYnF4g9NTcl8LJ4NWTzVC0`. The board describes 98 frames in 13 areas and eight color schemes. | The 98 Figma frames were not individually read or visually inspected. The board's count is not independent coverage verification. |
| [JAWN design systems](https://miro.com/app/board/uXjVERXoLV0=/) | All 416 board items in an SVG representation, including 121 frame containers, design families, source indices, capture references and linked Claude artifacts. One explicit JAWN component-widget read returned the full embedded HTML. | Container exports provide previews for other HTML widgets, not their full contents. Image references do not mean the images were visually inspected. All designs/screens have not yet been assessed. |
| [VITA Helper JAWN Screen Map](https://miro.com/app/board/uXjVERQigKQ=/) | Structural overview of 69 items in six frames; subsequently retrieved the full embedded HTML of all 25 HTML widgets explicitly, across the reconstructed screens and five concept groups. | Retrieval is not complete visual/semantic review or current original-implementation parity. “Built” labels in a board remain retained assertions, not fresh runtime verification. |

The QC map's cross-role sequence includes household notice/confirmation,
reviewer interview and finding, file assembly, supervisor return/clearance,
director upload-file approval, federal re-review and eligibility-worker
correction. This is a **design journey to compare with current source**, not a
claim that every transition has been executed or that any federal transmission
is available.

The design board also explicitly labels a newer brand proposal as proposed,
not approved or applied. No brand changes or terminology changes were adopted.

## Drive material located

Completed pagination of the accessible non-trashed folder listing: 2,581 folder
records returned. This is a directory inventory, not a count of files reviewed,
proof of account-wide access, or a correction of the owner's approximate scope.
Folder parents were used to check descendants rather than stopping at top-level
names.

Three located design/screenshot roots were then listed with file pagination:

- **Claude Artifacts Backup:** 14 direct entries, including the artifacts
  catalog, screen-label audit, VITA screens and product master documents.
- **JAWN Design:** eight direct entries, including the current proposal,
  complete package, manifest and design assessments.
- **JAWN Screenshots:** 35 PNG entries. Only metadata was inventoried; no image
  has yet received visual-inspection credit.

These three roots have no child folders in the returned folder graph. This
does not mean other software roots lack deeply nested contents.

Read the actual bodies of `jawn-design-surfaces-review.md`,
`jawn-design-system-layers.md` and `jawn-qc-design-roadmap.md`. They are historical
October assessments, not newly approved instructions or current-source proof.
They preserve additional leads, including older screen collections and
unread/partially read records. Do not delete or retire anything based on these
recommendations.

Private working exports and the scoped Drive metadata are under
`generated-artifacts/website-review/original-app-screens/`, outside release
outputs. They are not approved public assets.

## Reused preparation across research directories and the prior delivery

The owner redirected the next runtime-choice question to the substantial
research already prepared to provide screens and code for these demos.
No runtime option was selected. The immediate work is reuse of that preparation,
not a new application instance, website redesign or original-app repair.

| Retained area | Actual material inspected in this pass | Disposition |
| --- | --- | --- |
| `docs/demos/` | Complete `design.md`, `evidence.md`; comparative-review text included in the historical research reading pass. | Preserve task-first entry, practical outcomes, real source execution, recovery and evidence disclosure. The November 12 selection of only two browser simulations is historical, not authority to exclude JAWN/VITA or retain scripted substitutes. |
| `docs/portfolio-software-design-record.md` | Complete design record, including its later status qualification. | Preserve current voice, USWDS direction and useful case-study structure; older claims of a completed mapping and acceptance of local illustrations are explicitly qualified/superseded. |
| `.agents/outputs/` | Complete original `portfolio-repository-review.md`. | Reuse its concrete QC, VITA operations, cross-enrollment and predictive leads at historical inspection depth. Its earlier selection order does not override the owner's integrated-JAWN priority. |
| `docs/software-capability-review/prior/notes/` | Complete retained `body-vita-core-0.md` and `body-iee-lifecycle-0.md` parent notes. | Preserve actual preparation/review, manual extraction, consent/referral, renewal/notice and manual-review leads. These are older assisted findings, not newly verified source/legal conclusions; their own caveats and later contextual corrections remain binding. |
| `generated-artifacts/software-review/` | Parsed the existing full evidence handbook into readable text; checked its embedded-material structure and screen references. | Handbook contains no image elements and links to retained records; it is not itself a gallery of original screens. Focused assisted lookup is navigation, not full semantic approval. Reject any lookup advice to govern current review by old pinned source or reopen the excluded sidecar. |
| Current `jawnarch` research tree | Complete `research/product-portfolio/JAWN-FLAGSHIP-REFERENCE-JOURNEY.md` and `JAWN-PRODUCT-PORTFOLIO-AND-READINESS-MAP.md`. | Reuse the prepared resident application → finalize → case/determination/notice/audit → status/recovery reference. These historical documents use older `jawn_api` names; current owner-confirmed IEE/Portal/Mobile identity and verified current implementation take precedence. Their acceptance requirements are not executed runtime proof. |
| Current `jawnarch` `screenshots/` | Retrieved and visually inspected all six retained images: Portal home, screener, benefits guide; IEE health, readiness and saved-session failure. | Three historical original-UI captures and three API-state captures, not six complete journeys. Health/readiness timestamps show September 25, 2026. Older official-government/agency-trust wording is not verified and must not be transferred to the websites. No return-to-older-design instruction is implied. |
| `docs/software-evidence-corpus/` and delivery/restoration records | Read scope, provenance/restoration instructions and delivery metadata; followed recorded private archive identity. | Found the previously delivered complete research archive, not a new corpus or new source research. Direct Library-wide listing was not performed; this is reuse of a specific recorded chat delivery. |

### Restored saved research, without regenerating it

The prior complete-folder download was absent locally, as were sampled
canonical payload copies. Original reports remained at several original paths.
Used the existing private-storage read helper to download the **recorded**
archive, verified its exact size and SHA-256, checked member safety and CRC, then
extracted only into ignored working storage:

`generated-artifacts/website-review/original-app-screens/restored-delivery/`

- Archive members: **1,026**.
- Retained file occurrences: **504**.
- Distinct retained payloads: **431**.
- Canonical/original-path payload copies checked after extraction: **1,008**.
- Every checked copy matched its original manifest size and SHA-256.

This recovered the actual earlier delivery; it did not regenerate findings,
rewrite historical hashes, search for unretained history, change storage
permissions, publish private records or execute any captured source. Existing
exclusions remain in force even where the package preserves old index entries.
Private object URLs and credentials were not written to the research notes.

**Still open:** full relevant-record reconciliation after restoration, remaining
Miro/Figma/Drive screen and design contents, exact current-source bridges and
the complete source-faithful synthetic journeys. Archive integrity does not
close any of those gates or prove all Library assets have been inspected.

### Additional prepared research retrieved from the already-indexed Drive folder

Used the existing read-only Drive connection to export five located documents,
retaining the actual text in ignored evidence storage:

- **VITA Helper JAWN screens** — an eleven-screen design artifact, including
  intake, preparation, quality review, signing/e-file, DIY and phone views.
  Its source artifact is
  `https://claude.ai/code/artifact/13cd0931-3254-4c3e-a676-5ae8988beb51`;
  the document records an update on November 5, 2026.
- **JAWN platform master document**.
- **SNAP quality control master document**.
- **JAWN: full scope, October 2026**.
- **Volunteer Income Tax Assistance master document**.

All five exports returned status 200. They contain additional source references,
screen concepts, prior code findings and design families rather than only
general descriptions. Exporting their text is not full semantic/visual review.
Focused assisted reading and direct checks of screen/source sections supply
navigation leads, with these important qualifications:

- The eleven-screen VITA specification is a design artifact, not proof that
  all eleven screens execute against the current integrated or standalone
  backend.
- The QC Screens Book and QC Platform Screens references do not by themselves
  establish original rendered-application captures. An assisted classification
  of “original capture” was not accepted without inspecting the actual material.
- Older findings about bugs, code counts, tested rules, tax correctness,
  architecture and proposed rebuilds are historical assertions to reconcile,
  not current facts or instructions to replace websites or applications.
- A document's statement that candidate designs were replaced is not fresh
  owner authorization to discard their useful evidence. Preserve all relevant
  variants and keep current website design/language ahead of older proposals.
- Earlier structured assisted lookups did not establish complete coverage and
  produced unsupported current-sounding conclusions. Their output is not
  adopted as verification; direct source text and separately qualified
  current-source checks govern any claim.

The VITA master also names a November 5 `vita_code_findings.md` scratchpad
record without a shared link. That is a specific unresolved parent reference,
not proof that its payload is missing everywhere. Do not invent its detailed
findings, substitute a similarly named record or request a new runtime before
finishing the available preparation review.

## Resume point

See [research coverage status](research-coverage-status.md) for the connected
directory scope, recursive inventory qualifications and outstanding Library
accounting. Do not treat the restored archive as the full research set.

1. Retain all three owner-confirmed project references. For JAWN, use the VITA
   link as one entry into the wider project; establish rendered states and
   source/runtime parity for the selected journeys.
2. Reuse the restored preparation and parent findings before requesting another
   runtime/extraction decision. Inspect the linked Figma inventory and design variants,
   following actual frame/widget contents rather than export previews alone.
3. Read the located catalogs and nested source records; preserve distinctions
   among implemented UI, original captures, historical designs and proposals.
4. Compare current original UI code and connected routes with the retained
   R01–R28, J01–J10 and U01–U11 requirements before selecting or adapting journeys.
5. Verify synthetic runtime behavior, staff handoffs, outcome and recovery
   without changing the owner's original instances or calling live services.

Both websites remain unchanged. The original-app journey replacement task is
not complete.
