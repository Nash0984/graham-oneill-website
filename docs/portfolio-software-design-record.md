# Portfolio software design record

## Status qualification — 14 November 2026 review

This is a preserved implementation/design checkpoint, not proof that the original exhaustive software assessment or the current two-site review is complete. The older “completed capability atlas” description below overstates that assessment's recorded status; use the corpus's [authoritative limitations](https://github.com/Nash0984/apsllccode/blob/main/docs/software-evidence-corpus/00-start-here/scope-and-status.md). Historical test counts and source identities below describe that checkpoint, not a newly executed or independently approved review.

The website review (its records were removed on 2026-12-20 and stay in Git history) challenged this implementation rather than presuming it was correct. In particular, the locally scripted illustrations are openly disclosed but do **not** satisfy the owner's requirement for working demonstrations from real applications. Four explorer cards do not settle product boundaries or exhaust the authored work. Current inspection found 15 displayed source links; the older count of 14 below is historical. Source links resolving to retained Git objects do not establish anonymous access, UI fidelity or execution.

The existing voice guide, shared claims package, résumé data/evidence map, generators and tests remain the baseline infrastructure. This qualification preserves earlier work without treating its conclusions as current acceptance.

## Bottom line

The personal portfolio should show software as part of the same practice as policy and public-program leadership: understanding the rules, modelling the work and building tools people can use. Custom project cards and interactive examples must explain real engineering decisions, rather than serve as unrelated company-demo links.

This document is the repository copy of the design record. The chat records the decisions and delivery summary; Miro records the visual rationale; Drive retains a supporting document snapshot. These are manually aligned snapshots, not a continuous synchronization service. Final checks and external-copy status are recorded below.

**New proposed branding comparisons:** Directions 1 and 2 for both sites (removed on 2026-12-20 with the website review records; in Git history) are separately labeled **BRAND-PORT-1/2** and **BRAND-APS-1/2**. They are not applied to the live sites. This comparison delivery is preserved in Drive and canvas only, following the owner's current instruction; no new Miro board or update is included.

## User requirements

- Integrate software information into the existing personal portfolio, including home and work, with substantive rewrites rather than plug-and-play additions.
- Include custom cards and interactive demos.
- Preserve the public-program case studies and the approved personal positioning.
- Review the entire portfolio for consistent voice after the software work.
- Use actual software projects, not the portfolio itself or APS versions; do not name the hosting platform in public copy.
- Keep the design record here, in Miro and in supporting durable documents aligned.

## Audience and design test

A program leader, prospective collaborator or hiring executive needs to understand both the public purpose and the engineering. Every interaction should answer at least one useful question: what did I build, how does it work, what decision did I make, or what remains outside its scope?

The known problem calls for implementation, not another speculative design workshop. Existing research supplies the evidence. No invented interviews, personas or user-testing claims are used.

## Evidence

The completed [capability atlas](https://github.com/Nash0984/apsllccode/blob/main/docs/software-capability-review/atlas.md) and [pinned source list](https://github.com/Nash0984/apsllccode/blob/main/docs/software-capability-review/sources.md) are the factual foundation. Earlier implementation details remain in that review rather than being discarded.

- JAWN's IEE, Portal and Mobile form one integrated product.
- VITA preparation and site operations demonstrate workflow, consent, content-bound approval and role separation, without a verified live IRS filing integration.
- QC review demonstrates readable learned rules, comparison worklists and human findings; it is not evidence of predictive accuracy.
- The SNAP calculator demonstrates dated rules, explained steps and calculation tests; repository fixtures do not independently validate all legal rules.

Portfolio-local interactions are explicitly illustrative. They must not be presented as execution of the original systems, official eligibility calculations, real learned predictions, or live filings. No sensitive household data is collected.

## Standards-informed review

The references are third-party standards and guidance, not third-party approval of this implementation.

1. [W3C WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/): meaningful structure and names, keyboard access, visible focus, reflow, status announcements and sufficient contrast. Respect reduced motion.
2. [Nielsen Norman Group's usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): visible state, understandable language, user control and reset, consistency, recognition rather than recall, and error prevention.
3. The existing [website voice guide](website-voice.md): personal first person, plain explanations, concrete contributions and explicit evidence limits. APS company voice remains separate.

No independent accessibility certification, external design approval or real-user usability study is claimed.

## Whole-portfolio editorial decisions

- Home introduces program leadership and hands-on software as one coherent practice.
- Work distinguishes achieved program outcomes from source-backed software examples and illustrative interactions.
- Writing states author/editor/advisory roles; it does not turn committee experience into software integration claims.
- Contact welcomes policy, operational, technical and partnership work rather than narrowing the main invitation to tax-time benefits.
- The résumé's summary is aligned to the personal voice; PDF and Word downloads must be regenerated from the same source.
- Navigation, metadata, fallback pages and footer are included in the pass.

## Implementation

The home and work pages share four bespoke, source-linked project cards and an interactive software explorer. Visitors can trace capabilities across products, inspect architecture steps, compare engineering tradeoffs, try an example or read its limits.

The four local demonstrations cover consent and unknown authority, content-bound VITA approval and independent review, QC unavailable/blinded views, and a stepwise calculation with invented dated parameters. These are teaching interactions, not embedded instances of the original software. The SNAP example explicitly uses invented numbers, not actual policy figures.

Contact, writing, résumé, metadata, fallback text and navigation were reviewed alongside the primary pages. The résumé summary and both downloads were updated together. Existing program results and evidence qualifications were preserved.

## Verification

- TypeScript check and production build passed.
- All 24 existing and updated tests passed, including navigation, keyboard case filtering, search, empty states, contact copying and PDF/Word content.
- A dedicated browser check exercised all four demos, resets, blocked review, unavailable outcomes, invalid inputs and capability controls at 390, 768 and 1440 pixels. Home and work had no horizontal overflow at those widths.
- All 14 project source links resolve to paths present in the pinned repository snapshots. This does not guarantee anonymous access to private repositories.
- The software section was visually inspected in desktop and phone screenshots. Capability highlighting was changed from reduced text opacity to outlines so unrelated projects remain readable.
- The browser reported a 404 for the preview-only developer-banner script. This is recorded separately from application errors; that script is not part of the production build.
- No dependencies, backend endpoints, authentication, AI calls or household-data collection were added. Scenario selections stay in component memory. Search text uses the existing filtering and React text rendering; no HTML evaluation or database sink was added.
- This is a standards-informed engineering review, not a complete WCAG audit or independent third-party approval.

## External-copy status

- **Chat:** decisions and verification summarized in this conversation.
- **Repository:** this document is the durable local design record; the source evidence remains in the linked capability review.
- **Miro:** a design-record composition was submitted to the existing [design board](https://miro.com/app/board/uXjVEO26WAo=/). Its response was blocked by the security scanner, so creation is unconfirmed. The user asked not to spend further effort on that issue; the write was not repeated.
- **Drive:** the document upload result is recorded in the handover below. The uploaded supporting copy and this record are dated snapshots, not automated synchronization.

### Handover

Drive supporting document was successfully created. It contains the implementation, decisions, evidence boundaries, standards and verification sections above. This final upload receipt is kept here and in chat; it does not claim the Miro write was verified.

## Follow-on review: color, density and USWDS alignment

The author explicitly requested that USWDS alignment remain an important design signal. The software section had too many simultaneous filters and decorative treatments. The refinement keeps the cards and all demos while reducing competing visual elements.

- Core semantic colors now use the official USWDS palette: `gray-warm-5/10/20/50/60/80`, `orange-warm-20/30/60/70`, `green-cool-60/70/80`, `gold-60` and `blue-60v`. Decorative purple was consolidated into green. Color roles are documented in the stylesheet.
- Capability tracing is an expandable, keyboard-operable control, with an explicit selected-capability text label rather than color alone.
- The decorative software grid, card bars, offset shadows and lifting effects were removed. Cards, panel content and sections received clearer spacing.
- Essential control outlines were strengthened. Dark panels use light focus rings; light demo surfaces use the blue focus token.
- Reduced-motion settings now remove animation and transition delays as well as shortening duration.
- Ten specified text/background role pairings passed 4.5:1, with measured ratios from **5.32:1 to 13.63:1**. Five specified focus/control pairings passed 3:1. These are selected role checks, not an exhaustive accessibility audit.
- Browser checks passed at 390, 768 and 1440 pixels, exercising the new disclosure, four demos and home/work reflow. Writing, résumé and contact were also checked for one primary heading and no horizontal overflow at each width.
- Desktop software, tablet software and phone-home captures were visually inspected. TypeScript and the production build passed.

References: [USWDS color guidance](https://designsystem.digital.gov/design-tokens/color/overview/), [system color tokens](https://designsystem.digital.gov/design-tokens/color/system-tokens/), [typesetting](https://designsystem.digital.gov/design-tokens/typesetting/overview/) and [maturity model](https://designsystem.digital.gov/maturity-model/).

**Adoption boundary:** this portfolio uses custom React components with USWDS-aligned core colors and guidance. It does not claim complete code-level adoption, Section 508 certification, independent approval or government affiliation. No AI feature, data handling, dependency or backend change was introduced by this refinement.

**Update, 2026-12-12:** the original boundary said the portfolio did not import the USWDS component framework. That no longer holds for the four tool pages (glossary, immigration status, medical exemption form checker, and tax credits and SNAP screening). They compile a chosen set of USWDS 3 component partials from `@uswds/uswds` 3.14.0 (button, form fields, radio and checkbox tiles, alert, step indicator, link) through `src/styles/uswds-tools.scss`. Every rule is nested under `.uswds-tool`, and no global USWDS styles load. Every other page remains custom React with USWDS-aligned colors. The tool pages keep tabs, details, answer marks, the status table, the pay-level toggle buttons and the printed model form's radios and checkboxes custom. The claims the original boundary declined still apply: complete code-level adoption, Section 508 certification, independent approval and government affiliation. `docs/design-system.md` holds the current component list.

**Update, 2026-12-29:** all seven tool pages now opt into `.uswds-tool` (adding the Tax-Refund 12-Month Asset Shield, Hourly Raise and Extra-Shift Benefit Cliff Explorer, and SNAP and Medicaid Denial Cure and Hearing Calculator). The adoption boundary above still applies.

**Update, 2027-01-01:** all eight browser tool pages on `/tools` now opt into `.uswds-tool` (with the 12-month tax-refund asset exclusion folded into Tax Help and Benefits in One Visit, and the 2027 Medicaid Rule Timeline Checker and Inside the Wall: Cross-Enrollment Pathway and Privacy Planner added), while the earlier four-card local software explorer discussed in the November 2026 checkpoint has been retired in favor of the eight browser tools and six system prototypes and walkthroughs on `/tools`. The adoption boundary above still applies.
