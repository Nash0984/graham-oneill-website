# APS LLC review — owner decision brief

14 November 2026 · Task 99 · APS-01 through APS-08

## Implementation update — 18 November 2026, 18:38:37 EST

The owner approved a bounded correction batch. The About wording, Demos privacy/AI-assurance behavior, and Contact required/error-recovery behavior have been updated. The Demos session-log confirmation dialog now opens and handles Escape in a local browser check; the final downloaded file was not confirmed in headless Chromium. TypeScript, all 210 LLC tests, and the build passed. No real contact or Gemini request was made during verification. The original observations and broader redesign/production/accessibility gates below remain historical or open where not specifically superseded by this dated update.

## Bottom line up front

**Retain the LLC's custom identity and sound service structure; correct the confirmed defects before release, and develop a more representative software showcase from the actual applications.** The site is coherent enough to improve rather than replace. The present demos contain real engineering, but their small fixtures and separate AI tools do not adequately communicate the breadth or sophistication of the underlying products.

The whole LLC was reviewed in visitor order: Home → Services → About → Demos → Contact → Privacy → Terms → recovery. The review includes copy, graphics, usability, engineering, safety and tax/benefits context. A controlled browser walkthrough and targeted supplement exercised the displayed journeys. This is an expert review, not participant research, legal approval, production verification or a certification of WCAG/USWDS compliance.

**Task-wide status:** this LLC assessment, the later portfolio review and the initial cross-site comparison substantially meet review and preservation goals, not the full redesign or acceptance requirements. Earlier APS header/focus/menu and hero-text contrast fixes are implemented with bounded supporting checks; most whole-site corrections and material redesign remain unapplied.

**Decision scope:** reconcile the LLC correction batch below with the portfolio findings, then separate material positioning/layout and source-faithful demo decisions. Do not reduce the next scope to four portfolio usability fixes. No material rewrite or demo expansion has been applied. The portfolio assessment and initial comparison are delivered; final post-correction cross-site verification and acceptance remain open.

## What should change first

1. **Restore the AI session-log export.** Mouse and keyboard activation did not open its dialog. Its download and dialog states are blocked. The two separate deterministic-system JSON downloads worked.
2. **Correct the About biography:** “He directed the Office of Benefits Access at the Maryland Department of Human Services.” The current sentence mistakenly combines “directed” with the full “Director…” title.
3. **Correct the Demos privacy notice:** “Your sample case ID is not sent to Gemini. The session log stays in this browser unless you download it or choose ‘Send events for an AI conflict draft’; that action sends event contents to Gemini.” The blanket existing statement conflicts with the optional log-review action and Privacy page.
4. **Align AI instructions with actual assurance.** A model-generated explanation or score is not a deterministic audit trail, verified statutory conclusion or legal determination. Preserve bounded requests, validated output and human judgment.
5. **Add required-field semantics** to Contact while retaining custom accessible errors. Add a bounded pending state with honest “delivery not confirmed” recovery, not automatic resend or an unjustified claim that nothing was delivered.
6. **Resolve engineering/documentation discrepancies.** The scoped lint check failed on a test regex. Runtime instructions mention Node 26 while the configured runtime is Node 24.

Include smaller, source-supported corrections in the same approved batch: the brand link's concatenated accessible name; plural/punctuation/currency mistakes; inconsistent case-ID instructions; rejected-file selection state; and keeping failed policy questions editable for retry.

## Findings in reading order

| Reference | Keep | Correct or decide |
| --- | --- | --- |
| **APS-01 Home** | Custom cube mark, navy/teal/gold identity, clear service links, broad contact action and qualified evidence. | Hero is narrower than the operations/people/software offer. Shorten repeated biography and consider grouping related Philadelphia outcomes without deleting evidence or implying totals are additive. |
| **APS-02 Services** | Rules → operations → requirements → prototype progression; useful audiences, activities and deliverables; tax, LIHEAP and other program examples. | Separate the size of an engagement offer from the extent of authored software. “Small prototypes” must not become an accidental ceiling on capability. |
| **APS-03 About** | Portrait, readable career chronology and distinction between employment history and LLC work. | Fix the biography sentence. Preserve attribution and evidence qualifications when tightening prose. |
| **APS-04 Demos** | Meaningful stage gates, evidence confirmation, human review/return/reopen, deterministic calculations and downloadable synthetic records. | Repair export and disclosure. Reduce competition between instructions and action. Reassess coverage against original applications before redesign; do not restyle disconnected widgets and call that the full product. |
| **APS-05 Contact** | Broad invitation, direct-email fallback, field preservation after failures and fail-closed verification. | Required semantics and bounded, truthful recovery. Decide whether “Work email” unnecessarily excludes community/independent partners. No real mail was sent. |
| **APS-06 Privacy** | Clear local/external processing distinction and prohibition on real household data. | Make Demos agree with it. The 90-day-after-closure promise needs a workable operating practice; this review does not require new Gmail automation. |
| **APS-07 Terms** | Concise information-only, non-decisional demo and signed-engagement boundaries. | Consider tax-filing reliance alongside benefits reliance. This is editorial consistency, not legal advice. |
| **APS-08 Recovery/site** | Clear routes, aliases, footer destinations and recovery action. | Production HTTP status, deep-link social previews, full assistive-technology coverage and performance remain unverified. |

## Visual and usability direction

**Owner direction:** a complete redesign of the software/demo experience is welcome if it best addresses the findings. Do not limit the recommendation to repairing or restyling the current widget arrangement. Preserve real source-supported capabilities, useful evidence, the custom identity and safety boundaries while proposing a coherent visitor journey.

Keep the restrained palette, readable typography, custom logo and generous spacing. Do not add ornamental cards, extra badges or stock illustrations just to fill space. On Demos, make **current stage → required action → result** visible together; keep secondary rules, lineage and architecture inspectable through clear disclosures. Essential fictional-data and external-processing limits must remain visible before action.

The calculation table is intentionally in a named, keyboard-focusable horizontal-scroll region. Its width alone is not a confirmed accessibility defect. Scroll discoverability deserves attention. Observed narrow layouts had no page-level overflow; the reflow proxy was not a complete browser-zoom or screen-reader test. Do not remove visible focus outlines for cosmetic reasons.

## What the source software changes about the recommendation

Current GitHub checks paired with the owner's Replit names support a stronger showcase:

- **`Nash0984/income-verification-screens` + `income-verification-screens`:** current source includes a real Z3 worker, program-case evaluation, human decisions and governed evidence/policy workflows. Exact anchors include `src/rules/z3Worker.js`, `src/programs/programCaseService.js` and `public/program-cases.html`.
- **`Nash0984/jawnarch` + `jawnarch`:** integrated QC routes and related services exist alongside standalone artifact variants. The owner identifies this as the most robust QC implementation. Anchor: `artifacts/jawn-iee/source/api/routes/qcReview.routes.ts`.
- **`Nash0984/qc_platform` + `qc_platform`:** retain the distinct standalone implementation; do not substitute it for JAWN's fullest QC work.

These are targeted source findings, not newly executed original-product tests or an exhaustive reassessment. Preserve the broader tax/VITA, cross-enrollment and predictive-work evidence, including overlaps and differences. No new three-project limit is imposed.

**Original screens remain an open gate.** They must come from a running actual application or a verified rendering/capture of its implemented UI. Integrations, evaluation documents, external examples and LLC screenshots are not substitutes. Do not approve a visual-fidelity claim from this packet.

**Recommendations now include the full public/client experience:** [R01–R28 and J01–J10](retained-evidence-cross-reference.md#public-applicant-and-client-experience--binding-recommendation-amendments) connect evidence to applicant/taxpayer entry, information/consent, staff handoffs, understandable outcomes, corrections and help—not only internal screens. Prioritize income/program cases, VITA preparation/operations and distinct QC work, preserving broader capabilities. APS's own client journey must connect need → service/deliverable → relevant example → inquiry → honest response/recovery. Verify existing interfaces; do not invent missing screens or assume an unlocated public view does not exist. Product-specific uncertainties are named for owner direction. Staff-only products retain their legitimate client, not a fictional applicant portal. Source/UI and demo-authorization gates remain open.

## Verification, limits and next decision

LLC tests: **205 passed**. LLC TypeScript: **passed**. Scoped lint: **failed** on the recorded regex rule. Controlled browser results include working navigation, synthetic review paths and two deterministic downloads; AI/contact responses were intercepted, not live-provider proof. No new application changes invalidated those results.

**Release recommendation: no-go pending corrections and proportionate verification.** Required child/state and criterion-level closure is incomplete: the broken export blocks its dialog/download states, applicable keyboard/announcements/assistive-technology/zoom checks remain limited, and adequate recorded baseline/final performance measurements are missing. An honest “not tested” entry does not satisfy a mandatory requirement without an explicitly agreed exception.

Owner acceptance, original-product screens, production qualifications and final post-edit whole-site/cross-site rereads remain open. Evidence-limited review did not complete the original software assessment or authorize bypassing the demo prerequisite. Existing test results do not resolve those gates; this brief does not certify commercial success or complete Task 99.

The [existing delivery index](README.md#current-task-wide-findings) now reconciles both sites against the plan. Detailed findings, repository map, standards decisions and browser evidence remain the supporting records. The previously verified Drive/Miro copies retain their earlier snapshot contents; these later report revisions are not yet claimed copied externally.
