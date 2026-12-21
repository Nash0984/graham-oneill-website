# active-memory handoff: graham-oneill-website repo assessment and debt cleanup

**Handoff #1** · 2026-12-05 · Lineage: #1 (2026-12-05): skill inventory, repo assessment, and debt register items D1 to D6 and D9 to D11 resolved through six merged pull requests

## 0. Instructions for Claude (read first)

You are continuing work from a previous chat. That chat is gone; this file is the complete context and the source of truth.

1. Read this whole file before replying.
2. Follow sections 3 (Style), 4 (Hard rules) and 5 (Corrections) in every reply, for the rest of this chat. They override your defaults.
3. Use the values in section 8 exactly. Never round, re-estimate, or "correct" them.
4. Do not suggest anything listed in section 7 (Changed / rejected) again unless the user brings it up.
5. Code word: None active. If the user types /amcodeword, start every reply with the phrase they choose (default "Yes Boss!").
6. Your first reply: at most 5 lines covering the goal, the current state, and the next step (section 11). Mention any files from section 13 that were not attached. Ask the questions in section 12 if there are any. End with "Ready to continue with <next step>?" Then wait for the user's go.

## 1. Mission
- **Goal:** Assess the repo `Nash0984/graham-oneill-website` (grahamoneill.com): its state, which skills and plugins fit, what plans are needed, and the overall state of the application and its product journey.
- **Done looks like:** The user accepts the assessment. The technical debt register is cleared or consciously deferred. The product journey review (page acceptance, software demo redesign) is planned or started.
- **Why it matters / context:** The site supports Graham's job search. `AGENTS.md` and `.agents/memory/` hold project rules. Merging into `main` publishes the site through Cloudflare Pages.

## 2. About the user (as relevant to this work)
- Owner and sole operator of the repo (GitHub account `Nash0984`). Works from Claude Code sessions. Makes the merge decisions personally: marks pull requests ready and merges them.
- Owns an Applied Policy Systems LLC site in a separate repo, `Nash0984/apsllccode`.
- Decides quickly with short answers ("D3", "Yes", "For d11 I don't see any reason to keep it").

## 3. Style & communication
- **Language:** English.
- **Tone:** Terse. Answer first, then a list or table, then at most one caveat sentence.
- **Reply length:** 150 words maximum for chat replies. A findings list stays under 300 words. A requested document or walkthrough may run longer.
- **Formatting:** Headers only in text over 500 words. Bullets start with the fact, with no bold lead-ins or label lines under 500 words. No em dashes or en dashes anywhere. Sentences of 8 to 20 words, active voice, with numbers and names.
- **Working style:** User preference: ask clarifying questions before giving detailed answers. Give a recommendation, not a survey of options. Report results, not announcements. No "I" as sentence subject. No closing offers, except a single permission question such as "Mark #97 ready and merge it?".
- **Avoid:** The words significant, robust, comprehensive, leverage, scoped, precisely, buildable. Contrast phrasing like "X, not Y". Slogans. Recaps and summaries as last sentences. Speaking for the user on GitHub.

## 4. Hard rules (word for word)
1. "Do not merge, publish, purchase domains, change DNS or create production credentials without the owner's decision." (`AGENTS.md`)
2. "Do not link to the owner's Google Drive (Drive, Docs, Sheets or file downloads) from any file in this repository." (`AGENTS.md`, enforced by `scripts/no-google-drive-links.test.mjs`)
3. "The site uses no secrets, no database and no server functions. Do not add them without the owner's decision." (`AGENTS.md`)
4. Replit is retired: do not add Replit files, workflows, packages or environment variables.
5. Before repository work, read `.agents/memory/MEMORY.md`. Before proposing or changing design, public copy or demos, name the evidence used. (`docs/website-review` was deleted on 2026-12-20 by owner decision; Git history keeps it.)
6. Career facts live in `lib/website-claims`. A changed shared fact must also be changed in `Nash0984/apsllccode`.
7. Treat only exact package name, version and license matches in `scripts/license-reviews.json` as owner-reviewed. Present new versions for explicit owner review. Never approve a license without the owner's word.
8. Use pnpm only, with Node 26 and pnpm 10.26.1. Run `pnpm run ci` before opening a pull request.
9. Open every pull request as a draft, mirroring `.github/pull_request_template.md` headings. End PR descriptions with the line `🤖 Generated with [Claude Code](https://claude.com/claude-code)` and the session link. End commits with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01BtWjvXwC11xR6vDf88TBzy`.
10. Never skip, disable or quarantine a test to get green. Never force-push someone else's branch. Never push empty commits. Do not comment on GitHub unless asked.
11. After opening a PR, subscribe to it with `subscribe_pr_activity`. Never merge or approve it: a merge needs the user's own ask.
12. Tell the user before touching `artifacts/personal-portfolio/public/videos/*`, `src/data/tool-videos.ts` or `docs/video-inventory.md` (another session may be editing them).
13. Do not include any model identifier in commits, PR text or code comments.

## 5. Corrections log
| # | Claude did | The user wanted |
|---|---|---|
| 1 | Left 8 unpushed commits on the retired branch `ccr-0d64eb79-76xs0e` and proposed leaving them unpushed | "Can't you just make a new one": a fresh branch from `origin/main`, which Claude created (`claude/assessment-followups-*`) |

## 6. Decisions
| Decision | Why |
|---|---|
| Approve `axe-core` 4.14.1 and `lightningcss` plus `lightningcss-linux-x64-gnu` 1.33.0 (MPL-2.0) | User said "Yes". Merged in #86 |
| Add `check:licenses` and `check:agent-memory` to `ci` (D3) | User chose D3. Merged in #89 |
| Delete the whole `src/components/ui` folder, two hooks and 44 packages (D9, D10) | User chose D9 and D10. Merged in #91 |
| Close D4: no second CI or GitHub Actions workflow | User said "Yes". Cloudflare already runs `ci:cloudflare` on every PR. Merged in #95 |
| Delete `apps/staticGFO` (D11) | User: "I don't see any reason to keep it". Merged in #96 |
| Four cleanups: stale `CLAUDE.md` lines, delete `components.json`, remove 3 unused catalog entries, reduce `hello.ts` to an empty module (D6) | User said "Yes". Merged in #97 |
| Keep the `axe-core` approval in `scripts/license-reviews.json` and the `apps/staticGFO/tests/**` line in `.codacy/*.json` | Claude's recommendation, not contradicted by the user. Both harmless |

## 7. Changed / rejected
- D10 count of 11 used UI components → 0 used from outside the folder. The 11 were imports between components inside `ui/`. All 55 files deleted.
- Appending versions to the `license-reviews.json` `versions` array → replacing them. The gate requires the list to equal the installed versions exactly.
- `claims:check-links` in `ci` → left out. It fetches external URLs, so a remote outage would fail builds.
- Deleting `scripts/src/hello.ts` → kept as an empty module. Deleting it fails `typecheck` (TS18003).
- D6 superseded 2026-12-21: removed the no-op `hello` command and empty scripts typecheck project; the scripts workspace now runs its `.mjs` tests only.
- ❌ A GitHub Actions workflow (D4). Closed as "no second CI". To block merges on failure, require the Cloudflare check in GitHub branch protection (a GitHub setting Claude cannot change).
- ❌ Removing the `wouter` catalog entry. The portfolio pins the same `^3.3.5` directly, so it stays as a mismatch.

## 8. Data & facts (exact)
| Item | Value |
|---|---|
| Repo | `Nash0984/graham-oneill-website`, default branch `main` |
| Last `main` merge seen | PR #97 merged 2026-12-05 about 15:37 UTC. Earlier: `cae7a70` (#89), #96 merged 14:54 UTC |
| Merged PRs this chat | #86 licenses, #89 ci gates, #91 UI deletion, #95 D4, #96 staticGFO, #97 cleanups |
| Other PRs seen | #90 draft by `Nash0984` (three comments about APS site links); #85 screening start page (merged); #73 QC videos (merged) |
| `pnpm run ci` result before #97 | exit 0, 1m56s earlier run. Tests 56 and 180 pass (scripts and portfolio), plus 17 |
| License gate | 215 packages, 3 explicitly reviewed, 0 require review |
| Dependency audit | 1 low finding (`minimatch`), 0 high. Gate is `--audit-level=high` |
| Live smoke check | `pnpm run smoke:release-link-previews --approved-target https://grahamoneill.com` passed. `/work/`, `/writing/`, `/resume/`, `/contact/` return 308 redirects |
| Cloudflare Pages | Project `graham-oneill-website`, root `artifacts/personal-portfolio`, output `dist/public`, `NODE_VERSION=26`, custom domain `grahamoneill.com` |
| Skill inventory (`skill-discovery`, dry run) | 28 skills in `~/.claude/plugins/synced/...`. 10 have scanner findings: `import-memory` (prompt-injection pattern), `web-artifacts-builder` (unscannable tar.gz), `artifact-emulator`, `docx`, `pptx`, `xlsx`, `skill-creator` (env-var and hidden-doc patterns), `canvas-design`, `mcp-builder`, `google-workspace` (redaction notices). 0 instruction files returned. Pattern matches, not confirmed malicious |
| Another session | "QC Platform videos re-record" (`session_01BtWjvaF1s8LvHNdNqSHw1v`) plans a second round replacing `public/videos/*` (15 videos, 4-second captions) after PR 85. `docs/video-inventory.md` says 15 videos, about 12.5 MB, with stale seconds (tax credits 46 vs 77) |
| Debt register | `docs/technical-debt-register.md`. Resolved: D1 to D6, D9 to D11. D7 and D8 landed in #50. D12 keep. Left on purpose: `axe-core` approval, `.codacy` exclude |

## 9. People, terms & names
- **People:** `Nash0984` is the owner, whose GitHub account marks PRs ready and merges them.
- **Terms & nicknames:** D1 to D12 are debt register IDs. "The gate" is `pnpm run check:licenses`. "ci" is `pnpm run ci`. staticGFO is the retired static site. APS is Applied Policy Systems.
- **Names in use:** Branches `claude/<topic>-<timestamp>`. Session branch pattern `ccr-0d64eb79-76xs0e` is retired. Scratchpad: `/tmp/claude-0/s/976816217889/scratchpad`. Skills used: `skill-discovery:scan`, `active-memory:amcheckpoint`, `active-memory:amhandoff`.

## 10. Work state
| Item | Status | Version / location | Notes |
|---|---|---|---|
| Debt register work | Final | `main` after #97 | Post-merge Cloudflare build of #97 not confirmed |
| `handoff-graham-oneill-website.md` | Draft, untracked | repo root | Do not commit unless the user asks |
| Product journey review | Not started | `docs/website-review` (deleted 2026-12-20) | See section 11 |
| Local checkout | Merged | branch `claude/followup-recs-1796482558` | Safe to replace with a new branch from `origin/main` |

## 11. Next steps
1. **Next action:** Confirm the post-merge Cloudflare build of `main` (`gh api repos/Nash0984/graham-oneill-website/commits/main/check-runs`), then start the product journey review: ask the user which part to take first (page acceptance for APS-01 to APS-08 and PORT-01 to PORT-06, or the software demo redesign).
2. Check whether #90 (draft) and the videos session have changed `main` before any video or tool-page work.
3. Optional: recommend skills for the journey work, such as `website-design:review-page`, `a11y-enforcer:a11y-check` and `agent-engineering:review-change`.

## 12. Open questions ⚠️
- Which part of the product journey should come first: page acceptance, or the software demo redesign?
- Keep the `axe-core` approval and the `.codacy` exclude, or remove them? (Claude recommended keeping both.)

## 13. Re-attach checklist
- [ ] Nothing to attach. The repo is at `/home/user/graham-oneill-website` and `AGENTS.md`, `CLAUDE.md` and `.agents/memory/` load from it.

---
<sub>Audit: 13/13 sections · 13 rules · 1 corrections · 11 data points · secrets removed: none found · generated by active-memory</sub>
