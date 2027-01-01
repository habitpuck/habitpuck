#!/usr/bin/env bash
# Checks how the C++ code is formatted, or formats it with --write.
set -euo pipefail
cd "$(dirname "$0")/.."
files=$(find firmware -name build -prune -o -name generated -prune -o \( -name '*.cpp' -o -name '*.h' \) ! -name lv_conf.h -print)
if [ "${1:-}" = "--write" ]; then
  # shellcheck disable=SC2086
  npx clang-format -i $files
else
  # shellcheck disable=SC2086
  npx clang-format --dry-run --Werror $files
fi
