#!/usr/bin/env bash
# R4 replay: does the committed test file catch the R3 candidate's handler?
# Builds a scratch copy of Tools/MultiRackSitkaP1Lab/{src/Ui,tests/tutorial-planting} and runs the R4 cases twice:
#   A. with this checkout's MultiApi.History.cs                      -> expected: all R4 cases pass
#   B. with the R3 candidate's MultiApi.History.cs (OLD_HISTORY_FILE) -> expected: the source-contract case FAILS (exit 1); the
#      runner-level cases still pass, because they model the route and the runner JS is unchanged by R4
# Nothing is written inside the repository.
#   REPO=/path/to/checkout OLD_HISTORY_FILE=/path/to/R3/MultiApi.History.cs OUT=/tmp/r4-node bash replay-node-witness.sh
set -u
: "${REPO:?}" "${OLD_HISTORY_FILE:?}" "${OUT:=/tmp/r4-node}"
TOOL=Tools/MultiRackSitkaP1Lab
for variant in fixed r3; do
  d="$OUT/$variant/$TOOL"
  rm -rf "$OUT/$variant"; mkdir -p "$d/src" "$d/tests"
  cp -r "$REPO/$TOOL/src/Ui" "$d/src/Ui"
  cp -r "$REPO/$TOOL/tests/tutorial-planting" "$d/tests/tutorial-planting"
  [ "$variant" = r3 ] && cp "$OLD_HISTORY_FILE" "$d/src/Ui/MultiApi.History.cs"
  echo "=== R4 cases with the $variant MultiApi.History.cs ==="
  (cd "$d" && CHAPTER2_R4_ONLY=1 node tests/tutorial-planting/chapter2.test.mjs 2>&1 | grep -v -E 'ExperimentalWarning|trace-warnings'; echo "exit=${PIPESTATUS[0]}")
done
