#!/bin/bash
set -euo pipefail

# Cloud sessions only.
if [[ "${CLAUDE_CODE_REMOTE:-}" != "true" ]]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

NODE_MAJOR="$(tr -d '[:space:]v' < .nvmrc)"
NODE_HOME="/opt/node${NODE_MAJOR}"
PNPM_VERSION="$(node -p "require('./package.json').packageManager.split('@')[1]" 2>/dev/null || echo 10.26.1)"

# Node: install the major pinned in .nvmrc when the active one differs.
if [[ ! -x "$NODE_HOME/bin/node" ]]; then
  if [[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || true)" != "$NODE_MAJOR" ]]; then
    version="$(curl -fsS https://nodejs.org/dist/index.json |
      node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const m=process.argv[1];const v=JSON.parse(s).find(r=>r.version.startsWith("v"+m+"."));if(!v)process.exit(1);console.log(v.version)})' "$NODE_MAJOR")"
    mkdir -p "$NODE_HOME"
    curl -fsS "https://nodejs.org/dist/${version}/node-${version}-linux-x64.tar.xz" |
      tar -xJ --strip-components=1 -C "$NODE_HOME"
  fi
fi
if [[ -x "$NODE_HOME/bin/node" ]]; then
  export PATH="$NODE_HOME/bin:$PATH"
fi

# pnpm: Node 25+ no longer bundles corepack, so install the pinned version.
if [[ "$(pnpm -v 2>/dev/null || true)" != "$PNPM_VERSION" ]]; then
  npm install -g "pnpm@${PNPM_VERSION}"
fi

# Persist for the session.
if [[ -n "${CLAUDE_ENV_FILE:-}" ]]; then
  echo "export PATH=\"$NODE_HOME/bin:\$PATH\"" >> "$CLAUDE_ENV_FILE"
  if [[ -d /opt/pw-browsers ]]; then
    echo 'export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers' >> "$CLAUDE_ENV_FILE"
  fi
fi

# Dependencies: install only when a file that decides the result has changed.
hashes=node_modules/.session-start.sha256
inputs=(.claude/hooks/session-start.sh .nvmrc .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml)
while IFS= read -r f; do inputs+=("$f"); done < <(find artifacts lib apps scripts -maxdepth 2 -name package.json -not -path '*/node_modules/*' 2>/dev/null | sort)

if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  pnpm install --frozen-lockfile
  # Chromium revision that the locked Playwright expects (no-op when present).
  PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}" \
    pnpm --filter @workspace/personal-portfolio exec playwright install chromium
  sha256sum "${inputs[@]}" > "$hashes" || rm -f "$hashes"
fi
