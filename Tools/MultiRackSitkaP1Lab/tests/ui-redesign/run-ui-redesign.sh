#!/usr/bin/env bash
# CCF-2D-UI-REDESIGN-20261202: targeted real-server browser checks for spec multi-2d-ui-redesign-v1 (R1–R15 + preservation).
# Starts the built UI (Debug) on a scratch copy of the fixture with scratch XDG state, drives Playwright Chromium at
# 1920x1080 and 1280x720, then stops the server and deletes the scratch copy. Evidence goes OUTSIDE the repository.
# Usage: tests/ui-redesign/run-ui-redesign.sh <evidence-dir outside the repository> [phases]
# Environment: NODE (Linux node), PLAYWRIGHT_MODULE (playwright index.mjs), CHROMIUM (browser executable), DOTNET.
set -uo pipefail
p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$HOME/.dotnet/dotnet}"
node_bin="${NODE:-$(command -v node)}"
ui_dll="$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll"
evidence="${1:?usage: run-ui-redesign.sh <evidence-dir outside the repository> [phases]}"
phases="${2:-plan,history,tutorial,deadwood}"
: "${PLAYWRIGHT_MODULE:?set PLAYWRIGHT_MODULE to playwright/index.mjs}"
: "${CHROMIUM:?set CHROMIUM to the Chromium executable}"
[[ -f "$ui_dll" ]] || { echo "STOP: build first: $dotnet_bin build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }
mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac
log="$evidence/run.log"
: > "$log"
fail=0
for vp in 1920x1080 1280x720; do
  scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-ui-redesign.XXXXXXXX")"
  case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR inside the repository" >&2; exit 2 ;; esac
  cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"
  mkdir -p "$scratch/xdg"
  set -m
  ( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg" DOTNET_ROOT="$(dirname "$dotnet_bin")" "$dotnet_bin" "$ui_dll" "$scratch/fixture" ) > "$scratch/server.out" 2> "$scratch/server.err" &
  server_pid=$!
  set +m
  url=""
  for _ in $(seq 1 300); do
    url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server.out" | head -1 || true)"
    [[ -n "$url" ]] && break
    kill -0 "$server_pid" 2> /dev/null || break
    sleep 0.1
  done
  if [[ -z "$url" ]]; then echo "FAIL [$vp] server printed no URL" | tee -a "$log"; fail=1; kill -KILL "$server_pid" 2> /dev/null; rm -rf -- "$scratch"; continue; fi
  echo "SERVER [$vp] started (capability withheld)" | tee -a "$log"
  "$node_bin" "$p1_root/tests/ui-redesign/drive-ui-redesign.mjs" --url "${url}multi" --out "$evidence" --viewport "$vp" --phases "$phases" 2>&1 \
    | sed -E 's#http://127\.0\.0\.1:[0-9]+#http://127.0.0.1:<port>#g; s#/s/[0-9a-f]{64}/#/s/<capability>/#g' | tee -a "$log"
  [[ "${PIPESTATUS[0]}" == 0 ]] || fail=1
  kill -INT "$server_pid" 2> /dev/null || true
  for _ in $(seq 1 150); do kill -0 "$server_pid" 2> /dev/null || break; sleep 0.1; done
  kill -0 "$server_pid" 2> /dev/null && { echo "WARN server did not stop on SIGINT; killed" | tee -a "$log"; kill -KILL "$server_pid" 2> /dev/null; }
  wait "$server_pid" 2> /dev/null || true
  if [[ -s "$scratch/server.err" ]]; then echo "WARN [$vp] server stderr:" | tee -a "$log"; sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g' "$scratch/server.err" | head -40 | sed 's/^/    /' | tee -a "$log"; fi
  rm -rf -- "$scratch"
done
echo "GATES: $(grep -cE '^PASS \[' "$log") PASS, $(grep -cE '^FAIL ' "$log") FAIL" | tee -a "$log"
echo "OVERALL: $([[ $fail == 0 ]] && echo PASS || echo FAIL)" | tee -a "$log"
exit $fail
