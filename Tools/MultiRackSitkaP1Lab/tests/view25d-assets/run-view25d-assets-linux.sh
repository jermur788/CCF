#!/usr/bin/env bash
# CCF Multi-2D — Angled 2.5D Stand View realistic assets V3: native-Linux (WSL) runner.
# The legacy runner tests/view25d-slice/run-view25d-slice-edge.sh needs Windows node + wslpath + Edge; this runner keeps
# its server pattern (scratch fixture copy, XDG_DATA_HOME, flat + CCF_TEST_SYNTHETIC_SLOPE servers) but runs everything
# with native Linux node and Playwright Chromium:
#   1. Node unit tests: the two legacy procedural tests (unchanged) + the two asset tests in this directory;
#   2. the legacy CDP driver tests/view25d-slice/drive-view25d-slice.mjs UNCHANGED (EDGE -> Chromium wrapper) at 1920x1080
#      and 1280x720, flat + slope;
#   3. the asset driver drive-view25d-assets.mjs at 1920x1080 (with the 4 screenshots) and 1280x720, flat + slope;
#   4. optional: perf-view25d-assets.mjs for V3 and (if R2_P1_ROOT is set) the R2 base build, per GPU mode.
# Usage: tests/view25d-assets/run-view25d-assets-linux.sh <evidence dir outside the repository>
# Env:   CHROME (default Playwright chromium-1255), NODE (native node), DOTNET, SKIP_LEGACY=1, SKIP_ASSET_DRIVE=1,
#        PERF_GPU_MODES="swiftshader d3d12" (empty = skip perf), R2_P1_ROOT=<extracted+built base Tools/MultiRackSitkaP1Lab>
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet/dotnet}"
node_bin="${NODE:-$HOME/.local/share/vite-plus/bin/node}"
chrome="${CHROME:-$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
evidence="${1:-}"
perf_modes="${PERF_GPU_MODES-swiftshader}"

[[ -n "$evidence" ]] || { echo "STOP: pass an external evidence directory as arg 1" >&2; exit 2; }
[[ -x "$dotnet_bin" ]] || { echo "STOP: $dotnet_bin is not executable (set DOTNET)" >&2; exit 2; }
[[ -x "$node_bin" ]] || { echo "STOP: native node not found at $node_bin (set NODE)" >&2; exit 2; }
[[ -x "$chrome" ]] || { echo "STOP: Chromium not found at $chrome (set CHROME)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj" >&2; exit 2; }
mkdir -p -- "$evidence" "$evidence/legacy"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside repository" >&2; exit 2 ;; esac

log="$evidence/view25d-assets-linux.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
sanitize() { sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-view25d-assets.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"
# The legacy driver spawns process.env.EDGE with its own flags; Chromium under WSL additionally needs --no-sandbox.
printf '#!/bin/sh\nexec "%s" --no-sandbox "$@"\n' "$chrome" > "$scratch/chromium-for-legacy.sh"
chmod +x "$scratch/chromium-for-legacy.sh"

pids=()
cleanup() {
  for p in "${pids[@]:-}"; do [[ -n "$p" ]] && kill -0 "$p" 2> /dev/null && kill -KILL "$p" 2> /dev/null; done
  rm -rf -- "$scratch"
}
trap cleanup EXIT

fail=0
start_server() { # name slope_env dll url_var pid_var
  local name="$1" slope_env="$2" dll="$3" url_var="$4" pid_var="$5" url=""
  mkdir -p "$scratch/xdg-$name"
  set -m
  if [[ -n "$slope_env" ]]; then
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" CCF_TEST_SYNTHETIC_SLOPE="$slope_env" "$dotnet_bin" "$dll" "$scratch/fixture" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
  else
    ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg-$name" "$dotnet_bin" "$dll" "$scratch/fixture" ) > "$scratch/server-$name.out" 2> "$scratch/server-$name.err" &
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
run_unit() {
  local id="$1" file="$2" out rc
  out="$("$node_bin" "$p1_root/$file" 2>&1)"
  rc=$?
  printf '%s\n' "$out" | sed 's/^/UNIT /' >> "$log"
  if [[ "$rc" == 0 ]]; then say "PASS $id $file ($(printf '%s\n' "$out" | tail -1))"; else say "FAIL $id $file exit $rc"; printf '%s\n' "$out" | tail -5 | tee -a "$log"; fail=1; fi
}
drive() { # tag cmd...
  local tag="$1"; shift
  say "=== $tag ==="
  "$@" 2>&1 | sanitize | tee -a "$log"
  [[ "${PIPESTATUS[0]}" == 0 ]] || fail=1
}

say "=== ENV ==="
say "node $("$node_bin" --version); dotnet $("$dotnet_bin" --version); chromium $("$chrome" --version 2>/dev/null)"
say "=== UNIT (Node, deterministic) ==="
run_unit U01 tests/view25d-slice/test-species-geometry.mjs
run_unit U02 tests/view25d-slice/test-log-orientation.mjs
run_unit U03 tests/view25d-assets/test-asset-geometry.mjs
run_unit U04 tests/view25d-assets/test-asset-log-orientation.mjs

flat_url=""; flat_pid=""; slope_url=""; slope_pid=""
start_server flat "" "$ui_dll" flat_url flat_pid
start_server slope "slopeX=0.15,slopeZ=0.05,base=10" "$ui_dll" slope_url slope_pid

if [[ "${SKIP_LEGACY:-0}" != 1 ]]; then
  for vp in 1920x1080 1280x720; do
    drive "LEGACY DRIVE $vp (tests/view25d-slice/drive-view25d-slice.mjs, unchanged)" env EDGE="$scratch/chromium-for-legacy.sh" \
      "$node_bin" "$p1_root/tests/view25d-slice/drive-view25d-slice.mjs" --url "$flat_url" --slope-url "$slope_url" --out "$evidence/legacy" --viewport "$vp" --save-screenshots 0
  done
fi
if [[ "${SKIP_ASSET_DRIVE:-0}" != 1 ]]; then
  drive "ASSET DRIVE 1920x1080 (with screenshots)" "$node_bin" "$p1_root/tests/view25d-assets/drive-view25d-assets.mjs" --url "$flat_url" --slope-url "$slope_url" \
    --out "$evidence" --viewport 1920x1080 --save-screenshots 1 --chrome "$chrome" --gpu swiftshader
  drive "ASSET DRIVE 1280x720" "$node_bin" "$p1_root/tests/view25d-assets/drive-view25d-assets.mjs" --url "$flat_url" --slope-url "$slope_url" \
    --out "$evidence" --viewport 1280x720 --save-screenshots 0 --chrome "$chrome" --gpu swiftshader
fi
for mode in $perf_modes; do
  drive "PERF V3 $mode" "$node_bin" "$p1_root/tests/view25d-assets/perf-view25d-assets.mjs" --url "$flat_url" --label V3 --gpu "$mode" --out "$evidence" --chrome "$chrome"
done
stop_server flat "$flat_pid"
stop_server slope "$slope_pid"

if [[ -n "${R2_P1_ROOT:-}" && -n "$perf_modes" ]]; then
  r2_dll="$R2_P1_ROOT/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
  if [[ -f "$r2_dll" ]]; then
    r2_url=""; r2_pid=""
    start_server r2 "" "$r2_dll" r2_url r2_pid
    for mode in $perf_modes; do
      drive "PERF R2 $mode" "$node_bin" "$p1_root/tests/view25d-assets/perf-view25d-assets.mjs" --url "$r2_url" --label R2 --gpu "$mode" --out "$evidence" --chrome "$chrome"
    done
    stop_server r2 "$r2_pid"
  else
    say "FAIL R2 baseline build missing at $r2_dll"; fail=1
  fi
fi

say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
exit "$fail"
