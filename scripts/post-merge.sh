#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# pnpm installs incrementally into its versioned store. Do not use a clean
# reinstall or refuse dependency updates merely because a preview is running.
# Workflow reconciliation picks up the installed dependencies after setup.
pnpm install --frozen-lockfile
pnpm run lint
pnpm test
pnpm run build:llc
