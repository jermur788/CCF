#!/usr/bin/env bash
# CCF Multi-2D — Angled 2.5D Stand View slice: native-Linux runner (no Windows node, no wslpath, no Edge).
# Same server pattern as run-view25d-slice-edge.sh (scratch fixture copy, XDG_DATA_HOME per server, flat + a
# CCF_TEST_SYNTHETIC_SLOPE server), but everything runs on the Linux node in PATH and a Chromium binary:
#   1. the deterministic Node unit tests U01-U31 (procedural species / logs, Scots pine, workshop deadwood / regen packs,
#      the shared opening-introduction helper, the walking path / gravel road layer, the Option 3 countryside surround,
#      and the playtest fixes: realistic Sitka / oak / beech, earthy central rack vs outside gravel, hedge entrance, badges,
#      plus the nav / regen slice: Regeneration light overlay, no procedural flash, strategy-game camera controls, and the
#      Crop Tree inspection inside the stand view; U26 Earth-and-stone hedgerow banks; U27 Sitka spruce Pass 7 (3 single-tier forms);
#      U28 sessile oak Pass 5 (woodland + open-grown masters, COLOR_0 preservation, Option (a) open-grown scaling);
#      U29 European beech Pass 5 (woodland + open-grown, one full-quality tier); U30 per-mount scene material reuse;
#      U31 oak and Sitka stem joints in stand and inspection copies);
#   2. drive-view25d-slice.mjs (EDGE -> Chromium wrapper with --no-sandbox) at each viewport in VIEWPORTS.
# The driver closes the Three-Page Opening Introduction through its real buttons and bootstraps a blank start through the
# standard woodland/new path, so a fresh server no longer times out at "fresh 2D load".
# Usage: tests/view25d-slice/run-view25d-slice-linux.sh <evidence dir outside the repository>
# Env:   CHROME (default /usr/bin/chromium), DOTNET (default dotnet in PATH), NODE (default node in PATH),
#        VIEWPORTS (default "1920x1080"), DRIVER_ARGS (extra driver flags, e.g. "--only-workshop 1"),
#        SAVE_SCREENSHOTS (default 1 for the first viewport), SKIP_UNIT=1, SKIP_DRIVE=1.
#        VIEW25D_ANGLE (default swiftshader; 'gl' runs the driver's Chromium on the host GPU, e.g. with
#        DRIVER_ARGS="--perf-only 1" for the pan / orbit frame-time pass).
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$(command -v dotnet || true)}"
node_bin="${NODE:-$(command -v node || true)}"
chrome="${CHROME:-/usr/bin/chromium}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
viewports="${VIEWPORTS:-1920x1080}"
evidence="${1:-}"

[[ -n "$evidence" ]] || { echo "STOP: pass an external evidence directory as arg 1" >&2; exit 2; }
[[ -n "$node_bin" && -x "$node_bin" ]] || { echo "STOP: node not found (set NODE)" >&2; exit 2; }
mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside repository" >&2; exit 2 ;; esac

log="$evidence/view25d-slice-linux.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
fail=0

run_unit() {
  local id="$1" file="$2" out rc
  out="$("$node_bin" "$p1_root/tests/view25d-slice/$file" 2>&1)"
  rc=$?
  printf '%s\n' "$out" | sed 's/^/UNIT /' >> "$log"
  if [[ "$rc" == 0 ]]; then say "PASS $id $file ($(printf '%s\n' "$out" | tail -1))"; else say "FAIL $id $file exit $rc"; printf '%s\n' "$out" | tail -15 | sed 's/^/  /' | tee -a "$log"; fail=1; fi
}
if [[ "${SKIP_UNIT:-0}" != 1 ]]; then
  say "=== UNIT (Node $("$node_bin" --version), deterministic) ==="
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
  # Playtest nav / regen slice (2026-12-07): Regeneration light overlay, no procedural flash, strategy camera controls.
  run_unit U22 test-light-overlay.mjs
  run_unit U23 test-tree-readiness-no-flash.mjs
  run_unit U24 test-camera-controls.mjs
  # Crop Tree inspection inside the stand view (2026-12-08): fly-in, exact fade restore, disposal over 20 cycles.
  run_unit U25 test-instand-inspection.mjs
  # Earth-and-stone hedgerow banks (Pass 2): HEDGEBANK payload, alpha-to-coverage foliage, bank layout through the hedgerow
  # trees, end-caps, ground contact, single-tier culling, disposal and the adapter lifecycle.
  run_unit U26 test-hedgerow-foundation.mjs
  # Sitka spruce Pass 7 (2026-12-14): three single-tier full-detail GLBs, deduplicated 1k/2k PNGs, exact manifest refs,
  # +X edge facing, cold-mount deadwood guard, picking / diagnostics, TREES failure fallback.
  run_unit U27 test-sitka-pass7.mjs
  # Sessile oak Pass 5 (2026-12-14): two single-tier master GLBs (29,316 / 35,232), deduplicated maps, COLOR_0
  # preservation + vertexColors, Option (a) open-grown scaling fix, adjoining-racks boundary rule, cold-mount deadwood, picking / diagnostics.
  run_unit U28 test-oak-pass5.mjs
  # European beech Pass 5 (2026-12-14; replaces the Pass 4 R6 suite, R6 stays the packer's --beech-pass 4 fallback): the woodland
  # and exposed open-grown GLBs at one full-quality tier (pins, display references, four shared PNGs embedded once, P4 fallback
  # record), open-grown only at true exposed rack boundaries (adjoining / internal rack boundaries stay woodland), engine-driven
  # Trunk / Crown scaling, shared materials, cold-mount beech deadwood, drawn-tier picking / diagnostics, hedgerow beeches on the
  # woodland form with the sprays inside the clearance envelope, TREES failure fallback.
  run_unit U29 test-beech-pass5.mjs
  # Wave 2 Repair 2 (F-08, 2026-12-12): scene rebuilds reuse the mount's ground, rack border / grid, MG line and competitor-badge
  # materials (no WebGL program release and recompile per rebuild); mount teardown releases them exactly once.
  run_unit U30 test-scene-material-reuse.mjs
  run_unit U31 test-oak-sitka-joints.mjs
fi

if [[ "${SKIP_DRIVE:-0}" == 1 ]]; then
  say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
  exit "$fail"
fi

[[ -n "$dotnet_bin" && -x "$dotnet_bin" ]] || { echo "STOP: dotnet not found (set DOTNET)" >&2; exit 2; }
[[ -x "$chrome" ]] || { echo "STOP: Chromium not found at $chrome (set CHROME)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj" >&2; exit 2; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-view25d-linux.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"
# The driver spawns process.env.EDGE with its own flags; a sandbox-less wrapper keeps it working in containers / CI.
printf '#!/bin/sh\nexec "%s" --no-sandbox "$@"\n' "$chrome" > "$scratch/chromium-for-driver.sh"
chmod +x "$scratch/chromium-for-driver.sh"

pids=()
cleanup() {
  for p in "${pids[@]:-}"; do [[ -n "$p" ]] && kill -0 "$p" 2> /dev/null && kill -KILL "$p" 2> /dev/null; done
  rm -rf -- "$scratch"
}
trap cleanup EXIT

start_server() { # name slope_env url_var pid_var
  local name="$1" slope_env="$2" url_var="$3" pid_var="$4" url=""
  mkdir -p "$scratch/xdg-$name"
  set -m
  if [[ -n "$slope_env" ]]; then
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" CCF_TEST_SYNTHETIC_SLOPE="$slope_env" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
  else
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
  fi
  local pid=$!
  set +m
  pids+=("$pid")
  for _ in $(seq 1 300); do
    url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server-$name.out" | head -1 || true)"
    [[ -n "$url" ]] && break
    kill -0 "$pid" 2> /dev/null || break
    sleep 0.1
  done
  [[ -n "$url" ]] || { say "FAIL S01-$name server printed no launch URL"; exit 1; }
  printf -v "$url_var" '%s' "${url%/}/multi"
  printf -v "$pid_var" '%s' "$pid"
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

flat_url="" flat_pid="" slope_url="" slope_pid=""
start_server flat "" flat_url flat_pid
start_server slope "slopeX=0.15,slopeZ=0.05,base=10" slope_url slope_pid

first=1
for vp in $viewports; do
  shots="${SAVE_SCREENSHOTS:-$first}"
  say "=== DRIVE $vp (Chromium $("$chrome" --version 2> /dev/null | head -1)) ==="
  # shellcheck disable=SC2086
  EDGE="$scratch/chromium-for-driver.sh" "$node_bin" "$p1_root/tests/view25d-slice/drive-view25d-slice.mjs" --url "$flat_url" --slope-url "$slope_url" \
    --out "$evidence" --viewport "$vp" --save-screenshots "$shots" ${DRIVER_ARGS:-} 2>&1 | sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log"
  [[ "${PIPESTATUS[0]}" == 0 ]] || fail=1
  first=0
done

stop_server flat "$flat_pid"
stop_server slope "$slope_pid"
pids=()

say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
exit "$fail"
