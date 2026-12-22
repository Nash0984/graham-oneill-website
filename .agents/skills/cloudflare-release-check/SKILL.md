---
name: cloudflare-release-check
description: >-
  Use this skill when verifying GitHub check runs, Cloudflare Pages deployment
  status, or post-deploy live link-preview tags for grahamoneill.com.
---

# Cloudflare Pages Build & Release Verification

Pushing to `main` on `Nash0984/graham-oneill-website` triggers Cloudflare Pages (`graham-oneill-website`) to build `artifacts/personal-portfolio` with `cd ../.. && pnpm install --frozen-lockfile && pnpm run ci:cloudflare` and publish to `https://grahamoneill.com`.

## 1. Verify Real Build Results

Never treat a bot comment as proof of a passing build. Read the real check runs on GitHub:

```bash
gh api repos/Nash0984/graham-oneill-website/commits/main/check-runs \
  --jq '.check_runs[] | {name, status, conclusion, completed_at, html_url}'
```

For a specific commit or PR branch, replace `main` with the commit SHA.

## 2. Run Post-Deploy Link-Preview Smoke Test

Verify live HTML metadata and link-preview tags on production:

```bash
pnpm run smoke:release-link-previews --approved-target https://grahamoneill.com
```

To verify a specific Cloudflare Pages preview deployment instead:

```bash
pnpm run smoke:release-link-previews --approved-target https://<deployment-id>.graham-oneill-website.pages.dev
```

## 3. Release Safety Rules

- Do not push to `main`, merge, publish, change DNS, or create production credentials without the owner's explicit decision.
- Check for stale static routes (`/work/`, `/writing/`, `/resume/`, `/contact/`) when validating custom-domain behavior (see `docs/cloudflare-pages-stale-routes.md`).
