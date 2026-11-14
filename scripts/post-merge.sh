#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Replit's base module can lag the repository's supported Node major.
if [[ "$(node --version)" != v"$(cat .nvmrc)".* ]]; then
  exec bash scripts/with-node-runtime.sh bash scripts/post-merge.sh "$@"
fi

# pnpm installs incrementally into its versioned store. Avoid clean installs
# that remove modules used by live previews; install the frozen workspace graph
# and let workflow reconciliation restart processes after setup.
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build:llc
PORT=20176 BASE_PATH=/personal-portfolio/ pnpm --filter @workspace/personal-portfolio run build
