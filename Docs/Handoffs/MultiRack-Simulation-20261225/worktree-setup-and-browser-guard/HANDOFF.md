# Worktree setup script and browser guard: build handoff

- **Base:** `837a67863c6f4f61640952eb6cd8648adc689874` (tip of `integration/2d-sim` when work started)
- **Branch:** `feat/tooling-worktree-setup-and-browser-guard-20261225`
- **State:** repaired after an independent review (`NEEDS CHANGES` at `293183b65`). Stub-tested on Windows. **Not yet run on Linux.** The repair has not been reviewed.

Live Linux execution was intentionally deferred to Fedora, because the Windows laptop ran static verification only, plus small stub tests in Git Bash. That covers the real `.p0ref` copy and the Intel UHD 630 WebGL guard smoke test. Section 6 has the commands.

## 1. What was added

| File | Purpose |
|---|---|
| `Tools/MultiRackSitkaP1Lab/build/setup-worktree.sh` | Checks a worktree, installs the frozen engine file if missing, checks .NET and Node |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.sh` | Runs a browser command with a time limit, and refuses browsers that do not render in hardware |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.mjs` | Used by the guard to read and classify a WebGL renderer |

No existing file was changed.

## 2. Repair 1

| Finding | Fix | Seen in Git Bash, before and after |
|---|---|---|
| **B1** detached browsers escape cleanup | The guard finds every process the command started, by a per-run environment marker, by parent and by session. It stops them on normal exit, timeout and interruption. | A detached sleeper whose parent had died was left alive in all five cases (normal, timeout, INT, HUP, TERM). Now it is gone in all five, and unrelated processes survive. |
| **B2** hardware approval can cover a software run | Each browser the command starts is repeated with the same program, options and environment, and that renderer is read. Software and unverifiable browsers are refused. | A detached stand-in with SwiftShader, and one for Firefox, passed with exit 0. Now they exit 2 and 3. Software forced through the environment also exits 2. |
| **A2** installed DLL can be writable | Write permission is removed from the staged copy and checked before and after it is put in place. | From a 0644 source: was `-rw-r--r--`, now `-r--r--r--`. An existing matching DLL is untouched. |
| **A3** SDK range too wide | Only 8.0.133 to 8.0.139 are accepted. | 8.0.140 and 8.0.199 were accepted, now exit 3. 8.0.133 and 8.0.139 still pass. |

The three notes are fixed as well. Files are put in place with a hard link, which never replaces a file that appears at the same moment. A source path starting with a dash works. Text such as `echo --use-angle=swiftshader` no longer causes a refusal.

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
2. **Host check.** Starts Chromium briefly with the test drivers' own graphics flags and reads the WebGL renderer. This uses a pipe, so it opens no port. It stops here if the host renders in software.
3. **The command.** Runs it under `timeout`, passing arguments, input and exit code through. Four times a second it looks for browsers among the command's processes:
   - A Chromium browser is repeated once per different program, options and environment, and its renderer is read. The profile, ports, window size and output files are left out.
   - A SwiftShader flag on the browser, or on its running graphics process, is refused at once. Chromium restarts that process with such a flag when it falls back to software.
   - Firefox and WebKit browsers are refused, because they cannot be checked this way.
4. **Cleanup.** On any exit, sends TERM to everything the command started, then KILL after 10 seconds, until three scans in a row find nothing.

| Exit | Meaning |
|---|---|
| any | The command's own exit code |
| 2 | Refused: software rendering |
| 3 | Node, browser, `timeout` or `/proc` missing, or a renderer could not be checked |
| 64 | Usage error |
| 124 | Time limit reached |
| 129, 130, 143 | The guard was stopped by HUP, INT or TERM |

A command can return the same numbers. When the guard is the cause, its last stderr line starts with `browser-guard: STOP`.

**If no browser is seen,** the command's exit code is kept and the guard prints that the run is `NOT hardware-verified`. Do not count such a run as hardware evidence.

**`--allow-software`** accepts software rendering and skips the checks in step 3. An unreadable renderer in the host check is still refused.

### What "hardware rendering confirmed" proves

- It proves that the same browser program, with the same options and environment, rendered WebGL in hardware on this host during the run, and that no SwiftShader fallback was seen in the command's own graphics process.
- It does not read the renderer inside the command's own page. A setting stored in the command's browser profile is not repeated, and a fallback between two looks can be missed.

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
| Detached stand-in with hardware | Confirmed; the command's exit code 7 was kept |
| Time limit and INT during a renderer check that hangs | Exit 124 and 130, nothing left |
| Arguments, input, exit codes, usage errors, host refusals, `--allow-software` | As documented |
| Real helper against a stand-in browser: hardware, llvmpipe, SwiftShader, no WebGL, masked name, missing record | 6 of 6 |
| Setup: dry run, 0644 source, repeat, existing writable copy, competing file, source named `-f`, 8 SDK versions | As documented |

## 6. Not tested, with the Fedora commands

Not tested: anything on Linux, real Chromium or Firefox, the real engine file, and any existing browser driver under the guard.

Run from an existing CCF worktree on the Fedora desktop:

```bash
git fetch origin
git worktree add --detach ~/ccf-guard-smoke origin/feat/tooling-worktree-setup-and-browser-guard-20261225
cd ~/ccf-guard-smoke/Tools/MultiRackSitkaP1Lab
T=$(mktemp -d)

# Setup: the dry run must create nothing, then the real copy, then a repeat that leaves it alone. Each exits 0.
build/setup-worktree.sh --dry-run; echo "exit $?"; ls -d .p0ref
build/setup-worktree.sh; echo "exit $?"
build/setup-worktree.sh; echo "exit $?"
sha256sum .p0ref/SitkaLab.Core.dll   # 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
stat -c %A .p0ref/SitkaLab.Core.dll  # A2: -r--r--r--
git status --short                   # prints nothing
# A3: a stand-in SDK 8.0.140 is listed as tried and rejected. Exit 3, unless /usr/bin/dotnet is itself 8.0.133 to 8.0.139.
printf '#!/bin/sh\necho 8.0.140\n' > $T/dotnet; chmod +x $T/dotnet
env HOME=$T DOTNET=$T/dotnet NODE=$(command -v node) PATH=/usr/bin:/bin build/setup-worktree.sh; echo "exit $?"

# Guard basics
export CHROMIUM=$(command -v chromium-browser || command -v chromium)
G=build/2d-gate/browser-guard.sh
$G -- echo RAN; echo "exit $?"                                          # Intel UHD 630 [hardware], RAN, NOT hardware-verified, exit 0
CCF_ANGLE=swiftshader $G -- echo RAN; echo "exit $?"                    # [software], no RAN, exit 2
CCF_ANGLE=swiftshader $G --allow-software -- echo RAN; echo "exit $?"   # warning, RAN, exit 0

# B1: a detached sleeper must be gone after normal exit, timeout and interruption. Each check prints "gone".
cat > $T/sleeper.sh <<'X'
setsid -f bash -c 'echo $$ > "$0"; exec sleep 300' "$1"
sleep "$2"
X
check() { ps -p "$(cat $T/pid)" >/dev/null && echo "STILL RUNNING" || echo gone; }
$G -- bash $T/sleeper.sh $T/pid 1; echo "exit $?"; check                # exit 0
$G --timeout 3 -- bash $T/sleeper.sh $T/pid 60; echo "exit $?"; check   # TIMEOUT, exit 124
for s in INT TERM HUP; do
  env --default-signal=INT,HUP $G -- bash $T/sleeper.sh $T/pid 60 & g=$!
  sleep 10; kill -$s $g; wait $g; echo "$s exit $?"; check              # exit 130, 143, 129
done

# B2: detached browsers. The first two must be refused with exit 2, the third confirmed with exit 0.
cat > $T/browser.sh <<'X'
setsid -f "$CHROMIUM" --headless=new --ignore-gpu-blocklist --enable-unsafe-swiftshader --use-gl=angle "$@" about:blank >/dev/null 2>&1
sleep 15
X
$G -- bash $T/browser.sh --use-angle=swiftshader --user-data-dir=$T/p1; echo "exit $?"
$G -- env LIBGL_ALWAYS_SOFTWARE=1 bash $T/browser.sh --use-angle=gl --user-data-dir=$T/p2; echo "exit $?"
$G -- bash $T/browser.sh --use-angle=gl --user-data-dir=$T/p3; echo "exit $?"
$G -- bash -c 'setsid -f firefox --headless --no-remote --profile "$(mktemp -d)" >/dev/null 2>&1; sleep 15'; echo "exit $?"   # exit 3
pgrep -af "ccf-browser-guard|$T"                                        # prints nothing: no browser left behind

# One existing driver under the guard. Needs a Release build first. If it fails, run it once without the guard:
# the driver dates from 2026-12-14 and was not checked against the current screens.
dotnet build src/Ui -c Release
$G -- node tests/quick-mark/drive-quick-mark-smoke.mjs; echo "exit $?"
```

Also run one Playwright driver, such as `tests/walk-rack/drive-walk.mjs`, because Playwright starts its browser in a separate process group.

Afterwards, remove the smoke worktree with `git worktree remove ~/ccf-guard-smoke` (add `--force` if build output blocks it) and delete the folder in `$T`.

## 7. Known limits

**Cleanup**
- Killing the guard itself with KILL skips cleanup.
- A process is missed only if it is detached, has cleared or overwritten its environment, and was never seen while a related process was alive.
- Work handed to a service that was already running, such as `systemd-run` or an existing tmux server, was not started by the command and is not stopped.
- A PID could in theory be reused in the instant between the last identity check and the signal.

**Browser checks**
- Drivers meant to run in software, without WebGL, or in Firefox now need `--allow-software`. Several older ones hard-code SwiftShader or `--disable-gpu`.
- A browser that lives for less than about a quarter of a second can be missed. A browser the driver only connects to is not seen.
- Snap and Flatpak browsers may not start outside their package. They are then refused.
- Each different browser setup costs one extra browser start while the command runs, which can disturb timing measurements. A browser with a visible window is repeated far off screen.
- The guard keeps a private temporary copy of the browser's environment and deletes it on exit.

**Other**
- The time limit starts after the host check, which can take 40 seconds at worst. Cleanup can add 15 seconds, and each renderer check still open at the end another 40.
- A command that returns 124 or 137 by itself at or after the time limit is reported as a timeout.
- The guarded command cannot read typed input from a terminal.
- `setup-worktree.sh` needs a file system with hard links. Without them it installs nothing and says so.
