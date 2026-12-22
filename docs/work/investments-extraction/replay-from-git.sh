#!/bin/bash
# Usage: bash replay-from-git.sh NEW_OUTPUT_DIR LOCAL_DEPENDENCIES
set -euo pipefail
if [[ $# -ne 2 ]]; then
  echo "Usage: bash replay-from-git.sh NEW_OUTPUT_DIR LOCAL_DEPENDENCIES" >&2
  exit 2
fi
output=$1
deps=$(cd "$2" && pwd -P)
qa=$(cd "$(dirname "$0")" && pwd -P)
repo=$(git -C "$qa" rev-parse --show-toplevel)
tailwind_sha=176e894661aa9cdc9a5cba6c720044cbbf7b8bd80d1c9a142a7c24b1b6c50d15
actual_sha=$(shasum -a 256 "$deps/tailwind.js" | cut -d ' ' -f 1)
[[ "$actual_sha" = "$tailwind_sha" ]] || { echo "Tailwind fixture SHA-256 mismatch" >&2; exit 1; }
node -e 'const assert = require("node:assert/strict"); require("node:sqlite"); assert.equal(process.versions.node.split(".")[0], "24"); assert.equal(require(process.argv[1]).version, "1.66.1");' \
  "$deps/qa/node_modules/playwright-core/package.json"

# Refuse an existing output directory to avoid overwriting any evidence.
mkdir "$output"
output=$(cd "$output" && pwd -P)
for pair in base:f7f442c lock:4ccf664 candidate:7a06fc7; do
  name=${pair%%:*}
  rev=${pair#*:}
  build="$output/$name"
  mkdir "$build"
  git -C "$repo" archive "$rev" | tar -x -C "$build"
  (
    cd "$build"
    npm ci --no-audit --no-fund
    npm run check
    if [[ "$name" != lock ]]; then
      VITE_HOUSEHOLD_STAGING=true ./node_modules/.bin/vite build --outDir household-preview/dist
      ln -s ../node_modules household-preview/node_modules
    fi
  ) 2>&1 | tee "$output/$name-build.log"
done
bash "$qa/replay-v2.sh" "$output/base" "$output/candidate" "$output/lock" \
  "$qa" "$output/evidence" "$deps" | tee "$output/browser.log"

for name in base candidate; do
  (
    cd "$output/$name"
    mkdir -p docs/work/investments-extraction
    cp "$qa/local-contracts.ts" docs/work/investments-extraction/
    ./node_modules/.bin/esbuild docs/work/investments-extraction/local-contracts.ts \
      --bundle --platform=node --format=esm --outfile=local-contracts.mjs
    node local-contracts.mjs "$output/evidence/$name/io-FIFO-1440x900.json"
  ) > "$output/evidence/$name/local-contracts.json"
done
node "$qa/compare-final.cjs" "$output/evidence/base/local-contracts.json" \
  "$output/evidence/candidate/local-contracts.json" | tee "$output/contracts.log"
