#!/usr/bin/env bash
# Run both viewports against built WSL UI processes and Windows Edge. Each load uses a fresh server.
# Usage: bash tests/jay-windstorms-part2-ui/run-jay-windstorms-edge.sh [evidence-dir]
set -euo pipefail

lab="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(cd "$lab/../.." && pwd -P)"
dotnet="${DOTNET:-$HOME/.dotnet/dotnet}"
node_win="${NODE_WIN:-/mnt/c/Program Files/nodejs/node.exe}"
ui="$lab/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
fixture="p1d-30m-sitka-adult-v1.sitkap1fx.json"
[[ -x "$dotnet" && -x "$node_win" && -f "$ui" ]] || { echo "Build the UI with .NET 8 in WSL and check DOTNET/NODE_WIN." >&2; exit 2; }

evidence="${1:-$(wslpath -u "$("$node_win" -p 'require("node:os").tmpdir()' | tr -d '\r')")/ccf-jay-edge-$(date -u +%Y%m%dT%H%M%SZ)}"
tmp_root="$(cd "${TMPDIR:-/tmp}" && pwd -P)"
evidence="$(realpath -m -- "$evidence")"
case "$evidence/" in "$repo"/*) echo "Use an evidence directory outside the repository." >&2; exit 2 ;; esac
case "$tmp_root/" in "$repo"/*) echo "Use a TMPDIR outside the repository." >&2; exit 2 ;; esac

mkdir -p -- "$evidence"
evidence_win="$(wslpath -w "$evidence")"
driver_win="$(wslpath -w "$lab/tests/jay-windstorms-part2-ui/drive-jay-windstorms-edge.mjs")"
scratch="$(mktemp -d "$tmp_root/ccf-jay-edge.XXXXXXXX")"
pid=""
cleanup() {
  if [[ -n "$pid" ]]; then
    kill -KILL "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir "$scratch/fixture"
cp -- "$lab/fixtures/derived/$fixture" "$scratch/fixture/"
cd "$lab"
log="$evidence/run.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
redact() { sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

run_phase() {
  local width="$1" height="$2" mode="$3" xdg="$4"
  local tag="${width}x${height}-$mode" url="" rc=0 browser_rc=0 attempt port
  local stdout="$scratch/$tag.out" stderr="$scratch/$tag.err"
  # Job control lets the background server receive SIGINT.
  set -m
  XDG_DATA_HOME="$xdg" "$dotnet" "$ui" "$scratch/fixture" > "$stdout" 2> "$stderr" &
  pid=$!
  set +m
  for (( attempt=0; attempt<300; attempt++ )); do
    url="$(grep -m1 -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$stdout" || true)"
    [[ -n "$url" ]] && break
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.1
  done
  if [[ -n "$url" ]]; then
    port="${url#http://127.0.0.1:}"
    say "SERVER $tag port ${port%%/*}"
    "$node_win" "$driver_win" "$mode" "$width" "$height" "${url}multi" "$evidence_win" \
      2>&1 | redact | tee -a "$log" || browser_rc=$?
  else
    say "FAIL $tag UI server printed no launch URL"
    browser_rc=1
  fi

  kill -INT "$pid" 2>/dev/null || true
  for (( attempt=0; attempt<100; attempt++ )); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.1
  done
  if kill -0 "$pid" 2>/dev/null; then kill -KILL "$pid" 2>/dev/null || true; fi
  wait "$pid" 2>/dev/null || rc=$?
  pid=""
  redact < <(cat "$stdout" "$stderr") > "$evidence/$tag-server.log"
  if [[ "$rc" == 0 && ! -s "$stderr" ]]; then
    say "PASS $tag UI server stopped cleanly on SIGINT with empty stderr"
  else
    say "FAIL $tag UI server shutdown (exit $rc; see $tag-server.log)"
    return 1
  fi
  return "$browser_rc"
}

result=0
for width in 1920 1280; do
  height=1080
  [[ "$width" == 1920 ]] || height=720
  xdg="$scratch/xdg-$width"
  mkdir "$xdg"
  if run_phase "$width" "$height" save "$xdg"; then
    run_phase "$width" "$height" load "$xdg" || result=1
  else
    result=1
  fi
  say "${width}x${height}: $(grep -c "^PASS ${width}x${height}" "$log" || true) passed, $(grep -c "^FAIL ${width}x${height}" "$log" || true) failed"
done
say "TOTAL: $(grep -c '^PASS ' "$log" || true) passed, $(grep -c '^FAIL ' "$log" || true) failed"
say "Evidence: $evidence"
exit "$result"
