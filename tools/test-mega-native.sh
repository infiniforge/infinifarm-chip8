#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ "$#" -ne 1 ]; then
 echo 'Usage: tools/test-mega-native.sh /path/to/cadmium/source' >&2
 exit 2
fi
cadmium_source=$1
mkdir -p build
clang++ -std=c++20 -O2 -I "$cadmium_source/src/emulation" tests/mega-native.cpp \
 "$cadmium_source/src/emulation/chip8rsm8k1detail.cpp" \
 "$cadmium_source/src/emulation/chip8rsm8k1tables.cpp" -o build/mega-native
node tests/mega-native.js
