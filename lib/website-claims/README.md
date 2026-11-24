# Shared website claims

This package is the source of truth for selected career dates, credentials, and program-outcome facts reused by the personal portfolio and Applied Policy Systems site. It is separate from any software/project register.

## How copy stays aligned

- Put each reusable fact in `src/index.ts` with a stable ID, display value, evidence status, source, and `reviewedAt` date.
- Use `{{claim:stable.id}}` in JSON content or `claimText("stable.id")` in TypeScript/TSX. Both sites render the current registered value while keeping their own authored wording.
- Update the claim record once when a fact changes. The resume page, generated PDF/Word content, case studies, portfolio statistics, and APS proof/career copy then read the same value.
- The `claims:check` command checks the register, the resume evidence map, unresolved claim references, and repeated high-signal values left hard-coded in tracked copy files.

`reviewedAt` records the date the register entry was last reviewed in this workspace. It does not mean an external source is continuously monitored. `source_verified` means the cited source was checked; `user_reported` means the fact comes from the owner; `needs_confirmation` means it must not be treated as verified. Claims requiring confirmation include a question and appear in the evidence-check output.

Changing a claim's evidence status or review date is a deliberate edit to the register. No personal contact details or sensitive government identifiers are stored here.

## What the public site receives

The site's production build uses `publicClaimsOnly()` from `vite-public-claims.ts`.
Page code that imports this package receives only each claim's display text, formats,
number and public source links. Review status, review dates, review questions and
owner notes stay in this repository and are not in the published site's files. Tests,
scripts and the `claims:check` gate still read the full register.

## Outcome evidence freshness

Source-verified outcome claims (`results.*` with status `source_verified`) must be
manually reviewed at least every **365 days**. The UTC calendar date of the check
is compared with `reviewedAt`: day 365 still passes; day 366 is overdue.
Invalid calendar dates and future review dates fail as well. This is a fixed
365-day window, not a calendar-year anniversary.

Both sites' build-time `claims:check` gate fails with each overdue claim's stable
ID, review date, and required action. This applies even to historical outcomes:
review confirms the cited evidence and the wording/scope still support the claim,
not that the outcome happened recently. The source's publication date is not the
review date. Owner-reported claims, placeholders, pending confirmations, and
non-outcome claims are outside this freshness policy.

The check uses recorded dates only; it does not fetch sources, monitor them
continuously, or automatically change statuses or review dates. After an actual
manual review, deliberately update `reviewedAt`; if the evidence no longer
supports the claim, revise the claim or mark it `needs_confirmation` instead.
Checks run only when invoked (including builds); they do not update an already
published site or send scheduled reminders.

## Explicit citation link-health check

Run `pnpm run claims:check-links` from the workspace root to check every distinct
`public_source` URL in this register, with affected claim IDs and check times.
Owner-reported sources are excluded. This separate command is **not** run by
builds, freshness checks, or scheduled monitoring. Importing its module does not
make network requests.

Results are grouped independently of evidence freshness:

- **Reachable:** HTTP 2xx, including followed redirects. This checks availability
  only; it does **not** verify the source content or that it supports a claim.
- **Unreachable:** HTTP 404/410 or an invalid/missing HTTPS citation URL. Inspect
  the source manually before replacing it or changing evidence.
- **Inconclusive:** rate limits, server failures, denied access, network/DNS/TLS
  failures, timeouts, or unresolved/unsafe/excessive redirects. Retry later or
  inspect manually; these are not classified as broken evidence.

Each unique URL has a 5-second total timeout across redirects and any fallback,
with at most five redirects. Requests run sequentially, use HEAD first, and fall
back to a range-limited GET only for HTTP 405/501. Response bodies are cancelled,
not downloaded or interpreted. Only credential-free HTTPS URLs and redirects are
followed. No automatic retries or edits to the register are made.

Exit codes: `0` means all checked links were reachable; `1` means at least one
unreachable citation; `2` means inconclusive results without unreachable links
(or a command error). The report always keeps inconclusive results separate.
Neither a successful request nor a failed request changes evidence `status`,
`reviewedAt`, or the freshness policy. Only a deliberate manual evidence review
can justify those changes.
