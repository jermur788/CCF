#!/usr/bin/env bash
# CCF Multi-2D — Angled 2.5D management graphics (spec multi-2d-view25d-management-graphics-v1): native-Linux runner.
# Pattern from tests/view25d-assets/run-view25d-assets-linux.sh: scratch fixture copy, own XDG_DATA_HOME per server, flat +
# CCF_TEST_SYNTHETIC_SLOPE servers, native node + Playwright Chromium (SwiftShader WebGL2). Runs:
#   1. Node unit checks (test-mg-units.mjs);
#   2. the MG driver (drive-mg.mjs) at 1920x1080 and 1280x720 (screenshots into the evidence dir);
#   3. the selection-polish driver (drive-selection.mjs, CCF-2D-25D-SELECTION-20261202) at each viewport: hover cursor,
#      right / middle quick marks, focal vs competitor shading and its two 1920x1080 captures;
#   3b. the UI & map controls driver (drive-ui-controls.mjs) at each viewport: Habitat Tree designation, candidate halos and
#      the Prev / Next stepper, the batch-prune quote and queue, the T overhead snap and the thinning delta header;
#   4. optional MG-13 performance comparison (perf-mg.mjs) of a baseline build vs this build, same fixture and camera;
#   5. optional real X11 mouse input (CCF-2D-25D-QUICKMARK-20261202): run-real-input-linux.sh per browser in REAL_INPUT
#      (headed browser on a private X display, clicks sent with xdotool), results under <evidence>/real-input.
# Usage: bash tests/view25d-management-graphics/run-mg-linux.sh <evidence dir outside the repository>
# Env:   CHROME, NODE, DOTNET, VIEWPORTS ("1920x1080 1280x720"), SKIP_DRIVE=1, CANOPY_OUT (dir for the four canopy-*.png
#        captures, default <evidence>/canopy; must be outside the repository), SKIP_MG_DRIVE=1, SKIP_SELECTION=1,
#        SELECTION_OUT (dir for the two selection-pre-crop-*.png captures, default <evidence>/selection; outside the repo),
#        SKIP_UI_CONTROLS=1,
#        BASELINE_DLL=<sitkap1-ui.dll built from the baseline commit> (enables perf), PERF_LABEL_BASELINE / PERF_LABEL_CANDIDATE,
#        REAL_INPUT="chromium firefox" (enables step 5; needs xdotool and Xvfb, or Xephyr plus a host DISPLAY)
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$(command -v dotnet)}"
node_bin="${NODE:-$HOME/.local/share/vite-plus/js_runtime/node/26.13.1/bin/node}"
chrome="${CHROME:-$HOME/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
evidence="${1:-}"
viewports="${VIEWPORTS:-1920x1080 1280x720}"
canopy_out="${CANOPY_OUT:-${1:-}/canopy}"
selection_out="${SELECTION_OUT:-${1:-}/selection}"

[[ -n "$evidence" ]] || { echo "STOP: pass an external evidence directory as arg 1" >&2; exit 2; }
[[ -x "$dotnet_bin" ]] || { echo "STOP: dotnet not found (set DOTNET)" >&2; exit 2; }
[[ -x "$node_bin" ]] || { echo "STOP: native node not found at $node_bin (set NODE)" >&2; exit 2; }
[[ -x "$chrome" ]] || { echo "STOP: Chromium not found at $chrome (set CHROME)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: dotnet build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }
mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac
mkdir -p -- "$canopy_out"
case "$(cd "$canopy_out" && pwd -P)/" in "$repo"/*) echo "STOP: canopy capture dir is inside the repository" >&2; exit 2 ;; esac
mkdir -p -- "$selection_out"
case "$(cd "$selection_out" && pwd -P)/" in "$repo"/*) echo "STOP: selection capture dir is inside the repository" >&2; exit 2 ;; esac

log="$evidence/view25d-management-graphics.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
sanitize() { sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-view25d-mg.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"

pids=()
cleanup() {
  for p in "${pids[@]:-}"; do [[ -n "$p" ]] && kill -0 "$p" 2> /dev/null && kill -KILL "$p" 2> /dev/null; done
  rm -rf -- "$scratch"
}
trap cleanup EXIT

fail=0
start_server() { # name slope_env dll url_var pid_var
  local name="$1" slope_env="$2" dll="$3" url_var="$4" pid_var="$5" url=""
  mkdir -p "$scratch/xdg-$name" "$scratch/fx-$name"
  cp -r -- "$scratch/fixture/." "$scratch/fx-$name/"
  set -m
  if [[ -n "$slope_env" ]]; then
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" CCF_TEST_SYNTHETIC_SLOPE="$slope_env" "$dotnet_bin" "$dll" "$scratch/fx-$name" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
  else
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" "$dotnet_bin" "$dll" "$scratch/fx-$name" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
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
drive() { # tag cmd...
  local tag="$1"; shift
  say "=== $tag ==="
  "$@" 2>&1 | sanitize | tee -a "$log"
  [[ "${PIPESTATUS[0]}" == 0 ]] || fail=1
}

say "=== ENV ==="
say "node $("$node_bin" --version); dotnet runtime via $dotnet_bin; chromium $("$chrome" --version 2>/dev/null); HEAD $(git -C "$repo" rev-parse HEAD)"
say "=== UNIT (Node, deterministic) ==="
unit_out="$("$node_bin" "$p1_root/tests/view25d-management-graphics/test-mg-units.mjs" 2>&1)"; unit_rc=$?
printf '%s\n' "$unit_out" | sed 's/^/UNIT /' >> "$log"
if [[ "$unit_rc" == 0 ]]; then say "PASS U01 test-mg-units.mjs ($(printf '%s\n' "$unit_out" | tail -1))"; else say "FAIL U01 test-mg-units.mjs exit $unit_rc"; printf '%s\n' "$unit_out" | tail -8 | tee -a "$log"; fail=1; fi

if [[ "${SKIP_DRIVE:-0}" != 1 ]]; then
  flat_url=""; flat_pid=""; slope_url=""; slope_pid=""
  start_server flat "" "$ui_dll" flat_url flat_pid
  start_server slope "slopeX=0.15,slopeZ=0.05,base=10" "$ui_dll" slope_url slope_pid
  for vp in $viewports; do
    if [[ "${SKIP_MG_DRIVE:-0}" != 1 ]]; then
      drive "MG DRIVE $vp" "$node_bin" "$p1_root/tests/view25d-management-graphics/drive-mg.mjs" --url "$flat_url" --slope-url "$slope_url" \
        --out "$evidence" --viewport "$vp" --save-screenshots 1 --chrome "$chrome" --canopy-out "$canopy_out"
    fi
    if [[ "${SKIP_SELECTION:-0}" != 1 ]]; then
      drive "SELECTION DRIVE $vp" "$node_bin" "$p1_root/tests/view25d-management-graphics/drive-selection.mjs" --url "$flat_url" \
        --out "$evidence" --viewport "$vp" --shot-out "$selection_out" --chrome "$chrome"
    fi
    if [[ "${SKIP_UI_CONTROLS:-0}" != 1 ]]; then
      drive "UI CONTROLS DRIVE $vp" "$node_bin" "$p1_root/tests/view25d-management-graphics/drive-ui-controls.mjs" --url "$flat_url" \
        --out "$selection_out" --viewport "$vp" --chrome "$chrome"
    fi
  done
  stop_server flat "$flat_pid"
  stop_server slope "$slope_pid"
fi

if [[ -n "${BASELINE_DLL:-}" ]]; then
  [[ -f "$BASELINE_DLL" ]] || { say "FAIL P00 baseline dll missing: $BASELINE_DLL"; exit 1; }
  for side in baseline candidate; do
    dll="$ui_dll"; label="${PERF_LABEL_CANDIDATE:-candidate}"
    if [[ "$side" == baseline ]]; then dll="$BASELINE_DLL"; label="${PERF_LABEL_BASELINE:-baseline}"; fi
    purl=""; ppid=""
    start_server "perf-$side" "" "$dll" purl ppid
    drive "MG-13 PERF $label" "$node_bin" "$p1_root/tests/view25d-management-graphics/perf-mg.mjs" --url "$purl" --label "$label" --out "$evidence" --chrome "$chrome"
    stop_server "perf-$side" "$ppid"
  done
fi

if [[ -n "${REAL_INPUT:-}" ]]; then
  for browser in $REAL_INPUT; do
    say "=== REAL X11 INPUT $browser ==="
    ri_out="$(BROWSER="$browser" CHROME="$chrome" NODE="$node_bin" DOTNET="$dotnet_bin" bash "$p1_root/tests/view25d-management-graphics/run-real-input-linux.sh" "$evidence/real-input" verify 2>&1)"; ri_rc=$?
    printf '%s\n' "$ri_out" | grep -E '^(PASS|FAIL) ' | tee -a "$log"
    printf '%s\n' "$ri_out" | grep -E 'REAL-INPUT (SUMMARY|OVERALL)' | sed 's/^/INFO /' | tee -a "$log"
    [[ "$ri_rc" == 0 ]] || fail=1
  done
fi

say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
exit "$fail"
