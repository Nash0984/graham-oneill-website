#!/usr/bin/env bash
# Alternative to Replit's older managed catalog. Downloads only from upstream.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
major="$(cat "$root/.nvmrc")"
[[ "$major" =~ ^[0-9]+$ ]] || { echo "Expected a numeric Node major in .nvmrc" >&2; exit 1; }
export NVM_DIR="$root/generated-artifacts/toolchains/nvm"
mkdir -p "$NVM_DIR"
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
  https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/nvm.sh -o "$NVM_DIR/nvm.sh"
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
  https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/LICENSE.md -o "$NVM_DIR/LICENSE.md"
bash -n "$NVM_DIR/nvm.sh"
# Upstream Linux binaries need libatomic, which Nix does not put on the
# conventional loader path. Reuse the installed library, not a downloaded .so.
if [[ -d /nix/store ]]; then
  atomic="$(find /nix/store -maxdepth 4 -name libatomic.so.1 -print -quit)"
  if [[ -n "$atomic" ]]; then
    mkdir -p "$root/generated-artifacts/toolchains/lib"
    ln -sfn "$atomic" "$root/generated-artifacts/toolchains/lib/libatomic.so.1"
    export LD_LIBRARY_PATH="$root/generated-artifacts/toolchains/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  fi
fi
# Replit's global npm prefix conflicts with upstream nvm. Only this process
# and its children change; no platform settings or credentials are modified.
unset npm_config_prefix NPM_CONFIG_PREFIX
. "$NVM_DIR/nvm.sh" --no-use
# nvm selects the latest available patch in this major and verifies SHA-256
# against nodejs.org. Never use -s: a failed binary install must not compile
# an unplanned source build.
nvm install -b "$major"
node --version
