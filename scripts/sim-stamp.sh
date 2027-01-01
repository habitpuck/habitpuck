#!/usr/bin/env bash
# Prints a fingerprint of everything the virtual puck is built from. build-sim.sh stores it next to
# the result, check.sh compares it. That way nobody forgets to build it again after a change.
set -euo pipefail
cd "$(dirname "$0")/../firmware"
find core ui hal boards/sim -type f | LC_ALL=C sort | xargs cat | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1
