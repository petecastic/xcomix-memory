#!/usr/bin/env bash
# Rebuild volcano/app.js from volcano/src. Needs esbuild, @solana/web3.js, @solana/spl-token, buffer.
#   DEPS=/tmp/volcano-build ./build.sh
set -euo pipefail
DEPS="${DEPS:-/tmp/volcano-build}"
cd "$(dirname "$0")"
NODE_PATH="$DEPS/node_modules" "$DEPS/node_modules/.bin/esbuild" app.js --bundle --format=esm --platform=browser \
  --minify --target=es2020 --define:global=globalThis --inject:./buffer-shim.js --outfile=../app.js
