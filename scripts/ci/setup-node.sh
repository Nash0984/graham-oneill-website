#!/usr/bin/env bash
# Source on Semaphore's Ubuntu runner; do not change the Replit shell runtime.
set -euo pipefail

if [[ "${CI:-}" != "true" || -z "${SEMAPHORE_JOB_ID:-}" ]]; then
  echo "This bootstrap is for Semaphore CI jobs only." >&2
  return 1
fi
if [[ "$(uname -s)-$(uname -m)" != "Linux-x86_64" ]]; then
  echo "This pipeline requires its declared Linux x86_64 runner." >&2
  return 1
fi

node_major="$(tr -d '[:space:]' < .nvmrc)"
[[ "$node_major" =~ ^[0-9]+$ ]] || { echo "Invalid .nvmrc major." >&2; return 1; }
ci_tools="$(mktemp -d "${TMPDIR:-/tmp}/aps-ci-node.XXXXXX")"
curl --fail --silent --show-error --location --retry 3 --proto '=https' --tlsv1.2 \
  "https://nodejs.org/dist/latest-v${node_major}.x/SHASUMS256.txt" \
  --output "$ci_tools/SHASUMS256.txt"
node_checksum="$(awk -v major="$node_major" \
  '$2 ~ ("^node-v" major "\\.[0-9]+\\.[0-9]+-linux-x64\\.tar\\.xz$") {print $1 "  " $2}' \
  "$ci_tools/SHASUMS256.txt")"
[[ "$(printf '%s\n' "$node_checksum" | wc -l)" -eq 1 && -n "$node_checksum" ]] \
  || { echo "Expected exactly one official Node archive checksum." >&2; return 1; }
read -r node_sha node_archive <<< "$node_checksum"
[[ "$node_sha" =~ ^[a-f0-9]{64}$ ]] || { echo "Invalid Node checksum." >&2; return 1; }
node_release="${node_archive#node-}"
node_release="${node_release%-linux-x64.tar.xz}"
curl --fail --silent --show-error --location --retry 3 --proto '=https' --tlsv1.2 \
  "https://nodejs.org/dist/$node_release/$node_archive" --output "$ci_tools/$node_archive"
(cd "$ci_tools" && printf '%s\n' "$node_checksum" | sha256sum --check --strict)
mkdir "$ci_tools/node"
tar -xJf "$ci_tools/$node_archive" -C "$ci_tools/node" --strip-components=1
export PATH="$ci_tools/node/bin:$PATH"

# Bootstrap the existing exact package-manager version outside the workspace.
# This does not modify package.json, pnpm-lock.yaml or the dependency graph.
pnpm_version="$(node -p "require('./package.json').packageManager.replace(/^pnpm@/, '')")"
[[ "$pnpm_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] \
  || { echo "Expected an exact pnpm packageManager version." >&2; return 1; }
npm install --prefix "$ci_tools/pnpm" --ignore-scripts --no-audit --no-fund "pnpm@$pnpm_version"
export PATH="$ci_tools/pnpm/node_modules/.bin:$PATH"
node --version
pnpm --version
node scripts/check-node-runtime.mjs
