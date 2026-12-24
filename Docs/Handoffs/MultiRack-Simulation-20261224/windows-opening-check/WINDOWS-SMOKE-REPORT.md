# Windows check of the opening flow and the desktop simulator

**Status: partly finished.** Two runs are NOT YET RUN to completion and need the laptop restarted first. An independent
review of the code change is also still to come.

## In plain English

- The opening works in Edge on Windows: loading screen with the Morozov quote, Starting Menu, Scenario 1 briefing,
  Woodland Map welcome, Step 1 of 13, Restart, and the opening again after Restart. It passed completely at 1920x1080. At
  1280x720 every player-facing check passed once; a clean repeat is still owed.
- The real desktop window opens, runs and closes on Windows.
- **One fault was found in the desktop simulator.** If you switch off "Auto-switch to Fell after marking a Crop Tree" and
  close the simulator, the setting is back on when you reopen it. In a browser it is remembered correctly.
- The fault is fixed in code and the new test passes. The fixed simulator was seen saving the setting. It has **not** yet
  been seen remembering it after reopening, because that run did not finish.
- The Windows smoke script had its own fault and timed out. It now passes three times out of three.
- The laptop then ran out of memory, which stopped the last two runs. Windows itself was holding the memory, not the
  simulator.

## Commit and tools

| | |
|---|---|
| BASE_SHA | `fdb5702bbb44ce74dc2ee677932dd3209c042ce0` (`origin/integration/2d-sim`) |
| Branch | `feat/windows-opening-fix-20261224` |
| Code commit | `04a75448f7a1c2c75f5981c27fb2b2016ecfe4a2` |
| Windows | 11 Home, build 26300, 3.5 GB memory, 1920x1080 at 96 DPI, Windows text size 110% |
| .NET SDK | 8.0.134 through `global.json` |
| Node | 22.22.1 |
| Edge and WebView2 Runtime | 159.0.4402.78 |
| Graphics | AMD Radeon Vega 6 through Direct3D 11 |
| Engine DLL | SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, checked, ignored by Git |

`Tools` and `Docs` were checked out with LF line endings. Edge ran headless with a new profile for each run, using the
native `sitkap1-ui.exe`. The desktop simulator ran in its real, visible window.

## Results

| Check | 1280x720 in Edge | 1920x1080 in Edge | Desktop window, original code |
|---|---|---|---|
| Loading veil from the first frame, V4e painting, Morozov quote | pass | pass | quote and painting seen; first frame not recorded |
| Start, then the Scenario 1 briefing | pass | pass | pass |
| "Welcome to the Woodland Map", then Start Step 1 (Step 1 of 13) | pass | pass | pass |
| Step 1 finishes, Step 2 of 13 opens | pass | pass | not tested |
| Restart, then briefing, welcome and Step 1 of 13 again | pass | pass | not tested |
| Setting stays off after a reload, then stays on after a reload | pass | pass | reloads are blocked by design |
| Setting stays off after closing and reopening | not applicable | not applicable | **FAIL (defect 1)** |
| No sideways overflow | pass, 12 places | pass, 12 places | pass, 3 places |
| No console, page or HTTP errors | pass, 393 replies | pass, 393 replies | pass, both launches |
| Server stops on Ctrl+C, exit code 0, port released | see below | pass | port released |

### Every run and its count

| Run | Result |
|---|---|
| Server build | 0 warnings, 0 errors |
| Launcher tests, original code | 181 passed. The program says the player, server, preference-file and shutdown checks are skipped on Windows |
| Launcher tests, new test on original code | fails at the new check, as it should, after 46 passes |
| Launcher tests, fixed code | 182 passed, same Linux-only checks skipped |
| Desktop project, published for win-x64, warnings as errors | builds, before and after |
| 1920x1080 | **40 of 40** |
| 1280x720, first run | 38 of 40. Both failures are the stop check: Git Bash had passed on an "ignore Ctrl+C" flag |
| 1280x720, second run | cut off by a restart of the agent service before its total |
| 1280x720, third run | 32 passed, 1 failed: Edge answered "Unable to capture screenshot" and the run ended |
| 1280x720, fourth run | 21 passed, 2 failed. The server reported `OutOfMemoryException` and the welcome never came |
| **1280x720, clean repeat** | **NOT YET RUN** |
| Desktop window, original code | 22 passed, 3 failed: defect 1, and two caused by the test driver (below) |
| Desktop window, fixed code, launch 1 | 12 of 12, and the setting is now in `preferences.json` |
| **Desktop window, fixed code, reopened** | **NOT YET RUN to completion.** One try ended on the loading screen because the test driver misplaced its clicks (16 passed, 1 failed in all). A later queued try overwrote that log; its output was copied back from the session record |
| `smoke.ps1`, original | 0 of 2 runs passed |
| `smoke.ps1`, fixed | 3 of 3 runs passed: `kill`, `close` and `return`, 10 child processes each, none left |

**Ctrl+C.** With the flag cleared, as the launcher does before it starts the server, the server ended by itself with exit
code 0, printed "Session ended; nothing was saved.", wrote no errors and released its port. That was seen in a separate
stop test, at 1920x1080, and in the third and fourth 1280x720 runs. Without clearing the flag it ignores Ctrl+C. That is a
limit of the test setup, not a product fault.

**Driver failures in the desktop run.** The driver looked only once for the page's "Quit without saving?" question, missed
it and ended the simulator by force. The browser's test port then answered for a moment longer. No process was left. So
**Quit with unsaved work, from the page, has not been verified.** Quit with nothing unsaved closed with exit code 0. The
smoke script also closes the window through the desktop's own question, and that passed.

## Defects

### 1. The desktop simulator forgets "Auto-switch to Fell" (Windows desktop only) — fixed, final check owed

Steps, on the original code:

1. Open `CCFSimulator.exe`, go to Settings & Controls.
2. Switch off "Auto-switch to Fell after marking a Crop Tree". Change the colour scheme to Ink, as a comparison.
3. Choose Quit, then open the simulator again and go back to Settings & Controls.

Before evidence:

```text
PASS launch 1: setting switched off, colour scheme changed to Ink | {"autoFell":false,"stored":"off","theme":"ink"}
INFO keys in preferences.json: ccf-theme
PASS launch 2: colour scheme remembered | {"autoFell":true,"stored":null,"theme":"ink"}
FAIL launch 2: "Auto-switch to Fell" still off after closing and reopening | {"autoFell":true,"stored":null,"theme":"ink"}
```

After evidence, so far:

```text
PASS launch 1: setting switched off, colour scheme changed to Ink | {"autoFell":false,"stored":"off","theme":"ink"}
INFO keys in preferences.json: ccf-theme, ccf-auto-fell-after-crop
```

Cause: the launcher opens a private browser on a new address each time and keeps only the settings on its own list, in
`Core/Preferences.cs`. This setting's name was missing. The fix adds it.

For the reviewer: a launcher without this change refuses a `preferences.json` that holds a name it does not know, and
starts with none of the saved settings or tutorial progress. This comes from reading `Decode`; it was not tried. Going
back to an older build after using this one would therefore lose them. Named saves are separate files.

### 2. `smoke.ps1` times out on Windows — fixed

The script used one browser test port for all three launches. Both original runs failed at a later launch: one waiting for
the map (`close`), one waiting for the walk (`return`). A diagnostic copy showed Windows still holding the port just
before those launches. With a new port for each launch, a trial copy passed once and the fixed script passed 3 of 3. The
link between the held port and the timeouts is well supported but was not proven step by step.

### Noted, not changed

- The launcher does not save `ccf.multi.forestry-quotes.v1` either. Nothing shows today, because there is only one quote.
  Once there are more, every desktop launch would count as a first launch and show Morozov. This is from reading the code.
- With the laptop out of memory, the server could not send its tree files and the woodland did not open.
- HTTP 409 on `api/multi/competition` was not seen in any completed run.

## The owner's own data

The launcher always uses the real `%LOCALAPPDATA%\CCFSimulator` folder. For each desktop run it was renamed out of the
way, then put back. After each of the 8 runs that opened the desktop simulator, all 204 entries matched in name, size, time and
SHA-256. No owner setting or save was read into a test.

## Clean-up

No server, launcher, browser or driver process from this task is running, and the shared lock is free. Only this task's own
processes were stopped, by process ID. Ports 33767, 43649, 46593 and 34567 were not touched. Screenshots, logs and the
scripts for the remaining runs are in `~/.t3/ccf-20261224-t3-resume/`, outside the repository.

## Still to run after the restart

```bash
bash ~/.t3/ccf-20261224-t3-resume/resume.sh desktop
bash ~/.t3/ccf-20261224-t3-resume/resume.sh opening
```

The first should show the setting still off after reopening, and should also cover Quit with unsaved work.

## Not tested

- The fixed desktop simulator after reopening, and a clean 1280x720 repeat.
- The real 3D woodland build. Without it, the desktop shows a plain message and Scenario 1 can still be started. The smoke
  script uses a stand-in program for the walk.
- The desktop window at 1280x720, F11, and Restart inside the desktop window.
- The launcher's Linux-only checks, the full package script, a release ZIP and Unity.
