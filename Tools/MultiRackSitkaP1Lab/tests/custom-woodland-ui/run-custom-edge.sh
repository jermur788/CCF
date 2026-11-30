#!/usr/bin/env bash
# Full Custom Woodland Builder Part 2 — real headless Edge acceptance suite.
# Runs the builder and V3 Save/Load at 1920x1080 and 1280x720, each against a fresh server process, then a real
# process restart and Load from the same save folder.
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet-8.0.133/dotnet}"
node_win="${NODE_WIN:-/mnt/c/Program Files/nodejs/node.exe}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
fixture="$p1_root/fixtures/derived/p1d-30m-sitka-adult-v1.sitkap1fx.json"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
evidence="${1:-/mnt/c/Users/$USER/AppData/Local/Temp/ccf-custom-woodland-edge-$stamp}"

# NODE=<Linux node> runs the driver under Linux node instead of Windows node; it then needs EDGE=<launcher> that accepts
# Chromium flags and exposes the CDP port on Linux 127.0.0.1 (for example an out-of-repo relay to Windows Edge).
# CWB_VIEWPORTS limits the viewports, e.g. CWB_VIEWPORTS="1920 1080 vp1920" for a targeted 1920x1080 run.
linux_node="${NODE:-}"
viewports="${CWB_VIEWPORTS:-1920 1080 vp1920;1280 720 vp1280}"

[[ -x "$dotnet_bin" ]] || { echo "STOP: $dotnet_bin is not executable (set DOTNET)" >&2; exit 2; }
if [[ -n "$linux_node" ]]; then
  [[ -x "$linux_node" ]] || { echo "STOP: NODE=$linux_node is not executable" >&2; exit 2; }
  [[ -n "${EDGE:-}" ]] || { echo "STOP: NODE needs EDGE=<launcher> for a Linux-side CDP port" >&2; exit 2; }
else
  [[ -x "$node_win" ]] || { echo "STOP: Windows node not found at $node_win (set NODE_WIN)" >&2; exit 2; }
fi
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj" >&2; exit 2; }
[[ -f "$fixture" ]] || { echo "STOP: fixture missing" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside repository" >&2; exit 2 ;; esac
if [[ -n "$linux_node" ]]; then
  node_run="$linux_node"
  evidence_win="$evidence"
  driver_win="$p1_root/tests/custom-woodland-ui/drive-custom.mjs"
else
  node_run="$node_win"
  evidence_win="$(wslpath -w "$evidence")"
  driver_win="$(wslpath -w "$p1_root/tests/custom-woodland-ui/drive-custom.mjs")"
fi
log="$evidence/run.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }

fail=0
scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-custom-woodland-edge.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
mkdir -p "$scratch/fixture"
cp -- "$fixture" "$scratch/fixture/$(basename "$fixture")"

server_pid=""
server_url=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then
    kill -KILL "$server_pid" 2> /dev/null || true
  fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT

start_server() {
  local run="$1" xdg="$2"
  set -m
  ( cd "$p1_root" && exec env XDG_DATA_HOME="$xdg" "$dotnet_bin" "$ui_dll" "$scratch/fixture" \
      --multi-experiment=ma-1 ) > "$scratch/server-$run.out" 2> "$scratch/server-$run.err" &
  server_pid=$!
  set +m
  server_url=""
  for _ in $(seq 1 300); do
    server_url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server-$run.out" | head -1 || true)"
    [[ -n "$server_url" ]] && break
    kill -0 "$server_pid" 2> /dev/null || break
    sleep 0.1
  done
  if [[ -z "$server_url" ]]; then
    say "FAIL S-$run the UI process printed no launch URL"; sed 's/^/    /' "$scratch/server-$run.err" | tee -a "$log"; exit 1
  fi
  say "SERVER $run pid $server_pid"
}

stop_server() {
  local run="$1"
  kill -INT "$server_pid" 2> /dev/null || true
  for _ in $(seq 1 150); do kill -0 "$server_pid" 2> /dev/null || break; sleep 0.1; done
  if kill -0 "$server_pid" 2> /dev/null; then say "FAIL Z-$run did not stop on SIGINT"; kill -KILL "$server_pid" 2> /dev/null || true; fail=1; fi
  wait "$server_pid" 2> /dev/null || true
  server_pid=""
  sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' "$scratch/server-$run.out" > "$evidence/server-$run.out" 2>/dev/null || true
}

drive() {
  local mode="$1" tag="$2" w="$3" h="$4"
  say "DRIVE $tag ($mode, ${w}x${h})"
  "$node_run" "$driver_win" --mode "$mode" --tag "$tag" --width "$w" --height "$h" \
    --url "${server_url%/}/multi" --out "$evidence_win" 2>&1 \
    | sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log"
  return "${PIPESTATUS[0]}"
}

# D-020 static source check: the builder module carries no hardcoded forestry bounds or stem calculation.
if grep -En "3000|2100|1344|SplitMix|6400101|6400202|stemsPerHa\s*\*" "$p1_root/src/Ui/multi/dialogs/woodland.js" > /dev/null 2>&1; then
  say "FAIL D020 woodland.js contains hardcoded forestry bounds or a stem calculation"; fail=1
else
  say "PASS D020 woodland.js contains zero hardcoded forestry bounds or stem calculations"
fi

IFS=';' read -r -a viewport_specs <<< "$viewports"
for spec in "${viewport_specs[@]}"; do
  set -- $spec
  w="$1"; h="$2"; tag="$3"
  xdg="$scratch/xdg-$tag"
  mkdir -p "$xdg"
  start_server "full-$tag" "$xdg"
  drive full "$tag" "$w" "$h" || fail=1
  stop_server "full-$tag"

  start_server "restart-$tag" "$xdg"
  drive restart-load "$tag-restart" "$w" "$h" || fail=1
  stop_server "restart-$tag"
done

say "EVIDENCE $evidence"
say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
exit $fail
