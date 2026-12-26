#!/usr/bin/env bash
# Run a browser command with a time limit, and check that matching browsers started by this guard use real graphics
# hardware (Linux). The renderer inside the command's own browser is not read.
# Run with --help for usage and exit codes.
set -euo pipefail

readonly MAX_TIMEOUT=1800
readonly KILL_AFTER=10
readonly PROBE_TIMEOUT=30

usage() {
  cat <<'USAGE'
Usage: Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.sh [--timeout <sec>] [--allow-software] -- <command...>

1. Host check, before the command: starts Chromium briefly, with the same graphics flags as the test
   drivers, and reads the WebGL renderer. Stops here if that is not real hardware.
2. Runs the command under a time limit. For each different browser setup the command opens, the guard
   starts a matching browser of its own (same program, graphics options and environment) and reads the
   renderer of that one. This happens while the command runs, or just after it ends. The run is
   refused if the matching browser uses software, if it cannot be checked, or if the command's own
   browser shows a software flag. Only Chromium browsers can be checked.
3. Stops every process the command started and left behind, detached ones included.

If no browser is seen, the command's exit code is kept and a note says the run is not hardware-verified.

Known limit: a good result means that matching browsers started by the guard used hardware graphics.
The command's own browser is not inspected for its renderer. These can still slip through:
  - a real browser that falls back to software such as llvmpipe without a visible flag
  - a later launch that behaves differently from an earlier matching check, which is not repeated
For proof about the command's own browser, the test itself must report its renderer.
Running one guard inside another is not supported.

  --timeout <sec>    Time limit for the command, 1 to 1800 seconds. Default 180.
  --allow-software   Accept software rendering, and skip the browser checks in step 2. The host check
                     still runs, and an unreadable renderer there is still refused.
  --help, -h         Show this help.

Environment:
  CCF_ANGLE     Defaults to VIEW25D_ANGLE if that is set, else gl.
  NODE_OPTIONS  Defaults to --no-warnings.
  CHROMIUM, CHROME, EDGE   Browser for step 1, first one set wins, as in tests/shared/chromium-boot.mjs.
  NODE          Node to run the checks with. Default: node on PATH.

Exit codes:
  The command's own exit code, or:
  2    Refused: a browser started by the guard used software rendering, or the command's own browser
       showed a software flag
  3    Prerequisite missing (Node, browser, timeout or /proc), or a renderer could not be checked
  64   Usage error
  124  The command hit the time limit
  129, 130, 143  The guard was stopped by HUP, INT or TERM
The command may use the same numbers. When the guard is the cause, the last line it prints on
stderr starts with "browser-guard: STOP".

The command runs in the background of a terminal, so it cannot read typed input.
USAGE
}

say() { echo "browser-guard: $*" >&2; }
stop() { local code="$1"; shift; cleanup; say "STOP: $*"; exit "$code"; }
usage_error() { usage >&2; stop 64 "$*"; }

# A signal is only noted when it arrives, and acted on at the next safe point. Acting at once could interrupt `read` half
# way, with its temporary settings still active, and the cleanup would then misread the process list.
signal=""
act_on_signal() {
  case "$signal" in
    HUP) stop 129 "received HUP" ;;
    INT) stop 130 "received INT" ;;
    TERM) stop 143 "received TERM" ;;
  esac
}
# While Bash waits for a foreground program it can drop an INT that was sent to the guard alone. `wait` does not.
pause() { sleep "$1" >/dev/null 2>&1 & wait "$!" || true; act_on_signal; }

# ---- Process tracking --------------------------------------------------------------------------------------------------
# Two sets of processes are tracked: "run" (the command) and "probe" (the renderer checks). Everything in a set inherits
# an environment variable with a name unique to this guard. That finds a process that left its group and session and whose
# parent has died, without looking at its name or ports.
marker="CCF_BROWSER_GUARD_$$_${EPOCHREALTIME//[!0-9]/}_$RANDOM$RANDOM"
work=""
guard_start=0
guard_session=0
declare -A started=()                    # sets with something to stop
declare -A run_known=() probe_known=()   # PID -> start time, from the last scan
run_job="" probe_job=""                  # PID of `timeout`, also its process group ID; empty once it has been waited for

# Sets st_state, st_parent, st_group, st_session and st_start. Fails if the process is gone.
read_stat() {
  local text="" fields
  { IFS= read -r -d '' text <"/proc/$1/stat"; } 2>/dev/null || true
  [[ "$text" == *") "* ]] || return 1
  # shellcheck disable=SC2206  # The process name is cut off first, so only a letter and numbers are left to split.
  fields=(${text##*) })
  [[ ${#fields[@]} -ge 20 ]] || return 1
  st_state="${fields[0]}" st_parent="${fields[1]}" st_group="${fields[2]}" st_session="${fields[3]}" st_start="${fields[19]}"
}

# Refreshes the known processes of a set. Chromium's sandboxed helpers overwrite or hide their environment, so a process
# also belongs if it was known before, if its parent belongs, or if it shares a session with one that belongs. Nobody can
# join an existing session, so any session but the guard's own holds only what the command started.
scan() {
  local -n known="$1_known" job="$1_job"
  local -A parent=() session=() start=() found=() sessions=()
  local path pid added=1
  for path in /proc/[0-9]*; do
    pid="${path#/proc/}"
    read_stat "$pid" || continue
    # Skip finished processes, the guard itself, and everything older than the guard.
    [[ "$st_state" != [ZX] && "$pid" != "$$" ]] && ((st_start >= guard_start)) || continue
    parent[$pid]="$st_parent" session[$pid]="$st_session" start[$pid]="$st_start"
    if [[ "${known[$pid]:-}" == "$st_start" || ( -n "$job" && ( "$pid" == "$job" || "$st_group" == "$job" ) ) ]]; then
      found[$pid]=1
    fi
  done
  while IFS= read -r path; do
    pid="${path//[!0-9]/}"
    [[ -z "${start[$pid]:-}" ]] || found[$pid]=1
  done < <(LC_ALL=C grep -lsazxF -- "$marker=$1" /proc/[0-9]*/environ)
  while ((added)); do
    added=0
    for pid in "${!found[@]}"; do sessions[${session[$pid]}]=1; done
    unset "sessions[$guard_session]"
    for pid in "${!start[@]}"; do
      [[ -z "${found[$pid]:-}" ]] || continue
      if [[ -n "${sessions[${session[$pid]}]:-}" ]] ||
        { [[ -n "${found[${parent[$pid]}]:-}" ]] && ((${start[$pid]} >= ${start[${parent[$pid]}]})); }; then
        found[$pid]=1
        added=1
      fi
    done
  done
  known=()
  for pid in "${!found[@]}"; do known[$pid]="${start[$pid]}"; done
}

# Stops a whole set: TERM first, KILL after <grace> seconds. Scans again after every round, so processes created
# meanwhile are caught too. One scan can miss a process that is just being created, so three in a row must find nothing.
stop_set() {
  local name="$1" grace="$2" quiet=0 began=$SECONDS waited pid send
  local -n members="$1_known"
  local -A told=()
  [[ -n "${started[$name]:-}" ]] || return 0
  while ((quiet < 3)); do
    scan "$name"
    if ((${#members[@]} == 0)); then
      quiet=$((quiet + 1))
      pause 0.05
      continue
    fi
    quiet=0
    waited=$((SECONDS - began))
    if ((waited > grace + 5)); then
      say "WARNING: could not stop these processes: ${!members[*]}"
      break
    fi
    for pid in "${!members[@]}"; do
      if ((waited >= grace)); then send=KILL; else send=TERM; fi
      [[ "$send" == KILL || "${told[$pid]:-}" != "${members[$pid]}" ]] || continue
      # Check the start time again just before the signal, in case the PID now belongs to something else.
      read_stat "$pid" && [[ "$st_start" == "${members[$pid]}" ]] || continue
      kill -s "$send" "$pid" 2>/dev/null || true
      told[$pid]="$st_start"
    done
    pause 0.1
  done
  unset "started[$name]"
}

cleanup() {
  trap '' HUP INT TERM
  signal=""
  stop_set run "$KILL_AFTER"
  stop_set probe 2
  if [[ -n "$work" ]]; then rm -rf -- "$work"; work=""; fi
}

# start_job <set> <seconds> <command...>: runs the command under `timeout`, in a process group of its own.
# A plain `&` would also hand the command an empty stdin and ignored INT and QUIT signals; both are put back here.
start_job() {
  local name="$1" seconds="$2"
  local -n job="$1_job"
  shift 2
  started[$name]=1
  env --default-signal=INT,QUIT "$marker=$name" timeout --kill-after="${KILL_AFTER}s" "${seconds}s" "$@" <&0 &
  job=$!
}

# start_probe <mode> <arguments...>: see browser-guard.mjs. The caller's NODE_OPTIONS are for the command, not for this.
start_probe() {
  start_job probe "$PROBE_TIMEOUT" env NODE_OPTIONS=--no-warnings "$node_bin" "$here/browser-guard.mjs" "$@" </dev/null >&2
}

# ---- Matching browsers for the command's browsers ----------------------------------------------------------------------
# Each different program, option list and environment is one "launch", stored in $work/launch-<n>.* and checked once, by
# starting a matching browser. The command's own browser is only looked at from outside: its renderer is never read.
launch_exe=()                 # program of each launch
declare -A launch_seen=()     # everything that tells launches apart, to find repeats
declare -A launched=()        # programs with at least one launch
declare -A chromium_exe=()    # programs that turned out to be Chromium under another name
declare -A inspected=()       # PID -> start time and command line already looked at
checked=0

software_launch() {
  stop 2 "$1 (software rendering). Pass --allow-software to accept it."
}
unverifiable_launch() {
  stop 3 "$1, so it cannot be counted as hardware. Pass --allow-software to run it unchecked."
}

# add_launch <program> <command line...>: the environment is in process_env.
add_launch() {
  local exe="$1" arg name angle="" kept=() env_kept=() key file
  shift 2   # the second is the program name in the command line
  for arg in "$@"; do
    [[ "$arg" == -* ]] || continue               # an address to open
    [[ "$arg" != -- ]] || break
    arg="${arg#-}"; arg="--${arg#-}"             # Chromium takes one dash or two
    name="${arg%%=*}"
    case "$name" in
      --version|--product-version|--help|--type) return 0 ;;   # prints and exits, or a helper
      # Differs on every launch, opens a port, writes a file, or leaves no window to test in. None of these choose the renderer.
      --user-data-dir|--remote-debugging-*|--remote-allow-origins|--window-size|--window-position|--no-startup-window|--app|--disk-cache-dir|\
      --crash-dumps-dir|--screenshot|--print-to-pdf*|--dump-dom|--repl|--log-file|--log-net-log|--trace-*|--timeout|\
      --virtual-time-budget) continue ;;
      --use-angle|--use-gl) if [[ "$arg" == *=swiftshader* ]]; then angle="$arg"; elif [[ "$angle" == "$name="* ]]; then angle=""; fi ;;
    esac
    kept+=("$arg")
  done
  launched[$exe]=1
  [[ -z "$angle" ]] || software_launch "the command started $exe with $angle"
  ((${#process_env[@]})) || unverifiable_launch "the environment of the command's browser $exe could not be read"

  for arg in "${process_env[@]}"; do
    [[ "$arg" == _=* ]] || env_kept+=("$arg")    # Bash's note of the last command: differs, and means nothing here
  done
  key="$exe ${kept[*]@Q} / ${env_kept[*]@Q}"
  [[ -z "${launch_seen[$key]:-}" ]] || return 0
  launch_seen[$key]=1
  file="$work/launch-${#launch_exe[@]}"
  printf '%s' "$exe" >"$file.program"
  printf '%s\0' "${kept[@]}" >"$file.arguments"
  printf '%s\0' "${env_kept[@]}" >"$file.environment"
  launch_exe+=("$exe")
}

# read_list <array> <file>: reads strings that each end in NUL. Leaves the array empty if the file cannot be read.
read_list() {
  local -n list="$1"
  list=()
  { mapfile -d '' -t list <"$2"; } 2>/dev/null || true
}

# Looks at every process of the command that is new, or that has started another program since the last look.
inspect() {
  local pid exe hidden name type words word look first helpers=()
  for pid in "${!run_known[@]}"; do
    read_list command_line "/proc/$pid/cmdline"
    ((${#command_line[@]})) || continue
    look="${run_known[$pid]} ${command_line[*]}"
    [[ "${inspected[$pid]:-}" != "$look" ]] || continue
    first=("${command_line[@]}")
    readlink -n -- "/proc/$pid/exe" >"$work/program" 2>/dev/null &
    wait "$!" || true
    act_on_signal
    exe="$(<"$work/program")"
    read_list process_env "/proc/$pid/environ"
    read_list command_line "/proc/$pid/cmdline"
    # It started another program while being read: look again next time.
    ((${#command_line[@]} == 0)) || [[ "${command_line[*]}" == "${first[*]}" ]] || continue
    inspected[$pid]="$look"
    hidden=""
    if [[ -z "$exe" ]]; then hidden=1; exe="${first[0]%% --type=*}"; fi   # a sandboxed helper, usually

    # Chromium's helpers have --type first. Those made by its zygote show the whole command line as one string.
    type=""
    if [[ "${first[0]}" == *" --type="* ]]; then
      type="${first[0]#* --type=}"; type="${type%% *}"
      read -ra words <<<"${first[0]}"
    elif [[ "${first[1]:-}" == --type=* ]]; then
      type="${first[1]#--type=}"
      words=("${first[@]}")
    fi
    case "$type" in
      gpu-process)
        # Chromium restarts its GPU process with one of these when it falls back to software.
        for word in "${words[@]}"; do
          case "$word" in
            --use-angle=swiftshader*|--use-gl=swiftshader*|--use-gl=disabled)
              software_launch "the graphics process of the command's browser $exe is running with $word" ;;
          esac
        done
        [[ -z "$hidden" ]] || continue
        helpers+=("$exe"); continue ;;
      zygote|renderer|utility)
        [[ -z "$hidden" ]] || continue
        helpers+=("$exe"); continue ;;
    esac

    name="${exe##*/}"
    case "$name" in
      chrome|chromium|chromium-browser|google-chrome*|chrome-headless-shell|headless_shell|msedge*|brave*|opera|vivaldi*)
        add_launch "$exe" "${first[@]}" ;;
      firefox*|librewolf*|waterfox*|epiphany*|MiniBrowser|WebKit*Process|konqueror|falkon)
        [[ " ${first[*]} " == *" --version "* ]] || unverifiable_launch "the command started $exe, which is not a Chromium browser" ;;
      *) if [[ -n "${chromium_exe[$exe]:-}" ]]; then add_launch "$exe" "${first[@]}"; fi ;;
    esac
  done
  for exe in ${helpers[@]+"${helpers[@]}"}; do
    [[ -z "${launched[$exe]:-}" ]] || continue
    [[ -z "${chromium_exe[$exe]:-}" ]] || unverifiable_launch "the command's browser $exe has helper processes but no readable main process"
    # Chromium under a name not listed above: look at everything again, now knowing this program is a browser.
    chromium_exe[$exe]=1
    inspected=()
    inspect
    return
  done
}

# Starts the next waiting renderer check, or judges the one that has finished. Never waits for a running one.
advance_checks() {
  local rc=0
  if [[ -n "$probe_job" ]]; then
    ! kill -0 "$probe_job" 2>/dev/null || return 0
    wait "$probe_job" || rc=$?
    act_on_signal
    probe_job=""
    stop_set probe 2
    case "$rc" in
      0) ;;
      2) software_launch "a matching browser started by the guard, for the command's ${launch_exe[$checked]}, did not use hardware graphics" ;;
      *) unverifiable_launch "the renderer of a matching browser started by the guard, for the command's ${launch_exe[$checked]}, could not be read (check exit $rc)" ;;
    esac
    checked=$((checked + 1))
  fi
  if ((checked < ${#launch_exe[@]})); then
    say "the command started ${launch_exe[$checked]}; starting a matching browser to read its renderer"
    start_probe launch "$work/launch-$checked" "$work/profile-$checked" "$marker"
  fi
}

# ---- Arguments ---------------------------------------------------------------------------------------------------------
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

trap cleanup EXIT
trap 'signal=HUP' HUP
trap 'signal=INT' INT
trap 'signal=TERM' TERM

# ---- 1. Can this host render in hardware? ------------------------------------------------------------------------------
here="$(cd "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
command -v timeout >/dev/null || stop 3 "timeout (coreutils) not found"
read_stat "$$" && [[ -r "/proc/$$/environ" && -r "/proc/$$/cmdline" ]] || stop 3 "/proc cannot be read, so processes cannot be tracked"
guard_start="$st_start" guard_session="$st_session"
node_bin="$(type -P -- "${NODE:-node}")" || stop 3 "node not found on PATH (or at \$NODE)"

browser="${CHROMIUM:-${CHROME:-${EDGE:-}}}"
if [[ -z "$browser" ]]; then
  for browser in /usr/bin/chromium /usr/bin/chromium-browser /usr/bin/google-chrome /snap/bin/chromium; do
    [[ ! -x "$browser" ]] || break
  done
fi
type -P -- "$browser" >/dev/null || stop 3 "browser not found: $browser (set CHROMIUM)"

work="$(mktemp -d -- "${TMPDIR:-/tmp}/ccf-browser-guard.XXXXXXXX")"
rc=0
start_probe host "$browser" "$work/profile-host"
while kill -0 "$probe_job" 2>/dev/null; do pause 0.1; done
wait "$probe_job" || rc=$?
act_on_signal
probe_job=""
stop_set probe 2

case "$rc" in
  0) say "host check: a browser started by the guard, before the command, used hardware graphics (CCF_ANGLE=$CCF_ANGLE)" ;;
  2)
    [[ "$allow_software" -eq 1 ]] ||
      stop 2 "the host check found software rendering (CCF_ANGLE=$CCF_ANGLE). Use a host with a working GPU driver, or pass --allow-software."
    say "WARNING: the host check found software rendering, allowed by --allow-software" ;;
  124|137) stop 3 "the renderer check did not finish in ${PROBE_TIMEOUT}s, so the renderer is unknown" ;;
  *) stop 3 "the renderer could not be read (check exit $rc), so it cannot be counted as hardware" ;;
esac

# ---- 2. The command ----------------------------------------------------------------------------------------------------
rc=0
began=$SECONDS
start_job run "$timeout_s" "$@"
while kill -0 "$run_job" 2>/dev/null; do
  scan run
  if [[ "$allow_software" -eq 0 ]]; then
    inspect
    advance_checks
  fi
  pause 0.25
done
wait "$run_job" || rc=$?
act_on_signal
run_job=""
elapsed=$((SECONDS - began))

# `timeout` returns 124, or 137 if it had to kill. The command can return those too, so the clock decides.
if [[ "$rc" -eq 124 || "$rc" -eq 137 ]] && ((elapsed >= timeout_s)); then
  stop 124 "TIMEOUT: the command was stopped after ${timeout_s}s"
fi

# ---- 3. What the command left behind, and the verdict ------------------------------------------------------------------
if [[ "$allow_software" -eq 1 ]]; then
  say "NOTE: --allow-software was given, so no matching browsers were started for the command's own browsers"
else
  scan run
  inspect
  stop_set run "$KILL_AFTER"
  while ((checked < ${#launch_exe[@]})); do
    advance_checks
    pause 0.1
  done
  if ((checked)); then
    say "a matching browser started by the guard used hardware graphics, for each of the $checked browser setup(s) seen in the command"
    say "NOTE: the command's own browser was not inspected for its renderer (see Known limit in --help)"
  else
    say "NOTE: no browser was seen, so no matching browser was checked. This run is NOT hardware-verified"
  fi
fi
exit "$rc"
