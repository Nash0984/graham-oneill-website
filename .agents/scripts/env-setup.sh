#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

NODE_MAJOR="$(tr -d '[:space:]v' < .nvmrc)"
NODE_HOME="${HOME}/.local/node${NODE_MAJOR}"
PNPM_VERSION="$(node -p "require('./package.json').packageManager.split('@')[1]" 2>/dev/null || echo 10.26.1)"

# 1. Node: install the pinned major into a user-writable directory when active Node differs.
active_node_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || true)"
if [[ "$active_node_major" != "$NODE_MAJOR" ]]; then
  if [[ ! -x "$NODE_HOME/bin/node" ]]; then
    arch="$(uname -m)"
    case "$arch" in
      x86_64) node_arch="x64" ;;
      aarch64|arm64) node_arch="arm64" ;;
      *) echo "Unsupported architecture for Node bootstrap: $arch" >&2; exit 1 ;;
    esac
    version="$(curl --proto '=https' --tlsv1.2 -fsS https://nodejs.org/dist/index.json |
      node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const m=process.argv[1];const v=JSON.parse(s).find(r=>r.version.startsWith("v"+m+"."));if(!v)process.exit(1);console.log(v.version)})' "$NODE_MAJOR")"
    tarball="node-${version}-linux-${node_arch}.tar.xz"
    tmp_dir="$(mktemp -d)"
    trap 'rm -rf "$tmp_dir"' EXIT
    curl --proto '=https' --tlsv1.2 -fsS "https://nodejs.org/dist/${version}/SHASUMS256.txt" -o "${tmp_dir}/SHASUMS256.txt"
    curl --proto '=https' --tlsv1.2 -fsS "https://nodejs.org/dist/${version}/${tarball}" -o "${tmp_dir}/${tarball}"
    (cd "$tmp_dir" && grep "  ${tarball}\$" SHASUMS256.txt | sha256sum --check --status)
    mkdir -p "$NODE_HOME"
    tar -xJf "${tmp_dir}/${tarball}" --strip-components=1 -C "$NODE_HOME"
    rm -rf "$tmp_dir"
    trap - EXIT
  fi
  export PATH="$NODE_HOME/bin:$PATH"
fi

# 2. pnpm: Node 25+ no longer bundles Corepack, so install the pinned version alongside Node.
if [[ "$(pnpm -v 2>/dev/null || true)" != "$PNPM_VERSION" ]]; then
  npm install -g "pnpm@${PNPM_VERSION}"
fi

# 3. Persist PATH in ~/.bashrc so non-interactive shells inherit Node 26 and pnpm 10.26.1.
if [[ -x "$NODE_HOME/bin/node" ]]; then
  touch "${HOME}/.bashrc"
  sed -i '/case \$- in/,/esac/d' "${HOME}/.bashrc" 2>/dev/null || true
  path_line="export PATH=\"${NODE_HOME}/bin:\$PATH\""
  grep -qxF "$path_line" "${HOME}/.bashrc" || echo "$path_line" >> "${HOME}/.bashrc"
fi

# 4. Dependencies & Playwright Chromium: install only when lock/manifest inputs change.
hashes="node_modules/.agy-env-setup.sha256"
inputs=(.agents/scripts/env-setup.sh .nvmrc .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml)
while IFS= read -r f; do
  inputs+=("$f")
done < <(find artifacts lib scripts -maxdepth 2 -name package.json -not -path '*/node_modules/*' 2>/dev/null | sort)

if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  pnpm install --frozen-lockfile
  pnpm --filter @workspace/personal-portfolio exec playwright install chromium
  mkdir -p node_modules
  sha256sum "${inputs[@]}" > "$hashes" || rm -f "$hashes"
fi
