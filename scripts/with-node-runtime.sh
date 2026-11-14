#!/usr/bin/env bash
set -euo pipefail
[[ "$#" -gt 0 ]] || { echo "Usage: bash scripts/with-node-runtime.sh COMMAND [ARGS...]" >&2; exit 1; }
. "$(dirname "${BASH_SOURCE[0]}")/activate-node-runtime.sh"
exec "$@"
