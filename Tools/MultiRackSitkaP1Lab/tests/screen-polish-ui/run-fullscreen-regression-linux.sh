#!/usr/bin/env bash
# CCF Multi 2D — native-Linux regression runner for the UNMODIFIED tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs
# (its own run-fullscreen-layout-edge.sh needs WSL + Windows node). Starts the built UI on a scratch copy of the fixture, then
# drives headless Chromium with native node at 1920x1080 and 1280x720 (the driver loops both), and cleans up.
#
# Blank start (CCF-2D-SCREENPOLISH-20261201 R1): /multi no longer draws the server's start-up woodland on a fresh session, but the
# fullscreen driver's very first step waits for crowns on that first load. So, before the driver starts, this runner makes one
# explicit same-origin POST api/multi/woodland/new (the driver's own preset) — the API equivalent of the player choosing New.
# The driver then replaces that woodland with its own, exactly as before. The capability URL is never printed.
# Usage: tests/screen-polish-ui/run-fullscreen-regression-linux.sh <evidence-dir outside the repository>
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$(command -v dotnet || true)}"
browser="${EDGE:-/usr/bin/chromium}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
driver="$p1_root/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs"
evidence="${1:?usage: run-fullscreen-regression-linux.sh <evidence-dir outside the repository>}"

[[ -n "$dotnet_bin" && -x "$dotnet_bin" ]] || { echo "STOP: dotnet not found (set DOTNET)" >&2; exit 2; }
[[ -x "$browser" ]] || { echo "STOP: browser not found at $browser (set EDGE)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: dotnet build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac
log="$evidence/run.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
redact() { sed -E 's#http://127\.0\.0\.1:[0-9]+#http://127.0.0.1:<port>#g; s#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-fullscreen-linux.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside the repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
server_pid=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then
    kill -KILL "$server_pid" 2> /dev/null || true
    wait "$server_pid" 2> /dev/null || true
  fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT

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
[[ -n "$server_url" ]] || { say "FAIL server did not print its launch URL"; exit 1; }
say "fullscreen regression $(date -u +%Y-%m-%dT%H:%M:%SZ) · HEAD $(git -C "$repo" rev-parse HEAD) · node $(node --version) · $("$browser" --version 2> /dev/null)"
say "SERVER started pid $server_pid (capability URL withheld)"

node -e '
const base = process.argv[1];
(async () => {
  const view = (await (await fetch(base + "api/multi/view", { cache: "no-store" })).json()).view;
  const response = await fetch(base + "api/multi/woodland/new", { method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json", Origin: new URL(base).origin },
    body: JSON.stringify({ choice: "preset", presetId: "fm-064-sitka-edge-broadleaves-v1", economyEnabled: false, confirmDiscardUnsaved: true,
      fence: { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision } }) });
  if (response.status !== 200) throw new Error("HTTP " + response.status);
  console.log("SEED explicit woodland/new (preset fm-064) HTTP 200");
})().catch((error) => { console.log("SEED FAILED " + error.message); process.exit(1); });' "$server_url" 2>&1 | redact | tee -a "$log"
[[ ${PIPESTATUS[0]} -eq 0 ]] || exit 1

EDGE="$browser" node "$driver" --url "${server_url%/}/multi" --out "$evidence" 2>&1 | redact | tee -a "$log"
status=${PIPESTATUS[0]}
if [[ -s "$scratch/server.err" ]]; then say "WARN the server wrote to stderr:"; redact < "$scratch/server.err" | sed 's/^/    /' | tee -a "$log"; fi
say "driver exit $status"
exit "$status"
