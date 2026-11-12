# Software portfolio recommendations from repository source

## Scope

Read-only source review of the known `Nash0984/qc_platform`, `Nash0984/jawnarch`,
and `Nash0984/JAWNmono1` repositories through the existing authenticated Git
connection. This was not an account-wide repository inventory or a complete
audit of every file. The current applications in `qc_platform` and `jawnarch`
provided the substantive evidence below; the monolith supplied related
implementation and test leads, not an additional unrelated portfolio project.

The portfolio and APS website are excluded. Public copy should not name the
development hosting platform.

## Recommended selection

### 1. SNAP Quality-Control Platform

**Source:** https://github.com/Nash0984/qc_platform

**Suggested description:** A configurable application for managing SNAP
quality-control reviews, from case assignment through supervisory review and
release.

**What it demonstrates:** Workflow modeling, configurable agency requirements,
database-backed controls, role separation, and full-stack operational software.

**Source evidence:** `server/domain/stages.ts` implements and validates the
ordered workflow stages. `test/workflow.test.ts` exercises a complete review
with reviewer, supervisor and director roles, separation of duties and
step-up authentication. The portal has review, reporting, rules, staff,
training and quality-assurance pages.

**Claim boundary:** The README explicitly identifies this as a working
prototype using synthetic data and unverified rule placeholders. Do not call
it a deployed state system or claim validated benefit calculations.
The workflow tests were inspected, not executed in this workspace.

### 2. VITA Tax Preparation and Site Operations

**Source:** https://github.com/Nash0984/jawnarch/tree/main/artifacts/jawn-vita-efile-diy

**Suggested description:** A tax-service application connecting taxpayer
intake, document handling, preparation and quality review with VITA site
administration.

**What it demonstrates:** Multi-role application design, operational
administration, consent workflows, access control and tax-domain modeling.

**Source evidence:** `source/App.tsx` wires taxpayer intake, documents,
calculator, quality review, site administration, e-file and post-filing pages.
`server/compliance/operations.routes.ts` implements site, volunteer,
certification, assignment and hours operations.
`tests/integration/siteAdmin.postgres.test.ts` contains database-backed
administration and consent tests.

**Claim boundary:** E-file transmission code requires a configured HTTPS
transport and explicitly refuses simulated success. Its presence is not
evidence of an authorized live IRS connection, accepted returns, complete
Direct File equivalence or validated tax accuracy. Database and filing suites
were not executed during this review.

### 3. JAWN Benefits and Casework Platform

**Source:** https://github.com/Nash0984/jawnarch

**Suggested description:** A benefits and casework platform with
source-traceable screening and cross-enrollment tools.

**What it demonstrates:** Turning policy into software, separating authoritative
rules from calculations, handling uncertainty, and connecting an API to
worker-facing tools.

**Source evidence:** The `jawn-iee` application and benefits portal are separate
API and browser surfaces of this product. The cross-enrollment calculator
implements benefit opportunities and benefit-cliff series with authority
provenance; missing authority produces an unknown result, not invented values.

**Verification:** Executed the current calculator's five isolated tests with
Node's TypeScript support and a resolution hook for extensionless local
imports. All five passed: governed opportunities, unavailable authority,
missing monetary estimates, configurable cliff ranges and invalid ranges.
This does not validate the complete platform or current legal rule values.

#### Engineering deep dive: predictive analytics

Keep this within the JAWN product rather than presenting it as an unrelated app.
The current predictive profile service combines disenrollment and reapplication
risk with caseload forecasting. Underlying churn code distinguishes
database-trained weights from hardcoded research priors. Missing model branches
are reported as unavailable/unknown rather than low risk.

**Claim boundary:** This supports a description of predictive modeling and
decision-support engineering, not measured model accuracy, fairness outcomes,
production validation or automated eligibility decisions. Prediction tests
were inspected but not executed.

## Recommended presentation

Lead with the two distinct operational applications, then show the broader
JAWN platform with cross-enrollment and predictive-analytics deep dives.
Do not count archival versions as separate products. Describe the problem,
the user's confirmed authorship, selected implementation evidence and the
honest project status on each card. Do not link visitors to private source
repositories as though they are public demonstrations.
