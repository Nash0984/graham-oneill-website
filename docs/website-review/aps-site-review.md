# LLC website: ordered whole-site review

14 November 2026 · Applied Policy Systems · review and recommendations, not approval to rewrite

## Implementation update — 18 November 2026, 18:38:37 EST

The owner approved applying the clearly evidenced LLC corrections. This update supersedes only the matching “unapplied” statuses below; the original review remains a dated record of what was observed before the fixes.

- **APS-03 About:** corrected the duplicated role sentence to “He directed the Office of Benefits Access at the Maryland Department of Human Services.” Rendered at phone, tablet and desktop widths.
- **APS-04 Demos:** corrected the notice to distinguish what is sent to Gemini from the sample case ID and session log that remain local unless the visitor chooses the session-conflict draft. Removed the uncalibrated “statutory sufficiency” score and primary/secondary classification from the document experiment. The model now returns extracted details and a human-review note; prompt notes are explicitly unverified, and prompts prohibit legal-sufficiency, compliance or eligibility conclusions. The confirmation dialog now stays open under React Strict Mode; a mocked local browser check confirmed it opens with focus inside and closes with Escape. Delayed object-URL revocation so the browser can start the export; the actual downloaded file was not independently confirmed in the headless browser.
- **APS-05 Contact:** all inputs now have native required semantics. Delivery has a strict 30-second bound even if the transport ignores abort; uncertain results say “Delivery not confirmed” and offer direct email without automatic resend. No live contact was submitted.
- **Verification:** LLC TypeScript passed; 210 tests passed; build and website-claim checks passed. The browser check used synthetic content and a locally mocked AI response, not Gemini. Phone, tablet and desktop layouts were visually checked on the changed pages. Full screen-reader/zoom testing, live contact delivery, and the headless session-log file download remain unverified. The existing Sass deprecation warning remains.
- **Unchanged decisions:** Home and Services positioning, demo hierarchy/redesign, 90-day retention operations, Terms wording, production HTTP/social previews, performance measurements, legal validation and broader acceptance were not changed or implied complete.

## Bottom line up front

**Keep the underlying visual identity and preserve the real functional work, but do not freeze the current demo coverage.** The custom connected-cube mark, USWDS-based typography/components, restrained teal/navy/gold palette and clear service categories provide a credible foundation. Targeted page corrections are justified; the software showcase needs a more substantial, source-led presentation assessment than a cosmetic cleanup of its existing widgets.

The ordered review restarted at Home and covers Services, About, Demos, Contact, Privacy, Terms and recovery. It includes page copy and microcopy, visual/graphic presentation, usability, responsive/accessibility behavior, engineering, privacy/security and the meaning of the tax/benefits/program-operations claims. The page-body review and controlled browser walkthrough, including its targeted supplement, have returned. Their observed results and remaining limits are reconciled below; this is not blanket acceptance, a production test or a complete assistive-technology audit.

The strongest confirmed corrections are:

1. Repair the broken AI session-log export: mouse and keyboard activation do not open its dialog. This is an observed functional defect, not just a design preference.
2. Repair the About sentence that reads “He directed the Director, Office of Benefits Access…”.
3. Reconcile the Demos notice saying session logs are not sent with the optional log-review tool that explicitly sends event contents to Gemini.
4. Align the AI backend instructions with the public limitations: asking a model to supply a “deterministic audit trail” or a statutory sufficiency score does not make either legally validated or deterministic.
5. Add required-field semantics to contact controls, resolve the scoped lint failure and reconcile outdated Node 26 instructions with the current Node 24 configuration.

The principal design recommendation is **less competition between explanation and action**, especially on Demos—not less evidence, fewer capabilities or decorative redesign. Keep source/readiness detail accessible while making the task, current stage, next action and result easier to scan. The owner subsequently made the higher-order acceptance question explicit: the demonstration must be coherent, useful, visually faithful to the actual product and representative of the sophistication of the work—not merely a functioning collection of controls.

The demos **do demonstrate software development**: deterministic arithmetic, input/effective-date boundaries, role/stage transition gates, evidence confirmation, human review/return/reopen paths, records and JSON downloads. The separate AI experiments demonstrate provider orchestration and typed response handling. Neither a role selector nor a local download establishes production authentication or a secured audit ledger; neither model output nor a passing schema establishes legal accuracy. These are limits on what the public examples prove, not claims that the owner's broader software lacks those capabilities.

Current GitHub source checks materially strengthen that last distinction: the original income product now includes a real Z3 evaluation worker, governed policy/case workflows and program-specific evidence/submission controls that are not represented by the small historical public fixture. JAWN includes integrated QC routes and related services as well as separate artifact variants. The owner identifies JAWN as the most robust QC implementation. These sources must inform the showcase, but neither internal documents nor selected code reads prove every feature works in a current running original application. Detailed sources and remaining boundaries follow the verification ledger.

No new application copy, theme, service offering or demo coverage has been implemented during this whole-site audit. Earlier Home navigation/contrast fixes remain a separate checkpoint. No live email/model submission, publication, production write or folder deletion was performed.

## Reading order and reference system

### Task-wide adequacy finding

This ordered assessment provides substantial review evidence, not closure of the complete page cycle. Apart from earlier APS header/menu/focus and hero-text contrast corrections, whole-site repairs and material redesign remain proposed. The later [portfolio review](portfolio-site-review.md) and [initial cross-site comparison](cross-site-stress-test.md) are delivered, but do not substitute for final post-edit verification.

Required closure remains incomplete: blocked export children; unresolved mandatory child/state-to-criterion dispositions; applicable keyboard, announcements/assistive-technology and zoom coverage; recorded performance baseline/final conditions; source-faithful real-demo/UI gates; and owner acceptance. Record these against the existing page references rather than repeating the whole review. An untested required criterion is not satisfied by disclosing the limitation alone.

The [delivery index](README.md#current-task-wide-findings) records the combined correction/decision scope across both sites. Earlier broad “passed” or “integrated” summaries cannot override current defects; report preservation is not application remediation.

The owner explicitly requested one consolidated check-in after the complete LLC review, replacing intermediate page-level approval pauses. Existing Home references remain stable. Shared header/footer instances are assessed in page context; detailed interaction evidence is recorded once rather than falsely treated as a different implementation on every page.

Disposition terms: **retain** = reasoned no-change recommendation; **correct** = evidenced defect, still unapplied here; **propose** = owner decision required; **verify** = a test/operational/source limitation, not a presumed pass.

### APS-01 — Home `/`

| Reference, in reading order | Complete component/content assessment | Disposition |
| --- | --- | --- |
| S01 Header | Custom mark, two-line wordmark, home link, four primary destinations, skip link, menu/overlay and route-focus implementation. Preserve distinctive identity and the absence of a misleading official-government banner. Menu behaviors are in the controlled walkthrough. | Retain identity; reconcile actual keyboard/resize results. |
| S02 Metadata and hero | Title/description cover tax filing and public benefits. Audience line is clear. “Make tax and benefit rules easier to inspect” is understandable but narrower than the operations/people/software connection explained below. The long lede moves quickly into limitations and founder biography. | Propose the company-positioning rewrite retained in the earlier Home record; no wording approved. |
| S03 Hero actions | Contact and Services give two real, relevant next steps. Broad engagement is not restricted to benefits at tax time. | Retain routes and action purpose. |
| S04 Service summaries | All three shared services, their icons, summaries and links were read individually. They form a logical operations → requirements → prototype progression. Shared data prevents contradictory names between Home and Services. | Retain structure; clarify whether “small prototypes” describes this engagement offer rather than the full extent of authored software. |
| S05 Track record | Heading/introduction and every caption, qualification, source link and amount were inspected. Repeated biography is not necessary to distinguish historical program outcomes from LLC engagements. | Propose a shorter attribution-focused introduction; preserve all factual qualifications. |
| S05/C01 Maryland enrollments | 2,700+ families, time/program/geographic context and source qualification remain important. | Retain; do not convert campaign reach into individually attributable APS outcomes. |
| S05/C02 Navigators | The 15-person result and separately owner-reported funding context are not equivalent evidence categories. | Retain those distinctions. |
| S05/C03 Philadelphia refunds | $36M is broader federal refunds, not an EITC-only total. | Retain scope and period; never sum it with overlapping partner figures. |
| S05/C04 CWF | Distinct $10,028,938 EITC figure and partner context. Equal visual weight beside the broader Philadelphia figure can suggest unrelated/additive achievements. | Optional contextual grouping, not deletion or loss of the source. |
| S05/C05 Pathways PA | Distinct $614,019 EITC figure and provider/site context. Same grouping issue, with different evidence. | Preserve details if regrouped. |
| S06 Process | Source/rule mapping → requirements and expected tests → selected case comparison is coherent. Each step was read. It does not justify promising comprehensive automated eligibility. | Retain process; improve scanning only if needed. |
| S07 Closing invitation | Broad public-service project question and contact action fit the agreed scope. | Retain. |
| S08 Footer | All six destinations, email fallback, copyright, LLC identity and location were checked as part of the shared shell. | Retain; verify narrow-screen and keyboard behavior. |

**Visual judgment:** The dark hero, pale service sections and generous page margins establish hierarchy without a new color system. Five prominent proof cards compete more than the service section does. Grouping related Philadelphia evidence is a defensible option, not a prerequisite or permission to remove detail. Small gold hero text already received a lighter token in the prior technical checkpoint; that is not a claim that every color pairing is certified.

### APS-02 — Services `/services`

| Reference | Assessment in reading order | Disposition |
| --- | --- | --- |
| S01 Shared header and page metadata | Destination/title agree with Home's Services action. | Retain. |
| S02 Heading and introduction | “Connect program rules to operations and software” expresses a broader and useful offer. The explanation follows a rule through forms, referrals, case review and software results. Founder credentials are relevant but repeat material elsewhere. | Retain central proposition; propose tightening repeated biography, not removing evidence. |
| S03 Service jump links | Three actual anchors match the three following sections and provide useful orientation. | Retain; verify focus/landing position. |
| S04 Operations service | Summary, intended audience, each activity and each deliverable were read. SNAP, Medicaid, LIHEAP, tax filing and tax credits are integrated examples rather than the sole call to action. Handoffs across staff, partners and systems are represented. | Retain substantive scope. |
| S05 Requirements service | Sources, effective dates/jurisdiction, ordinary/edge/change scenarios and expected-result tests provide concrete deliverables. | Retain. Do not imply a citation alone proves legal correctness. |
| S06 Prototype service | Fabricated-data prototype, readable rules, tests and limits are credible scoped outputs. “Small” can be read as an overall capability ceiling even if it is intended as an engagement boundary. | Propose separating service scope from the wider verified software record; no invented service/capability additions. |
| S07 Working standards | “Clear sources. Tested rules. Human judgment.” and each supporting point are coherent with the offer. | Retain with the distinction between sample-case testing and exhaustive policy validation. |
| S08 Invitation and footer | “Not sure which fits?” lowers the burden of choosing an exact service before contact. Footer completes the journey. | Retain. |

**Visual/usability judgment:** Repeated “for whom / what we do / what you get” is useful consistency, not needless repetition. Preserve a readable text measure and section separation; do not turn every bullet into a new card or introduce decorative graphics between related information. No arbitrary pricing table or booking integration is justified by this review.

### APS-03 — About `/about`

| Reference | Assessment in reading order | Disposition |
| --- | --- | --- |
| S01 Shared header/metadata and opening | Company identity, Pennsylvania founding statement, audience and tax/benefit examples make the page self-contained. | Retain owner-confirmed context; source/factual status remains in the claim register. |
| S02 Founder portrait and biography | Portrait supplies appropriate human context; headline/body hierarchy is clear. The composed sentence duplicates the role title: “He directed the Director, Office of Benefits Access…”. | **Correct LLC-F01:** “He directed the Office of Benefits Access at the Maryland Department of Human Services.” Do not alter the shared job-title claim to repair a sentence. |
| S03 Credentials | ETAAC service and education were read with the shared claim qualifications. | Retain. Current certification/administration experience can be integrated only using confirmed evidence and appropriate context. |
| S04 Career/C01 Maryland | Role, period and office/program work. | Retain chronology; avoid claiming the LLC delivered earlier employment outcomes. |
| S04/C02 Prosperity Now | Role, period and 10,000+ practitioner network statement. “Ran” is a contribution/authority claim, not established merely by the network's size. | Preserve owner-confirmed experience; check precise attribution when rewriting, not a finding of falsity. |
| S04/C03 CWF | Role/period and COVID-era online tax-filing transition. | Retain as a substantive operating example. |
| S04/C04 Philadelphia Revenue | Role/period and EITC campaign. | Retain. |
| S04/C05 Mayor's Office | Role/period and benefit-renewal measurement. | Retain; the program-analysis connection is useful. |
| S04/C06 Benefits Data Trust | Role progression/period and multi-jurisdiction enrollment. | Retain; do not invent duties from a title. |
| S05 How we work | Traceable requirements, sample cases and non-decisional prototypes connect the biography back to an engagement. | Retain. |
| S06 Contact action/footer | Appropriate next step after credibility evidence. | Retain. |

**Visual judgment:** The portrait/text pairing, light opening panel and simple chronological rows are balanced in the captured desktop page. The long role names wrap without requiring smaller type. This page needs a real copy correction, not an ornamental timeline or added stock illustration.

### APS-04 — Demos `/demos`

#### S01–S03: entry, limits and chooser

- Read heading, metadata, fictional-data notice, both chooser groups, every entry title/role label and technical-explanation link.
- Retain the separation of **two browser-only deterministic workflow simulations** from **four provider-backed AI experiments**. They are not six equivalent versions of one integrated system.
- “A person decides” describes the synthetic decision workflow, not an authenticated official decision. Do not promote the role selector into access control.
- **LLC-F02, correct:** the later AI notice says sample case ID **and session log** are not included in requests. Optional Session log review sends event contents. Its local notice and Privacy explain that exception, but the blanket statement must agree with them.
- Proposed exact replacement for the conflicting passage: **“Your sample case ID is not sent to Gemini. The session log stays in this browser unless you download it or choose ‘Send events for an AI conflict draft’; that action sends event contents to Gemini.”**

#### S04: Income verification

Each control group was source-reviewed: role selector; fixed employer/stub choices; household size; earned/unearned and deduction fixtures; elderly/disabled, categorical and initial-month flags; supported/unsupported dates/jurisdictions; submit; evidence confirmation; calculation steps/citations; approve/deny, escalate/return and reopen; records; source disclosures; JSON download and reset.

**Retain:** deterministic calculation, exact evidence-confirmation requirement, decision agreement with the fixture, unsupported-date/jurisdiction rejection, role/stage gates and recorded reasons. These demonstrate real development skill.

**Domain boundary:** FY2026 is a historical fixture ending September 2026. Maryland/Pennsylvania labels do not mean every current state option, categorical rule, utility allowance, initial-month proration, nonfinancial test or tax-filing rule is represented. Existing limitations are substantive, not boilerplate. Keep the historical period prominent and do not “update to current law” without a separately sourced implementation/verification task.

**Visual recommendation:** keep the role, current stage and next required action close together. Let long calculation/source records expand without making the whole page wider. Preserve citations and logs; move secondary detail behind clear disclosure if needed rather than hiding a failure or an important limitation.

#### S05: SNAP quality-control workflow

Read every stage and role, synthetic file disclosure, evidence/comparison/finding/assembly controls, required supervisor-return comment, fresh-authentication simulation, clear/draft/release gates, transmittal preview, records, source/readiness disclosures, download and reset.

**Retain:** the single equal-amount/no-error fixture; reviewer → supervisor → director handoff; return that clears stale determination/assembly; controlled release simulation. A fixed scenario demonstrates workflow correctness, not error-detection accuracy or learned-model performance.

**Propose:** make the final state read “Simulated release” rather than a freestanding “Transmitted,” while preserving the explicit no-real-transmission notice. Translate internal source-readiness discussion into a concise visitor-facing limit with full technical evidence available underneath. Do not delete unresolved source qualifications.

#### S06: architecture explanation

Read introductory explanation and every technical disclosure: neural routing, deterministic examples, draft SMT-LIB/no solver, source references, required integrated architecture, human review and applicability notes.

**Retain:** explicit distinction between desired architecture, broader source implementations and what this page runs. Pinned links are historical implementation evidence, not a newly inspected current branch.

**Propose:** a short “what is running here / what this proves / what it does not prove” summary before the detailed explanation. This is information hierarchy, not removal of technical depth.

#### S07: AI setup and case ID

Read minimum-length validation, example ID, explicit activation, active-case feedback, change/reset warning and download enablement.

**Retain:** fictional identity, download-before-change warning and prevention of a late old-case response being appended to a new case log.

**Verify/propose:** “Use sample case ID” fills the field; “Set case” is a second action. Test whether the two-step instruction is clear before replacing it with a one-click flow. Do not silently clear existing records.

#### S08–S11: four AI experiments

| Reference | Complete input/action/output review | Assessment |
| --- | --- | --- |
| S08 Document analysis | Resident/caseworker wording; topic groups and unavailable options; unverified prompt background; JPG/PNG/PDF selection, size/type rejection, read/remove/submit/loading/error states; extracted values, model estimate and notes. | Five targeted prompts out of nine topics are explicitly distinguished. Model “primary/secondary” evidence estimates are not program-law determinations. A built-in fictional sample file would reduce setup friction, but is a proposed improvement, not an invented existing feature. |
| S09 Policy question | Case requirement, example question, question entry/Enter/submit, progress, unknown/error/matched output, legal-source text and preset steps. | Three curated IDs; server checks allowed membership. Preset explanation is not generated legal reasoning or solver verification. Keep that distinction adjacent to results. |
| S10 Rule-to-logic | Reference selector, example text, editable rule, submit/loading/error and original-text/SMT-LIB/JSON outputs. | Selection labels records; only pasted text goes to the model. Draft is not executed or solver-checked. Example “130 percent” wording is incomplete as general SNAP law because of categorical and elderly/disabled exceptions. Label it as simplified example text, not a complete quotation of the governing standard. |
| S11 Session-log review | Event count, minimum two-event gate, explicit external-processing notice, manual send/loading/failure and possible-conflict/no-conflict output. | Event contents, not case ID, are sent on request. “No conflicts” is an AI draft result, not audit assurance. Preserve the user's explicit action and the disclaimer. |

**LLC-F03, correct before stronger AI claims:** `server/gemini.ts` instructs the model that it “MUST provide a deterministic audit trail” and defines a statutory sufficiency score. The visible UI correctly warns that estimates/background are unverified. Align the backend task language and classification semantics with that public limitation. A prompt, temperature zero, citation string or JSON schema does not establish deterministic verification, legal authority or a secured audit trail.

**Security review:** provider keys stay server-side; request sizes/types and output schemas are bounded; route IDs are allow-listed; logs use fixed events/request IDs; the model has no action tools; generated text is rendered as React text, not executed code. These are meaningful controls, not proof that prompt injection is impossible. No live adversarial/model-quality test was performed.

#### S12: export dialog, back-links and footer

Read download/cancel/close/success/error content and focus-trap implementation; inspect the actual downloaded payload during the walkthrough. It is a browser-created session record, not an official signed ledger. **Propose** neutral metadata/file naming consistent with “session log” rather than authority/audit connotations.

**LLC-F07, confirmed functional defect:** after activating SAMPLE-1001 and generating mocked AI events, both click and keyboard Enter on `#download-session-log` left focus on the button without opening a dialog. The tester observed no mounted modal or console/page error. The actual file and the dialog's cancel/close/success/error/focus states are **blocked**, not passed. `AuditDispatchModal` uses a close-on-deactivation focus trap under React StrictMode; this is a plausible cause, not an isolated diagnosis. Repair and targeted retest are required before calling the export functional.

All “Back to all demos” links and chooser anchors belong in the interaction inventory. The two deterministic systems' separate synthetic JSON downloads succeeded; the broken AI session export must not be described as breaking every download.

**Overall visual judgment:** Demos is substantially denser than the service pages because six interactive examples, warnings, roles, sources and architecture coexist. Keep the strong two-group chooser and useful disclosure controls. Prioritize task orientation over additional borders, badges or decorative cards. Do not replace working systems with interface concepts or present isolated AI tools as the integrated eligibility engine.

#### Product-fidelity and demonstration-value gate

**Updated owner direction:** the owner agrees this presentation needs redoing and welcomes a complete software/demo-experience redesign recommendation. The existing chooser, widget arrangement and coverage are not fixed constraints. The broader site identity and useful functionality remain valuable, but a coherent replacement may be preferable to incremental polish. Source-backed scope, the original-product UI evidence and the outstanding demo prerequisite still govern implementation.

**Retained-evidence recommendation:** the [existing cross-check now contains R01–R28](retained-evidence-cross-reference.md#evidence-to-recommendation-decisions), including source depth, site-specific use, real behavior/output, contrary evidence and explicit unresolved gates. It accounts for 66 retained parent records and nine newer retained income-product documents rather than relying on the current fixture shortlist. This is a finite website-recommendation reconciliation, not renewed exhaustive mapping.

Recommend replacing the current demo arrangement with coherent actual-product journeys: evidence/facts/dates → evaluation → human action → synthetic receipt; tax preparation/document-bound review plus site operations; and QC review/second-look with inspectable method and results. Preserve lifecycle, mobile/worker handoffs, burden/cliff planning, intake reliability, model governance and communications as meaningful depth where their actual contracts can be preserved. Publication/security/internal architecture may be substantial engineering evidence without a working public service. Avoid unverified state/program coverage, model performance, agency connectivity or a single fictional integration path. U01–U11 specify which proposed execution/fidelity decisions remain blocked and why.

**Amended scope — participant and client experience:** the recommendation above is not satisfied by staff/engine behavior alone. For APS-04, apply the [R01–R28 public-experience amendments and J01–J08](retained-evidence-cross-reference.md#public-applicant-and-client-experience--binding-recommendation-amendments): start with the actual applicant/taxpayer/operational-client task, show understandable inputs and consent, follow real review/handoffs back to the relevant user, and include outcome, correction/help and failure/recovery. Verify actual screens; do not invent missing segments or equate “not located here” with “not built.” Internal QC/publication tools keep their legitimate staff client without a fictional citizen portal.

**APS-01 → APS-02 → APS-04 → APS-05, with APS-03/06/07 as needed:** a prospective client must be able to recognize a need affecting participants/staff, understand the deliverable and method, explore a complete relevant example and make a safe inquiry. The contact journey ends in truthful confirmation/pending/recovery and an understandable human-scoping next step, not an invented response-time guarantee or agency application. This J09 requirement applies to the whole site and its copy/layout, not only Demos.

**Current assessment: not yet a convincing showcase of the strongest software work.** Functional correctness is necessary but does not establish that the selection, interface or experience represents the actual applications well. The two simulations are condensed browser adaptations. The four isolated AI experiments are not, on their own, evidence of a cutting-edge integrated system. This is a judgment about the public presentation, not a finding that the underlying authored products are unsophisticated.

Before approving demo redesign/coverage, answer these questions for each proposed working journey:

1. **Actual product:** Which authored product and component does it represent? Preserve relationships such as JAWN's integrated artifact set being one product, rather than advertising related artifacts as unrelated applications.
2. **Interface fidelity:** What original interface, workflow and visual reference support the presentation? Current source-linked logic does not prove that a redesigned panel looks like the actual application. UI fidelity is not established by this audit.
3. **Meaningful task:** What can the visitor actually accomplish from input through a consequential visible result? A role dropdown or a drafted string is not the whole demonstration.
4. **Distinctive behavior:** What source-supported capability makes the journey worth showing—e.g. shared versioned rules, cross-program reasoning, explainable review support, effective-date handling, or human decision controls? These are candidates only where preserved evidence supports them, not permission to claim they all run here.
5. **Coherent interaction:** Do the data, evidence, handoff, calculation and result belong to the same story, rather than unrelated widgets joined by explanatory prose?
6. **Visible result:** Can a nontechnical agency/service-partner visitor see why the behavior matters, while an engineer can inspect the relevant rules, records and verification underneath?
7. **Disclosure hierarchy:** Keep essential fictional-data/external-processing limits visible before action. Put secondary architecture and source detail into well-labelled progressive disclosure; do not simply delete it.
8. **Truthful proof:** State separately what this running demo proves, what the full source product implements, what has actually been executed/tested, and what remains unverified. “Cutting-edge,” “deterministic” and “production-ready” require different evidence and are not synonyms.

Recommended direction for owner consideration: fewer, more coherent entry journeys from real products, preserving meaningful breadth within each; interfaces and results carry the explanation; optional technical evidence supports them. This is not approval to arbitrarily remove capabilities or build fresh interface concepts. Use retained source/design evidence first; surface missing product/interface evidence rather than pretending a newly styled simulation reproduces the original product.

### APS-05 — Contact `/contact`

| Reference | Assessment in reading order | Disposition |
| --- | --- | --- |
| S01 Heading/intro and email fallback | A project/deadline prompt and direct email give a usable route for different engagement stages. | Retain broad invitation and fallback. |
| S02 Status and errors | Read empty/error/sending/success states, associated errors and first-invalid-field focus. HTTP failure retains entered fields; successful submission clears them. | Retain no-auto-retry behavior. Verify controlled outcomes. |
| S03 Name/email | Labels, hints, maxlength/autocomplete and validation were inspected. “Work email” is not technically enforced as an employer-domain restriction. | Propose “Email” if independent/community partners are intended; owner audience decision. |
| S04 Organization/topic | Required organization, four topic choices and topic prefixing are consistent with the service structure. | Retain until an explicit data-minimization decision; do not silently change the server contract. |
| S05 Message | Character limit reserves room for the server topic prefix. Hint/error associations and counter were read. | Retain. |
| S06 Bot verification | Public-config loading, timeout, unavailable/retry, token-ready/expired/error, refresh after submission and development-mode disclosure were inspected. | Preserve fail-closed submission and field preservation; mocked widget behavior is not production Turnstile assurance. |
| S07 Submit/privacy/footer | Disabled/loading state, honeypot, privacy link and fallback give a complete intended path. | Retain; no real email sent in this review. |

**LLC-F04, correct:** “All fields are required” and custom errors exist, but the actual required controls have neither `required` nor `aria-required`. Add semantic required state while retaining `noValidate` and accessible custom error handling. USWDS explicitly recommends the `required` attribute. A visible sentence alone is not equivalent control-level semantics.

**LLC-F05, engineering/usability recommendation:** the contact POST has no explicit client deadline/abort recovery. A request that never settles can leave submission pending indefinitely. Implement a bounded wait and an honest **delivery not confirmed** state; do not auto-resend, because the first message might have been delivered before its acknowledgement was lost. “Message not sent” is too certain for every network failure.

### APS-06 — Privacy `/privacy`

Read the update date and every paragraph: hosting/logs, no tracking/ads, contact fields/use/90-day-after-closure retention, Turnstile processing/fallback, local simulations/downloads, provider-backed inputs, optional session-log event review and contact details.

**Retain:** no-real-household-data instruction, no website contact database claim, local versus external processing distinction, explicit log-review exception and email contact. The Demos notice must be corrected to agree with this page, not the other way around.

**Verify operationally, not by installing new automation:** the 90-day retention promise must be workable through the owner's actual process. The existence of the Apps Script is not activation evidence; the owner has not made Gmail cleanup a condition for this review. Model-provider terms/retention depend on the actual service arrangement and are not certified by this page audit.

**Visual judgment:** short sections and a restrained text layout are appropriate. Do not convert privacy commitments into promotional cards. Add direct provider-policy links where appropriate only after checking the applicable service terms.

### APS-07 — Terms `/terms`

Read the information-only/no-legal-advice statement, relationship disclaimer, prototype/as-is/non-decisional limits, paid-work agreement statement and shared footer.

**Retain:** concise wording, clear distinction between public demos and a signed engagement, and prohibition on using prototypes for benefit determinations.

**Propose:** consider mentioning tax-filing reliance alongside eligibility when reconciling legal-language scope across the site. This is a consistency recommendation, not legal advice or a claim that additional boilerplate is legally mandatory. No tax-return filing flow is implemented on this site.

**Visual judgment:** the compact page is a useful contrast to Demos. More illustration, animation or card density would not improve its task.

### APS-08 — recovery, legacy routes and holistic reread

- Read the actual route map and NotFound component. Legacy capabilities/expertise routes lead to Services; research/insights lead Home; prototypes/field lead Demos. Redirects use router replacement rather than creating fictitious pages.
- Recovery has a clear heading, explanation, Home action and noindex metadata. Verify unknown routes, Back/Forward, direct deep links and footer destinations in the browser.
- All content pages have runtime titles/descriptions; the HTML shell carries Home social metadata. **LLC-F06, verify:** non-JavaScript social unfurlers receive the shell unless deployment/build tooling prerenders or otherwise supplies route-specific tags. Browser-rendered Helmet metadata alone does not prove distinct deep-link preview cards.
- Page-to-page argument: **why this matters → what an engagement produces → relevant experience → working examples → contact → data/usage terms** is coherent. Keep distinct company voice and historic-employment attribution. Do not flatten broad operations/tax/benefits capability into only the two SNAP fixtures.
- Review repository ownership and current engineering gates in [repository-map.md](repository-map.md); tool/standards choices are in [tools-and-integrations.md](tools-and-integrations.md).

## Verification and acceptance ledger

| Gate | Current evidence | Meaning / limitation |
| --- | --- | --- |
| LLC unit/contract/presentation tests | 205 passed, 0 failed/skipped in this review. | Useful implementation evidence; not current-law certification or a live provider test. |
| LLC TypeScript | Passed. | Type consistency, not all runtime behavior. |
| LLC-scoped ESLint | Failed at `tests/docs.test.ts:48`, unsafe-regex rule. | Open engineering gate; do not report “all checks green.” |
| Runtime GET checks | Development health HTTP 200; contact configuration says development. | Not production readiness. |
| Ordered controlled browser walkthrough | Completed controlled pass plus targeted supplement; full report retained at `generated-artifacts/website-review/llc-whole-site/REPORT.md`. | Confirmed session-export defect blocks its dialog/download children. Other unexercised combinations remain open; intercepted POST results do not verify live providers. |
| Visual inspection | Saved Home, Services, About, Demos, Contact, Privacy and Terms captures, responsive states and supplemental browser observations. | Supplemental observation-only images are not all saved files. Design judgments are expert assessment, not real-user research. |
| Legal/domain | Bounded fixture/source and claim review, plus focused official rule excerpts. | Not exhaustive program-law validation or legal approval. |
| Privacy/security | Relevant source paths and safe data flow inspected; external POSTs intercepted in browser. | No full penetration test or live-provider evaluation claimed. |
| Performance/assistive technology | No adequate recorded baseline/final performance measurements or complete applicable assistive-technology/zoom/criterion matrix supplied. | Required verification remains open; no blanket conformance claim or silent exception. |
| Remediation | No whole-site application changes applied. | Defects and proposals are for consolidated owner review. |
| Owner acceptance | Consolidated review delivered; no page/site acceptance recorded. | Inspection or delivery does not imply acceptance of every page. |
| Portfolio/cross-site | Subsequent portfolio review and initial cross-site assessment delivered in their linked records. | Final post-remediation rereads, journeys and acceptance remain open. |

## Original-product source reconciliation after resumption

This is supporting evidence for the complete website review, not a replacement capability-mapping task or a new shortlist. Preserve all other earlier source families and their qualifications.

| GitHub repository + owner-confirmed Replit project | Current GitHub observation | Inspection and consequence |
| --- | --- | --- |
| `Nash0984/income-verification-screens` + `income-verification-screens` | Current `main` observed as `40462ec59cc00129d013e5b8abcd2dd97f882ac4`. | Older retained working tree remains unchanged at its historical revision. Read current source with `git show` from the fetched branch, not the old working-tree files. New project-local evaluation documents and selected implementation materially expand the demo assessment. |
| `Nash0984/jawnarch` + `jawnarch` | Current `main` observed as `a68b9b4f2b2729495d70ad7beb16fdc8c4d61e89`, matching the retained tree. | Checked artifact package boundaries, product-readiness qualifications and the integrated QC route implementation. The owner's internal master-service/web/mobile/standalone structure is retained; exact runtime sharing is not inferred from names. |
| `Nash0984/qc_platform` + `qc_platform` | Current `main` observed as `d605b31cdedf801409908c7721b84c933fe98e2f`, matching the retained tree. | Standalone product and earlier evidence remain distinct. No new full comparative assessment, application run or independent ranking was performed. |

These identities record what was actually observed, not a restriction to historical pinned versions. Direct access to the other Replit workspaces was not established: the documented native discovery callback was unavailable. The GitHub API connection attached but supplied no usable runtime connection; authenticated Git-proxy reads succeeded. Do not describe that as disconnected GitHub or as direct inspection of another Replit workspace.

### Specific source-project evidence and website implications

1. **Product breadth:** `income-verification-screens/docs/research/portfolio-capability-map.md`, especially “Product boundary” and its capability table, describes applicant, partner, caseworker, agency-owner and platform-owner work. Its separate `portfolio-evidence-ledger.md` records source transfers, their boundaries and prior verification. These are project-local evaluations, not newly executed tests in this review.
2. **Actual formal execution, not only an AI-generated draft:** `src/rules/z3Worker.js` imports `z3-solver`, constructs a solver, calls `solver.check()`, and performs an alternate-result uniqueness check. `src/programs/programCaseEvaluation.js` connects the shared engine to program-case evaluation. This is source evidence of executable evaluation work omitted by the website's isolated SMT-drafting experiment; it is not legal certification or a new runtime pass.
3. **Whole tasks rather than disconnected controls:** `src/programs/programCaseService.js` contains human-decision and synthetic-submission actions and integrity/gating checks. `public/program-cases.html` provides the associated staff-workspace markup and explicitly limits named-rule checks. A credible demonstration should let visitors follow a meaningful evidence → evaluation → human review → result/receipt journey from actual product behavior, not show only rule text.
4. **Governance and evidence are part of the engineering:** the capability map and implementation preserve source/input hashes, dated policy binding, evidence review and proof limitations. Make these legible through workflow states and inspectable result details, rather than a long introductory wall of text or an unexplained score.
5. **JAWN QC must not be represented solely by the standalone fixture:** `artifacts/jawn-iee/source/api/routes/qcReview.routes.ts` defines integrated review routes and imports case-review, clearance, calculation-sheet, audit and risk-explanation services. This establishes a richer implementation context, not that every imported integration is live or that its outcomes have been independently measured. Preserve JAWN's standalone QC artifact as a related variant rather than counting it as a separate achievement without explanation.
6. **Broader skills must remain visible without unsupported service promises:** project-local `solo-developer-portfolio-report.md` and `snap-mcp-evaluation.md` address formal reasoning, tax/VITA, other program workflows and bounded tool interfaces. Their older statements, embedded source identities and test counts require interpretation alongside newer code. Claimed 403-test/prior browser results were not rerun here. A source transfer as data and subsequent execution by a local solver are compatible—not a contradiction. Shared styling likewise does not erase separate SNAP/Medicaid policy or data boundaries.

### Presentation recommendation, not an authorized redesign

**Official-screen evidence boundary:** Integrations are access/reference/preservation channels, not the authority for original application screens. The website screenshots in this packet show the LLC website. Original-product UI fidelity requires a running original application or a verified rendering/capture of its implemented UI, with source and state identified. GitHub UI markup, project-local evaluation documents, Miro records and external examples are distinct evidence types; none alone proves the original product's current visual appearance. No original income/JAWN screen is claimed verified by the LLC captures.

Keep a clear task-first entry, then a coherent, source-faithful workflow with visible stage, meaningful controls, evidence, result and recovery. Use progressive disclosure for rules, proof, lineage and readiness. Explain how master services support web/mobile layers and how standalone variants differ, with code-supported diagrams where useful; do not invent shared databases or imply every artifact is an independent product.

The public fixture remains useful as a bounded example, but cannot define the upper limit of the author's software capability. Consider the richer original workflows before choosing final cards or adapting any source. Preserve tax/VITA, cross-enrollment, QC and predictive work in the broader evidence set; do not infer they are all integrated into the income product. Original running UI fidelity, selected integration contracts and exact adaptation scope still need verification/owner decisions before implementation.

### Browser supplement dispositions

- Mobile navigation, keyboard containment/Escape, resize cleanup, route focus and observed skip-link paths passed the controlled checks.
- Both deterministic synthetic-system JSON downloads worked. The separate AI session-log export did not open its dialog; those child states remain blocked.
- The pay-stub escalation/return path restored the confirmation-required state rather than incorrectly making the case ready.
- Calculation results use a named, focusable horizontal-scroll table container at desktop/mobile widths; no document-level overflow was observed. Visible scroll discoverability remains a design question, not an established WCAG failure.
- Unsupported/oversized document files were refused and analysis stayed disabled, but the refused filename remained visibly selected: correct that minor UI-state inconsistency.
- Contact honeypot silent drop is intentional client behavior; it did not send a real request. Server-side honeypot coverage remains separate.
- The 720-CSS-pixel reflow proxy showed no document overflow on the observed pages. It is not an actual browser-zoom or complete screen-reader test.
- One anomalous Services history-scroll reading did not reproduce and is not a confirmed app defect.

## Additional observed copy, graphic and interaction findings

- The walkthrough confirmed mobile menu open/close/Escape/overlay, Tab containment, desktop-resize cleanup and route focus. The prior technical header work is now supported by interaction evidence, not only source checks.
- The calculation table measured wider than its containing region at desktop width. Its markup deliberately supplies a focusable, named scroll region. **Width alone is not a defect:** distinguish accessible horizontal scrolling from inaccessible clipping before prescribing a fix. The narrow-screen/scroll-affordance supplement is authoritative for that classification.
- The repeated “Focused AI experiments” H2 appears in the chooser and the actual section. Distinguish the chooser's heading to reduce heading-navigation ambiguity; repetition alone is not a WCAG failure.
- Correct visible microcopy: `1 actions`, a supervisor-comment double period, and an ungrouped `$1950` in a refusal otherwise using `$1,950` formatting.
- The browser reported a concatenated brand-link accessible name. The two wordmark spans have no explicit separating space; give the home link an unambiguous accessible name while keeping the decorative mark hidden.
- The case-ID hint promises letters/numbers, while the current validator only enforces trimmed minimum length. Align the accepted character/length rule and instruction. React text rendering prevents this mismatch from automatically being an XSS finding.
- Failed policy queries preserve the question in history but clear the editor. Preserve/repopulate an editable retry copy rather than requiring retyping. Successful rule drafting clears the editor but shows the original text in the result; this is a different, intentional-looking behavior and should not be conflated with losing the source entirely.
- Yellow and teal actions both belong to the brand. Their roles should be consistent, but a teal About CTA is not intrinsically a defect. A white mobile drawer and visible route-focus outline are also not failures merely because they are visually plain or conspicuous. Do not remove focus indication to make a screenshot cleaner.
- The five-card proof grid's unfilled final slot and the process section's unused right side are composition options. Regroup related proof or rebalance the process section if approved; do not invent a sixth achievement or add filler illustration.
- A development unknown route returned HTTP 200 while rendering the noindex recovery page. Record it as a soft-404 observation; production HTTP behavior has not been verified.

## Consolidated decision, after evidence reconciliation

Recommended first implementation batch: the definite About sentence; consistent AI disclosure; semantically required fields; honest bounded contact recovery; AI prompt/classification language aligned with documented limits; lint-gate remediation; runtime-documentation reconciliation. Include any confirmed navigation/modal/download defects from the walkthrough.

Separately review the proposed Home/company-voice wording, proof grouping, Demos hierarchy and any broader service/software positioning. Preserve all source detail, existing working workflows, the custom logo and the USWDS-based brand. No blanket rewrite or new service claim is authorized by agreeing that the audit should continue.
