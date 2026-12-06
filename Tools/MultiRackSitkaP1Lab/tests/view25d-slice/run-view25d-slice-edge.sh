#!/usr/bin/env bash
# CCF Multi-2D — Angled 2.5D Stand View (Three.js) First Playable Slice targeted Edge CDP runner.
# Runs drive-view25d-slice.mjs at both 1920x1080 and 1280x720 against both a flat server and a CCF_TEST_SYNTHETIC_SLOPE server.
# Asset pass v2: also runs the two deterministic Node unit tests (species geometry, log orientation) first, and the
# 1920x1080 drive saves the 4 mixed-species screenshots (Phase E). Unit-test detail lines are prefixed "UNIT " so the
# summary PASS/FAIL count holds one line per unit-test file (U01-U21) plus the driver and server checks.
# Scots pine plug-in: U03 (test-scots-pine-assets.mjs) covers the Pass 3 pine payload, asset render path, exact transforms,
# two-tone bark materials, pick proxies and exactly-once disposal; U04 (test-scots-pine-picking.mjs) raycasts opaque pine
# bark against the pick list; U05 (test-scots-pine-readiness.mjs) covers pending / pine-failure readiness (mock Image);
# U06 (test-scots-pine-adapter-readiness.mjs) mounts the real adapter and releases CORE / pine images separately;
# U07 (test-scots-pine-driver-guard.mjs) runs the driver's pine helpers against mocked diagnostics (hard preconditions).
# Workshop packs (view25d-deadwood-regen-v1): U08 payload / provenance / texture dedup, U09 deadwood wiring (stumps, brash,
# snags + LOD, logs), U10 regen wiring (saplings, seedlings, shelters, undergrowth), U11 readiness / failure isolation /
# exactly-once disposal, U12 the shared opening-introduction helper used by the driver. Native Linux: run-view25d-slice-linux.sh.
# Walking path / gravel road layer: U13 (test-paths-road-assets.mjs) covers the PATHS-ROAD payload integrity, decode, materials
# and exactly-once disposal; U14 (test-paths-road-layout.mjs) covers the layout derivation, trunk gating, ground contact,
# strip replacement / relief-skin holes, non-pickable meshes and the buildStandScene diagnostics.
# Option 3 countryside surround (presentation only): U15 (test-surround-layout.mjs) covers the deterministic layout, the
# continuous perimeter hedge on all four sides outside the stand, no survey line / pegs, North-up / East-right and the muted
# palette; U16 (test-surround-isolation.mjs) the module boundary, unchanged frame / stand counts, ground below the stand floor
# and no overlap with the path / road footprints; U17 (test-surround-disposal.mjs) exactly-once disposal of the layer and the
# shared assets, rebuild cycles and the mounted adapter's stand switch / destroy.
# Playtest fixes (view25d-playtest-fixes-20261205): U18 (test-realistic-trees.mjs) the realistic Sitka / oak / beech payload,
# in-place replacement, engine-driven scaling + ground contact, readiness and exactly-once disposal; U19 (test-rack-earth.mjs)
# the earthy central rack (rack-earth material, rut UVs, brash feathering) vs the outside-only grey gravel access road;
# U20 (test-hedge-entrance.mjs) the 4.5-5.5 m hedge entrance with rounded ends in line with the rack; U21
# (test-competitor-badges.mjs) the ranked 1-5 competitor badges (engine order, state sync, non-pickable, disposal).
# Review round 1: P08 clicks a competitor in the 2.5D view; Phase F (driver --perf-only 1, VIEW25D_ANGLE=gl) times pan / orbit
# on the host GPU (the Linux runner was used for it; Edge keeps its default renderer).
# Usage: tests/view25d-slice/run-view25d-slice-edge.sh <evidence-dir outside the repository>
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet/dotnet}"
node_win="${NODE_WIN:-/mnt/c/Program Files/nodejs/node.exe}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
evidence="${1:-}"

[[ -n "$evidence" ]] || { echo "STOP: pass an external evidence directory as arg 1" >&2; exit 2; }
[[ -x "$dotnet_bin" ]] || { echo "STOP: $dotnet_bin is not executable (set DOTNET)" >&2; exit 2; }
[[ -x "$node_win" ]] || { echo "STOP: Windows node not found at $node_win (set NODE_WIN)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside repository" >&2; exit 2 ;; esac

evidence_win="$(wslpath -w "$evidence")"
driver_win="$(wslpath -w "$p1_root/tests/view25d-slice/drive-view25d-slice.mjs")"
log="$evidence/view25d-slice-edge.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-view25d-edge.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"

flat_pid=""
slope_pid=""
cleanup() {
  for p in "$flat_pid" "$slope_pid"; do
    if [[ -n "$p" ]] && kill -0 "$p" 2> /dev/null; then kill -KILL "$p" 2> /dev/null || true; fi
  done
  rm -rf -- "$scratch"
}
trap cleanup EXIT

start_server() {
  local name="$1" slope_env="${2:-}" pid_var="$3" url_var="$4"
  mkdir -p "$scratch/xdg-$name"
  set -m
  if [[ -n "$slope_env" ]]; then
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" CCF_TEST_SYNTHETIC_SLOPE="$slope_env" \
        "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
  else
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" \
        "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
  fi
  local pid=$!
  set +m
  local url=""
  for _ in $(seq 1 300); do
    url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server-$name.out" | head -1 || true)"
    [[ -n "$url" ]] && break
    kill -0 "$pid" 2> /dev/null || break
    sleep 0.1
  done
  [[ -n "$url" ]] || { say "FAIL S01-$name server printed no launch URL"; exit 1; }
  printf -v "$pid_var" '%s' "$pid"
  printf -v "$url_var" '%s' "${url%/}/multi"
  say "SERVER $name started"
}

stop_server() {
  local name="$1" pid="$2" rc=0
  kill -INT "$pid" 2> /dev/null || true
  for _ in $(seq 1 150); do kill -0 "$pid" 2> /dev/null || break; sleep 0.1; done
  if kill -0 "$pid" 2> /dev/null; then kill -KILL "$pid" 2> /dev/null || true; fail=1; say "FAIL Z01-$name did not stop on SIGINT"; fi
  wait "$pid" 2> /dev/null || rc=$?
  if [[ "$rc" == 0 ]]; then say "PASS Z01-$name stopped cleanly on SIGINT"; else say "FAIL Z01-$name exit $rc"; fail=1; fi
  if [[ -s "$scratch/server-$name.err" ]]; then say "FAIL Z02-$name stderr non-empty"; sed 's/^/  /' "$scratch/server-$name.err" | tee -a "$log"; fail=1; else say "PASS Z02-$name stderr empty"; fi
}

fail=0
flat_url=""
slope_url=""

# Unit tests import the vendored ES modules, which Windows node cannot resolve from a \\wsl.localhost path
# (package-scope lookup fails), so they run on the Linux node in PATH (set NODE_UNIT to override).
node_unit="${NODE_UNIT:-$(command -v node || true)}"
[[ -n "$node_unit" && -x "$node_unit" ]] || { echo "STOP: Linux node not found for unit tests (set NODE_UNIT)" >&2; exit 2; }

run_unit() {
  local id="$1" file="$2" out rc
  out="$("$node_unit" "$p1_root/tests/view25d-slice/$file" 2>&1)"
  rc=$?
  printf '%s\n' "$out" | sed 's/^/UNIT /' | tee -a "$log" > /dev/null
  if [[ "$rc" == 0 ]]; then say "PASS $id $file ($(printf '%s\n' "$out" | tail -1))"; else say "FAIL $id $file exit $rc"; fail=1; fi
}
say "=== UNIT (Node, deterministic) ==="
run_unit U01 test-species-geometry.mjs
run_unit U02 test-log-orientation.mjs
run_unit U03 test-scots-pine-assets.mjs
run_unit U04 test-scots-pine-picking.mjs
run_unit U05 test-scots-pine-readiness.mjs
run_unit U06 test-scots-pine-adapter-readiness.mjs
run_unit U07 test-scots-pine-driver-guard.mjs
run_unit U08 test-workshop-payload.mjs
run_unit U09 test-workshop-deadwood.mjs
run_unit U10 test-workshop-regen.mjs
run_unit U11 test-workshop-readiness.mjs
run_unit U12 test-intro-opening-helper.mjs
run_unit U13 test-paths-road-assets.mjs
run_unit U14 test-paths-road-layout.mjs
run_unit U15 test-surround-layout.mjs
run_unit U16 test-surround-isolation.mjs
run_unit U17 test-surround-disposal.mjs
run_unit U18 test-realistic-trees.mjs
run_unit U19 test-rack-earth.mjs
run_unit U20 test-hedge-entrance.mjs
run_unit U21 test-competitor-badges.mjs

start_server flat "" flat_pid flat_url
start_server slope "slopeX=0.15,slopeZ=0.05,base=10" slope_pid slope_url

say "=== DRIVE 1920x1080 (with screenshots) ==="
"$node_win" "$driver_win" --url "$flat_url" --slope-url "$slope_url" --out "$evidence_win" --viewport 1920x1080 --save-screenshots 1 2>&1 \
  | sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log" || fail=1

say "=== DRIVE 1280x720 ==="
"$node_win" "$driver_win" --url "$flat_url" --slope-url "$slope_url" --out "$evidence_win" --viewport 1280x720 --save-screenshots 0 2>&1 \
  | sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log" || fail=1

stop_server flat "$flat_pid"; flat_pid=""
stop_server slope "$slope_pid"; slope_pid=""

say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
exit "$fail"
