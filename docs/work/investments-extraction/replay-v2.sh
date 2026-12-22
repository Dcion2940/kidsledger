#!/bin/bash
# Usage: bash replay-v2.sh BASE CANDIDATE LOCK QA_DIR EVIDENCE_DIR LOCAL_DEPENDENCIES
set -euo pipefail
base=$1
candidate=$2
lock=$3
qa=$4
evidence=$5
deps=$6
run() {
  node "$qa/comparison-final.cjs" "$1" "$deps/qa/node_modules/playwright-core" "$deps/tailwind.js" "$evidence/$2" "$3" "${4:-FIFO}" --complete
}
pair() {
  local first=$1 second=$2 mode=$3 compare=$4 strategy=${5:-FIFO} size
  for size in 1440x900 390x550; do
    node "$qa/$compare.cjs" "$evidence/$first/$mode-$strategy-$size.json" "$evidence/$second/$mode-$strategy-$size.json"
  done
}
for mode in bootstrap-serial bootstrap-overlap anonymous-settled; do
  run "$base" base "$mode"
  run "$candidate" candidate "$mode"
  pair base candidate "$mode" assert-controlled-init
done
for mode in io empty bootstrap-failure read-failure; do
  run "$base" base "$mode"
  run "$candidate" candidate "$mode"
  pair base candidate "$mode" compare-final
done
for strategy in FIFO LOWEST_COST SPECIFIC; do
  run "$base" base baseline "$strategy"
  run "$candidate" candidate baseline "$strategy"
  pair base candidate baseline compare-final "$strategy"
done
run "$lock" lock lock
run "$candidate" candidate lock
pair lock candidate lock compare-final
run "$base/household-preview" base household
run "$candidate/household-preview" candidate household
pair base candidate household compare-final
