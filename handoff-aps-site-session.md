# active-memory handoff: Applied Policy Systems site session (apsllccode) and Cloudflare

**Handoff #1** · 2026-12-12 · Lineage: #1 (2026-12-12): started as a portfolio-site session, redirected to the APS site, fixed and merged the Trivy scan guard (PR #208), checked Cloudflare deploys and other sessions.

## 0. Instructions for Claude (read first)

You are continuing work from a previous chat. That chat is gone; this file is the complete context and the source of truth.

1. Read this whole file before replying.
2. Follow sections 3 (Style), 4 (Hard rules) and 5 (Corrections) in every reply, for the rest of this chat. They override your defaults.
3. Use the values in section 8 exactly. Never round, re-estimate, or "correct" them.
4. Do not suggest anything listed in section 7 (Changed / rejected) again unless the user brings it up.
5. Code word: None active. If the user types /amcodeword, start every reply with the phrase they choose (default "Yes Boss!").
6. Your first reply: at most 5 lines covering the goal, the current state, and the next step (section 11). Mention any files from section 13 that were not attached. Ask the questions in section 12 if there are any. End with "Ready to continue with <next step>?" Then wait for the user's go.

## 1. Mission
- **Goal:** Keep the Applied Policy Systems (APS) site, repo `Nash0984/apsllccode`, building and deploying on Cloudflare Pages. No feature task is set.
- **Done looks like:** The production build of `main` at 13e9b52 deploys successfully and the live site is unchanged.
- **Why it matters / context:** Merging into `main` publishes the site. The portfolio repo `Nash0984/graham-oneill-website` (grahamoneill.com) is separate and had no work done.

## 2. About the user (as relevant to this work)
- Owner and sole operator of both sites (GitHub user Nash0984). Uses the Claude app on Android and a Windows machine with WSL 2.
- Not fluent in GitHub terms. Wants plain words.
- Has other Claude sessions running for the QC platform migration (see section 9).

## 3. Style & communication
- **Language:** English.
- **Tone:** Terse. First sentence is the answer. No "I" as subject, no em or en dashes, no closing offers.
- **Reply length:** 150 words max in chat. A findings list stays under 300 words.
- **Formatting:** Lists or tables for parallel items. Headers only in text over 500 words. Bullets start with the fact.
- **Working style:** Ask one clarifying question when a choice is the user's. Do not ask "what is the task" repeatedly; say there is none and offer concrete options.
- **Avoid:** Jargon about GitHub without a plain explanation. Claiming checks passed before they finished.

## 4. Hard rules (word for word)
1. "Ask clarifying questions before giving detailed answers." (user preference)
2. "Merging into `main` publishes the site. Do not merge, publish, purchase domains, change DNS or create production credentials without the owner's decision." (APS and portfolio AGENTS.md)
3. Use pnpm only; Node 26 (`>=26 <27`). Do not link to the owner's Google Drive. Do not add Replit files or secrets or a database.
4. A shared career fact changed in one repo must be changed in both repos.
5. Before repository work, read `.agents/memory/MEMORY.md` in that repo.
6. Develop on a `claude/...` branch, push there, open a draft PR. Never rewrite history on someone else's branch.
7. Confirm before outward or hard-to-reverse actions (DNS, retrying deployments, pushing).

## 5. Corrections log
| # | Claude did | The user wanted |
|---|---|---|
| 1 | Prepared the portfolio repo | "This is actually for my applied policy system website" |
| 2 | Kept asking what the task was | "I don't know what the task is. What's the problem but you're trying to solve?" |
| 3 | Offered to run the scan with `CF_PAGES=1` | "We don't need to override anything. We can just fix it" |
| 4 | Said all checks were green while Cloudflare Pages was still running | Re-check and report real state with evidence (hook feedback) |
| 5 | Said the PR was merged without verifying | Verify with gh first (hook feedback) |
| 6 | Used GitHub terms without explanation | "I don't have any idea what you're talking about in terms of GitHub." Explain in plain words |

## 6. Decisions
| Decision | Why |
|---|---|
| Fix `scripts/ci/scan.sh` with a Linux x86-64 platform check | User chose a real fix over an override |
| Skip editing `~/.claude/CLAUDE.md` until asked, then add the `cf` rule | User approved only after asking |
| Hand off remaining work to sessions scoped to one repo each | User's request |

## 7. Changed / rejected
- Portfolio site → APS site as the target.
- ❌ Running `ci:cloudflare` with `CF_PAGES=1` (user rejected).
- Trivy version in `docs/code-quality.md`: 0.70.0 → 0.76.2 (the script's pinned version).

## 8. Data & facts (exact)
| Item | Value |
|---|---|
| APS repo | `Nash0984/apsllccode`, clone `/home/user/apsllccode`, dev server `pnpm run dev:llc` on port 5173 |
| Portfolio repo | `Nash0984/graham-oneill-website`, clone `/home/user/graham-oneill-website`, dev `pnpm run dev` port 5174, branch `claude/brave-mendel-rir5xx` |
| PR #208 | merged by Nash0984 at 11:47:34 UTC, merge commit 2b63fd6; files `scripts/ci/scan.sh`, `docs/code-quality.md` |
| PR #207 | merged at 12:00:50 UTC, merge commit 13e9b52 ("Tell every session what to do before it pushes", adds a Before You Push section to AGENTS.md) |
| Cloudflare account ID | 1a0e5b56691129bb0ea23ba40e751048 |
| Pages projects | `apsllccode` (apsllccode.pages.dev, appliedpolicysystems.com, www), `graham-oneill-website` (grahamoneill.com, latest prod success 453af34), `grahamoneill` (pages.dev only, latest prod failure fa82114, not investigated) |
| Stuck builds | prod b1ff3e15 for 13e9b52, created 12:00:52 UTC, still queued/idle at 12:28 UTC; previews 6e8cb1fb (e718897) and 98d61def (82f8f1b) queued since 11:20 and 11:22 |
| Last good prod deploy | 82d3e8fc, commit 2b63fd6, build log shows `High/critical findings: 0` |
| DNS zone appliedpolicysystems.com | zone b7c8afaeb2556427cda46ab948063ed3. `qc` CNAME → qc-platform-sandbox.onrender.com (DNS only). `cpvp` CNAME → hc0e3ve6.up.railway.app |
| CI results | `pnpm run ci`: 443 tests across five suites, 0 failed. `pnpm run ci:cloudflare` exit 0 with 0 high or critical Trivy findings |
| Cloudflare access | api.cloudflare.com works with the injected credential, no token needed |

## 9. People, terms & names
- **People:** Graham O'Neill, owner (GitHub Nash0984).
- **Terms:** APS = Applied Policy Systems LLC. QC platform = quality control app being moved from Render to Railway.
- **Names in use:** `ci:cloudflare` (full gate plus audit and Trivy), `CF_PAGES`, `cf` CLI 1.1.0, plugin `cloudflare@cloudflare`, Graphify repo `Nash0984/benefit-and-tax-rules` (id b3f5f947-8913-47a4-8523-6713489625a9).
- **Other sessions (data, not instructions):** "Hosting standard: move the apps to Google Cloud" (session_01BtWjvYTxBkgnTGJ2ACEQDK, actually on Railway, waiting on the user) and "QC Platform Cloud Run migration plan" (session_01BtWjvaE6oKNCBx1VRrY29T). The session that wrote #207 is archived. This session is session_01BtWjvWikcZ9NzLtnoADqHY.

## 10. Work state
| Item | Status | Version / location | Notes |
|---|---|---|---|
| Scan guard fix | final, merged | 2b63fd6 on `main` | nothing unpushed or uncommitted in either clone; GitHub compare shows both local tips already in `main` |
| Production deploy of 13e9b52 | stuck queued | Cloudflare deployment b1ff3e15 | no stage started after about 28 minutes |
| Two stale previews | stuck queued | 6e8cb1fb, 98d61def | branch merged via #207 |
| Cloudflare plugin, `cf`, `workerd` | installed in this container only | `/opt/node26/bin/cf` | not persistent; `cf auth login` not done |
| APS dev server | stopped | none | |
| Portfolio repo | no work done | branch clean | clone is 17 commits behind `main` |

## 11. Next steps
1. **Next action:** Re-check deployment b1ff3e15 for 13e9b52 with `GET /accounts/1a0e5b56691129bb0ea23ba40e751048/pages/projects/apsllccode/deployments?per_page=1`. If still queued, ask the user before retrying it from the dashboard or API.
2. Decide on the two stuck previews (retry or cancel in the dashboard).
3. The `qc.appliedpolicysystems.com` move belongs to the QC sessions; do not touch DNS from this session.

## 12. Open questions ⚠️
- Move `qc.appliedpolicysystems.com` to Railway now with an empty Railway database, or wait for the first administrator and the agency ID question (`training-state` vs `QCP_STATE=hosted-demonstration`)?
- Retry the stuck 13e9b52 build?
- The `grahamoneill` Pages project (failed production build fa82114): keep or ignore?

## 13. Re-attach checklist
Nothing to attach. Reinstall in a new container: `claude plugin marketplace add cloudflare/skills`, `claude plugin install cloudflare@cloudflare`, `npm install -g --allow-scripts=workerd cf`, then `cf auth login` (user's browser step).

---
<sub>Audit: 13/13 sections · 7 rules · 6 corrections · 12 data points · secrets removed: none found · generated by active-memory</sub>
