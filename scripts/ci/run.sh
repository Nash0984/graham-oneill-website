#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

case "${1:-}" in
  quality|dependencies)
    source scripts/ci/setup-node.sh
    pnpm install --frozen-lockfile
    if [[ "$1" == "quality" ]]; then
      # Existing PDF/content tests execute these tools as separate processes.
      # Install them on the ephemeral Ubuntu runner, never in the shipped app.
      sudo apt-get update
      sudo apt-get install --yes --no-install-recommends poppler-utils unzip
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
