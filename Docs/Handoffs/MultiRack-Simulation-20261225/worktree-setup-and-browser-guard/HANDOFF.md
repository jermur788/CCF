# Worktree setup script and browser guard: build handoff

- **Base:** `837a67863c6f4f61640952eb6cd8648adc689874` (tip of `integration/2d-sim` when work started)
- **Branch:** `feat/tooling-worktree-setup-and-browser-guard-20261225`
- **State:** repaired after two independent reviews (`NEEDS CHANGES` at `293183b65` and at `8a1a632d6`). The owner accepted one limit of the browser check (section 4). Stub-tested on Windows. **Not yet run on Linux.** The second repair has not been reviewed.

Live Linux execution was intentionally deferred to Fedora, because the Windows laptop ran static verification only, plus small stub tests in Git Bash. That covers the real `.p0ref` copy and the Intel UHD 630 WebGL guard smoke test. Section 6 has the commands.

## 1. What was added

| File | Purpose |
|---|---|
| `Tools/MultiRackSitkaP1Lab/build/setup-worktree.sh` | Checks a worktree, installs the frozen engine file if missing, checks .NET and Node |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.sh` | Runs a browser command with a time limit, and checks that matching browsers it starts itself use hardware graphics |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.mjs` | Used by the guard to start a browser, and read and classify its WebGL renderer |

No existing file was changed.

## 2. Repairs

### Repair 1

| Finding | Fix | Seen in Git Bash, before and after |
|---|---|---|
| **B1** detached browsers escape cleanup | The guard finds every process the command started, by a per-run environment marker, by parent and by session. It stops them on normal exit, timeout and interruption. | A detached sleeper whose parent had died was left alive in all five cases (normal, timeout, INT, HUP, TERM). Now it is gone in all five, and unrelated processes survive. |
| **B2** hardware approval can cover a software run | **Narrowed, not closed.** For each browser setup the command opens, the guard starts a matching browser and reads the renderer of that one. The command is refused if the match uses software or cannot be checked. The command's own renderer is not read; the owner accepted this (section 4). | A detached stand-in with SwiftShader, and one for Firefox, passed with exit 0. Now they exit 2 and 3. Software forced through the environment also exits 2. |
| **A2** installed DLL can be writable | Write permission is removed from the staged copy and checked before and after it is put in place. | From a 0644 source: was `-rw-r--r--`, now `-r--r--r--`. An existing matching DLL is untouched. |
| **A3** SDK range too wide | Only 8.0.133 to 8.0.139 are accepted. | 8.0.140 and 8.0.199 were accepted, now exit 3. 8.0.133 and 8.0.139 still pass. |

The three notes are fixed as well. Files are put in place with a hard link, which never replaces a file that appears at the same moment. A source path starting with a dash works. Text such as `echo --use-angle=swiftshader` no longer causes a refusal.

### Repair 2

Wording, documentation and test commands only. The guard's detection, tracking, cleanup and exit codes are unchanged.

- **Honest result.** Messages, `--help`, comments and this document no longer suggest that the guard read the renderer of the command's own browser. The lab's `build` folder has no README, so the explanation is in `--help` and here.
- **Cleanup test.** The old Fedora commands could signal the guard before the sleeper started, then read an old PID and print "gone". Each case now needs proof that its own sleeper was running before it can pass.
- **Other Fedora commands.** They relied on exit codes and on reading the output. A browser that never started, for example, also gave the expected exit 0. The script now checks the text too, and prints PASS or FAIL.

## 3. `setup-worktree.sh`

`setup-worktree.sh [--p0ref-source <path>] [--dry-run] [--help]`

It works on the worktree it is stored in, and lists every problem in one run.

1. Prints the branch, the HEAD commit and whether the tree is clean. A dirty tree is reported, not refused.
2. Handles `.p0ref/SitkaLab.Core.dll`:
   - A matching file is left alone. A wrong one is reported and also left alone.
   - A missing one is copied from `--p0ref-source` (the DLL or its folder), or from another worktree of the repository, main one first.
   - The copy is read-only. Its checksum is verified before and after it is put in place. Nothing is ever rebuilt.
3. Checks for .NET SDK 8.0.133 to 8.0.139, trying `$DOTNET`, `~/.dotnet/dotnet`, then `dotnet` on PATH.
4. Checks that Node reports itself as Linux, which catches a Windows Node reached through WSL.
5. Prints the recommended environment settings and the protected ports. It never touches a port.

| Exit | Meaning |
|---|---|
| 0 | Ready |
| 2 | Refused: not a CCF worktree, or `.p0ref` is a link or not a folder |
| 3 | Engine file, `global.json`, SDK or Node missing or wrong |
| 64 | Usage error |

**Companion files.** `2d-gate.sh --p0ref-dir` needs `SitkaLab.Core.dll.sha256` and `provenance.txt` beside the DLL. They are copied only if the source has both and they carry the pinned values. Otherwise only the DLL is copied, with a note. The script never writes provenance itself.

**A read-only DLL and `2d-gate.sh`** (checked by reading, not run). The gate deletes the `.p0ref` folder before each copy, and deletes `bin` and `obj` before it builds, so it never writes over a read-only file. For the same reason, never pass a worktree's own `.p0ref` as its seed folder: the gate deletes it first.

## 4. `browser-guard.sh`

`browser-guard.sh [--timeout 180] [--allow-software] -- <command...>`

1. Sets `CCF_ANGLE=gl` and `NODE_OPTIONS=--no-warnings` unless the caller already set them. A caller's `VIEW25D_ANGLE` is respected too.
2. **Host check, before the command.** Starts Chromium briefly with the test drivers' own graphics flags and reads the WebGL renderer. This uses a pipe, so it opens no port. It stops here if the host renders in software.
3. **The command.** Runs it under `timeout`, passing arguments, input and exit code through. Four times a second it looks for browsers among the command's processes:
   - For each different Chromium program, options and environment, the guard starts one matching browser of its own and reads the renderer of that one. This happens while the command runs, or just after it ends. The profile, ports, window size and output files are left out of the match.
   - A SwiftShader flag on the command's own browser, or on its running graphics process, is refused at once. Chromium restarts that process with such a flag when it falls back to software.
   - Firefox and WebKit browsers are refused, because they cannot be checked this way.
4. **Cleanup.** On any exit, sends TERM to everything the command started, then KILL after 10 seconds, until three scans in a row find nothing.

| Exit | Meaning |
|---|---|
| any | The command's own exit code |
| 2 | Refused: a browser started by the guard used software rendering, or the command's own browser showed a software flag |
| 3 | Node, browser, `timeout` or `/proc` missing, or a renderer could not be checked |
| 64 | Usage error |
| 124 | Time limit reached |
| 129, 130, 143 | The guard was stopped by HUP, INT or TERM |

A command can return the same numbers. When the guard is the cause, its last stderr line starts with `browser-guard: STOP`.

**If no browser is seen,** the command's exit code is kept and the guard prints that the run is `NOT hardware-verified`. Do not count such a run as hardware evidence. No matching browser was started either.

**`--allow-software`** accepts software rendering and skips the checks in step 3. An unreadable renderer in the host check is still refused.

### What a good result proves, and the accepted limit

The final message says that a matching browser started by the guard used hardware graphics, and that the command's own browser was not inspected for its renderer.

- **What it proves:** a browser with the same program, graphics options and environment rendered WebGL in hardware on this host, during the run or just after it. No software flag was seen on the command's own browser or its graphics process.
- **What it does not prove:** that the command's own browser used hardware. These can still slip through:
  - A real browser that falls back to software such as llvmpipe without a visible flag.
  - A later launch that behaves differently from an earlier matching check. Matching launches are checked once, not each time.
  - A difference that comes from the command's browser profile, which is not copied, or a fallback between two looks.

**Accepted known limit.** The owner accepted this. Having each test report the renderer of its own browser is deferred to a separate `tests/**` follow-up, after Fedora's performance pass finishes. Until then, a performance result needs the renderer that the test itself logs, if it logs one, as well as the guard's message.

## 5. Checks run on Windows

Git Bash with stub programs and throwaway repositories. No real browser, .NET SDK, engine file or existing worktree was used. Git Bash has a `/proc` like Linux, but its processes are not Linux processes.

| Check | Result |
|---|---|
| `bash -n` on both scripts, `node --check` on the helper | Pass |
| Detached sleeper: normal exit, timeout, INT, HUP, TERM | Gone each time; exit 0, 124, 130, 129, 143 |
| INT at varying moments, 18 runs, with a detached sleeper | Gone 18 of 18. An earlier draft of this repair left some alive, because the signal could interrupt a process scan; signals now wait for a safe point |
| Leftovers that ignore TERM, clear their environment, or start a new detached process on TERM | All gone |
| Unrelated attached and detached processes | Survived |
| Detached stand-in browsers: SwiftShader flag, software by environment, unreadable renderer, Firefox, fallen-back graphics process, renamed Chromium, left behind at the end | Refused, exit 2 or 3, and stopped |
| Detached stand-in whose matching check reports hardware | Accepted; the command's exit code 7 was kept |
| Time limit and INT during a renderer check that hangs | Exit 124 and 130, nothing left |
| Arguments, input, exit codes, usage errors, host refusals, `--allow-software` | As documented |
| Real helper against a stand-in browser: hardware, llvmpipe, SwiftShader, no WebGL, masked name, missing record | 6 of 6 |
| Section 6 cleanup test, against a small stub guard | FAIL when the sleeper never starts, when the PID file is missing, empty, invalid, old or names another live process, when the sleeper survives, and when the exit code is wrong. PASS in all five cases when it is cleaned up, also with the real guard and a stand-in for Node. `setsid` was a stand-in too, and only this part and the browser text checks of the script were run |
| Setup: dry run, 0644 source, repeat, existing writable copy, competing file, source named `-f`, 8 SDK versions | As documented |

## 6. Not tested, with the Fedora commands

Not tested: anything on Linux, real Chromium or Firefox, the real engine file, and any existing browser driver under the guard.

The commands are one script, so that a failed step cannot be overlooked. Run this from an existing CCF worktree on the Fedora desktop, as a normal user with Firefox installed and no `~/ccf-guard-smoke` folder yet:

```text
git fetch origin
git show origin/feat/tooling-worktree-setup-and-browser-guard-20261225:Docs/Handoffs/MultiRack-Simulation-20261225/worktree-setup-and-browser-guard/HANDOFF.md | sed -n '/^```bash$/,/^```$/p' | sed '/^```/d' > ~/ccf-guard-smoke.sh
bash ~/ccf-guard-smoke.sh
```

The script, which must end with `RESULT: PASS`:

```bash
#!/usr/bin/env bash
# Every check prints PASS or FAIL. The script stops early only if it cannot prepare.
set -u
cannot() { echo "FAIL  cannot continue: $*"; exit 1; }
unset CCF_ANGLE VIEW25D_ANGLE NODE_OPTIONS
git worktree add --detach ~/ccf-guard-smoke origin/feat/tooling-worktree-setup-and-browser-guard-20261225 || cannot "no new worktree"
cd ~/ccf-guard-smoke/Tools/MultiRackSitkaP1Lab || cannot "no lab folder"
T=$(mktemp -d) || cannot "no temporary folder"
G=build/2d-gate/browser-guard.sh
CHROMIUM=$(command -v chromium-browser || command -v chromium) || cannot "Chromium not found"
export CHROMIUM
for tool in setsid pgrep firefox node; do command -v "$tool" >/dev/null || cannot "$tool not found"; done

# Helpers
failed=0
check() { local text="$1"; shift; if "$@"; then echo "PASS  $text"; else echo "FAIL  $text"; failed=1; fi; }
# expect <exit code> <command...>: runs the command, shows its output, keeps it in $T/out and checks the exit code.
expect() {
  local want="$1" rc=0; shift
  echo; echo "== $*"
  "$@" >"$T/out" 2>&1 || rc=$?
  cat "$T/out"
  check "exit $want (got $rc)" test "$rc" -eq "$want"
}
says() { check "says: $1" grep -qF -- "$1" "$T/out"; }
command_ran() { grep -qxF RAN "$T/out"; }
command_did_not_run() { [[ -s "$T/out" ]] && ! command_ran; }

# Setup: the dry run must create nothing, then the real copy, then a repeat that leaves it alone.
DLL=.p0ref/SitkaLab.Core.dll
expect 0 build/setup-worktree.sh --dry-run
check "the dry run created nothing" test ! -e .p0ref
expect 0 build/setup-worktree.sh
says "P0 ref:   installed"
check "the engine file has the pinned checksum" \
  test "$(sha256sum <$DLL)" = "9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  -"
check "A2: the engine file is read-only" test "$(stat -c %A $DLL)" = "-r--r--r--"
before=$(stat -c '%i %y' $DLL)
expect 0 build/setup-worktree.sh
says "already present, SHA-256 matches; left alone"
check "the repeat did not replace it" test "$(stat -c '%i %y' $DLL)" = "${before:-missing}"
changes=$(git status --short) || changes="git status failed"
check "the tree is clean" test -z "$changes"
# A3: a stand-in SDK 8.0.140 is offered first and must be rejected. Exit 0 is right only if /usr/bin has an accepted SDK.
printf '#!/bin/sh\necho 8.0.140\n' >"$T/dotnet"; chmod +x "$T/dotnet"
want=3; [[ "$(/usr/bin/dotnet --version 2>/dev/null)" =~ ^8\.0\.13[3-9]$ ]] && want=0
expect $want env HOME="$T" DOTNET="$T/dotnet" NODE="$(command -v node)" PATH=/usr/bin:/bin build/setup-worktree.sh
if ((want)); then says "[$T/dotnet: 8.0.140]"; else says "(/usr/bin/dotnet)"; fi

# Guard basics. Look at the first renderer line yourself: it must name the Intel UHD 630.
expect 0 $G -- echo RAN
says "[hardware]"; says "NOT hardware-verified"; check "the command ran" command_ran
expect 2 env CCF_ANGLE=swiftshader $G -- echo RAN
says "[software]"; check "the command did not run" command_did_not_run
expect 0 env CCF_ANGLE=swiftshader $G --allow-software -- echo RAN
says "[software]"; says "allowed by --allow-software"; check "the command ran" command_ran

# B1: a detached sleeper must be gone after normal exit, timeout and interruption.
# The sleeper writes its own PID, and its command line contains the path of that PID file, which is new for each case.
# So a PID counts only while it belongs to the live sleeper of this case. An old or reused PID never does.
START_LIMIT=60   # seconds; the guard's host check alone can take about 40
cat >"$T/sleeper.sh" <<'X'
setsid -f bash -c 'echo $$ >"$0"; for ((i = 0; i < 600; i++)); do sleep 1; done' "$1"
sleep "$2"
X
is_sleeper() { tr '\0' '\n' 2>/dev/null <"/proc/$1/cmdline" | grep -qxF -- "$2"; }
is_gone() { ! is_sleeper "$@"; }
# cleanup_case <name> <expected exit> <signal, or none> <time limit> <seconds the command runs>
cleanup_case() {
  local name="$1" want="$2" signal="$3" limit="$4" seconds="$5"
  local file="$T/sleeper-$1.pid" pid="" alive="" guard rc=0 until
  echo; echo "== cleanup: $name"
  rm -f -- "$file"
  [[ ! -e "$file" ]] || { check "$name: the old PID file is removed" false; return; }
  env --default-signal=INT,TERM,HUP $G --timeout "$limit" -- bash "$T/sleeper.sh" "$file" "$seconds" &
  guard=$!
  until=$((SECONDS + START_LIMIT))
  while ((SECONDS < until)); do
    pid=$(cat "$file" 2>/dev/null)
    if [[ "$pid" =~ ^[1-9][0-9]*$ ]] && is_sleeper "$pid" "$file"; then alive=1; break; fi
    kill -0 "$guard" 2>/dev/null || break   # the guard has already ended
    sleep 0.1
  done
  if [[ -z "$alive" ]]; then
    kill -s TERM "$guard" 2>/dev/null; wait "$guard" || rc=$?
    check "$name: no proof that the sleeper started (PID file: '${pid:-missing or empty}', guard exit $rc). Cleanup NOT tested" false
    return
  fi
  check "$name: the sleeper started (PID $pid)" true
  [[ "$signal" == none ]] || kill -s "$signal" "$guard"
  wait "$guard" || rc=$?
  check "$name: exit $want (got $rc)" test "$rc" -eq "$want"
  check "$name: the sleeper is gone" is_gone "$pid" "$file"
  is_gone "$pid" "$file" || kill -s KILL "$pid"   # do not leave a survivor running
}
cleanup_case normal-exit 0 none 60 5
cleanup_case timeout 124 none 5 60
cleanup_case INT 130 INT 120 90
cleanup_case TERM 143 TERM 120 90
cleanup_case HUP 129 HUP 120 90

# B2: detached browsers. The text matters as much as the exit code: a browser that never started also gives exit 0.
cat >"$T/browser.sh" <<'X'
setsid -f "$CHROMIUM" --headless=new --ignore-gpu-blocklist --enable-unsafe-swiftshader --use-gl=angle "$@" about:blank >/dev/null 2>&1
sleep 15
X
expect 2 $G -- bash "$T/browser.sh" --use-angle=swiftshader --user-data-dir="$T/p1"
says "with --use-angle=swiftshader"
expect 2 $G -- env LIBGL_ALWAYS_SOFTWARE=1 bash "$T/browser.sh" --use-angle=gl --user-data-dir="$T/p2"
says "did not use hardware graphics"
expect 0 $G -- bash "$T/browser.sh" --use-angle=gl --user-data-dir="$T/p3"
says "a matching browser started by the guard used hardware graphics"
says "was not inspected for its renderer"
mkdir "$T/firefox"
expect 3 $G -- bash -c 'setsid -f firefox --headless --no-remote --profile "$0" >/dev/null 2>&1; sleep 15' "$T/firefox"
says "is not a Chromium browser"
rc=0; pgrep -af "ccf-browser-guard|$T" || rc=$?
check "no test process is left (pgrep exit 1 means none, got $rc)" test "$rc" -eq 1

# One existing driver under the guard. If it fails, run it once without the guard: the driver dates from 2026-12-14 and
# was not checked against the current screens.
if dotnet build src/Ui -c Release; then
  expect 0 $G -- node tests/quick-mark/drive-quick-mark-smoke.mjs
  says "a matching browser started by the guard used hardware graphics"
else
  check "the Release build, so the driver was NOT run" false
fi

echo; echo "Temporary folder: $T"
if ((failed)); then echo "RESULT: FAIL, see the FAIL lines above"; exit 1; fi
echo "RESULT: PASS"
```

Also run one Playwright driver under the guard, such as `tests/walk-rack/drive-walk.mjs`, because Playwright starts its browser in a separate process group.

Afterwards, remove the smoke worktree with `git worktree remove ~/ccf-guard-smoke` (add `--force` if build output blocks it) and delete `~/ccf-guard-smoke.sh` and the temporary folder the script names at the end.

## 7. Known limits

**Cleanup**
- Killing the guard itself with KILL skips cleanup.
- A process is missed only if it is detached, has cleared or overwritten its environment, and was never seen while a related process was alive.
- Work handed to a service that was already running, such as `systemd-run` or an existing tmux server, was not started by the command and is not stopped.
- A PID could in theory be reused in the instant between the last identity check and the signal.

**Browser checks**
- The renderer of the command's own browser is not read (section 4). Accepted by the owner, with a `tests/**` follow-up later.
- Running one guard inside another is not supported. The inner guard can mistake the outer guard's matching browser for a process of its own command, and stop it.
- Drivers meant to run in software, without WebGL, or in Firefox now need `--allow-software`. Several older ones hard-code SwiftShader or `--disable-gpu`.
- A browser that lives for less than about a quarter of a second can be missed. A browser the driver only connects to is not seen.
- Snap and Flatpak browsers may not start outside their package. They are then refused.
- Each different browser setup costs one extra browser start while the command runs, which can disturb timing measurements. The match for a browser with a visible window opens far off screen.
- The guard keeps a private temporary copy of the browser's environment and deletes it on exit.

**Other**
- The time limit starts after the host check, which can take 40 seconds at worst. Cleanup can add 15 seconds, and each renderer check still open at the end another 40.
- A command that returns 124 or 137 by itself at or after the time limit is reported as a timeout.
- The guarded command cannot read typed input from a terminal.
- `setup-worktree.sh` needs a file system with hard links. Without them it installs nothing and says so.
