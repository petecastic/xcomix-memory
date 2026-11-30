#!/usr/bin/env bash
# Rebuild coinjar/app.js from coinjar/src. Needs: npm i esbuild@0.24 @solana/web3.js@1.98.0 buffer (in $DEPS).
set -euo pipefail
DEPS="${DEPS:-/tmp/cjbuild}"
cd "$(dirname "$0")"
NODE_PATH="$DEPS/node_modules" "$DEPS/node_modules/.bin/esbuild" app.js --bundle --format=esm --platform=browser \
  --minify --target=es2020 --define:global=globalThis --inject:./buffer-shim.js --outfile=../app.js
