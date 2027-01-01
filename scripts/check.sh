#!/usr/bin/env bash
# Runs every check that needs neither a device nor a browser. The same as in .github/workflows/check.yml.
# Needs Node.js 22.18 or newer. The firmware core also needs a C++17 compiler and is skipped without one.
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n\033[1m%s\033[0m\n' "$1"; }
[ -d node_modules ] || npm ci --no-fund --no-audit
[ -d web/node_modules ] || (cd web && npm ci --no-fund --no-audit)

step "Texts"
node scripts/build-locales.mjs --check

step "Format and common mistakes"
npx biome check .
scripts/format-firmware.sh

step "Types"
(cd web && npm run -s types)
npx tsc --noEmit -p e2e

step "Server and web app"
(cd web && npm test && npm run build)

step "Firmware core"
if command -v "${CXX:-c++}" >/dev/null; then scripts/test-core.sh; else echo "Skipped, no C++ compiler found."; fi
if [ "$(scripts/sim-stamp.sh)" != "$(cat web/ui/public/sim/source.sha256)" ]; then
  echo "The virtual puck is older than the firmware. Run scripts/build-sim.sh."
  exit 1
fi

step "All checks passed"
echo "In a browser: npm run e2e"
