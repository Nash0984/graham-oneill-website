---
name: Policy-to-software opportunities
description: Product, service, messaging and collaboration ideas informed by policy-rules and software research.
---

Reuse the project's existing research before starting a new investigation. The user permits new research for topics or questions not already covered.

**Why:** The user explicitly allowed new-topic research while asking that existing work not be unnecessarily repeated.

**How to apply:** Start from the capability/evidence reports and retained research; identify the uncovered question, then do targeted new research rather than repeat the inventory.

Treat policy-to-software research as a source of product strategy, not only a library-selection exercise. The user's work connects people, public programs, policy rules and the systems that administer them. Potential LLC services to validate include rules-as-code and policy translation; benefit and tax program workflow design; cross-program navigation and coordination; policy-change impact analysis; source-traceable, explainable decision support; and accessibility, testing and modernization of public-service software. These are opportunities to explore, not claims that every service is already offered or every system is production-ready.

For the LLC, tax filing and credits, SNAP, Medicaid and LIHEAP should remain examples within a larger story about making public-service systems easier to use and run. Emphasize how policy, people and operations connect. Avoid implying that prototypes provide authoritative eligibility decisions: communicate the jurisdiction, policy effective date, evidence source, model limits and human decision-maker where relevant.

For the personal portfolio, show real, standalone applications and make the coding work explicit: the user's verified role, implemented behavior, interfaces and integrations, tests, accessibility choices and technical tradeoffs. Public-program expertise is valuable context, but it does not by itself prove authorship of software used by those programs. Apply the separate [personal showcase constraints](portfolio-showcase.md).

For AI features in policy-facing products, keep eligibility and tax calculations deterministic, testable and tied to dated sources. Use language models for bounded support such as explaining a verified result or helping navigate sourced material; show uncertainty and sources, route exceptional cases to accountable people, minimize sensitive inputs, and keep private information out of routine logs.

The user approved the current service themes: connecting policy to program operations, turning policy into build-ready requirements, and prototyping traceable rules and tools. Do not present these as a fixed number of services because the offer may evolve. Preserve the already approved homepage headline when extending this service structure.

**Why:** The user agreed to apply the research to the service page, then clarified that a fixed count of service areas may not remain accurate.

**How to apply:** Use flexible headlines such as “How we help” instead of numeric labels. Make the service themes distinct but connected, keep public-benefit and tax examples inside the wider public-service story, and distinguish prototypes from production systems or authoritative eligibility decisions.

Potential external ecosystems to learn from or approach for technical exchange are not confirmed collaborators, endorsements or existing relationships:

- [PolicyEngine US](https://github.com/PolicyEngine/policyengine-us) models US federal and state tax-and-benefit rules and household calculations. At review on 2026-11-10 it was actively updated, had about 171 stars and 26,000 commits, and used AGPL-3.0. It is a substantial Python model, not a drop-in for the workspace's TypeScript/Cloudflare applications. Treat it as a research or peer-learning lead; do not embed or copy its code without licensing review.
- [PolicyEngine TAXSIM](https://github.com/PolicyEngine/policyengine-taxsim) emulates the TAXSIM interface using PolicyEngine US federal and state calculations. Its repository is MIT-licensed, but that does not change the separate AGPL-3.0 terms of the underlying PolicyEngine US dependency; treat it as an interoperability reference unless the full dependency chain is reviewed.
- [Policy Rules Database](https://github.com/Research-Division/policy-rules-database) provides federal and state benefit and tax rules as an R-oriented database and workflow. At review it had about 13 stars, 346 commits, recent updates, and GPL-3.0 terms. Its published update schedule is useful for judging data freshness; listed future updates are not proof that a rule is already current. Check program, jurisdiction, effective date, cited authority and license before using any content. The repository identifies the Federal Reserve Bank of Atlanta Research Division as its home; this is a possible knowledge-sharing contact, not a relationship already established.
- [OpenFisca Core](https://github.com/openfisca/openfisca-core) is an active Python tax-and-benefit microsimulation framework under AGPL-3.0; country-specific law and data live in separate systems. It is a rules-as-code and model-architecture reference, not a ready-made US policy dataset or a TypeScript dependency.
- [Open Policy Agent](https://github.com/open-policy-agent/opa) is a mature, active, general policy engine under Apache-2.0. It may be worth evaluating if policy decisions become shared across services and need centralized governance and tests. It requires adopting Rego and an OPA runtime and supplies no tax or benefit law content.
- [json-rules-engine](https://github.com/CacheControl/json-rules-engine) is an isomorphic JSON rules evaluator under ISC, with about 3,100 stars and a last repository update in February 2026 at review. It does not supply source-backed legal policy, effective dates or jurisdiction data. Consider it only for an evidenced product need; this external reference does not establish how the user's current software stores or evaluates configuration.
- [jsonspecs/rules](https://github.com/jsonspecs/rules) is a newer MIT-licensed deterministic JSON validation runtime whose project emphasizes source hashes and ordered issues. Its small project history and specification-version coupling make it an emerging reference, not a production recommendation; the useful idea to retain is explicit provenance for rule inputs and outputs.
- [axe-core](https://github.com/dequelabs/axe-core) and [@axe-core/playwright](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright) provide an active accessibility testing ecosystem. At review, axe-core was under MPL-2.0 and the Playwright package was version 4.14.0 under MPL-2.0. Consider the Playwright integration for browser-level automated checks if a Playwright harness is adopted; automated scans catch only a subset of accessibility problems and do not replace keyboard, screen-reader or user testing.
- [Pa11y CI](https://github.com/pa11y/pa11y-ci) is a maintained URL/sitemap-oriented accessibility test runner, but its LGPL-3.0-only license should be checked before introducing it to a commercial product.
- [Case](https://github.com/erlandv/case) is an MIT-licensed Astro case-study portfolio theme. It illustrates a structured problem/constraints/decisions/outcomes narrative, but it is not a reason to replace the existing React/Vite portfolio.

**Why:** The user asked that GitHub research inform potential collaborators, service offerings, skills, and language across the projects, rather than remain a one-off dependency search. The repositories surfaced domain-specific models and rule data, generic policy infrastructure, and accessibility tools, each with different fit and license constraints.

**How to apply:** Recheck licenses, maintenance, versions, policy dates and current product code before acting; repository metrics are snapshots, not endorsements. Prefer using external projects as references unless adopting a dependency or data source solves a demonstrated need. Keep proposed service lines distinct from proven experience, and never imply a partnership without confirmation.
