#!/bin/sh
set -eu
cd "$(dirname "$0")"
node tools/build.js "${1:-all}"
