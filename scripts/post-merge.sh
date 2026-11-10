#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Do not replace installed modules while Wrangler's preview runtime is using them.
if pgrep -f '[w]rangler.*pages.*dev|[w]orkerd' >/dev/null; then
  pnpm install --lockfile-only --frozen-lockfile --ignore-scripts
  if ! cmp -s pnpm-lock.yaml node_modules/.pnpm/lock.yaml; then
    echo "Dependencies changed while Wrangler is running. Stop the previews, then rerun setup." >&2
    exit 1
  fi
  pnpm --filter @workspace/applied-policy-systems exec node -e \
    "for (const p of ['vite','wrangler','sass','@uswds/uswds','@google/genai','zod']) import.meta.resolve(p)"
else
  pnpm install --frozen-lockfile
fi
pnpm run lint
pnpm test
pnpm run build:llc
