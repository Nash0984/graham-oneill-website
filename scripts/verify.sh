#!/usr/bin/env bash
set -euo pipefail

# Unified local and CI verification script for Nash0984/graham-oneill-website.
# Usage: ./scripts/verify.sh [--full]

FULL=0
for arg in "$@"; do
  case "$arg" in
    --full) FULL=1 ;;
    -h|--help) echo "Usage: ./scripts/verify.sh [--full]"; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ "$FULL" -eq 1 ]]; then
  # ci:cloudflare's scan step only runs inside Cloudflare Pages; check:security
  # runs the same scan with --local so it works here and in GitHub Actions.
  pnpm run ci
  pnpm run check:dependencies
  pnpm run check:security
else
  pnpm run ci
fi
echo "==> graham-oneill-website verification passed."
