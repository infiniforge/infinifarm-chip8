#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
./build.sh megachip
node tests/mega-startup.js
node tests/mega.js
node tests/mega-capacity.js
node tests/phase1.js megachip
node tests/endurance.js megachip 100000
node tests/mega-preview.js
if [ "$#" -gt 0 ]; then tools/test-mega-native.sh "$1"; fi
