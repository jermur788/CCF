#!/usr/bin/env bash
# CCF Multi 2D — Full-screen map-first layout (CCF-2D-FULLSCREEN-20261201): 8-gate real-Edge check at 1920x1080 and 1280x720.
# Starts the built UI on a scratch copy of the fixture (WSL, 127.0.0.1), parses the capability launch URL from its stdout, drives
# headless Windows Edge over CDP with Windows node.exe, then stops the server and deletes the scratch copy.
# Evidence (run.log with the capability redacted, fullscreen-layout-summary.json, 4 screenshots) goes OUTSIDE the repository.
# Usage: tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh <evidence-dir outside the repository>
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet/dotnet}"
node_win="${NODE_WIN:-/mnt/c/Program Files/nodejs/node.exe}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
evidence="${1:?usage: run-fullscreen-layout-edge.sh <evidence-dir outside the repository>}"

[[ -x "$dotnet_bin" ]] || { echo "STOP: $dotnet_bin is not executable (set DOTNET)" >&2; exit 2; }
[[ -x "$node_win" ]] || { echo "STOP: Windows node not found at $node_win (set NODE_WIN)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac
evidence_win="$(wslpath -w "$evidence")"
driver_win="$(wslpath -w "$p1_root/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs")"
log="$evidence/run.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-fullscreen-edge.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside the repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"

server_pid=""
server_url=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then kill -KILL "$server_pid" 2> /dev/null || true; fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT

mkdir -p "$scratch/xdg"
set -m
( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) \
  > "$scratch/server.out" 2> "$scratch/server.err" &
server_pid=$!
set +m
for _ in $(seq 1 300); do
  server_url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server.out" | head -1 || true)"
  [[ -n "$server_url" ]] && break
  kill -0 "$server_pid" 2> /dev/null || break
  sleep 0.1
done
[[ -n "$server_url" ]] || { say "FAIL S01 the UI process printed no launch URL"; exit 1; }
say "SERVER started (capability URL withheld from logs)"

fail=0
started="$(date +%s)"
"$node_win" "$driver_win" --url "${server_url%/}/multi" --out "$evidence_win" 2>&1 \
  | sed -E 's#http://127\.0\.0\.1:[0-9]+#http://127.0.0.1:<port>#g; s#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log"
[[ "${PIPESTATUS[0]}" == 0 ]] || fail=1

kill -INT "$server_pid" 2> /dev/null || true
for _ in $(seq 1 150); do kill -0 "$server_pid" 2> /dev/null || break; sleep 0.1; done
if kill -0 "$server_pid" 2> /dev/null; then say "WARN server did not stop on SIGINT; killed"; kill -KILL "$server_pid" 2> /dev/null || true; fi
wait "$server_pid" 2> /dev/null || true
server_pid=""
if [[ -s "$scratch/server.err" ]]; then say "WARN the server wrote to stderr:"; sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' "$scratch/server.err" | sed 's/^/    /' | tee -a "$log"; fi

say "ELAPSED $(( $(date +%s) - started )) s"
say "GATES: $(grep -cE '^PASS \[' "$log") PASS, $(grep -cE '^FAIL ' "$log") FAIL"
say "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL)"
exit $fail
