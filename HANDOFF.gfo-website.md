# Handoff: GFO Website session (videos on both sites)

Written 2026-12-19 from session_01BtWjvZHoGtKFyCzCwFSm4V. Committed on a `claude/handoff-note-*` branch because a stop hook required it. Read it, then close that draft PR without merging so it never reaches `main`.

## Read first

- Rules: `AGENTS.md`, `CLAUDE.md`, `.agents/memory/MEMORY.md` in both repos.
- The owner's standing rule: ask a clear question when an answer is needed, and write a handoff before context runs out.
- Style: terse replies, no dashes, answer first, 150 words, no closing offers.
- Merging, marking ready, and publishing are the owner's steps. Do not merge or approve.

## What was done (all merged and live)

| Repo | PR | Merge commit | Result |
| --- | --- | --- | --- |
| graham-oneill-website | #198 | `9eda25a` | Immigration status, form checker and glossary videos re-recorded: 48, 106, 86 seconds |
| graham-oneill-website | #201 | `057a502` | Navigator video re-recorded: 82 seconds |
| apsllccode | #221 | `701cee6` | Four APS tool videos re-recorded with ported captions and recorder: 131, 46, 124, 52 seconds |
| apsllccode | #224 | `714cee9` | Navigator video added to the APS Tools row, all five re-recorded: 131, 46, 125, 52, 81 seconds |

Verified by reading check runs and comparing live file sizes with the repo files: grahamoneill.com (four videos matched byte for byte), appliedpolicysystems.com (navigator matched, 2,947,915 bytes). The APS build for `714cee9` completed successfully.

## Not verified

- The screening video on grahamoneill.com was not compared with the live file.
- The navigator videos on both sites were recorded from a local copy of `Nash0984/tax-benefits-policy-system` at `a8c7737` with `--seed-sql-dev`. The public navigator host was unreachable from the cloud session (HTTP 000), so the figures ($2,905.19/mo before the Evaluate click, $3,002.87/mo after) were never compared with the live tool. The owner merged both PRs with that known.
- The APS videos were recorded with a newer Playwright browser build than the portfolio's.
- The new APS navigator row was not checked at phone size or by keyboard.

## Open items

1. The debt register (`docs/technical-debt-register.md`) still lists "no secrets, database or server functions" as unenforced. `scripts/static-site-guard.test.mjs` already enforces it. Fix the register rows if the owner wants.
2. Tracking the navigator commit for staleness (Gitar's suggestion on apsllccode #224) needs a change to the recorder and `freshness.mjs` there. Not done.
3. Local branches `claude/zen-wright-22lwa5` and `claude/re-record-navigator-video` are merged work. The shared video sources rule in apsllccode: record all videos from a branch cut from current `main`.
4. The old session "Tax & Benefit Navigator JAWN" is archived at 974,594 of 1,000,000 tokens and cannot take work.

## How to re-record (both repos)

- Portfolio: `pnpm run build`, `pnpm run serve`, then `SITE_URL=http://127.0.0.1:5174 NAVIGATOR_URL=http://127.0.0.1:8000 pnpm run videos:record -- <name>`. Navigator: `uv run policy-system serve --seed-sql-dev` in the navigator repo. Update `seconds` in `src/data/tool-videos.ts` and the table in `docs/video-inventory.md`.
- APS: same commands under `artifacts/applied-policy-systems` (site on port 5173), then `node artifacts/applied-policy-systems/scripts/check-video-freshness.mjs --strict`. `recording.mjs` and `Tools.tsx` are shared sources, so a change to either means re-recording every video in one pass.
- Run `pnpm run lint` and `pnpm test` before pushing, and read the exit codes. Playwright may need `pnpm exec playwright install chromium` for the repo's pinned build.
- Gitar and the other bot checks run on every PR. Verify a finding before acting on it, reply on its thread, and leave optional ones.

## Error to remember

- I once said the unchanged screening video also matched live. It was never checked. Corrected in the conversation.
