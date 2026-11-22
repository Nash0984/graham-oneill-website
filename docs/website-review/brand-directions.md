# Portfolio and APS: proposed brand directions

**Status:** Proposed comparisons; not approved for adoption or applied to either live website.  
**Prepared:** November 14, 2026, America/New_York.  
**Preservation:** Canvas and Google Drive only, as requested. No new Miro board.

**Copy review v2:** November 21, 2026, 5:56 a.m. EST. The four editable previews and their voice examples were revised in place. Public Leadership leads with leadership and partner results; Systems Builder starts with a rule and shows the work in code. Civic Delivery starts with a service handoff; Verifiable Systems starts with a requirement the client can test. The [copy review](./website-copy-review-2026-11-21.md) records the changes and evidence. These are still proposals.

The v2 offline comparison and individual boards were exported separately under `generated-artifacts/branding/copy-review-v2-2026-11-21/`. The November 14–15 offline and Drive snapshots remain as captured. No Drive write or palette change was made for this revision.

## Bottom line

The two identities should share clear, practical, evidence-based judgment without becoming the same website. Direction 1 foregrounds personal leadership and client delivery. Direction 2 foregrounds systems understanding and reviewable work. Both retain public-program expertise and hands-on software work; neither permits unsupported claims or substitutes interface concepts for working software demonstrations.

| Reference | Site | Theme and emphasis | Principal trade-off |
| --- | --- | --- | --- |
| **BRAND-PORT-1** | Personal portfolio | **Public Leadership:** warm, approachable, personal; contribution and judgment lead. | Software evidence must remain substantial, not a small appendix to a biography. |
| **BRAND-APS-1** | Applied Policy Systems | **Civic Delivery:** an accountable collaborator; the client's problem, deliverable and next step lead. | Service language must remain specific enough to distinguish real work from generic consulting. |
| **BRAND-PORT-2** | Personal portfolio | **Systems Builder:** a precise account of how public-program understanding becomes inspectable work. | Executive leadership and public purpose must remain visible alongside technical detail. |
| **BRAND-APS-2** | Applied Policy Systems | **Verifiable Systems:** review boundaries, understandable deliverables and traceable decisions lead. | Public/client experience must not be reduced to an engineering ledger or developer console. |

## Canvas design index

Names follow **status · site · reference · theme**. The reference identifies
the same design in review notes and saved exports. **Workspace preview** means
the running application in this workspace, not the public deployment.
**Proposed** means not adopted; **Historical reference** means retained for
comparison, not current. These labels describe design status, not whether an
embedded preview happens to load.

| Status | Site | Reference | Theme | Workspace URL |
| --- | --- | --- | --- | --- |
| Workspace preview | Applied Policy Systems LLC — Business Website | `LIVE-APS` | Teal & Gold Civic Systems | `/` |
| Workspace preview | Graham O’Neill Portfolio — Interactive Preview | `LIVE-PORT` | Warm-Neutral Editorial Portfolio | `/personal-portfolio/` |
| Proposed | Applied Policy Systems | `BRAND-APS-1` | Civic Delivery | `/__mockup/preview/brand-directions/leadership/ApsCivicDelivery` |
| Proposed | Applied Policy Systems | `BRAND-APS-2` | Verifiable Systems | `/__mockup/preview/brand-directions/systems/ApsVerifiableSystems` |
| Proposed | Graham O’Neill Portfolio | `BRAND-PORT-1` | Public Leadership | `/__mockup/preview/brand-directions/leadership/PortfolioLeadership` |
| Proposed | Graham O’Neill Portfolio | `BRAND-PORT-2` | Systems Builder | `/__mockup/preview/brand-directions/systems/PortfolioSystemsBuilder` |
| Historical reference | Applied Policy Systems | `APS-01` | Teal & Gold Services Home | `/__mockup/preview/site-review/CurrentApsHome` |
| Historical reference | Graham O’Neill Portfolio | `PORT-01` | Warm Editorial Portrait Home | `/__mockup/preview/site-review/CurrentPortfolioHome` |
| Historical reference | Graham O’Neill Portfolio | `PORT-02` | Filterable Case-Study Cards | `/__mockup/preview/site-review/CurrentPortfolioWork` |

## What the comparisons contain

Each board includes a proposed identity rationale, light and dark palette specimens, a neutral scale, typography specimens, the real supplied assets, example professional documents, proposed voice examples, practical usage guidance and selected calculated contrast checks. Native disclosures and JSON/CSS download links work without an application backend.

The professional-document and control specimens are explicitly illustrative branding applications. They do not establish that a software product has a particular screen, integration or functionality, and they do not claim an actual client engagement.

The approved personal headline remains unchanged:

> I make complex public programs easier to use—and easier to run.

APS retains the exact existing custom cube mark and adjacent readable company name. No alternative logo was invented. Existing local font files are reused, with their notices included in the preserved exports.

## Shared rules and distinct purposes

- **Personal:** first person; distinguish Graham's own contribution, the team's work, evidence and limitations. Support hiring, collaboration, writing and résumé exploration without forcing every reader into an LLC sales funnel.
- **APS:** company voice; explain relevant services, outputs, review boundaries and an appropriate engagement next step. Do not turn the firm into a duplicate résumé or attribute earlier career work automatically to LLC engagements.
- **Software:** retain consistent product facts, authorship, readiness and limits across both sites. Audience-based changes in presentation are appropriate; contradictory capabilities are not.
- **Public/client experience:** future software demonstrations must show the verified entry point, relevant inputs, role handoffs, understandable outcome, help and correction/recovery. Explain a genuinely internal tool's participant-impact boundary rather than inventing a public portal.
- **Evidence:** no invented results, screenshots, controls, testimonials, certifications or research participants. Any recommended experience not understood well enough for an implementation decision must be surfaced before adoption.

## Accessibility and USWDS boundary

The boards are proposed brand explorations, not adopted USWDS implementations or accessibility conformance reports. Palette pairings are checked numerically against their stated thresholds; that does not establish full WCAG conformance. Both directions retain the USWDS-aligned design requirement. Before adopting either proposal, map the chosen roles to the actual USWDS implementation and verify the resulting components and complete visitor journeys in context.

Keep body copy readable, use semantic reading order and visible keyboard focus, do not communicate status through color alone, support reduced motion, and preserve understandable help and error states. Neither identity may imply official government affiliation or independent certification.

## Source and output locations

- Shared voice: `docs/website-voice.md`.
- [Recursive scan of retained design and software evidence](generated-evidence-scan-2026-11-21.md): dated findings, proposal implications, and what was not verified.
- Direction 1 components, tokens and guidance: `artifacts/mockup-sandbox/src/components/mockups/brand-directions/leadership/`.
- Direction 2 components, tokens and guidance: `artifacts/mockup-sandbox/src/components/mockups/brand-directions/systems/`.
- Generated offline guide, captures, token downloads, source-preservation record, notices and verification: `generated-artifacts/branding/`. This directory is excluded from Git history and deployment output.
- Drive preservation folder: https://drive.google.com/drive/folders/17EexRh4wPk9XAUyMOxxI0HOqS-A6WcrX.

The source folders are the editable implementation; canvas frames render those components. Drive and offline exports are dated snapshots, not continuous synchronization. The archive includes a source-content record with SHA-256 hashes so the preserved state can be identified independently of the running previews.

## Verification and adoption

The sandbox typecheck and production build passed under the project's Node 26 launcher. All four rendered boards were checked at 390, 768 and 1120 pixels for horizontal overflow, broken images and unnamed links. The recorded palette pairings passed their stated contrast thresholds. Browser page-error checks found none. Exported JSON downloads were parsed before preservation.

The offline export is separately checked without network access. Detailed results are retained in `verification.json`; do not treat these checks as screen-reader testing, a full WCAG audit, validation of product behavior or approval of public website copy.

Any selection or combination remains an owner decision. No live-site redesign, publishing, GitHub push, application dependency change, backend change or Miro write is part of this delivery.

## Proposals after reconciling the wider design archive

**November 21, 2026, 5:14 p.m. EST — Recommendations delivered; no direction selected or implemented.** The four boards above are website identity studies, not the full design archive. The proposals below compare different ways a visitor could enter the work, not just different palettes.

| Proposal | Graham O’Neill portfolio | Applied Policy Systems | What it trades off |
| --- | --- | --- | --- |
| **1. Public leadership and client delivery — recommended** | Keep the warm editorial identity and approved headline. Make Work the connection between program leadership and software: show one consequential problem, Graham’s contribution, what changed for people, and inspectable evidence. Use the older editorial timeline’s running chronology for context on Resume, not as a second hero or a substitute for documented results. | Keep the APS mark and USWDS-based shell. Lead with concrete tax filing and public-benefit delivery work. On Services, describe a client’s problem, the proposed deliverable, how the client would review it and what happens next. Use Verifiable Systems’ scope and evidence format inside each example rather than making the homepage a technical ledger. | Strongest general entry for hiring, collaboration and prospective clients. Engineering proof must sit next to relevant cases, not be relegated to a separate appendix. |
| **2. Follow one case** | On Work, lead with a real Joint Access Welfare Net (JAWN) case journey and follow it from the applicant’s task through staff action and back to what the applicant can see or correct. Put engineering evidence and Graham’s contribution along the route. Keep a direct way to find experience, writing and contact. | Let Demos start with a program team’s practical question, then show the same verified journey through the original application. Return visitors to a description of what APS could examine with their team. | Gives technical reviewers the clearest demonstration. One scenario must not be read as the whole portfolio or a product for sale. Depends on a safe, verified runnable journey. |
| **3. Browse by problem** | Let readers find work by problem—help people apply, connect tax filing and benefits, or explain a decision—rather than by repository or framework. Use the existing filterable case studies, but distinguish published program results from software evidence and personal contribution. | Organize Services and supporting evidence around client needs such as a stalled handoff or a decision a team cannot reproduce. Direct people to an appropriate example and a scoped inquiry. | Helps returning visitors and people with a specific need. Risks making both sites feel like interchangeable catalogs. Use this as secondary navigation, not the default opening. |

**Page implications.** On the portfolio, keep Writing focused on attributed writing, service and media; put source notes near claims; use **Resume** consistently in navigation, metadata and downloads; keep Contact personal. On APS, place founder history on About; give Contact a clear non-sensitive inquiry and recovery path; align Privacy and Terms with the actual demo behavior before changing commitments. The sites can share product facts and one original demo implementation without sharing the same opening copy or call to action.

### Prior agent work and how it informs these proposals

| Internal evidence | Reuse decision |
| --- | --- |
| Four editable website boards, three historical website mockups, two managed Canvas references, and the November 14–15 offline package. The 25 files named in the package manifest were present and matched their saved hashes. November 21 edits are in source; the separate November 21 export named above was not found in this checkout. | Reuse warm portrait/editorial typography, filterable evidence and the APS mark. Keep reference tiles, proposal versions and shipped sites distinct; do not count exports or tiles as additional directions. |
| Retained `jawnarch` Portal landing-variant registry (A–O): the 11 profiles in the `JAWNmono1` branding specification plus conversational AI, life events, urgency and dual applicant/helper modes. The product brand records also contain Civic Infrastructure, Neighbor and Operator specimens, and Advocate, Trusted Neighbor, Precision Tool and Spring proposals. | Reuse dignity-first plain language, one obvious task and role clarity. Borrow problem-oriented navigation selectively. Do not carry over official-looking authority treatments, dashboard density, an AI-first entry or product-specific logos to either website. |
| Retained `JAWNmono1` Graham Timeline, Editorial and Annual Report concepts, `creative-surface-inventory.md`, and `civic-tech-design-audit-2026.md`. | Use the Editorial chronology and evidence beside the claim. Keep denser report and dashboard treatments available as source references, not a homepage layout. The older external comparisons are research context, not a fresh market survey or proof of usability. |
| Retained QC design-source harvest and [original application screen evidence](original-app-screen-evidence.md): ten QC screen styles, QC workflow and layout comparisons, an eight-theme JAWN design system, VITA Helper screens, Policy Chat and Living Policy Manual concepts. | Use task-first review and source/date/status disclosure within the appropriate work or demo. Keep staff density inside staff views and label roles with words, not color alone. Use the original application screens and verified code for a working demo; a concept or style specimen can only be shown as such. |

The original [journey map](consolidated-journey-map.md) still governs the evidence gates: use safe synthetic scenarios, verify the original interface and logic, show the handoff and recovery, and do not claim live eligibility, IRS filing or product readiness. Start with the strongest verified applicant evidence-to-decision path, then assess tax preparation/correction/review and QC on their own terms. This internal reconciliation did not independently inspect every underlying external frame listed in the prior agents’ records or reproduce a missing export. Closing the proposal work does not close those separate preservation or implementation items.
