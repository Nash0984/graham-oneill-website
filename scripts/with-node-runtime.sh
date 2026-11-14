#!/usr/bin/env bash
# Select the agreed runtime before starting pnpm or any package command.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
major="$(cat "$root/.nvmrc")"
[[ "$major" =~ ^[0-9]+$ ]] || { echo "Expected a numeric Node major in .nvmrc" >&2; exit 1; }
[[ "$#" -gt 0 ]] || { echo "Usage: bash scripts/with-node-runtime.sh COMMAND [ARGS...]" >&2; exit 1; }
if [[ ! "$(node --version 2>/dev/null || true)" =~ ^v${major}\.[0-9]+\.[0-9]+$ ]]; then
  export NVM_DIR="$root/generated-artifacts/toolchains/nvm"
  if [[ ! -f "$NVM_DIR/nvm.sh" ]]; then
    echo "Node $major is not active. Run: bash scripts/setup-node-runtime.sh" >&2
    exit 1
  fi
  . "$NVM_DIR/nvm.sh" --no-use
  runtime="$(nvm which "$major")" || {
    echo "Install Node $major with: bash scripts/setup-node-runtime.sh" >&2
    exit 1
  }
  if ! "$runtime" --version >/dev/null 2>&1 && [[ -d /nix/store ]]; then
    atomic="$(find /nix/store -maxdepth 4 -name libatomic.so.1 -print -quit)"
    if [[ -n "$atomic" ]]; then
      # Do not expose GCC's entire library directory: its libstdc++ may be
      # older than the one required by Replit's pnpm/Node bootstrap.
      mkdir -p "$root/generated-artifacts/toolchains/lib"
      ln -sfn "$atomic" "$root/generated-artifacts/toolchains/lib/libatomic.so.1"
      export LD_LIBRARY_PATH="$root/generated-artifacts/toolchains/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
    fi
  fi
  export PATH="$(dirname "$runtime"):$PATH"
  # Explicit verification: never fall back silently if a binary cannot run.
  [[ "$(node --version)" =~ ^v${major}\.[0-9]+\.[0-9]+$ ]] || {
    echo "Could not activate stable Node $major" >&2
    exit 1
  }
fi
# The Nix-provided pnpm executable has an absolute Node-24 shebang. Launch
# its existing JavaScript entrypoint with the selected Node instead, including
# nested pnpm calls. No second package-manager installation is needed.
export WORKSPACE_PNPM_ENTRYPOINT="${WORKSPACE_PNPM_ENTRYPOINT:-$(command -v pnpm)}"
export PATH="$root/scripts/runtime-bin:$PATH"
exec "$@"
