#!/bin/sh
# Optional first argument: an existing JAXE Libretro core for native checks.
set -eu
cd "$(dirname "$0")/.."
collapse_baseline=$(mktemp -d "${TMPDIR:-/tmp}/infinifarm-collapse.XXXXXX")
trap 'rm -rf "$collapse_baseline"' EXIT HUP INT TERM
git archive 6cfdd78 | tar -x -C "$collapse_baseline"
node "$collapse_baseline/tools/build.js" chip8
cp "$collapse_baseline/build/chip8.json" "$collapse_baseline/chip8.json"
./build.sh all
node tests/collapse.js "$collapse_baseline"

if [ "$#" -gt 0 ]; then
 mkdir -p build/native-collapse-current
 cp infinifarm.ch8 build/native-collapse-current/
 cp build/chip8.json build/native-collapse-current/chip8.json
 python3 tests/jaxe-collapse.py "$1" "$collapse_baseline"
fi
