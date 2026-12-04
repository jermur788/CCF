#!/usr/bin/env bash
# R4 replay: build the harness twice (fixed handler vs the R3 parent's handler) in SCRATCH copies and run all three modes.
# Nothing is written inside the repository. Run from anywhere:
#   REPO=/path/to/CCF-checkout CORE=/path/to/SitkaLab.Core.dll DOTNET=/home/jer/.dotnet-8.0.133/dotnet \
#   OLD_REV=5ecbc320180b1ab7ccb0c1f231bf6cf7a3889af6 OUT=/tmp/r4 RACE_SECONDS=30 bash replay-csharp-witness.sh
# OLD_HISTORY_FILE=<path> may supply the parent's MultiApi.History.cs instead of `git show` (e.g. when git cannot open the checkout).
# CORE must hash to 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 (checked below).
set -u
: "${REPO:?}" "${CORE:?}" "${DOTNET:=dotnet}" "${OLD_REV:=5ecbc320180b1ab7ccb0c1f231bf6cf7a3889af6}" "${OUT:=/tmp/r4}" "${RACE_SECONDS:=30}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TOOL=Tools/MultiRackSitkaP1Lab
HIST=$TOOL/src/Ui/MultiApi.History.cs
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1

want=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
got=$(sha256sum "$CORE" | cut -d' ' -f1)
[ "$got" = "$want" ] || { echo "Core DLL hash mismatch: $got"; exit 2; }

mkdir -p "$OUT"
for variant in new old; do
  dir="$OUT/h-$variant"
  rm -rf "$dir"; mkdir -p "$dir/Tools" "$dir/Assets/ForestPrototype"
  # Scratch copy of the tool tree. Core links two CCF source files relative to the repo root, so they are copied alongside.
  cp -r "$REPO/$TOOL" "$dir/Tools/MultiRackSitkaP1Lab"
  cp "$REPO/Assets/ForestPrototype/SitkaGrowthModel.cs" "$REPO/Assets/ForestPrototype/SimulationRandom.cs" "$dir/Assets/ForestPrototype/"
  src="$dir/Tools/MultiRackSitkaP1Lab"
  if [ "$variant" = old ]; then
    if [ -n "${OLD_HISTORY_FILE:-}" ]; then cp "$OLD_HISTORY_FILE" "$src/src/Ui/MultiApi.History.cs"
    else git -c safe.directory='*' -C "$REPO" show "$OLD_REV:$HIST" > "$src/src/Ui/MultiApi.History.cs" || exit 3; fi
  fi
  rm -f "$src/src/Ui/Program.cs"                       # the harness supplies Main
  cp "$HERE/HistoryYearAtomicityHarness.cs.txt" "$src/src/Ui/R4Harness.cs"
  (cd "$src" && "$DOTNET" build src/Ui/SitkaP1.Ui.csproj -c Release --artifacts-path "$OUT/art-$variant" \
      -p:P0CorePath="$CORE" -p:TreatWarningsAsErrors=false > "$OUT/harness-build-$variant.log" 2>&1)
  echo "[$variant] harness build exit=$? ($(grep -E 'Warning\(s\)|Error\(s\)' "$OUT/harness-build-$variant.log" | tr -s ' ' | tr '\n' ' '))"
done

run() { "$DOTNET" "$OUT/art-$1/bin/SitkaP1.Ui/release/sitkap1-ui.dll" "${@:2}"; }

for variant in new old; do run $variant contract > "$OUT/contract-$variant.txt" 2>&1; echo "[$variant] contract exit=$?"; done
if diff -u "$OUT/contract-old.txt" "$OUT/contract-new.txt" > "$OUT/contract.diff"; then
  echo "CONTRACT: fixed and R3-parent handlers are byte-identical on every case (status, normalised body hash, planting kinds)"
else
  echo "CONTRACT: DIFFERENCES"; cat "$OUT/contract.diff"
fi
echo "--- contract matrix (fixed build) ---"; cat "$OUT/contract-new.txt"

for variant in old new; do
  echo "=== gate [$variant handler] ==="; run $variant gate 2>&1
done
for pause in ${RACE_PAUSES:-4 12}; do
  for variant in old new; do
    echo "=== race [$variant handler] ($RACE_SECONDS s, restorer pause 0..${pause} ms) ==="; run $variant race "$RACE_SECONDS" "$pause" 2>&1
  done
done
