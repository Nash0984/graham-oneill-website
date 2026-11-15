#!/usr/bin/env bash
set -euo pipefail
[[ "$#" -gt 0 ]] || { echo "Usage: bash scripts/with-node-runtime.sh COMMAND [ARGS...]" >&2; exit 1; }
. "$(dirname "${BASH_SOURCE[0]}")/activate-node-runtime.sh"
# Prefer explicit browser configuration, then a standard installed command.
# With neither available, Playwright retains its normal managed-browser lookup.
if [[ -z "${PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH:-}" && -z "${CHROMIUM_PATH:-}" ]]; then
  for browser in chromium chromium-browser google-chrome; do
    if browser_path="$(command -v "$browser" 2>/dev/null)"; then
      export CHROMIUM_PATH="$browser_path"
      break
    fi
  done
fi
exec "$@"
