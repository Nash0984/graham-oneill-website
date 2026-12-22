---
name: website-claims-sync
description: >-
  Use this skill when adding, editing, or auditing career facts, dates, titles,
  or outcome figures in lib/website-claims and verifying shared facts against
  Nash0984/apsllccode.
---

# Website Claims Register & Cross-Repo Sync

`lib/website-claims` is the single source of truth for career dates, titles, and outcome figures displayed on `grahamoneill.com`.

## Authoring & Referencing Claims

1. Define or update the claim in `lib/website-claims`.
2. Reference it in site copy via:
   - `{{claim:stable.id}}` in JSON content files (such as resume JSON)
   - `claimText("stable.id")` in TypeScript / TSX components and data modules
3. Production builds call `publicClaimsOnly()`, which strips review status, review dates, and owner notes from the shipped bundle. Never bypass `publicClaimsOnly()` in client code.

## Validation Commands

Run from the repository root:

```bash
pnpm --filter @workspace/personal-portfolio run claims:check
```

When citations or external source URLs changed (requires network access):

```bash
pnpm run claims:check-links
```

## Cross-Repo Sync (`Nash0984/apsllccode`)

The Applied Policy Systems site (`Nash0984/apsllccode`) maintains its own copy of shared factual claims. Whenever a shared claim changes here:

1. Check whether the claim ID or fact appears in `Nash0984/apsllccode` (locally if mounted, or via `gh api` / `gh search code`).
2. Update both repositories so display text stays identical, or flag the pending sync explicitly to the owner if `Nash0984/apsllccode` is not writable in the current session.
3. Never link to the owner's Google Drive from any claim source or citation (`scripts/no-google-drive-links.test.mjs` enforces this).
