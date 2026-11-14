#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

case "${1:-}" in
  quality|dependencies)
    source scripts/ci/setup-node.sh
    pnpm install --frozen-lockfile
    if [[ "$1" == "quality" ]]; then
      pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
      pnpm run ci
    else
      # Keep the inventory even if the vulnerability audit fails.
      pnpm run licenses:report
      pnpm run check:dependencies
    fi
    ;;
  security)
    bash scripts/ci/scan.sh
    ;;
  *)
    echo "Usage: bash scripts/ci/run.sh {quality|dependencies|security}" >&2
    exit 2
    ;;
esac
