# Shared website claims

This package is the source of truth for selected career dates, credentials, and program-outcome facts reused by the personal portfolio and Applied Policy Systems site. It is separate from any software/project register.

## How copy stays aligned

- Put each reusable fact in `src/index.ts` with a stable ID, display value, evidence status, source, and `reviewedAt` date.
- Use `{{claim:stable.id}}` in JSON content or `claimText("stable.id")` in TypeScript/TSX. Both sites render the current registered value while keeping their own authored wording.
- Update the claim record once when a fact changes. The resume page, generated PDF/Word content, case studies, portfolio statistics, and APS proof/career copy then read the same value.
- The `claims:check` command checks the register, the resume evidence map, unresolved claim references, and repeated high-signal values left hard-coded in tracked copy files.

`reviewedAt` records the date the register entry was last reviewed in this workspace. It does not mean an external source is continuously monitored. `source_verified` means the cited source was checked; `user_reported` means the fact comes from the owner; `needs_confirmation` means it must not be treated as verified. Claims requiring confirmation include a question and appear in the evidence-check output.

Changing a claim's evidence status or review date is a deliberate edit to the register. No personal contact details or sensitive government identifiers are stored here.
