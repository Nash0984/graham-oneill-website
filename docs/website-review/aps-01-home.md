# APS-01 — Home

## Purpose and visitor journey

Prospective agency, vendor and service-partner visitors should understand the firm's offer, see appropriately attributed evidence and reach Services or Contact without reading a research report. This is an expert walkthrough, not participant research.

Route: `/` in the APS artifact. Actual primary navigation order is Services, Demos, About, Contact. The planned review order remains Home, Services, About, Demos, Contact, Privacy, Terms, recovery: About is deliberately assessed before Demos so positioning precedes detailed software claims; visitor navigation itself is unchanged.

## Sources and baseline

- Full source reading: `artifacts/applied-policy-systems/src/pages/Home.tsx`, shared `Layout.tsx`, `BrandMark.tsx`, `Seo.tsx`, service and proof content.
- Existing approved direction: [voice guide](../website-voice.md), particularly company voice, no founder biography in the homepage top sections, varied page-specific wording, evidence attribution and broad public-service positioning.
- Factual register: `lib/website-claims/src/index.ts`. Existing figures remain at their recorded evidence status; this review has not independently revalidated every public source or owner contribution.
- Retained software context: corpus assessment, scope/status and product index; preserved atlas findings were consulted at their existing qualification. No exhaustive corpus content-review claim is made.
- Official USWDS [header guidance](https://designsystem.digital.gov/components/header/) retrieved 14 November 2026: basic headers suit a shallow site, labels should be clear, priority should guide navigation, skip navigation and keyboard checks are necessary, and the project's own implementation must be tested. The fetched page was truncated; only the relevant opening guidance was used.
- Official USWDS [design principles](https://designsystem.digital.gov/design-principles/) retrieved the same day: user needs should drive decisions and real participant research must be distinguished from an expert walkthrough.
- Local captures: `generated-artifacts/website-review/aps-01-desktop-before.jpg` (1440px, complete page) and `aps-01-phone-before.jpg` (390 × 844px, initial viewport only).

## Top-to-bottom checklist

| Reference | Component / content | Observation and disposition | Verification / decision |
| --- | --- | --- | --- |
| APS-01/S01 | Header, custom mark, wordmark, primary links | Desktop identity and four short labels are legible; retain custom mark and basic header. Source includes skip link and route focus handling. | Mobile capture does not show the header; distinguish actual visibility/scroll behavior before diagnosing. Menu, focus restoration, Escape, overlay and asset behavior still need targeted checks. No keyboard pass claimed. |
| APS-01/S02 | Metadata, audience line, headline and hero copy | Headline focuses on inspecting rules, while the service offer covers operations and software. Hero includes founder name/years contrary to confirmed placement rules and spends substantial space on limitations. Propose coherent rewrite below. | Positioning/wording decision required. Preserve truthful limits without implying that real software work is only small illustrative widgets. |
| APS-01/S03 | Hero Contact and Services actions | Two actual router links with clear action labels; preserve both and their routes. | Static route wiring inspected; destination interactions not exercised. |
| APS-01/S04 | Three service summaries and icons | Each currently rendered service is accounted for: program operations, source-linked requirements and traceable prototypes. No fixed “three services” promise. Retain the scope and all three entries. | Service-level wording needs reconciliation at APS-02, including the narrow prototype description. Do not silently expand services or claims. |
| APS-01/S05 | Track-record heading and introduction | Existing founder name/experience appears again in the introduction. Distinguish historical program evidence from APS engagement outcomes without repeating biography. | Proposed title/intro below; preserve attribution and all underlying source qualifications. |
| APS-01/S05/C01 | 2,700+ Maryland SNAP enrollments | Existing card distinguishes 2025 program, campaign reach and geography; figure and link come from the shared register. | Retain; attribution of personal contribution is not independently reverified by this review. |
| APS-01/S05/C02 | 15 benefit navigators | Existing card labels $400,000 as owner-reported and separates initial cohort/jurisdictions from later source publication. | Retain existing numerical claims and source limits. |
| APS-01/S05/C03 | $36M Philadelphia federal refunds | Existing period/site/return context is present. | Retain headline result. Do not equate all federal refunds with the EITC-only amounts below. |
| APS-01/S05/C04 | Campaign for Working Families EITC amount | Part of the same Philadelphia program context as C03, presented as an equally prominent standalone card. | Optional regrouping under C03 would reduce repetition, not remove evidence. Requires approval; no change made. |
| APS-01/S05/C05 | Pathways PA EITC amount | Same contextual/presentation issue as C04; distinct partner amount and site count must remain intact. | Preserve all content and citation if regrouped. |
| APS-01/S06 | Process introduction and three ordered steps | Rule/source mapping → requirements/tests → sample-case comparison is coherent. Retain the process and distinguish program decisions from automated output. | Source semantics inspected; narrow/zoom/reflow behavior remains to check. Desktop layout is stacked, not the side-by-side appearance suggested by utility names; this is not itself a defect. |
| APS-01/S07 | Closing invitation and Contact action | Broad public-service CTA already fits the approved direction and is not limited to tax-time benefits. Retain. | Contact route wiring inspected; form behavior reserved for APS-05. |
| APS-01/S08 | Footer navigation, email, identity/location | Actual Services/Demos/About/Contact/Privacy/Terms links, mailto and LLC identity are present. | Retain; phone/tablet reflow, keyboard behavior and destinations remain to verify. |

## Findings and proposed changes

### F01 — Company positioning and biography placement

Priority: medium; confirmed editorial inconsistency plus expert judgment about task clarity. No evidence of measured conversion loss.

**Proposed headline**

> Make tax and benefit services work better for people.

**Proposed hero copy**

> We connect program rules, day-to-day operations and software so agencies and their partners can improve how services work. Our work spans tax filing, tax credits and public benefits, including SNAP, Medicaid and LIHEAP.
>
> We map workflows, write requirements tied to their sources and develop tools teams can inspect and test. Our public demonstrations use fictional cases and state their limits; they are not production services or official determinations.

Keep the audience line and existing Contact/Services actions. Remove founder name/years from the hero only; preserve biography and its supporting facts in About. This proposes a service description, not independently verified APS client outcomes or a new live product.

**Proposed metadata description**

> We connect tax and benefit policy, program operations and software through source-linked requirements, workflow mapping and testable tools.

Apply consistently to the route and its initial HTML metadata if approved; update tests for the approved behavior rather than preserving obsolete literal copy.

### F02 — Historical program attribution and repetition

Priority: medium for attribution; optional for grouping.

**Proposed heading**

> Public-program experience behind our work

**Proposed introduction**

> These program results are shown with their period, organizational context and sources. They are not results from APS client engagements.

Keep all five current figures, contexts and citations. Recommend three primary result groups, with the Campaign for Working Families and Pathways PA detail visibly associated with the Philadelphia result rather than promoted as unrelated achievements. This is a presentation proposal, not deletion or numerical revision.

### F03 — Verification still open

Do not call this page responsive, accessible, performant or complete based on these captures. Mobile header visibility needs a targeted check; full phone/tablet content, keyboard/focus/menu behavior, long currency values at narrow widths, link destinations, contrast and final performance remain unverified.

## State and next action

Inspection: full page source and desktop baseline reviewed; limited phone visual review. Remediation: proposed, not implemented. Verification: incomplete. Owner acceptance: awaiting consequential copy/grouping decision.

Next: obtain agreement on F01/F02, then implement authorized corrections and carry out focused checks before page acceptance. No website code, tests, dependencies or runtime configuration have changed at this checkpoint.
