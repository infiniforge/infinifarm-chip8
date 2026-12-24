#!/bin/sh
# Rebuild the pre-optimization milestone separately; never alter this checkout.
set -eu
cd "$(dirname "$0")/.."
bench_dir=$(mktemp -d "${TMPDIR:-/tmp}/infinifarm-benchmark.XXXXXX")
trap 'rm -rf "$bench_dir"' EXIT HUP INT TERM
git archive 9e02b05 | tar -x -C "$bench_dir"
./build.sh all
for target in chip8 schip; do
 node "$bench_dir/tools/build.js" "$target"
 cp "$bench_dir/build/$target.json" "$bench_dir/$target.json"
 FARM_ARTIFACT_DIR="$bench_dir" node tests/profile.js "$target" baseline > "build/$target-baseline.log"
 node tests/profile.js "$target" optimized > "build/$target-optimized.log"
done
node tools/compare-profile.js
