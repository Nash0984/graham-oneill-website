#!/usr/bin/env bash
# Source this file to activate the workspace runtime without replacing the shell
# or changing the caller's shell options. Shared by Shell startup and workflows.
_aps_activate_node_runtime() {
  local root major runtime atomic entrypoint
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)" || return 1
  major="$(cat "$root/.nvmrc")" || return 1
  [[ "$major" =~ ^[0-9]+$ ]] || {
    echo "Expected a numeric Node major in .nvmrc" >&2
    return 1
  }
  if [[ ! "$(node --version 2>/dev/null || true)" =~ ^v${major}\.[0-9]+\.[0-9]+$ ]]; then
    export NVM_DIR="$root/generated-artifacts/toolchains/nvm"
    if [[ ! -f "$NVM_DIR/nvm.sh" ]]; then
      echo "Node $major is not installed. Run: bash scripts/setup-node-runtime.sh" >&2
      return 1
    fi
    . "$NVM_DIR/nvm.sh" --no-use || return 1
    runtime="$(nvm which "$major")" || {
      echo "Install Node $major with: bash scripts/setup-node-runtime.sh" >&2
      return 1
    }
    if ! "$runtime" --version >/dev/null 2>&1 && [[ -d /nix/store ]]; then
      atomic="$(find /nix/store -maxdepth 4 -name libatomic.so.1 -print -quit)"
      if [[ -n "$atomic" ]]; then
        # Expose only libatomic, never an older GCC libstdc++.
        mkdir -p "$root/generated-artifacts/toolchains/lib" || return 1
        ln -sfn "$atomic" "$root/generated-artifacts/toolchains/lib/libatomic.so.1" || return 1
        export LD_LIBRARY_PATH="$root/generated-artifacts/toolchains/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
      fi
    fi
    export PATH="$(dirname "$runtime"):$PATH"
    [[ "$(node --version)" =~ ^v${major}\.[0-9]+\.[0-9]+$ ]] || {
      echo "Could not activate stable Node $major" >&2
      return 1
    }
  fi
  # Nix's pnpm has an absolute older-Node shebang; preserve its entrypoint
  # but run it using the selected Node, including nested pnpm calls.
  entrypoint="${WORKSPACE_PNPM_ENTRYPOINT:-$(command -v pnpm)}"
  [[ -n "$entrypoint" ]] || { echo "pnpm is not installed" >&2; return 1; }
  export WORKSPACE_PNPM_ENTRYPOINT="$entrypoint"
  case ":$PATH:" in
    *":$root/scripts/runtime-bin:"*) ;;
    *) export PATH="$root/scripts/runtime-bin:$PATH" ;;
  esac
}
if _aps_activate_node_runtime; then
  unset -f _aps_activate_node_runtime
else
  unset -f _aps_activate_node_runtime
  return 1
fi
