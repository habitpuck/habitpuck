#!/usr/bin/env bash
# Builds the virtual puck from firmware/ into web/ui/public/sim. Needs emcc, cmake and git.
# Extra arguments go to cmake, e.g. -DLVGL_DIR=/path/to/lvgl
set -euo pipefail
cd "$(dirname "$0")/.."
emcmake cmake -S firmware/boards/sim -B firmware/build/sim -DCMAKE_BUILD_TYPE=Release "$@"
cmake --build firmware/build/sim -j
mkdir -p web/ui/public/sim
cp firmware/build/sim/puck.js firmware/build/sim/puck.wasm web/ui/public/sim/
scripts/sim-stamp.sh > web/ui/public/sim/source.sha256
