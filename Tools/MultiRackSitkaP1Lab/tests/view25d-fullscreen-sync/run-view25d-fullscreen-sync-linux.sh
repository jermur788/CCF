#!/usr/bin/env bash
# CCF Multi-2D — Angled 2.5D Stand View inside the full-screen layout: native-Linux (WSL) runner for
# drive-view25d-fullscreen-sync.mjs. Same server pattern as tests/view25d-assets/run-view25d-assets-linux.sh and
# tests/screen-polish-ui/run-fullscreen-regression-linux.sh: the built Debug UI on a scratch copy of the fixture with its own
# XDG_DATA_HOME, one explicit same-origin POST api/multi/woodland/new (blank start needs the player's choice), then the driver
# with native node + Playwright Chromium (SwiftShader WebGL2). Nothing is written inside the repository; the capability URL is
# never printed.
# Usage: tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh <evidence dir outside the repository>
# Env:   CHROME (default Playwright chromium-1255), NODE (native node), DOTNET (default ~/.dotnet/dotnet)
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet/dotnet}"
node_bin="${NODE:-$HOME/.local/share/vite-plus/bin/node}"
chrome="${CHROME:-$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
driver="$p1_root/tests/view25d-fullscreen-sync/drive-view25d-fullscreen-sync.mjs"
evidence="${1:-}"

[[ -n "$evidence" ]] || { echo "STOP: pass an external evidence directory as arg 1" >&2; exit 2; }
[[ -x "$dotnet_bin" ]] || { echo "STOP: $dotnet_bin is not executable (set DOTNET)" >&2; exit 2; }
[[ -x "$node_bin" ]] || { echo "STOP: native node not found at $node_bin (set NODE)" >&2; exit 2; }
[[ -x "$chrome" ]] || { echo "STOP: Chromium not found at $chrome (set CHROME)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }
mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac

log="$evidence/view25d-fullscreen-sync.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
redact() { sed -E 's#http://127\.0\.0\.1:[0-9]+#http://127.0.0.1:<port>#g; s#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-view25d-fullscreen.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside the repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
server_pid=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then kill -KILL "$server_pid" 2> /dev/null || true; wait "$server_pid" 2> /dev/null || true; fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT

cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"
mkdir -p "$scratch/xdg"
set -m
( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) > "$scratch/server.out" 2> "$scratch/server.err" &
server_pid=$!
set +m
server_url=""
for _ in $(seq 1 300); do
  server_url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server.out" | head -1 || true)"
  [[ -n "$server_url" ]] && break
  kill -0 "$server_pid" 2> /dev/null || break
  sleep 0.1
done
[[ -n "$server_url" ]] || { say "FAIL server did not print its launch URL"; exit 1; }
say "view25d full-screen sync $(date -u +%Y-%m-%dT%H:%M:%SZ) · HEAD $(git -C "$repo" rev-parse HEAD) · node $("$node_bin" --version) · dotnet $("$dotnet_bin" --version) · $("$chrome" --version 2> /dev/null)"
say "SERVER started (capability URL withheld)"

"$node_bin" -e '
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

# The driver's Chromium profile goes to the caller's TMPDIR (not under $scratch: a deep profile path overflows Chromium's
# Unix-socket path limit and the browser aborts). The driver deletes its profile on exit.
"$node_bin" "$driver" --url "${server_url%/}/multi" --out "$evidence" --chrome "$chrome" 2>&1 | redact | tee -a "$log"
status=${PIPESTATUS[0]}

kill -INT "$server_pid" 2> /dev/null || true
for _ in $(seq 1 150); do kill -0 "$server_pid" 2> /dev/null || break; sleep 0.1; done
if kill -0 "$server_pid" 2> /dev/null; then kill -KILL "$server_pid" 2> /dev/null || true; say "FAIL Z01 server did not stop on SIGINT"; status=1; else say "PASS Z01 server stopped on SIGINT"; fi
wait "$server_pid" 2> /dev/null || true
server_pid=""
if [[ -s "$scratch/server.err" ]]; then say "FAIL Z02 the server wrote to stderr:"; redact < "$scratch/server.err" | sed 's/^/    /' | tee -a "$log"; status=1; else say "PASS Z02 server stderr empty"; fi
pngs="$(cd "$evidence" && ls -1 view25d-fullscreen-*.png 2> /dev/null | tr '\n' ' ')"
say "evidence PNGs: ${pngs:-none}"
say "driver+runner exit $status"
exit "$status"
