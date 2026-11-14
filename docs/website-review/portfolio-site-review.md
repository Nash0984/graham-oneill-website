# Personal portfolio: ordered whole-site review

14 November 2026 · Task 99 · Review and recommendations, not approval to rewrite

## Bottom line up front

**The personal positioning and program case studies are a credible foundation, but the software presentation does not yet meet the owner's requirement.** It includes real source-backed engineering explanations, yet all four “Try it” panels are locally scripted illustrations. Disclosing that limitation is necessary and honest; it does not turn them into demonstrations of the actual applications. Prior agent implementation and passing tests are not grounds to accept this choice.

Keep the approved first-person headline and the connection between public-program leadership and hands-on development. Challenge the fixed four-project framing, the narrow calculator description of the now-broader income application, the linear JAWN diagram and absolute architecture promises, duplicated full explorers, and the lack of a clear distinction between personal contact and an LLC engagement.

The ordered source/copy review covers Home → Work → Writing → Résumé → Contact → recovery, including shared components, nested explorer views and supporting data. Browser evidence is recorded separately below. No public page, demo engine, dependency, runtime configuration or production system was changed during this audit.

This is a critical expert review, not participant research, current-law validation, independent approval or a full WCAG certification. Findings are classified as **confirmed**, **design recommendation**, **source/evidence limitation**, or **retain after challenge**. The distinction prevents both uncritical acceptance and invented defects.

## Existing infrastructure consumed

### Task-wide adequacy finding

The ordered review, controlled observations and preservation materially serve Task 99's assessment goals. They do not finish the task's redesign or acceptance goals. No new portfolio application corrections or source-application demos were implemented by this assessment; earlier cards/color refinements remain challengeable inputs rather than accepted outcomes.

The four small portfolio usability corrections are a subset of the required work, not the entire next scope. Use the [existing two-site delivery index](README.md#current-task-wide-findings) to combine confirmed repairs with material decisions while preserving the original demo prerequisite and approval boundaries.

Missing mandatory closure includes criterion-to-child/state results, applicable keyboard/announcements/assistive-technology/zoom checks, 320px disposition, recorded performance conditions, rendered résumé/print evidence, implemented demo fidelity and final owner decisions. Complete missing evidence against existing references without repeating valid review work. Final whole-site and cross-site rereads must follow approved edits; the current comparison is an initial assessment.

**Owner direction:** a complete redesign of the software/demo experience is welcome where needed. Do not constrain proposals to polishing the current atlas or its four illustrations. A replacement must execute source-faithful behavior, integrate into complete pages and preserve useful capability/evidence—not merely present more elaborate concepts. This direction does not itself verify source/UI fidelity or resolve the outstanding demo prerequisite.

This review uses existing records rather than creating a replacement content system:

| Existing source | Role and limit |
| --- | --- |
| `docs/website-voice.md` and relevant memory | Confirmed positioning, first-person/company profiles, shared practical tone and editorial principles. Updated with the owner's final cross-site stress-test requirement. |
| `lib/website-claims/src/index.ts` and its README | Shared fact values, evidence categories, scope, dates and freshness rules. Passing freshness checks does not mean sources were fetched again. |
| Portfolio `src/data/site.ts`, `home.ts`, `cases.ts`, `builds.ts`, `writing.ts`, `resume.ts` | Actual narrative, figures, card content, sources and contact audiences; not inferred from page templates alone. |
| `src/data/resume-data.json`, `resume-evidence.json`, scripts and export tests | The rendered résumé's actual source, evidence map and generated PDF/Word checks. `resume.ts` also contains an older expanded career model; the current page imports the JSON, not that entire model. |
| `docs/portfolio-software-design-record.md` | Historical implementation and color-refinement decisions, not current acceptance. Its “completed” assessment wording and old source-link count have been explicitly qualified, not silently trusted. |
| `docs/software-evidence-corpus/` and capability-review records | Retained source findings with authoritative coverage limits. This review does not reopen exhaustive mapping. |
| `docs/demos/`, current LLC review and repository map | Prior demonstration rationale, shared software facts, limitations and actual build ownership. |
| Portfolio tests, Vite/base-path config, route/meta hooks and styles | Evidence of implementation and maintainability, not proof of usefulness, voice or software fidelity. |

The owner's additional retained-record cross-check is documented in [retained-evidence-cross-reference.md](retained-evidence-cross-reference.md). It mechanically reused the full preserved corpus and bounded existing evaluation contexts without restarting mapping or diagnosing original software. It materially reinforces the broader evidence/lifecycle, governance, VITA operations, QC persistence/model-control and formal-execution opportunities—not a requirement to add a new card for each capability. Prior agent/model conclusions remain challengeable.

The current target is `artifacts/personal-portfolio/`, preview `/personal-portfolio/`. `apps/portfolio/` is a distinct preserved static generator; root `build:portfolio` still targets it, while `build:sites` builds the interactive artifact under its base path. Neither is deleted or substituted for the other. Current review findings must not be assumed to describe the legacy deployment.

## PORT-01 — Home `/personal-portfolio/`

| Reference, in reading order | Review and challenge | Disposition |
| --- | --- | --- |
| S01 Identity/navigation | GO monogram, personal name, five destinations, active page, skip link and expandable mobile navigation. The name and portrait immediately distinguish this from a consultancy. | Retain after challenge. This is a non-modal disclosure navigation, not a failed modal simply because it does not trap focus. Browser behavior still needs its own evidence. |
| S02 Hero and metadata | Approved headline, first-person career context, software paragraph, audiences, portrait and Tax filing/Benefits motif were read. The story connects rather than separates program and technical experience. | Retain approved words. Consider typographic rebalancing: the desktop headline consumes substantial height and pushes both entry actions down. This is a composition recommendation, not evidence the headline itself is wrong. |
| S03 Entry actions | “See the case studies” goes to Work; “See the software” targets the same page's explorer. | Retain the two visitor intentions. Verify anchor offset and reading/focus continuity; do not add an unrelated sales action. |
| S04 Selected results/C01 SNAP | 2,700+ enrollments, 170,700 contacted households, SUN Bucks context and linked evidence. | Retain shared claim values and distinguish enrolled households/families from people. Do not invent individual attribution or a current campaign. |
| S04/C02 Philadelphia | $36M federal refunds from 26,000+ returns, not $36M EITC. | Retain scope. It is a historical program result associated with Graham's work, not a guarantee or LLC delivery. |
| S04/C03 Navigators | 15 navigators and four jurisdictions with source. | Retain. The count is not a software adoption metric. |
| S04/C04 Virtual operations | Three-week launch, partnership timing and about 6,000 returns over two seasons; the source label explicitly distinguishes the archived partnership proof from owner-reported timing/count. | Retain those evidence distinctions. The owner's confirmed return count is not independently verified by the partnership list. |
| S04 Credential | IRS advisory committee membership and date. | Retain with current shared record; do not imply IRS endorsement of software or the LLC. |
| S05 Software introduction | “Four projects…one integrated product and three focused builds,” “what it costs,” and a full shared explorer. | Challenge the closed count and product boundary. “Cost” means engineering tradeoff here, but can sound like pricing. Recommend “engineering choices and tradeoffs.” Four selected views are not an exhaustive inventory or four proven independent products. |
| S05 Explorer | All four cards, six capability mappings, 20 flow nodes, 12 tradeoffs, 11 boundary statements and 15 source links are assessed under PORT-02/S04. | Shared component; no duplicate semantic-review claim. Consider a concise overview here with deep exploration on Work, not two full identical explorers. Preserve useful capability access. |
| S06 Strengths/C01–04 | Program design/launch; procurement/contracts; coalitions; policy writing/funding. Every paragraph identifies concrete work or a supported figure. | Retain breadth: these are personal skills, not four new APS service promises. Keep distinct funding roles and campaign outcomes. |
| S07 Invitation/footer | Broad contact invitation, repeated approved positioning, personal email/LinkedIn, “No tracking, no cookies.” | Keep broad invitation. Repeated footer positioning is purposeful orientation, not needless duplication. Privacy assertion requires the deployed build's behavior, not just absence of an analytics component. |

**Visual/graphic assessment:** Warm USWDS-derived neutrals, rust, dark green, serif display type and the portrait distinguish the personal site without requiring unrelated visual standards. Selected cards and dark panels provide recognizable interaction state. The dominant hero, four statistic panels, four project selectors and a large explorer make Home long. That is an attention/prioritization question, not a reason to delete evidence or add decoration.

An initial full-page non-scrolling screenshot contains large blank sections because `Reveal` starts content transparent until IntersectionObserver sees it. Do not misreport those as missing content from that screenshot alone. Browser scrolling and saved section captures are required. Printing, disabled scripting and observation failures need separate consideration; the screenshot does not establish those outcomes.

**Browser disposition:** after scrolling, all Home sections revealed correctly. The settled hero capture confirms substantial typographic height rather than missing or permanently pale content. The proposed visual rebalance remains a design judgment, not a rendering defect. The shared numeric register stores the refund target as `36`, not `36000000`; the suspected count-up unit error was rejected rather than reported as a defect.

## PORT-02 — Work `/personal-portfolio/work`

### S01–S02: opening and case browser

Read heading, five-case/four-software explanation, two jump links, four topic controls and counts, search/clear, result announcement and empty/reset state.

- **Retain after challenge:** explicit context → contribution → outcome → source structure, search rather than an unstructured wall, native radio controls, text result count and clear empty recovery.
- **PORT-F01, confirmed instruction mismatch:** “Choose all projects to reset” changes only the topic; it does not clear a search query. Say “Choose All projects to remove the topic filter,” or implement a clearly named reset. Do not make the current promise and behavior disagree.
- Topic counts are total case counts, not necessarily the current search result count. Clarify only if testing shows confusion; do not silently redefine them.
- Matching hidden details can produce a result without a visible highlighted match until expanded. Consider making the matching context easier to discover, while preserving user control. This is a usability recommendation, not broken search.
- Filters affect case studies, not the software explorer below. Current labels generally say so; keep the boundary explicit if restructuring the page.
- **PORT-F07, browser-confirmed anchor obstruction:** Work's “Policy case studies” jump puts the heading at viewport top 0 beneath the 77px sticky header. The Software jump was clear in the measured state. Give section targets an appropriate responsive scroll offset and verify keyboard continuity; do not declare every anchor broken.
- **PORT-F08, minor label issue:** accessible topic labels include “Online delivery 1 projects” and redundant “All projects 5 projects.” Use singular/plural-aware labels and avoid repeating “projects.”

### S03: all five case studies, in displayed order

| Reference | Complete content reviewed | Critical disposition |
| --- | --- | --- |
| C01 SUN Bucks → SNAP | Kicker/date, headline, result, topic, family problem, vendor/launch contribution, campaign dates, contacted/enrolled counts, benefit value and source. | Strong bounded contribution. Do not imply monitoring the vendor means Graham wrote mRelief, or convert a campaign's total into sole personal causation. |
| C02 Navigators at tax sites | Date/cohort, count/jurisdictions, service separation, design/development, $400,000 application, training, named counties and source. | Strong connection between policy and operations. Funding remains owner-reported in the register; the public navigator source does not independently establish every contribution. |
| C03 You Earned It Philly | City/period, overall refunds/returns/sites, campaign and procurement role, reports, citywide EITC, provider subtotals, fees avoided, mail reach and source. | The full outcome paragraph is dense and mixes levels of result. Recommend separating citywide results from provider detail without deleting it or summing overlapping totals. Preserve federal-refund versus EITC distinction. |
| C04 Virtual tax filing | Closure timing, GetYourRefund partnership, managers/workflow, three-week launch, return count/two seasons, source qualification. | Keep validated owner-reported account and explicit partial source support. Do not reopen the confirmed return count merely because the source only proves partnership. |
| C05 Hospital partnership | Publication date, two-year return/refund result, CWF/CHOP roles, co-authorship and source. | Keep shared-work attribution. Publication year is not automatically the full delivery period. Do not collapse a team partnership into an independently built clinical/tax product. |

All five detail disclosures have explicit expanded state and controlled hidden panels. Titles and sources remain visible when collapsed. First-card expansion is initial component state, not an invariant that should necessarily reset on every filter action.

Browser observations exercised all five disclosures; topic membership/counts 5/2/4/1; case-insensitive search; clear; zero results; combined topic/query and reset. These passed their observed pointer interactions. Full keyboard use of these controls was not exercised.

### S04: software crosswalk and explorer

**Replacement recommendation after retained-finding reconciliation:** [R01–R28](retained-evidence-cross-reference.md#evidence-to-recommendation-decisions) account for 66 parent records and nine newer retained income-product documents, with source depth, actual change/retain/demo decisions and U01–U11 consequences. Replace the assumption that these four cards define the strongest or complete story. Lead with real evidence-to-decision behavior, document-bound VITA preparation/review and site operations, and distinct QC/learned second-look work. Add lifecycle/mobile, burden/planning, intake and governance depth where it makes a coherent journey, not a new product card for every feature. Preserve internal/paused work as engineering evidence. This closes the bounded recommendation connection, not the source-application assessment, UI verification or implementation gates.

**Amended public/client scope:** the preceding recommendation is incomplete without its [R01–R28 experience amendments and J01–J10](retained-evidence-cross-reference.md#public-applicant-and-client-experience--binding-recommendation-amendments). Every Work journey must let the reader understand the actual applicant/taxpayer/operational-client purpose, inputs, supported controls, handoffs, outcome and correction/help path, alongside Graham's engineering contribution. A trace or staff dashboard is not a complete substitute. Use actual source-supported views; if the public segment is unlocated, identify the exact product/state for owner direction rather than inventing a screen or claiming the software lacks it.

**PORT-01 → PORT-02 → PORT-03/04 → PORT-05 and PORT-06 recovery:** J10 also governs the portfolio's own experience. A hiring/collaboration reader can enter at a case, follow its participant/client story, inspect optional technical depth, return without losing context, read attributable work, obtain a usable résumé and contact the right person/firm with clear recovery. Keep these paths connected without duplicating a complete atlas on Home or turning the portfolio into a benefits application service.

Read all three crosswalk paragraphs connecting tax-site navigators, QC reviewer attention and explainable SNAP calculation to code. The relationship is plausible and useful; it does **not** prove that the historic programs ran these later applications.

**PORT-F02, confirmed requirement shortfall:** `src/components/software-demos.tsx` implements four portfolio-local illustrations. It does not import or call the original engines. The “Illustration” notice says exactly that. The prior implementation choice conflicts with the owner's real-working-software requirement even though its disclosure and UI tests can pass. This is not fixed by removing the warning, renaming it “interactive” or making the panels more attractive.

#### Build 01 — JAWN

- Read purpose, summary, five techniques; Portal/Mobile → household screening → VITA consent → governed calculator → manual-review node details; three choices/costs; three limits; four source links.
- **Retain:** one overall product, channel/core distinction, provenance/unknown handling, consent and human review as meaningful engineering topics.
- **PORT-F03, source/presentation overclaim:** the visual rail implies one verified sequence, but the JAWN illustration explicitly combines three separate pieces and disclaims a verified route. The topology's VITA integration is `candidate-pending-contract-review`. Do not turn related components into a demonstrated end-to-end path.
- **PORT-F04, unsupported guarantee:** “a household cannot get two different answers from two apps” is stronger than a shared-core design establishes. Channel versioning, inputs, dates, caches and partial integration can differ. Explain the design intention without asserting an impossible outcome.
- `governance/jawn-product-topology.json` defers product counting; VITA and QC are standalone candidates with promotion conditions, and channels have their own state. Keep the owner's master-service/internal-variant context, but trace actual contracts before claiming exact runtime or storage sharing.
- Try-it consent, missing-authority and manual-review toggles are prewritten outcomes, not a current household record moving through the original UI.

#### Build 02 — VITA preparation and review

- Read preparation, consent/signature, separate reviewer, tenant-bound queue, site operations; document-bound approvals, compare-and-set and operations tradeoffs; transmission/Direct File boundaries; four sources.
- **Retain:** this meaningfully demonstrates the author's domain understanding through source-linked explanations of workflow and safe boundaries.
- **Challenge:** the local Draft → Signed → Reviewed → Queued buttons say “signature verified” and “independent reviewer approved,” but do not hash/sign documents, authenticate two people, claim a tenant queue or operate the site. The global illustration notice helps, but successful button progression is not evidence of these engine properties.
- Distinguish “the source models transmitted status” from “this demo or service files with the IRS.” Do not erase missing MeF transport/authorization boundaries to make the card sound more complete.
- Relate the JAWN VITA artifact to the integrated product and any standalone variants; do not count the same authored module twice as independent product proof.

#### Build 03 — QC review platform

- Read rule learning, later-period confirmation, second-look outcomes, blinded comparison worklist and reviewer/supervisor/director; three tradeoffs; synthetic/readiness/model boundaries; four sources.
- **Retain:** readable rules, unavailable/refused distinctions, model cards and comparison design explain more than a technology badge list.
- **Challenge:** four hard-coded cases do not train/infer/confirm a model or randomize a comparison set. The “blinded view” simply replaces visible output. Source inspection also shows it replaces unavailable/refused text, which can obscure why a case is not scorable; assess that state rather than presenting it as a faithful original worklist.
- Distinguish the standalone `Nash0984/qc_platform` + Replit `qc_platform` example from the fuller QC implementation the owner identifies in `Nash0984/jawnarch` + Replit `jawnarch`. The existing card is not the ceiling of the owner's QC work.
- Keep lack of empirical predictive-accuracy claims. A hand-weighted churn index and learned rule model may both exist; they are not contradictory, nor interchangeable.

#### Build 04 — Transparent SNAP calculator

- Read validation, effective dates, income tests, amount/rounding and citations; three tradeoffs; two limits; three historical source links.
- **PORT-F05, material currentness/coverage shortfall:** the card describes an earlier narrow calculator view of `Nash0984/income-verification-screens` + Replit `income-verification-screens`. Current inspected source includes broader case/evidence/governance and real Z3 evaluation work. Its older reviewed calculation files are unchanged in the targeted comparison; that preserves the historical component evidence but does not justify describing the entire current product as only that calculator.
- “26 tests…all pass” is a historical source assertion, not a current runtime result from this review. Date/scope that claim or show a maintained result; do not confuse the 48 portfolio tests with tests of the original engine.
- The local example intentionally invents rule values and implements its own simplified arithmetic. Do not audit fictional values as current SNAP law; the more important problem is that the real original calculator is not what runs here.

#### Shared explorer behavior and graphic judgment

Four selector cards, six optional capability chips, four views, five flow nodes per build, all tradeoffs, boundary panels, source controls and resets form a coherent teaching explorer. Native buttons use pressed/expanded state rather than falsely claiming tab semantics. A decorative progress rail is not proof of execution.

The dark panel is visually consistent, but its primary content is explanations; even “Try it” uses text statuses rather than actual application work. It does not meet the requirement just because it is not a literal static wall of text. Do not solve this by adding more colors, diagrams or speculative interface concepts.

The same full explorer is duplicated on Home and Work with independent local state. That is reuse, not a maintainability defect by itself. Recommend a shorter Home entry and a purposeful Work detail journey if the owner agrees. Preserve a distinct reason for each page.

Browser observations covered all 20 flow nodes, 12 tradeoffs, boundary panels, six capability mappings and all four illustrations' controls/precedence/reset states. Those scripts work as implemented. QC's blinded state was observed replacing the unavailable result, confirming the presentation concern rather than demonstrating model execution. Most of these controls were not keyboard-tested in the pass. The JAWN walk and SNAP result were observed in-session but not saved as dedicated result files; do not invent those missing artifacts.

All **15** displayed GitHub source targets exist at their linked revisions in retained Git objects. That establishes path availability in those objects only—not anonymous access, currentness, complete source review or executed behavior. The older design record's 14-link count is historical.

### S05: More work and footer

Read all four entries: Taxpayer Opportunity Network, Innovation Briefs, Prison Prep and IRS Direct File committees/briefing, including Writing link. These extend the personal record beyond the five cases and are worth retaining. They are not evidence that those organizations use the authored demo products or that Direct File is integrated into them.

## PORT-03 — Writing `/personal-portfolio/writing`

| Reference | Entries reviewed in order | Disposition |
| --- | --- | --- |
| S01 Opening/metadata | Writing and service headline, author/editor/co-author/advisory distinctions, jump counts. | Retain: practical personal voice and contribution labels, not a generic content-marketing page. |
| S02 Publications/C01–04 | CHOP/NEJM co-authored article; six Innovation Briefs/editor-publisher and named authors; ETAAC annual report/2025 extra link; Philadelphia implementation reports. | Preserve separate roles. A committee report listing is not sole authorship, and one report URL is not proof of every year named. |
| S03 Committees/C01–06 | ETAAC subgroup/term/announcement; NTUF board; Direct File committees; TON steering; free-tax email list; NKCDC board. | Retain dated/attributed roles. Do not turn advisory membership into product endorsement or operational integration. |
| S04 Talks/C01–04 | 2022 Summit; KYW CTC interview; Capital-Star quotation; Business Wire stimulus quotation. | Nonlinked entries are explicitly text, not inert controls. A source link would strengthen inspectability where available, but absence alone is not proof the contribution did not happen. |
| S05 Footer | Personal contact/privacy statement. | Same shared-footer qualifications as Home. |

Keep the readable list and quiet separators. A publication grid, thumbnail carousel or invented testimonials would add distraction rather than evidence. Source checks here reuse existing evidence; live availability and full bodies of every external publication were not re-researched.

**PORT-F07 also applies here:** browser clicks placed Publications at top 0 and Committees at top 9 under the 77px header; Talks remained visible. The direct hash-load version was not measured successfully and is not claimed verified. Same-tab external links are a valid design choice, not a security defect merely because they lack `target="_blank"`.

## PORT-04 — Résumé `/personal-portfolio/resume`

Read name, approved executive positioning, email/LinkedIn, first-person summary, Work cross-link, both download actions, all six roles and their bullets, both skill categories, education/certification and service entries.

- The page actually consumes `resume-data.json` through shared-claim resolution. The expanded `resume.ts` career list is not proof every role/point appears on this page.
- **Retain:** current APS role, Maryland, Prosperity Now, CWF, Philadelphia Revenue and BDT; domain/technical breadth; explicit current VITA certification from owner confirmation.
- The earlier Mayor's Office role is absent from the condensed rendered résumé but exists in supporting data and the LLC career account. **Not automatically a contradiction or missing employment claim:** assess deliberate length/editing before adding it. Do not delete the supporting record.
- Current summary is aligned with the personal positioning. Conventional résumé fragments such as “Led…” need not all become “I led…” for the voice to remain recognizable.
- **Challenge:** descriptive skills such as predictive analytics need the source-supported kind of model and actual contribution available in Work; the title alone is not proof of measured model effectiveness.
- PDF/Word exports have a shared generator and exact evidence checks. This is good infrastructure, not proof of legibility, final pagination, accessible tagging or every viewer's rendering. New browser downloads and retained actual output are separate evidence below.
- Employment/result facts and participation limits must agree with both websites and exports. A claim-source freshness pass does not independently verify the résumé owner's career.

**Visual judgment:** scan-friendly role hierarchy and restrained two-column supporting detail fit an executive résumé. Do not add a technology-logo wall to prove coding. Print and downloaded output deserve their own verification rather than inferring quality from the webpage.

The UI downloads returned a 12,539-byte PDF (one US Letter page, text through the final service entry) and an 11,738-byte structurally valid DOCX with corresponding text. Both actual files are retained. The DOCX development response omitted Content-Type. Rendered page images, DOCX pagination/accessibility and A4 output were not checked, so this is not a complete print/export accessibility sign-off.

## PORT-05 — Contact `/personal-portfolio/contact`

Read headline, policy/operations/software invitation, sensitive-data warning, email/LinkedIn/copy controls and all four audience-specific help cards.

- **Retain:** direct email rather than an unnecessary second contact backend, no request for tax returns/household data, broad collaboration language and practical audience descriptions.
- **PORT-F06, confirmed recovery omission:** clipboard rejection silently leaves “Copy address” unchanged. The address remains selectable and the email link remains available, so contact is not wholly blocked; however, the failed action provides no explanation. Announce that copying failed and offer manual selection, without claiming success.
- Copy success has a polite status; the timer clears visual feedback. Multiple-click timing and unsupported clipboard availability are separate interaction states, not assumed passed from source.
- The four cards are close to an APS service pitch. This is not inherently inappropriate—Graham does work through the LLC—but the visitor lacks a clear distinction between personal collaboration and a paid firm engagement. Propose a purposeful handoff, not an artificial prohibition on discussing services personally.
- “No tracking, no cookies” is a specific promise. The unused scaffold sidebar contains cookie code but is not evidence it executes on these pages. Trace the rendered import graph and deployed behavior; do not label unused files a confirmed privacy breach. Development instrumentation is not the production privacy baseline.

The browser confirmed both stubbed clipboard success and rejection; the rejected case left the label/status unchanged. Email and LinkedIn destinations were read, not activated. No message was sent.

No server form or AI feature is introduced here. No new Gmail access, retention automation, CRM or booking integration is justified for this review.

## PORT-06 — recovery and holistic reread

- Routes include the five pages and trailing-slash variants; unknown paths render a recovery page with Home/Work actions and `noindex`.
- Base-aware router/assets preserve the separate artifact. Static legacy build and interactive current preview have different deployment assumptions.
- Route changes close mobile navigation, scroll/focus main except hash navigation; hash navigation scrolls but does not explicitly focus its target. Review actual keyboard continuity before assigning severity.
- Runtime metadata is page-specific/first-person; the HTML shell has one generic description/social card. Non-JavaScript social crawlers may not see the route-specific updates. Production unfurl behavior remains unverified, as on APS.
- Error boundaries offer retry and reset on navigation. Production hides the visible raw message, but root/component handlers log raw errors and stacks to the browser console. This is not evidence of server-side PII exfiltration; consider fixed-label diagnostics if errors could carry user/provider content.
- The approved headline and concrete work make a coherent personal argument. The major inconsistency is between the promised hands-on software record, the earlier requirement for real demos, and the local illustrations that actually run.

Observed routing/reflow qualifications:

- Recovery actions, trailing-slash routes, navigation history, active links and the mobile menu worked in the exercised states.
- Unknown preview routes render the in-app recovery page with HTTP 200. This is a development SPA soft-404 observation, **not proof of deployed HTTP behavior or indexing**; the page also requests `noindex`.
- Bare `/personal-portfolio` returned Vite's plain-text 404; the slash-terminated artifact path works. Treat this as a preview/base-path convenience issue pending actual hosting behavior, not a broken core page.
- No horizontal overflow was observed at 390, 768 or 1440 after scrolling. At 320, document width was 320 versus a 305 client width with a classic 15px scrollbar; record the environment-dependent overflow for correction/confirmation, not a full reflow pass.
- Home respected reduced motion. First nine Work keyboard stops had visible 3px focus; skip-to-main worked. These observations do not cover all keyboard controls, every route's reduced-motion behavior, screen-reader operation or 200% zoom.
- Sampled contrast ratios were 5.8:1–11.9:1 across six elements. This is not a comprehensive contrast or WCAG audit.

## Verification ledger

| Check | Observed result | Limit |
| --- | --- | --- |
| Portfolio TypeScript | Passed on Node 24.22.1. | Not functional or editorial acceptance. |
| Non-browser tests | 48 passed, zero failed/skipped. | Browser suites deliberately excluded to avoid a duplicate browser run. Includes evidence, filtering, source/copy and export checks. |
| Shared-claim check | Passed across 120 copy files and 67 registered facts. | Recorded freshness/reference/evidence rules; not a new external-source audit. Refreshed the private generated résumé-evidence report. |
| Portfolio-scoped source ESLint | Passed. | Focused security/source lint, not full accessibility, dependency or project-wide lint approval. APS's recorded lint failure remains open. |
| Software source links | 15 targets present in their pinned Git objects. | Not anonymous GitHub access, latest-source coverage or original runtime verification. |
| Controlled browser journey | Returned with confirmed clipboard/anchor defects and the detailed states recorded above. | Same tester/task; no new full LLC pass. No non-GET request was attempted; interceptor was in place. Full keyboard, screen reader, zoom and live external destinations remain untested. |
| Visual evidence | Two initial captures and 12 locally retained browser screenshots, including settled hero/failure states. | Initial full-page Reveal gaps were rejected as evidence of permanently missing content. Captures show the portfolio, not original products. |
| Original-product screens | Not verified by this review. | Portfolio/LLC captures are not official income/JAWN/QC application screens. |
| Owner approval/remediation | No new application changes; decisions pending. | Portfolio review is not acceptance of prior implementation. |

## Proposed decision sequence

1. Agree the cross-site purpose/voice distinction in [cross-site-stress-test.md](cross-site-stress-test.md), using the existing voice and shared-fact infrastructure.
2. Correct confirmed copy/recovery/assurance issues without pretending that fixes complete the real-demo requirement.
3. Propose exact-source working journeys using the retained and targeted current evidence, verify original UI, obtain adaptation approval, then implement coherent real behavior—not new conceptual widgets.
4. Recheck affected pages and downloads, reread both sites in context and complete the remaining task gates. Do not publish or mark task 99 complete on the strength of this report.
