#!/usr/bin/env bash
# CCF Multi 2D — Softer Crop-Tree gold ring (map-ring-polish, 2026-12-02): native-Linux runner for drive-crop-ring.mjs.
# Starts the built UI on a FRESH scratch copy of fixtures/derived, parses the capability launch URL from stdout, drives headless
# Chromium at 1920x1080 (or $VIEWPORT) with native node, then kills the server and deletes the scratch copy (also on error, via the EXIT trap).
# The capability URL is never printed or stored. Evidence (run.log, crop-ring-summary*.json, screenshots) goes OUTSIDE the repository.
# Usage: tests/map-ring-polish/run-crop-ring.sh <evidence-dir outside the repository> [after|baseline]
#        baseline = record the pre-change values (truncates run.log); after = gate the change (appends to run.log).
#        (EDGE=<browser binary> overrides /usr/bin/chromium; DOTNET overrides `dotnet` on PATH;
#         VIEWPORT=WxH overrides 1920x1080, e.g. VIEWPORT=1280x720 for the minimum supported desktop viewport)
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$(command -v dotnet || true)}"
browser="${EDGE:-/usr/bin/chromium}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
driver="$p1_root/tests/map-ring-polish/drive-crop-ring.mjs"
evidence="${1:?usage: run-crop-ring.sh <evidence-dir outside the repository> [after|baseline]}"
phase="${2:-after}"
viewport="${VIEWPORT:-1920x1080}"
[[ "$viewport" =~ ^[0-9]+x[0-9]+$ ]] || { echo "STOP: VIEWPORT must be WxH" >&2; exit 2; }
case "$phase" in after|baseline) ;; *) echo "STOP: phase must be after or baseline" >&2; exit 2 ;; esac

[[ -n "$dotnet_bin" && -x "$dotnet_bin" ]] || { echo "STOP: dotnet not found (set DOTNET)" >&2; exit 2; }
[[ -x "$browser" ]] || { echo "STOP: browser not found at $browser (set EDGE)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: dotnet build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac
log="$evidence/run.log"
[[ "$phase" == baseline ]] && : > "$log"
say() { echo "$*" | tee -a "$log"; }
redact() { sed -E 's#http://127\.0\.0\.1:[0-9]+#http://127.0.0.1:<port>#g; s#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

scratch=""
server_pid=""
stop_server() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then
    kill -KILL "$server_pid" 2> /dev/null || true
    wait "$server_pid" 2> /dev/null || true
  fi
  server_pid=""
  if [[ -n "$scratch" && -d "$scratch" ]]; then rm -rf -- "$scratch"; fi
  scratch=""
}
trap stop_server EXIT

say "crop-ring run phase=$phase $(date -u +%Y-%m-%dT%H:%M:%SZ) · HEAD $(git -C "$repo" rev-parse HEAD) · worktree dirty files $(git -C "$repo" status --porcelain | wc -l) · node $(node --version) · $("$browser" --version 2> /dev/null)"
say "renderer-svg.js sha256 $(sha256sum "$p1_root/src/Ui/multi/map/renderer-svg.js" | cut -d' ' -f1) · built dll $(date -u -r "$ui_dll" +%Y-%m-%dT%H:%M:%SZ)"
scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-crop-ring.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside the repository" >&2; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"
mkdir -p "$scratch/xdg"
( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) \
  > "$scratch/server.out" 2> "$scratch/server.err" &
server_pid=$!
server_url=""
for _ in $(seq 1 150); do
  server_url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server.out" | head -1 || true)"
  [[ -n "$server_url" ]] && break
  sleep 0.2
done
if [[ -z "$server_url" ]]; then say "FAIL [$viewport/$phase] server did not print its launch URL"; exit 1; fi
say "SERVER [$viewport/$phase] started pid $server_pid on a fresh scratch fixture copy (capability URL withheld)"
EDGE="$browser" node "$driver" --url "${server_url%/}/multi" --out "$evidence" --viewport "$viewport" --phase "$phase" 2>&1 | redact | tee -a "$log"
status=${PIPESTATUS[0]}
if [[ -s "$scratch/server.err" ]]; then say "WARN [$viewport/$phase] the server wrote to stderr:"; redact < "$scratch/server.err" | sed 's/^/    /' | tee -a "$log"; fi
stop_server
say "SERVER [$viewport/$phase] stopped, scratch removed"
say "OVERALL [$phase] $([[ $status -eq 0 ]] && echo PASS || echo FAIL) (driver exit $status)"
exit $status
