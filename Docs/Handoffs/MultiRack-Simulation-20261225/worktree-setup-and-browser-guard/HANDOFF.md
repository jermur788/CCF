# Worktree setup script and browser guard: build handoff

- **Base:** `837a67863c6f4f61640952eb6cd8648adc689874` (tip of `integration/2d-sim` when work started)
- **Branch:** `feat/tooling-worktree-setup-and-browser-guard-20261225`
- **Code commits:** `109c35e29` (setup script), `9171f2749` (browser guard). Later commits only touch this document.
- **State:** built and stub-tested on Windows. **Not yet run on Linux.** Awaiting independent review.

Live Linux execution was intentionally deferred to Fedora, because the Windows laptop ran static verification only. That covers the real `.p0ref` copy and the Intel UHD 630 WebGL guard smoke test. Section 5 has the commands.

## 1. What was added

| File | Purpose |
|---|---|
| `Tools/MultiRackSitkaP1Lab/build/setup-worktree.sh` | Checks a worktree, installs the frozen engine file if missing, checks .NET and Node |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.sh` | Runs a browser command with a time limit, only where WebGL uses real graphics hardware |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/browser-guard.mjs` | Used by the guard to read and classify the WebGL renderer |

No existing file was changed.

## 2. `setup-worktree.sh`

`setup-worktree.sh [--p0ref-source <path>] [--dry-run] [--help]`

It works on the worktree it is stored in, and lists every problem in one run.

1. Prints the branch, the HEAD commit and whether the tree is clean. A dirty tree is reported, not refused.
2. Handles `.p0ref/SitkaLab.Core.dll`:
   - A matching file is left alone. A wrong one is reported and also left alone.
   - A missing one is copied from `--p0ref-source` (the DLL or its folder), or from another worktree of the repository, main one first.
   - The checksum is verified before and after the file is put in place. Nothing is ever rebuilt.
3. Checks for .NET SDK 8.0.133 or a newer 8.0.1xx patch, trying `$DOTNET`, `~/.dotnet/dotnet`, then `dotnet` on PATH.
4. Checks that Node reports itself as Linux, which catches a Windows Node reached through WSL.
5. Prints the recommended environment settings and the protected ports. It never touches a port.

| Exit | Meaning |
|---|---|
| 0 | Ready |
| 2 | Refused: not a CCF worktree, or `.p0ref` is a link or not a folder |
| 3 | Engine file, `global.json`, SDK or Node missing or wrong |
| 64 | Usage error |

**Companion files.** `2d-gate.sh --p0ref-dir` needs `SitkaLab.Core.dll.sha256` and `provenance.txt` beside the DLL. They are copied only if the source has both and they carry the pinned values. Otherwise only the DLL is copied, with a note. The script never writes provenance itself.

**Existing gate behaviour to know about.** `2d-gate.sh` deletes the worktree's `.p0ref` before copying from `--p0ref-dir`. Never pass a worktree's own `.p0ref` as its seed folder.

## 3. `browser-guard.sh`

`browser-guard.sh [--timeout 180] [--allow-software] -- <command...>`

1. Sets `CCF_ANGLE=gl` and `NODE_OPTIONS=--no-warnings` unless the caller already set them. A caller's `VIEW25D_ANGLE` is respected too.
2. Starts Chromium briefly, using `chromiumLaunchArgs` from `tests/shared/chromium-boot.mjs`, and reads the WebGL renderer. This uses a pipe, so it opens no port, and it does not need Playwright. The check has its own 30 second limit.
3. Runs the command under `timeout --kill-after=10s`, passing its arguments, input and exit code through.
4. While the command runs, stops it if a process in its group was started with `--use-angle=swiftshader`. Several older drivers hard-code that flag, which step 2 cannot see.
5. On any exit, stops only the process group it started.

| Exit | Meaning |
|---|---|
| any | The command's own exit code |
| 2 | Refused: software rendering |
| 3 | Node, browser, `timeout` or `pgrep` missing, or the renderer could not be read |
| 64 | Usage error |
| 124 | Time limit reached |
| 129, 130, 143 | The guard was stopped by HUP, INT or TERM |

A command can return the same numbers. When the guard is the cause, its last stderr line starts with `browser-guard: STOP`.

### Choices worth reviewing

- `--allow-software` accepts software rendering but not an unreadable renderer.
- A masked name such as `WebKit WebGL` counts as unknown, so it is refused.
- `--timeout` above 1800 seconds is rejected, not shortened, so a long run is never cut unexpectedly.
- The browser is the first set of `CHROMIUM`, `CHROME`, `EDGE`, then the usual Linux paths. `BROWSER` is ignored, because desktops often set it to something else.
- Files in `.p0ref` keep normal permissions. "Read-only copy" was taken to mean that the source is never changed.

## 4. Checks run on Windows

All used stub programs and a throwaway repository. No real browser, .NET SDK, engine file or existing worktree was used.

| Check | Result |
|---|---|
| `bash -n` on both scripts, `node --check` on the helper | Pass |
| Renderer classifier, 19 names including Intel UHD 630, SwiftShader, llvmpipe and masked names | 19 of 19 |
| Renderer check against a stand-in browser: hardware, software, masked, no WebGL, error, early exit, missing | 7 of 7 |
| Guard options, environment, arguments, input, exit codes, timeout and refusals | 24 of 24 |
| Guard stopped by INT, HUP and TERM (TERM during the renderer check) | Exit 130, 129, 143; an unrelated process survived |
| Command that ignores TERM, 1 second limit | Killed after 11 seconds, exit 124 |
| Setup script: missing, bad, dry run, DLL only, full set, repeat, mismatch, both source forms, SDK 8.0.132 / 8.0.134 / 10, Windows Node, no `global.json` | 15 of 15 |
| Setup script: help, usage errors, outside a repository | Exit 0, 64, 2 |

The setup tests used a copy of the script with a test checksum. They found one bug, now fixed: `--p0ref-source` failed for a DLL with a different file name.

## 5. Not tested, with the Fedora commands

Not tested: anything on Linux, real Chromium, the real `pgrep` (a stub stood in for it), the real engine file and any existing browser driver under the guard.

Run from an existing CCF worktree on the Fedora desktop:

```bash
git fetch origin
git worktree add --detach ~/ccf-guard-smoke origin/feat/tooling-worktree-setup-and-browser-guard-20261225
cd ~/ccf-guard-smoke/Tools/MultiRackSitkaP1Lab

# Setup: the dry run must create nothing, then the real copy, then a repeat that leaves it alone. Each exits 0.
build/setup-worktree.sh --dry-run; echo "exit $?"; ls -d .p0ref
build/setup-worktree.sh; echo "exit $?"
build/setup-worktree.sh; echo "exit $?"
sha256sum .p0ref/SitkaLab.Core.dll   # 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
git status --short                   # prints nothing

# Guard. Set this if Chromium is not at a usual path:  export CHROMIUM=$(command -v chromium-browser)
G=build/2d-gate/browser-guard.sh
$G -- echo RAN; echo "exit $?"                                          # names Intel UHD 630 [hardware], RAN, exit 0
CCF_ANGLE=swiftshader $G -- echo RAN; echo "exit $?"                    # [software], no RAN, exit 2
CCF_ANGLE=swiftshader $G --allow-software -- echo RAN; echo "exit $?"   # warning, RAN, exit 0
$G --timeout 3 -- sleep 30; echo "exit $?"                              # TIMEOUT, exit 124
$G -- bash -c 'exec -a "x --use-angle=swiftshader" sleep 20'; echo "exit $?"   # real pgrep, stops early, exit 2
pgrep -af ccf-browser-guard                                             # prints nothing: no browser left behind

# One existing driver under the guard. Needs a Release build first. If it fails, run it once without the guard:
# the driver dates from 2026-12-14 and was not checked against the current screens.
dotnet build src/Ui -c Release
$G -- node tests/quick-mark/drive-quick-mark-smoke.mjs; echo "exit $?"
```

Afterwards, remove the smoke worktree with `git worktree remove ~/ccf-guard-smoke` (add `--force` if build output blocks it).

## 6. Known limits

- Playwright starts Chromium in its own process group. The guard does not signal that group. Playwright closes its browser itself on TERM, but a forced kill relies on Chromium noticing that its pipe closed.
- For the same reason, step 4 cannot see a Playwright browser with a hard-coded SwiftShader flag. Drivers that use `chromiumLaunchArgs` get the same flags as the check.
- Drivers that pass `--disable-gpu` are not detected as software.
- A driver that is meant to use SwiftShader needs `--allow-software`.
- The time limit starts after the renderer check, so a run can take about 40 seconds longer than `--timeout`, plus 10 seconds if a kill is needed.
- A command that returns 124 or 137 by itself at or after the time limit is reported as a timeout.
- The guarded command cannot read typed input from a terminal.
