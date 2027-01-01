#!/usr/bin/env bash
# Runs the tests of firmware/core on this computer. Needs a C++17 compiler.
# Uses nlohmann/json from JSON_INCLUDE or downloads it once.
# With --coverage it also says how much of the code the tests reach (needs gcov).
set -euo pipefail
cd "$(dirname "$0")/.."
out="$PWD/firmware/build"
mkdir -p "$out"
if [ -z "${JSON_INCLUDE:-}" ]; then
  [ -d "$out/json" ] || git -c advice.detachedHead=false clone -q --depth 1 -b v3.12.0 https://github.com/nlohmann/json "$out/json"
  JSON_INCLUDE="$out/json/include"
fi
flags=(-std=c++17 -g -Wall -Wextra -Werror -isystem "$JSON_INCLUDE")
# Finds access to freed memory, overflows and the like, where the compiler supports it.
sanitize=(-fsanitize=address,undefined -fno-sanitize-recover=all)
if echo 'int main(){}' | ${CXX:-c++} "${sanitize[@]}" -x c++ - -o "$out/probe" 2>/dev/null && "$out/probe" 2>/dev/null; then flags+=("${sanitize[@]}"); fi
if [ "${1:-}" = "--coverage" ]; then
  rm -rf "$out/coverage" && mkdir -p "$out/coverage"
  (cd "$out/coverage" && ${CXX:-c++} "${flags[@]}" --coverage ../../core/*.cpp ../../tests/core_test.cpp -o core_test && ./core_test ../../..)
  (cd "$out/coverage" && ${GCOV:-gcov} -n ./*.gcda 2>/dev/null) | grep -A1 "^File '.*core/[a-z]*\.cpp'" | grep -v '^--' | paste - - | sed -E "s/File '.*(core\/[a-z]+\.cpp)'.Lines executed:/\1  /"
  exit
fi
${CXX:-c++} "${flags[@]}" firmware/core/*.cpp firmware/tests/core_test.cpp -o "$out/core_test"
"$out/core_test" .
