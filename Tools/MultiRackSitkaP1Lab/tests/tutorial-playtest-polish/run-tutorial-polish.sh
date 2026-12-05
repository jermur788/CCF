#!/usr/bin/env bash
# CCF Multi 2D — tutorial content, three-page intro and smooth start (TUTORIAL-POLISH-20261202): native-Linux runner for
# drive-tutorial-polish.mjs. For each viewport (1920x1080, then 1280x720) and each phase (main: G0-G3 and G6; recovery: G4,
# the injected start-failure checks added in Repair 1; slowboot: G5, Start Guided Tutorial chosen while the start-up read is
# held, added by INTRO-LAUNCH-FIX-20261204) it starts the built UI on a FRESH scratch copy of
# fixtures/derived with an isolated XDG_DATA_HOME (so /multi opens on a fresh session and no real save is touched), parses the
# capability launch URL from stdout, drives headless Chromium with native node, then kills the server and deletes the scratch
# copy. The capability URL is never printed.
# Evidence (run.log, tutorial-polish-summary-<viewport>.json, tutorial-polish-recovery-<viewport>.json, screenshots) goes
# OUTSIDE the repository.
# Usage: tests/tutorial-playtest-polish/run-tutorial-polish.sh <evidence-dir outside the repository>
#        (EDGE=<browser binary> overrides /usr/bin/chromium; DOTNET overrides `dotnet` on PATH; REVIEW_SHOTS=1 adds
#        reviewer captures of page 3 and the first tutorial screen under <evidence>/review/)
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$(command -v dotnet || true)}"
browser="${EDGE:-/usr/bin/chromium}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
driver="$p1_root/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs"
evidence="${1:?usage: run-tutorial-polish.sh <evidence-dir outside the repository>}"

[[ -n "$dotnet_bin" && -x "$dotnet_bin" ]] || { echo "STOP: dotnet not found (set DOTNET)" >&2; exit 2; }
[[ -x "$browser" ]] || { echo "STOP: browser not found at $browser (set EDGE)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: dotnet build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }

mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac
log="$evidence/run.log"
: > "$log"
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

say "tutorial-polish run $(date -u +%Y-%m-%dT%H:%M:%SZ) · HEAD $(git -C "$repo" rev-parse HEAD) · node $(node --version) · $("$browser" --version 2> /dev/null)"
overall=0
for viewport in 1920x1080 1280x720; do
for phase in main recovery slowboot; do
  scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-tutorial-polish.XXXXXXXX")"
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
  if [[ -z "$server_url" ]]; then say "FAIL [$viewport/$phase] server did not print its launch URL"; overall=1; stop_server; continue; fi
  say "SERVER [$viewport/$phase] started pid $server_pid (capability URL withheld)"
  EDGE="$browser" node "$driver" --url "${server_url%/}/multi" --out "$evidence" --viewport "$viewport" --phase "$phase" ${REVIEW_SHOTS:+--review-shots} 2>&1 | redact | tee -a "$log"
  status=${PIPESTATUS[0]}
  [[ $status -eq 0 ]] || overall=1
  if [[ -s "$scratch/server.err" ]]; then say "WARN [$viewport/$phase] the server wrote to stderr:"; redact < "$scratch/server.err" | sed 's/^/    /' | tee -a "$log"; fi
  stop_server
  say "SERVER [$viewport/$phase] stopped, scratch removed"
done
done
say "OVERALL $([[ $overall -eq 0 ]] && echo PASS || echo FAIL)"
exit $overall
