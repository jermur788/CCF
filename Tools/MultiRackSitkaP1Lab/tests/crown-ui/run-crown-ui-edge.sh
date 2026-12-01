#!/usr/bin/env bash
# CCF Multi 2D — Crown sprites, Sheet v2 icons and unified rack UI (CCF-2D-CROWNUI-20261130): targeted real-Edge check.
# Main run (art, icon identity, 1/2/5/8/10-rack navigation, mini-map jump, Pending -> Approve -> Execute pills, 2,700-stem
# performance, colour + greyscale screenshots at 1920x1080 and 1280x720, Save v3), then a server restart and a Load run.
# Usage: tests/crown-ui/run-crown-ui-edge.sh [<evidence-dir outside the repository>]
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet/dotnet}"
node_win="${NODE_WIN:-/mnt/c/Program Files/nodejs/node.exe}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
evidence="${1:-/mnt/c/Users/hp/AppData/Local/Temp/ccf-crownui-edge-$stamp}"

[[ -x "$dotnet_bin" ]] || { echo "STOP: $dotnet_bin is not executable (set DOTNET)" >&2; exit 2; }
[[ -x "$node_win" ]] || { echo "STOP: Windows node not found at $node_win (set NODE_WIN)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside repository" >&2; exit 2 ;; esac
# Windows node writes the screenshots, so the evidence directory must be reachable from Windows.
evidence_win="$(wslpath -w "$evidence")"
driver_win="$(wslpath -w "$p1_root/tests/crown-ui/drive-crown-ui.mjs")"
log="$evidence/run.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-crownui-edge.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"

server_pid=""
server_url=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then kill -KILL "$server_pid" 2> /dev/null || true; fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT

start_server() {
  local run="$1" attempt
  mkdir -p "$scratch/xdg"
  set -m
  ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) \
    > "$scratch/server-$run.out" 2> "$scratch/server-$run.err" &
  server_pid=$!
  set +m
  server_url=""
  for attempt in $(seq 1 300); do
    server_url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server-$run.out" | head -1 || true)"
    [[ -n "$server_url" ]] && break
    kill -0 "$server_pid" 2> /dev/null || break
    sleep 0.1
  done
  [[ -n "$server_url" ]] || { say "FAIL S01-$run the UI process printed no launch URL"; exit 1; }
  say "SERVER $run started"
}

stop_server() {
  local run="$1" rc=0
  kill -INT "$server_pid" 2> /dev/null || true
  for _ in $(seq 1 150); do kill -0 "$server_pid" 2> /dev/null || break; sleep 0.1; done
  if kill -0 "$server_pid" 2> /dev/null; then say "FAIL Z01-$run did not stop on SIGINT"; kill -KILL "$server_pid" 2> /dev/null || true; fail=1; fi
  wait "$server_pid" 2> /dev/null || rc=$?
  server_pid=""
  if [[ "$rc" == 0 ]]; then say "PASS Z01-$run stopped cleanly on SIGINT"; else say "FAIL Z01-$run exit $rc"; fail=1; fi
  if [[ -s "$scratch/server-$run.err" ]]; then say "FAIL Z02-$run the server wrote to stderr"; sed 's/^/    /' "$scratch/server-$run.err" | tee -a "$log"; fail=1
  else say "PASS Z02-$run the server wrote nothing to stderr"; fi
}

drive() {
  local mode="$1" url="$2" gpu="${3:-0}"
  say "DRIVE $mode (gpu=$gpu)"
  "$node_win" "$driver_win" --mode "$mode" --gpu "$gpu" --slot crownui-v3 --url "$url" --out "$evidence_win" 2>&1 \
    | sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log"
  return "${PIPESTATUS[0]}"
}

fail=0
started="$(date +%s)"
# CROWNUI_RUN=perf: only the camera responsiveness run (software raster, then with the GPU allowed).
if [[ "${CROWNUI_RUN:-full}" == "perf" ]]; then
  start_server perf
  drive perf "${server_url%/}/multi" 0 || fail=1
  drive perf "${server_url%/}/multi" 1 || fail=1
  stop_server perf
# CROWNUI_RUN=repair2: only the repair cycle 2 checks (R1 rank controls, R2 overlay clearance at zoom/pan, R3 clustered pills).
elif [[ "${CROWNUI_RUN:-full}" == "repair2" ]]; then
  start_server repair2
  drive repair2 "${server_url%/}/multi" || fail=1
  stop_server repair2
else
  start_server main
  drive main "${server_url%/}/multi" || fail=1
  stop_server main
  start_server load
  drive load "${server_url%/}/multi" || fail=1
  stop_server load
fi
say "ELAPSED $(( $(date +%s) - started )) s"
say "EVIDENCE $evidence"
say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL) ($(grep -c '^PASS' "$log") passed, $(grep -c '^FAIL' "$log") failed)"
exit $fail
