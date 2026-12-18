#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Cloudflare Pages sets CF_PAGES=1 in its build environment; pass --local to run before pushing.
if [[ "${CF_PAGES:-}" != "1" && "${1:-}" != "--local" ]]; then
  echo "This scanner bootstrap is for the Cloudflare Pages build (or pass --local to run before pushing)." >&2
  exit 1
fi

# Apache-2.0. Matches the scanner shipped by the reviewed Trivy action update.
version="0.76.2"
archive="trivy_${version}_Linux-64bit.tar.gz"
tools="$(mktemp -d "${TMPDIR:-/tmp}/aps-ci-trivy.XXXXXX")"
trap 'rm -rf "$tools"' EXIT
base="https://github.com/aquasecurity/trivy/releases/download/v$version"
for file in "$archive" "trivy_${version}_checksums.txt"; do
  curl --fail --silent --show-error --location --retry 3 --proto '=https' --tlsv1.2 \
    "$base/$file" --output "$tools/$file"
done
(cd "$tools" && grep -E "^[a-f0-9]{64}  ${archive//./\\.}$" \
  "trivy_${version}_checksums.txt" | sha256sum --check --strict)
tar -xzf "$tools/$archive" -C "$tools" trivy
mkdir -p generated-artifacts/quality

# Never publish raw secret matches, source snippets or application credentials.
report="generated-artifacts/quality/trivy-private.json"
status=0
"$tools/trivy" fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL \
  --exit-code 1 --ignore-unfixed=false --format json --output "$report" \
  --skip-dirs .git,node_modules,generated-artifacts,.local,.cache . || status=$?
if [[ -f "$report" ]]; then
  python3 - "$report" <<'PY'
import json
import sys
with open(sys.argv[1], encoding="utf-8") as source:
    report = json.load(source)
total = 0
for result in report.get("Results", []):
    for group in ("Vulnerabilities", "Secrets", "Misconfigurations"):
        for finding in result.get(group, []) or []:
            if finding.get("Severity") not in ("HIGH", "CRITICAL"):
                continue
            total += 1
            identifier = finding.get("VulnerabilityID") or finding.get("RuleID") or finding.get("ID")
            print(json.dumps({"category": group, "id": identifier,
                              "severity": finding.get("Severity"),
                              "target": result.get("Target")}))
print(f"High/critical findings: {total}. Raw matches are not uploaded.")
PY
  rm -f "$report"
fi
exit "$status"
