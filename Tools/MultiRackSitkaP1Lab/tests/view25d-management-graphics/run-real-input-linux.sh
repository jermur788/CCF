#!/usr/bin/env bash
# CCF Multi-2D — 2.5D quick marks under REAL X11 mouse input (CCF-2D-25D-QUICKMARK-20261202): native-Linux runner.
# Starts one flat server on a scratch fixture copy, a private X display (Xvfb if installed, otherwise Xephyr nested in the
# current $DISPLAY), headed Chromium on that display, and drives every canvas click with xdotool (XTEST) via
# real-input-xdotool.mjs. xdotool targets only the private display, so the desktop pointer is never moved.
# Usage: bash tests/view25d-management-graphics/run-real-input-linux.sh <evidence dir outside the repository> [diagnose|verify]
# Env:   UI_DLL (server build to test, default the Debug build; e.g. a copy built from the base commit for a before/after run),
#        BROWSER (chromium|firefox, default chromium), CHROME, FIREFOX, NODE, DOTNET, XDISPLAY (default :91),
#        XSERVER (xvfb|xephyr, default: xvfb when found, else xephyr)
set -uo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-$(command -v dotnet)}"
node_bin="${NODE:-$HOME/.local/share/vite-plus/js_runtime/node/26.13.1/bin/node}"
chrome="${CHROME:-$HOME/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome}"
ui_dll="${UI_DLL:-$p1_root/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll}"
evidence="${1:-}"
phase="${2:-verify}"
xdisplay="${XDISPLAY:-:91}"
browser="${BROWSER:-chromium}"
firefox="${FIREFOX:-$(command -v firefox || true)}"

[[ -n "$evidence" ]] || { echo "STOP: pass an external evidence directory as arg 1" >&2; exit 2; }
[[ -x "$node_bin" ]] || { echo "STOP: native node not found at $node_bin (set NODE)" >&2; exit 2; }
[[ -x "$chrome" ]] || { echo "STOP: Chromium not found at $chrome (set CHROME)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: dotnet build $p1_root/src/Ui/SitkaP1.Ui.csproj -c Debug" >&2; exit 2; }
command -v xdotool > /dev/null || { echo "STOP: xdotool not installed" >&2; exit 2; }
xserver="${XSERVER:-}"
if [[ -z "$xserver" ]]; then if command -v Xvfb > /dev/null; then xserver=xvfb; else xserver=xephyr; fi; fi
mkdir -p -- "$evidence"
case "$(cd "$evidence" && pwd -P)/" in "$repo"/*) echo "STOP: evidence dir is inside the repository" >&2; exit 2 ;; esac

log="$evidence/real-input-$browser-$phase.log"
: > "$log"
say() { echo "$*" | tee -a "$log"; }
sanitize() { sed -E 's#/s/[0-9a-f]{64}/#/s/<capability>/#g'; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-qm-x11.XXXXXXXX")"
cp -r -- "$p1_root/fixtures/derived" "$scratch/fixture"
pids=()
cleanup() {
  for p in "${pids[@]:-}"; do [[ -n "$p" ]] && kill -0 "$p" 2> /dev/null && kill -KILL "$p" 2> /dev/null; done
  rm -rf -- "$scratch"
}
trap cleanup EXIT

# 1. Private X display.
if [[ "$xserver" == xvfb ]]; then
  Xvfb "$xdisplay" -screen 0 1920x1080x24 -nolisten tcp > "$scratch/x.out" 2>&1 &
else
  [[ -n "${DISPLAY:-}" ]] || { echo "STOP: Xephyr needs a host DISPLAY (or install Xvfb)" >&2; exit 2; }
  Xephyr "$xdisplay" -screen 1920x1080x24 -nolisten tcp -no-host-grab -title "CCF quick-mark real-input $xdisplay" > "$scratch/x.out" 2>&1 &
fi
pids+=("$!")
for _ in $(seq 1 100); do DISPLAY="$xdisplay" xdotool getmouselocation > /dev/null 2>&1 && break; sleep 0.1; done
DISPLAY="$xdisplay" xdotool getmouselocation > /dev/null 2>&1 || { say "FAIL X00 $xserver $xdisplay did not start"; cat "$scratch/x.out" | tee -a "$log"; exit 1; }
say "XSERVER $xserver $xdisplay up ($(DISPLAY="$xdisplay" xdpyinfo 2> /dev/null | grep -m1 dimensions | xargs))"

# 2. Flat server on a scratch fixture.
mkdir -p "$scratch/xdg" "$scratch/fx"
cp -r -- "$scratch/fixture/." "$scratch/fx/"
( cd "$scratch" && exec env XDG_DATA_HOME="$scratch/xdg" "$dotnet_bin" "$ui_dll" "$scratch/fx" ) > "$scratch/server.out" 2> "$scratch/server.err" &
spid=$!
pids+=("$spid")
url=""
for _ in $(seq 1 300); do
  url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server.out" | head -1 || true)"
  [[ -n "$url" ]] && break
  kill -0 "$spid" 2> /dev/null || break
  sleep 0.1
done
[[ -n "$url" ]] || { say "FAIL S01 server printed no launch URL"; exit 1; }
say "SERVER started; HEAD $(git -C "$repo" rev-parse HEAD) (harness); UI_DLL sha256 $(sha256sum "$ui_dll" | cut -c1-16) (build under test); browser $browser: $([[ $browser == firefox ]] && "$firefox" --version 2> /dev/null || "$chrome" --version 2> /dev/null); xdotool $(xdotool version | head -1)"

# 3. Real-input driver.
"$node_bin" "$p1_root/tests/view25d-management-graphics/real-input-xdotool.mjs" --url "${url%/}/multi" --display "$xdisplay" \
  --phase "$phase" --out "$evidence" --browser "$browser" --chrome "$chrome" --firefox "${firefox:-/usr/bin/firefox}" 2>&1 | sanitize | tee -a "$log"
rc="${PIPESTATUS[0]}"

kill -INT "$spid" 2> /dev/null || true
for _ in $(seq 1 150); do kill -0 "$spid" 2> /dev/null || break; sleep 0.1; done
if [[ -s "$scratch/server.err" ]]; then say "WARN server stderr:"; sed 's/^/  /' "$scratch/server.err" | tee -a "$log"; fi
say "REAL-INPUT OVERALL: $([[ $rc == 0 ]] && echo PASS || echo FAIL) (browser $browser, phase $phase, driver exit $rc)"
exit "$rc"
