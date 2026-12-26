#!/usr/bin/env bash
# Run a browser command with a time limit, and only on a host whose WebGL uses real graphics hardware (Linux).
# Run with --help for usage and exit codes.
set -euo pipefail

readonly MAX_TIMEOUT=1800
readonly KILL_AFTER=10
readonly PROBE_TIMEOUT=30

usage() {
  cat <<'USAGE'
Usage: Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.sh [--timeout <sec>] [--allow-software] -- <command...>

First starts Chromium briefly, with the same graphics flags as the test drivers, and reads the WebGL
renderer. If that is real hardware, runs the command under a time limit.

  --timeout <sec>    Time limit for the command, 1 to 1800 seconds. Default 180.
  --allow-software   Accept software rendering. An unreadable renderer is still refused.
  --help, -h         Show this help.

Environment:
  CCF_ANGLE     Defaults to VIEW25D_ANGLE if that is set, else gl.
  NODE_OPTIONS  Defaults to --no-warnings.
  CHROMIUM, CHROME, EDGE   Browser to check, first one set wins, as in tests/shared/chromium-boot.mjs.
  NODE          Node to run the check with. Default: node on PATH.

Exit codes:
  The command's own exit code, or:
  2    Refused: software rendering
  3    Prerequisite missing: Node, browser, timeout or pgrep, or the renderer could not be read
  64   Usage error
  124  The command hit the time limit
  129, 130, 143  The guard was stopped by HUP, INT or TERM
The command may use the same numbers. When the guard is the cause, the last line it prints on
stderr starts with "browser-guard: STOP".

The command runs in the background of a terminal, so it cannot read typed input.
USAGE
}

say() { echo "browser-guard: $*" >&2; }
stop() { local code="$1"; shift; say "STOP: $*"; exit "$code"; }
usage_error() { usage >&2; stop 64 "$*"; }

timeout_s=180
allow_software=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --timeout)
      [[ $# -ge 2 ]] || usage_error "--timeout needs a number of seconds"
      timeout_s="$2"; shift 2 ;;
    --allow-software) allow_software=1; shift ;;
    --help|-h) usage; exit 0 ;;
    --) shift; break ;;
    *) usage_error "unexpected argument before --: $1" ;;
  esac
done
[[ "$timeout_s" =~ ^[1-9][0-9]{0,5}$ ]] && ((timeout_s <= MAX_TIMEOUT)) ||
  usage_error "--timeout must be a whole number from 1 to $MAX_TIMEOUT"
[[ $# -gt 0 ]] || usage_error "no command given after --"

# CCF_ANGLE outranks VIEW25D_ANGLE in the drivers, so a plain gl default would override a caller's VIEW25D_ANGLE.
export CCF_ANGLE="${CCF_ANGLE:-${VIEW25D_ANGLE:-gl}}"
export NODE_OPTIONS="${NODE_OPTIONS---no-warnings}"

# ---- Process group -----------------------------------------------------------------------------------------------------
group=""
probe_dir=""

# Stops what is left of the group this guard started, and nothing else.
stop_group() {
  local id="$group" i
  group=""
  [[ -n "$id" ]] || return 0
  # In its first instant the job has no group of its own yet; then stop the job itself, which only this shell can list.
  # shellcheck disable=SC2046
  kill -TERM -- "-$id" 2>/dev/null || kill -TERM $(jobs -pr) 2>/dev/null || return 0
  for ((i = 0; i < KILL_AFTER * 10; i++)); do
    kill -0 -- "-$id" 2>/dev/null || return 0
    sleep 0.1
  done
  kill -KILL -- "-$id" 2>/dev/null || true
}
cleanup() {
  trap '' HUP INT TERM
  stop_group
  if [[ -n "$probe_dir" ]]; then rm -rf -- "$probe_dir"; fi
}
trap cleanup EXIT
trap 'stop 129 "received HUP"' HUP
trap 'stop 130 "received INT"' INT
trap 'stop 143 "received TERM"' TERM

# Runs a command under `timeout`, which makes itself the leader of a new process group, so its PID is the group ID.
# A plain `&` would also hand the command an empty stdin and ignored INT and QUIT signals; both are put back here.
start_group() {
  local seconds="$1"; shift
  env --default-signal=INT,QUIT timeout --kill-after="${KILL_AFTER}s" "${seconds}s" "$@" <&0 &
  group=$!
}

# ---- 1. Renderer check -------------------------------------------------------------------------------------------------
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
command -v timeout >/dev/null || stop 3 "timeout (coreutils) not found"
[[ "$allow_software" -eq 1 ]] || command -v pgrep >/dev/null || stop 3 "pgrep (procps) not found"
node_bin="$(type -P -- "${NODE:-node}")" || stop 3 "node not found on PATH (or at \$NODE)"

browser="${CHROMIUM:-${CHROME:-${EDGE:-}}}"
if [[ -z "$browser" ]]; then
  for browser in /usr/bin/chromium /usr/bin/chromium-browser /usr/bin/google-chrome /snap/bin/chromium; do
    [[ ! -x "$browser" ]] || break
  done
fi
type -P -- "$browser" >/dev/null || stop 3 "browser not found: $browser (set CHROMIUM)"

probe_dir="$(mktemp -d -- "${TMPDIR:-/tmp}/ccf-browser-guard.XXXXXXXX")"
probe_rc=0
start_group "$PROBE_TIMEOUT" "$node_bin" "$here/browser-guard.mjs" "$browser" "$probe_dir/profile" </dev/null >&2
wait "$group" || probe_rc=$?
stop_group

case "$probe_rc" in
  0) say "hardware rendering confirmed (CCF_ANGLE=$CCF_ANGLE)" ;;
  2)
    [[ "$allow_software" -eq 1 ]] ||
      stop 2 "software rendering (CCF_ANGLE=$CCF_ANGLE). Use a host with a working GPU driver, or pass --allow-software."
    say "WARNING: software rendering, allowed by --allow-software" ;;
  124|137) stop 3 "the renderer check did not finish in ${PROBE_TIMEOUT}s, so the renderer is unknown" ;;
  *) stop 3 "the renderer could not be read (check exit $probe_rc), so it cannot be counted as hardware" ;;
esac

# ---- 2. The command ----------------------------------------------------------------------------------------------------
rc=0
started=$SECONDS
start_group "$timeout_s" "$@"
if [[ "$allow_software" -eq 0 ]]; then
  # Some older drivers ask for SwiftShader themselves whatever CCF_ANGLE says, which the check above cannot see.
  while kill -0 "$group" 2>/dev/null; do
    if pgrep -g "$group" -f -- '--use-angle=swiftshader( |$)' >/dev/null; then
      stop 2 "the command started a browser with --use-angle=swiftshader (software rendering). Pass --allow-software to accept it."
    fi
    sleep 0.5
  done
fi
wait "$group" || rc=$?
elapsed=$((SECONDS - started))

# `timeout` returns 124, or 137 if it had to kill. The command can return those too, so the clock decides.
if [[ "$rc" -eq 124 || "$rc" -eq 137 ]] && ((elapsed >= timeout_s)); then
  stop 124 "TIMEOUT: the command was stopped after ${timeout_s}s"
fi
exit "$rc"
