#!/bin/sh
# Optional argument: an existing native JAXE Libretro core.
set -eu
cd "$(dirname "$0")/.."
./build.sh all
node tests/phase1.js xo
node tests/startup.js xo
node tests/xo.js
node tests/xo-capacity.js
node tests/endurance.js xo 100000
node tests/preview.js
if [ "$#" -gt 0 ]; then
 python3 tests/jaxe-startup.py "$1" --xo
fi
