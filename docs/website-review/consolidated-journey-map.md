# Original-software journey map and integration decisions

**Decision brief · 17 November 2026 · Owner review**

This delivers the requested consolidated journey map and a specific integration choice for each experience. It is a recommendation, not a claim that the demonstrations have been implemented or approved. Neither website nor any original application was changed to produce it. No publication is authorized.

## 1. Recommended architecture

**Use the original software in isolated synthetic environments, launched from both websites.** Keep the portfolio and APS as editorial entry points, not two additional implementations of the products.

- Prefer a full-page launch of the original application over embedding a complex authenticated application in an iframe. This preserves its routes, role boundaries, navigation and responsive behavior without depending on third-party cookie or frame permissions. This is an architectural recommendation, not a tested hosting contract.
- Both websites should launch the same verified experience. The portfolio explains Graham's contribution; APS explains the service problem, engagement relevance and limits. A personal project is not automatically an LLC engagement.
- Preserve each original product's identity inside the experience. Preserve the websites' current design and language around it; importing behavior is not permission to adopt an older website design.
- Isolate persistence, sessions and synthetic scenarios. Use actual application authorization for participant and staff views; a website role selector must not grant authority.
- Block real agency, employer, filing, notification and other external actions. An original application's refusal when a provider is unavailable is a legitimate demonstrated result. Do not manufacture a successful provider response to complete the story.
- Reuse an exact executable module only when its contract can preserve the represented validation, state, persistence, failure and recovery semantics. Do not use module extraction as a shortcut around missing original screens.
- Where safe execution cannot yet be established, use a dated original-app walkthrough with genuine synthetic outputs. Label it non-interactive. Where those captures are also missing, publish only a source/design case study—not an invented walkthrough.

**First implementation candidate:** the income application's program-specific applicant/staff journey. It has the strongest retained execution evidence. Its separate SNAP evidence-intake route must not be spliced into that journey until the original connection is traced.

## 2. Evidence key and decision limits

**Standards and user-needs reconciliation:** substantial standards, competitive,
plain-language and usability work already exists in this project and sister
repositories. Its task-specific applicability and evidence status are now
reconciled in the [research reuse report](standards-and-user-needs-reuse-search.md).
Use WCAG 2.2 AA as the project target for adapted web experiences; keep legal
applicability conditional on the actual buyer, deployment and contract. Existing
reviews are not comprehensive conformance tests or real-user validation.

| Label | Meaning |
| --- | --- |
| Executed slice | A bounded original-source test or UI sequence was run. It does not establish the entire product, live deployment or latest branch. |
| Inspected source | A route, component, service or test body was read. A test definition is not a passing test run. |
| Observed entry | An original application entry screen was rendered. Downstream authenticated states remain separate. |
| Retained research/design | Prior findings, requirements, screen specifications, boards or historical captures. Useful evidence of intent and prior assessment, not automatic current execution proof. |
| Unresolved | A specific connection, permission, state, source version or execution boundary is not established. It does not mean the feature does not exist. |

The principal evidence is the retained cross-reference (R01–R28, J01–J10, U01–U11), the two website reviews, and the original-app screen evidence record. This brief reconciles those findings; it does not claim a fresh exhaustive audit of every source file, Library asset or connected board.

**Source identity matters:** the retained executed income slice used `ab22d24dfbc581f42df478ea0047fcd90fc1eaef`. Later income changes were observed; that run is not a latest-source pass. The retained `jawnarch` integrated-source checks identify `a68b9b4f2b2729495d70ad7beb16fdc8c4d61e89`. The standalone `qc_platform` source-access record identifies `4d43d74bfe3b76f84119bc282955245d5f387910`. Earlier comparison records name other revisions. These are inspection identities, not claims about today's remote head or GitHub/Replit parity. Record the exact chosen revision again before implementation.

## 3. Product and variant relationships

| Source or artifact | Relationship to preserve | Disposition in the showcase |
| --- | --- | --- |
| `Nash0984/income-verification-screens` | Separate original product; includes distinct evidence-intake and program-case surfaces. | Primary candidate. Keep its records and runtime separate from the eligibility bundle. |
| `Nash0984/jawnarch`: `jawn-iee`, `jawn-benefits-portal`, `jawn-benefits-mobile` | One product model: eligibility/services core, browser channel and mobile channel. | One connected product account, with channel-specific evidence and limitations. Do not count these as three unrelated products. |
| `jawnarch`: integrated Portal taxpayer/VITA and QC routes | Capabilities within the integrated bundle. | Start here when tracing the main model; verify actual service connections rather than assuming parity from route names. |
| `jawnarch`: `jawn-vita-efile-diy` and `jawn-quality-control` | Related standalone implementations with distinct routes and possible scope differences. | Retain separate identities. Use their unique evidence without silently attaching their transitions to integrated records. |
| `Nash0984/qc_platform` | Separate operational QC application. Owner identifies deeper QC work in `jawnarch`; this is not a completed comparative ranking. | Keep its second-look and reviewer workflow distinct. Do not represent it as the same runtime as integrated QC. |
| `Nash0984/JAWNmono1`, `Nash0984/og2` | Related source/lineage material with retained findings and differing inspection depth. | Supporting comparison and unique-capability leads. Neither automatically superseded nor selected for runnable integration without a specific verified advantage. |
| `Nash0984/qc_platform_ag` | Located GitHub branch had only a generic README in the retained check; Replit contents were not established. | Unresolved variant, not proof of absent functionality and not a selected runtime. |
| `jawnarch`: policy reference, North Star, retired Canvas and architecture review | Governance, specification and internal/design surfaces—not automatically operational public products. | Supporting technical evidence. Do not start retired services or advertise paused services as live. |
| `Nash0984/ogqc1` and equivalent excluded embedded sidecar | Existing explicit inspection exclusion. | Remain excluded; no new review or integration recommendation. |

There is no globally authoritative repository selected by spelling or capitalization. Each segment must retain its exact repository, artifact, revision and runtime identity.

## 4. Applicant evidence and reviewed program case

**Person and purpose:** a synthetic applicant supplies program-specific facts and evidence; a caseworker evaluates them and records an accountable action.

**Journey:** understand the sample and program/date scope → obtain synthetic applicant access → provide and attest facts → submit for staff review → staff supplies the supported verified facts and runs the original evaluation → staff records an explicit decision → inspect the supported case record and synthetic receipt → correct facts and return to review.

**Located original surfaces:** `public/program-cases.html`, `public/program-cases.js`, `src/programs/programCaseService.js`. The separate intake family includes `public/apply.html`, `apply.js`, consent/review/support surfaces and `src/server/routes/applicantRoutes.js`.

**Supported outcome and recovery:** the retained program-case run produced one synthetic development receipt with `authorityReceipt=false`. Changed facts invalidated the current decision, made the earlier evaluation stale and retained the receipt. Existing tests rejected premature submission, unauthorized applicant changes, stale versions and duplicate receipt creation.

**Integration choice:** dedicated original income-app runtime with isolated synthetic storage; launch its original program-case screens from either website. Treat SNAP document/payroll evidence intake as a separately identified branch until its connection to the selected program case is verified. Do not make a website-only combined form.

**Evidence:** executed original-source tests and applicant/staff UI slice at the recorded revision; original live preview was not accessible to the unsigned-in checking browser. Solver execution required a qualified clean worker launch; ordinary startup did not pass in that run.

**Gate before runnable release:** refresh the selected source; prove ordinary supported startup, role isolation, reset/expiry, current UI and the applicant-visible result after staff action. Verify the intake-to-case identifier/storage chain before joining the two branches. Until then, retain the dated executed slice as owner-review evidence, not a finished public demo.

**Coverage:** J01/J08; R02/R03/R18/R20; U01/U02/U09/U10/U11.

## 5. Integrated benefits application, referral and mobile channel

**Person and purpose:** a household explores assistance, supplies facts through the browser or mobile channel and follows the resulting staff-reviewed case.

**Journey:** understand the supported program → provide/review facts and evidence → finalize through the original service boundary → follow the created case, determination, notice/audit record where supported → view status or respond to a supported request → correct or recover. An optional tax-to-benefit referral is a distinct, consent-gated branch, not a guaranteed enrollment.

**Located evidence:** the retained flagship reference journey describes application → finalize → case/determination/notice/audit → status/recovery. Current artifact manifests establish browser `/`, core `/api` and mobile `/jawn-benefits-mobile/`. Retained mobile findings distinguish pending worker review from offline upload, which was disabled.

**Integration choice:** one isolated original IEE + Portal runtime as the primary product experience. Add the original mobile channel only after the selected evidence handoff is verified against the same synthetic service record. Until native execution is established, use labelled original mobile captures rather than a simulated phone or an offline-sync claim.

**Outcome and recovery to prove:** the participant's real final/pending/action-needed state, staff action, a correction and a failed/unavailable request. Referral must show declined/unavailable or supported destination status, not an invented accepted transmission. Do not make a new application merely to fill a missing step.

**Evidence:** source routes and prepared reference journey; observed Portal entry. The supplied runtime displayed a persistence-pause banner, so this pass did not verify a data-backed end-to-end journey. Positive marketing text on that screen is not compliance or execution evidence.

**Gate:** trace finalize/storage/status and participant recovery in the selected revision; establish a safe runtime without lifting the original application's pause. Browser/mobile parity and cross-device resume remain unverified. Keep this as a full product account, not just a small referral calculator.

**Coverage:** J01/J02/J08; R01/R04/R14/R15/R17/R18/R20; U01/U02/U03/U07/U08/U09/U10/U11.

## 6. Taxpayer preparation, review, consent and signing

**Person and purpose:** a taxpayer supplies intake/documents, reviews the draft and signs the exact reviewed content; preparer and quality reviewer have separate responsibilities.

**Journey:** taxpayer intake/documents → preparation/manual correction → independent review → taxpayer examines and consents to the current document → supported queue/status → correction changes the binding and requires the appropriate renewed review/signature.

**Located original surfaces:** integrated Portal `/taxpayer`, its documents/messages/signature/document-request/tax-preparation routes; `/vita/intake`, `/vita/review-queue`, `/efile`. Standalone `jawn-vita-efile-diy` separately registers dashboard/intake/documents/consent and staff routes.

**Integration choice:** integrate this as a named journey in the isolated IEE + Portal experience, not a separate website signing widget. Retain standalone VITA as a distinct comparison/walkthrough where it demonstrates unique implemented behavior. Do not reuse its queue as if it were the integrated queue.

**Supported evidence and limits:** five integrated return-snapshot tests passed. They show identity/content/consent matching and content-change behavior; an exact rollback to the signed content can make the old signature current again. They are not a complete signature or tax journey. Standalone failure-flow test bodies describe refusal without MeF configuration, retry/cap/rejection and amended consent; those definitions were inspected, not freshly executed.

**Outcome and recovery to prove:** a reviewed synthetic return/document and truthful taxpayer status; a changed-document refusal and supported retry/review. A missing query must not be presented as “nothing to sign.” The inspected integrated signature view conflates query error and empty results; do not hide that issue or repair the original silently.

**Gate:** verify complete integrated UI/server handoff and an isolated signature model. Current-year tax completeness, IRS transport and acceptance are not established. Do not enable filing or advertise a synthetic receipt as IRS acceptance.

**Coverage:** J03/J08; R06/R17/R18; U01/U02/U04/U09/U10/U11.

## 7. VITA volunteer and site operations

**Person and purpose:** a volunteer or coordinator works through qualifications, certification, assignment and capacity; a taxpayer needs an honest explanation of access to help.

**Journey:** qualification/certification record → site/availability task → supported assignment or reasoned refusal → correction and renewed attempt → explain the actual service-access consequence.

**Integration choice:** a secondary original-app operations journey paired with the taxpayer account, using the selected variant's own site-administration/onboarding screens. No portfolio-local roster, fake calendar or invented appointment booking.

**Evidence and gate:** retained VITA operations findings and located integrated/standalone administration routes support selection, not completed assignment/capacity execution. Verify exact variant, permissions, refusal and stored result first. Public discovery/booking and a completed appointment are not established.

**Coverage:** J04; R07; U01/U02/U03/U09/U10/U11.

## 8. Operational QC review, return and sign-off

**Person and purpose:** an operational client's reviewer examines a synthetic case, a supervisor can return it for rework, and an authorized director performs the supported final action. The household is affected by the work but is not the user of an invented QC portal.

**Journey:** validate/import the supported synthetic case → reviewer examines evidence and records finding → supervisor returns or clears → reviewer corrects/reworks → authorized final sign-off/output → inspect the resulting record and any supported downstream boundary.

**Located original surfaces:** integrated Portal `/qc/home`, supervisor home, case-review, `/quality-control`, CAP and operational/report routes; separate `jawn-quality-control` artifact; separate `qc_platform` workflow test source.

**Integration choice:** first trace the integrated QC path within the main bundle; launch that original path if the complete chain is established. Preserve the standalone `jawn-quality-control` implementation as a separate branch where its own UI/service chain is demonstrated. Do not hybridize their records or pick one on naming alone.

**Evidence:** integrated route declarations, retained QC source findings, and inspected standalone reviewer/supervisor/director workflow test bodies. Miro's thirteen-step QC map is design evidence, including proposed household/federal touchpoints; it is not execution proof. Observed `jawnarch` QC entry was signed-out and persistence-paused.

**Outcome and recovery to prove:** an input rejection/retry and a genuine supervisor return/rework, followed by the exact supported output. No official sample selection, federal acceptance, automatic benefit adjustment or delivered household communication claim.

**Gate:** verify endpoint mounts, role transitions, source evaluator/readiness, storage, final output and any household communication boundary in the same chosen implementation. No new applicant QC screen is required for a legitimately internal product.

**Coverage:** J05/J08; R08/R10/R17/R18; U01/U02/U05/U09/U10/U11.

## 9. Standalone QC second-look assistance

**Person and purpose:** an authorized reviewer inspects a model suggestion and evidence, then records their own accountable review rather than treating the suggestion as a determination.

**Journey:** open an assigned case → inspect model identity, suggestion and available explanation/evidence → compare with the case → record the supported human review task/finding → handle unavailable or mismatched model/evidence.

**Located original modules:** `Nash0984/qc_platform`: `portal/pages/second_look_case_panel.tsx` and `server/domain/second_look_service.ts`; separate internal source-inventory/export routes.

**Integration choice:** a separate launch into an isolated original `qc_platform` second-look case. Link it as a related implementation beside integrated QC, not as an invisible shared backend.

**Evidence and gate:** retained source inspection identifies prediction storage, assigned-reviewer tasks, approval/digest checks and explicit unavailable reasons. A complete safe model/evaluator/UI run is not established. Until it is, show a source case study or actual original capture if available, not a preset risk-label demo.

**Outcome boundary:** human finding and source traceability remain distinct from a prediction. No empirical accuracy, fairness outcome, causal explanation, official sampling or public household score.

**Coverage:** J05/J08; R09/R11/R12; U01/U02/U05/U06/U09/U10/U11.

## 10. QC governance, corrective action and reports

**Operational journey:** inspect a model revision → separately record approval and activate where authorized → observe unavailable/deactivated state; or open a CAP draft → add/update actions → supported status/closure → export the stored record; inspect a case-backed statutory report where available.

**Integration choice:** optional original-screen branches inside the same QC runtime whose source/UI chain is being demonstrated. These are not extra public product cards or website-created controls.

**Concrete boundaries from inspected source:** approval and activation are separate operations despite the “Approve and activate” UI label. CAP state setters do not establish an enforced predecessor state machine. Completing an item does not establish automatic CAP closure. CAP XML export requires the application's signing key; unavailable authorized case data can block reports. A report/download is not an agency submission.

**Gate:** establish the actual configuration reader, request validation, role/tenant enforcement, case-backed report generation and usable export/recovery. Do not copy production signing credentials into a demo. If a faithful safe export cannot run, demonstrate the original refusal or keep that branch as source evidence.

**Coverage:** J05/J08; R08/R10/R11/R16/R17; U01/U02/U05/U08/U09/U10/U11.

## 11. Renewal, communication, counselling and planning

| Experience | Participant/staff sequence and useful endpoint | Integration decision and remaining boundary |
| --- | --- | --- |
| Renewal and evidence requests | Recipient understands a source-dated task/request → responds through the supported channel → worker reviews → recipient sees actual status/next action or correction. | Extend the original integrated Portal lifecycle only after the participant response/notice connection is traced. Retained notice/renewal findings do not establish delivered mail, legally valid deadlines or hearing acceptance. J06; R05/R15/R20; U01/U02/U03/U09/U10/U11. |
| Counselling, benefits cliffs and administrative burden | Person/counsellor changes a supported baseline → actual comparison and assumptions → revises the scenario → understands uncertainty and next action. | Secondary original-module/screen experience, not a new website calculator. Keep case records unchanged. Run only the verified comparison; missing program data is not zero benefits. J07; R13; U01/U02/U03/U06/U09/U10/U11. |
| Predictive and workload planning | Analyst inspects an identified forecast/learned suggestion/heuristic → understands its inputs and availability → takes a permitted human action. | Supporting original analytical view when its data/model path is runnable; otherwise technical case study. Keep method types separate and no measured savings, calibrated accuracy or fairness claim. J05/J07; R12; U02/U03/U05/U06/U09/U10/U11. |
| Policy provenance and formal reasoning | User understands why a result is supported, deferred or unavailable; authorized staff inspect applicable source/version and proof where implemented. | Detail inside the demonstrated case. Paused policy-reference and North Star/specification/internal tools remain labelled evidence, not live public authority or a replacement rules service. J08; R03/R16/R18/R19; U02/U03/U05/U08/U09/U10/U11. |

These are retained substantive capabilities and explicit secondary decisions, not claims that unverified functions are missing or disposable.

## 12. The two website visitor journeys

| Website | Entry, handoff and return | Integration choice and outcome |
| --- | --- | --- |
| Personal portfolio | Understand Graham's contribution → choose a meaningful participant/operational task → launch original synthetic experience or labelled walkthrough → return to contribution, design decisions and evidence → résumé, writing or employment/collaboration contact. | Preserve the current site shell and personal voice. Replace the four local scripted illustrations with task-first launches/evidence states; do not frame the portfolio as a benefits or tax application service. J10; R01/R22/R23/R24/R26/R27/R28. |
| APS | Recognize a participant/staff service problem → understand relevant services/deliverables/limits → explore the same original-software experience → return to scoped engagement context → make a non-sensitive inquiry and see honest delivery/recovery status. | Preserve the company voice and current site identity. Reassess all six demo surfaces against actual project behavior; do not keep disconnected AI widgets as proof of the original systems or invent an LLC client engagement. J09; R21/R22/R24/R26/R27/R28. |

Contact, navigation, résumé/export and accessibility behaviors retain their existing review records. They require applicable post-edit checks; this document does not declare them re-tested or fully accepted.

### Disposition of existing website demos

| Current example | Specific replacement or disposition |
| --- | --- |
| Portfolio eligibility atlas selector | Original integrated applicant/referral launch, with mobile evidence as a channel—not a local selector claiming a universal outcome. |
| Portfolio VITA draft/signature script | Integrated taxpayer/preparer/reviewer journey; separately identified standalone evidence where relevant. |
| Portfolio preset QC outcomes | Original integrated QC return/rework/output; separate standalone second-look launch. |
| Portfolio SNAP arithmetic | Rule/calculation detail within the original income case; no independent simplified engine unless the original module itself is reused faithfully. |
| APS scripted income and QC journeys | The same original income and QC experiences used by the portfolio, with company-context introductions and return links. |
| APS document-analysis AI box | Original sample-document evidence/review branch once its actual pipeline and case connection are verified. |
| APS policy-question router | Applicable source/date/version explanation inside the actual case. A policy answer alone is not an eligibility decision. |
| APS legislative-summary experiment | Label as a distinct technical experiment with limits, or remove it from the core product-demo sequence. Do not present it as an original connected workflow. |
| APS SMT/formal-output experiment | Exact verified engine result/proof as optional case detail. Generated formal text is not a proof or completed participant journey. |

## 13. Shared acceptance and implementation order

1. **Income:** refresh source identity and validate the selected program-case chain; trace the separate intake bridge before combining it.
2. **Integrated bundle:** establish browser/core synthetic persistence and one complete applicant/status/recovery chain, then connect the verified mobile branch.
3. **Taxpayer and VITA operations:** verify integrated preparation/review/signature/correction, then the selected operations branch; preserve standalone comparison.
4. **QC:** verify one coherent original case-review/rework/output chain, then standalone second-look and applicable governance/report branches.
5. **Secondary breadth:** add renewal, counselling and analytics only as their exact end-to-end contracts are established.
6. **Website integration:** replace the scripted entry points on both sites, preserving current design/voice; verify whole participant/staff and visitor journeys together.

For each runnable journey, retain: exact source/artifact/revision; original route and UI; synthetic scenario and storage scope; participant and staff permissions; request/domain/storage chain; ordinary result; correction/refusal; visible return to the participant or legitimate operational client; external-call boundaries; reset/expiry; and verified output/download where applicable.

Unknown/unavailable is not denial, zero assistance, successful filing or an empty successful report. A successful backend test, role switch or staff approval badge does not close the whole experience.

## 14. Open gates, with explicit consequences

| Gate | Decision for this brief |
| --- | --- |
| U01 — Original UI | Bounded income screens and original entry states are retained. Missing downstream role/outcome/recovery captures remain open. No visual-fidelity approval implied. |
| U02 — Safe reusable contract | Full original-app isolation is the selected approach; exact dependency/auth/storage/network contracts still need verification. No local replacement logic authorized. |
| U03 — Lifecycle/breadth | Preserve mapped secondary experiences and variant differences. Do not claim comprehensive implementation review. |
| U04 — Tax execution | Synthetic review/document/signature scope only. No real filing, current-year correctness or IRS acceptance claim. |
| U05 — QC runtime/model scope | No runnable QC promise until the selected original evaluator, state/role and model-readiness path is verified. |
| U06 — Empirical claims | No invented accuracy, fairness, realized savings or validated cliff results. |
| U07 — Native behavior | No biometric/push/offline-sync/cross-device claim without device/channel evidence. |
| U08 — Paused governance | Do not unpause, repair or activate original services under this recommendation. |
| U09 — Public release | Research/source access does not clear private code, screenshots or third-party material for public distribution. Review the selected release payload. |
| U10 — Scope approval | This brief recommends specific choices. The request for the brief does not approve all adaptations or close prior implementation gates. |
| U11 — Final verification | No new whole-site, accessibility, performance or end-to-end acceptance claimed. No publication. |

Library coverage is also bounded: three supplied samples were matched to retained records; the broader inventory was not established. The owner said to move on from unmatched Library assets. This brief proceeds with that limit rather than repeatedly requesting an asset list or claiming every asset was reviewed.

## 15. Evidence and coverage index

Primary records:

- `docs/website-review/retained-evidence-cross-reference.md` — requirements, per-example dispositions, source qualifications, R01–R28/J01–J10/U01–U11.
- `docs/website-review/original-app-screen-evidence.md` — owner mappings, previews, original entry observations, source tests/UI slices, Miro/Drive/preparation review and exact limits.
- `docs/website-review/portfolio-site-review.md` and `aps-site-review.md` — current site findings and demonstration gaps.
- `docs/website-review/research-coverage-status.md` — connected recursive scope, duplicate reconciliation and Library accounting.
- Retained `jawnarch/research/product-portfolio/JAWN-FLAGSHIP-REFERENCE-JOURNEY.md` and `JAWN-PRODUCT-PORTFOLIO-AND-READINESS-MAP.md` — prepared integrated workflow/readiness requirements, not executed proof.
- `docs/software-capability-review/` and `docs/software-evidence-corpus/` — parent findings and preserved research; duplicates are not independent verification.

Requirement coverage:

| Recommendations | Addressed here |
| --- | --- |
| R01–R04 | Product relationships, applicant evidence, dates/rules and consent-gated referral; sections 1–5. |
| R05–R07 | Renewal, taxpayer correction/signing and tax-assistance operations; sections 6–7 and 11. |
| R08–R13 | QC review, second-look, intake/retry, model governance, predictions and planning; sections 8–11. |
| R14–R20 | Mobile, communications, policy provenance, roles, formal reasoning, internal tools and program breadth; sections 3–5 and 8–11. |
| R21–R24 | APS client journey, visible whole-experience design, personal contribution and usable recovery; section 12 and shared acceptance. |
| R25–R28 | Whole-journey checks, source/reference boundaries, currentness and shared owner-review record; sections 2 and 12–15. |

Tool roles are distinct: original source/runtimes establish implementation; Miro/Figma/Drive and retained research inform designs and relationships; Lazyweb provides the screen/interaction references it describes without redundant external verification. Empty registered-product lists do not make a reference library useless. Context.dev and Parallel are available for targeted extraction/research needs, not prerequisites to these decisions. Squidler had no stored sites/tests in the checked account; no tests or writes were initiated.

**Next concrete work:** verify the selected original income runtime contract and the exact intake/program-case boundary, then implement that source-faithful experience only within approved scope. Do not reopen broad discovery without a specific unresolved dependency.
