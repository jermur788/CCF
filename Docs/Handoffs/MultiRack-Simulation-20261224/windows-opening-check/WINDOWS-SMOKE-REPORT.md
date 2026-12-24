# Windows check of the opening flow and the desktop simulator

**Status: the second review's three blocking findings are repaired (defect 5) and wait for the final review.** One thing is
still open and does not block: `smoke.ps1` does not pass every time (defect 4).

## In plain English

- The opening works in Edge on Windows: loading screen with the forestry quote, Starting Menu, Scenario 1 briefing,
  Woodland Map welcome, Step 1 of 13, Restart, and the opening again after Restart. It passed completely at 1280x720 and at
  1920x1080.
- The real desktop window opens, runs and closes on Windows.
- The desktop simulator used to forget "Auto-switch to Fell after marking a Crop Tree" when it closed. It now remembers
  both off and on after closing and reopening, seen in the real window.
- **The first version of that fix was not safe, and the review caught it.** Anyone who used it and then went back to an
  older copy of the simulator would have lost their tutorial progress and their other settings. This is repaired: the setting
  now has a small file of its own, and older copies can still read everything else.
- **The second review found three rarer ways to lose settings, and these are repaired too.** The main one: if another program
  held a settings file for a moment while the simulator was opening, the next change could wipe that file without a word. Now
  the file is left alone and the player is told that saving isn't working.
- The Windows smoke script still fails some of the time when it opens the simulator again quickly. The second review judged
  this a problem with the test, not the game: the real app opened the map in 12 of 12 quick reopenings.

## Commit and tools

| | |
|---|---|
| BASE_SHA | `fdb5702bbb44ce74dc2ee677932dd3209c042ce0` (`origin/integration/2d-sim`) |
| Branch | `feat/windows-opening-fix-20261224` |
| First code commit | `04a75448f7a1c2c75f5981c27fb2b2016ecfe4a2` (`46ef7f6a692f96fe1335c916ad049bd9f1081926` adds only documents) |
| Second code commit | `8f4cba490565f6fe3a0c72c1ec327e26c8fd6c66`, the first repair |
| Final code commit | `a5e878d45a2b2a870aa50dcc12d4d5b24d51cbd8`, the second repair. Later commits change only documents |
| Windows | 11 Home, build 26300, 3.5 GB memory, 1920x1080 at 96 DPI, Windows text size 110% |
| .NET SDK | 8.0.134 through `global.json` |
| Node | 22.22.1 |
| Edge and WebView2 Runtime | 159.0.4402.78 |
| Graphics | AMD Radeon Vega 6 through Direct3D 11 |
| Engine DLL | SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, checked, ignored by Git |

`Tools` and `Docs` were checked out with LF line endings. Edge ran headless with a new profile for each run, using the
native `sitkap1-ui.exe`. The desktop simulator ran in its real, visible window.

## Results

The repairs change no page or server file, so the Edge results, from `46ef7f6a`, still stand.

| Check | 1280x720 in Edge | 1920x1080 in Edge | Desktop window, final code |
|---|---|---|---|
| Loading veil from the first frame, V4e painting, forestry quote | pass | pass | quote seen; painting seen on the base code; first frame not recorded |
| Start, then the Scenario 1 briefing | pass | pass | pass |
| "Welcome to the Woodland Map", then Start Step 1 (Step 1 of 13) | pass | pass | pass |
| Step 1 finishes, Step 2 of 13 opens | pass | pass | not tested |
| Restart, then briefing, welcome and Step 1 of 13 again | pass | pass | not tested |
| Setting stays off after a reload, then stays on after a reload | pass | pass | reloads are blocked by design |
| Setting stays off after closing and reopening | not applicable | not applicable | pass, off and on. The original code failed (defect 1) |
| No sideways overflow | pass, 12 places | pass, 12 places | pass, 3 places |
| No console, page or HTTP errors | pass, 393 replies | pass, 393 replies | pass, every launch |
| Server stops on Ctrl+C, exit code 0, port released | pass | pass | port released |

### Every run and its count

Base is `fdb5702b`. "First fix" is `04a75448` or `46ef7f6a`, which hold the same code. "First repair" is `8f4cba49`; the
second review read it at `4a6d54e2`, which adds only documents. "Final" is `a5e878d4`.

| Run | Code | Result |
|---|---|---|
| Server build | base | 0 warnings, 0 errors |
| Launcher tests | base | 181 passed |
| Launcher tests | first fix | 182 passed, rebuilt and repeated by the reviewer |
| Launcher tests | first repair | 208 passed, 0 warnings, rebuilt and repeated by the second reviewer |
| Launcher tests | **final** | **227 passed**, 0 warnings. The program says that every player, server, page-storage script and shutdown check is skipped on Windows |
| Final tests on the first repair's `Preferences.cs` | mixed | fails, as it should: 14 of 227 checks, covering all three findings. Some follow from an earlier failure. This run used a copy that lists every failure instead of stopping at the first |
| First repair's tests on the first fix's `Preferences.cs` | mixed | fails, as it should, at "preferences.json keeps only the names older launchers accept", after 47 passes |
| Going back to an older launcher and forward again, off and on | first fix | 10 passed, **8 failed** (defect 3) |
| The same, plus files left by the first fix | first repair | 22 passed, 0 failed |
| The same | **final** | **22 passed**, 0 failed |
| Desktop project, published for win-x64, warnings as errors | base, first fix, first repair, **final** | builds |
| Edge 1920x1080 | first fix | **40 of 40** |
| **Edge 1280x720, clean repeat after the laptop restart** | first fix | **40 of 40** |
| Edge 1280x720, four earlier runs | before the restart | none complete: 38 of 40 (both failures were the stop check, see Ctrl+C); cut off; 32 passed, 1 failed on a screenshot; 21 passed, 2 failed when the server ran out of memory |
| Desktop window, settings and Scenario 1 | base | 22 passed, 3 failed: defect 1, and two caused by the test driver (below) |
| **Desktop window, setting off then on over three launches** | first fix | **30 of 30** |
| Desktop window, the same | first repair | 30 of 30, and the setting is not in `preferences.json` |
| Desktop window, the same | **final** | **30 of 30**, and the setting is not in `preferences.json` |
| Desktop window, reopened, then Scenario 1 to Step 1 | first fix, after the restart | 25 of 25 |
| Desktop window, the same | first repair | 25 of 25 |
| Desktop window, the same | **final** | **25 of 25** |
| `smoke.ps1`, original script | base | 0 of 2 runs passed |
| `smoke.ps1`, new port for each launch | first fix | 4 of 4 runs passed earlier, one of them the reviewer's. **2 of 6** passed during the repair |
| `smoke.ps1`, the same script | first repair | 1 of 4 runs passed all three modes. `kill` and `close` passed in all 4; `return` failed to open the map in 3 (defect 4) |
| Quick reopening of the real window, by the second reviewer | base 3 times, first repair 9 times | **12 of 12** opened the map |
| `smoke.ps1`, the same script | **final** | **3 of 3** runs passed all three modes. That does not show the timing fault is gone (defect 4) |

Two more runs stopped when Windows ran out of memory before the restart, one in the desktop window and one at 1280x720.
They recorded no failures but never finished, so they do not count as passes.

**Ctrl+C.** With the flag cleared, as the launcher does before it starts the server, the server ended by itself with exit
code 0, printed "Session ended; nothing was saved.", wrote no errors and released its port. That was seen in a separate
stop test, at 1920x1080, and in the final 1280x720 run. Without clearing the flag it ignores Ctrl+C. That is a
limit of the test setup, not a product fault.

**Driver failures in the desktop run on the base code.** The driver looked only once for the page's "Quit without
saving?" question, missed it and ended the simulator by force. The browser's test port then answered for a moment longer. No
process was left. The later runs never met that question, so **Quit with unsaved work, from the page, has not been
verified**. Quit with nothing unsaved closed with exit code 0. The smoke script also closes the window through the desktop's
own question, and that passed.

## Defects

### 1. The desktop simulator forgets "Auto-switch to Fell" (Windows desktop only) — fixed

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

After evidence, the same on the first repair and on the final code:

```text
PASS launch 1: setting switched off, colour scheme changed to Ink (comparison setting) | {"autoFell":false,"stored":"off","theme":"ink"}
INFO keys in preferences.json: ccf-theme
PASS launch 2: "Auto-switch to Fell" still off after closing and reopening | {"autoFell":false,"stored":"off","theme":"ink"}
PASS launch 2: setting switched back on | {"autoFell":true,"stored":"on","theme":"ink"}
PASS launch 3: "Auto-switch to Fell" still on after closing and reopening | {"autoFell":true,"stored":"on","theme":"ink"}
```

Cause: the launcher opens a private browser on a new address each time and keeps only the settings on its own list, in
`Core/Preferences.cs`. This setting's name was missing.

### 2. `smoke.ps1` times out on Windows — improved, see defect 4

The script used one browser test port for all three launches. Both original runs failed at a later launch: one waiting for
the map (`close`), one waiting for the walk (`return`). A diagnostic copy showed Windows still holding the port just
before those launches. With a new port for each launch, a trial copy passed once and the changed script then passed 3 of 3. The
link between the held port and the timeouts is well supported but was not proven step by step.

### 3. The first fix made older launchers lose data — fixed

Found by the independent review of `46ef7f6a`. That version added the setting's name to `preferences.json`. Launchers that
players already have refuse the whole file when it holds a name they do not know. They start with no settings, and their next
save writes over the file. Tutorial progress and every setting not in that save were gone.

It was reproduced with the real `Core` from each commit, built outside the repository, the real page script and made-up data:

| Step, for off and for on | First fix | First repair and final |
|---|---|---|
| New launcher saves the setting. Names in `preferences.json` | all eight | the seven original names |
| Base launcher opens | 0 of 7 settings | 7 of 7 |
| Base launcher saves a new brightness, then the new launcher opens | 1 of 7 left | 7 of 7, tutorial progress included |
| Auto-switch to Fell after that | lost | kept |

How it works now:

- The setting is kept in `auto-fell.json`, next to `preferences.json`. The code warns against adding names to the old list.
- **After using an older launcher,** the setting is as it was last left in a new launcher. The older launcher neither reads
  nor changes it. A change made while in the older launcher is not remembered.
- A `preferences.json` left by the first fix still loads completely, and the next save that works takes the extra name out.
  If both files hold the setting, the one in `preferences.json` is used, because it is the later one. Until that save, an
  older launcher would still refuse the file; nothing in a new launcher can prevent that.
- Each file is written to a temporary file and then swapped in. `auto-fell.json` goes first, so stopping between the two
  leaves both files whole. If one is missing, damaged or locked, the other still loads and saves, and the player still gets
  the storage warning when a save failed.
- A damaged file (cut short, wrong type or too large) starts at the defaults, and the next save replaces it, as before. A
  file that is there but can't be read is a different case, repaired in defect 5.
- Settings too large to be read back are now refused with the storage warning. Before, they were saved and then ignored.
- If the page has no value for the setting, `auto-fell.json` is deleted. Named saves are never touched.

### 4. `smoke.ps1` can start the simulator too soon after the last one — open, does not block

**The second review judged this a test-reliability issue that does not block.** It found no false pass, and nothing showed
a player meeting it: the real window opened the map in 12 of 12 quick reopenings, each begun 118 to 391 ms after the last
one had closed. A rare failure for a player can't be ruled out. The message comes with a button to try again, which has not been
tested. `smoke.ps1` was outside both repairs and is unchanged.

On the first repair, `return` stopped 3 of 4 times with "The map couldn’t open." The launcher from `46ef7f6a`, with
the same script, also stopped this way in 4 of 6 runs made in between and straight after. So the repair did not cause it.

A temporary copy of the launcher that recorded the hidden error stopped the same way in all 3 of its runs. Each time Windows
answered "The requested resource is in use" (0x800700AA) while the browser was being created, which is before the launcher
reads any setting. In the two runs that also recorded who owned the browsers, Windows still listed some from the script's
earlier launches, on the same data folder but with different test ports.

A trial copy of the script that waits for those browsers to go had to wait 1.7 to 3.3 seconds. It passed 1 of 2 runs. The
other stopped in `close` for a different reason, "Timeout waiting for walk and grandchild", which was also seen before the
first fix. So waiting looks like part of the answer, but it is not proven.

On the final code all 3 runs passed. Nothing in the second repair touches this fault, so expect it to come back now and then.

### 5. Three rarer ways to lose settings — fixed

Found by the second review, on the first repair. All three were reproduced there first, with the new tests.

| Finding | First repair | Final |
|---|---|---|
| `preferences.json` held by another program only while the page opens, then a setting is changed | saved over: tutorial progress and the other settings gone, no warning | file untouched, `auto-fell.json` still saved, player warned |
| `auto-fell.json` held in the same way | deleted: "off" came back as on, no warning | file untouched, the other settings still saved, player warned |
| `preferences.json` still holds the setting (from the first fix) and `auto-fell.json` can't be written or removed | the only current value was taken out, so an older, opposite one came back | the current value stays in `preferences.json` until a later save can move it |
| Both files fit their limits, but the page's single message with both does not fit one limit | nothing saved | both saved |

How it works now:

- **If a file is there but can't be read when the page opens, it is left alone until the simulator, or its map page, is opened
  again.** The page starts without those settings, so what it sends could not be trusted to replace them.
- **What the player loses in that case:** the page shows the defaults, or the tutorial from the beginning. Changes to the
  settings in that file, including tutorial progress, last only for that session, even if the file was busy for only a
  moment. The first change brings up "The simulator couldn’t save your tutorial progress and settings.", once.
  Closing and opening again brings back everything stored before. The other file saves as normal.
- Why it does not try to merge: the page may have started a new tutorial, and mixing that with the stored one could erase real
  progress without a word.
- The page's message may be up to 12,582,912 characters. That is both files at their limit of 1,048,576 bytes each, with every
  character spelled in the longest way JSON allows. The limit for each file is still checked before it is written.

The new tests hold each file only while the page opens, let go, make two changes, then reopen. They also stop the move to
`auto-fell.json` and reopen, and save files of exactly the largest size and one character more.

Similar risks seen in `Core/Preferences.cs`, from reading it. They are left alone:

- Files are swapped in without first being forced onto the disk. A power cut at that moment could leave a damaged file, which
  the next save would replace.
- A file that holds a name the launcher does not know counts as damaged. If a later version ever adds a name to either file,
  this version will save over that file. Any new setting needs its own file.
- If `preferences.json` can't be read and also still holds the setting from the first fix, a change to Auto-switch to Fell in
  that session is saved but the older value wins at the next opening. The player gets the storage warning.
- When a file can't be read, the warning comes with the first change, not when the page opens. An earlier warning would need a
  change to the desktop window code.

### Noted, not changed

- The launcher does not save `ccf.multi.forestry-quotes.v1` either. Nothing shows today, because there is only one quote.
  Once there are more, every desktop launch would count as a first launch and show the same quote. This is from reading the code.
- With the laptop out of memory, the server could not send its tree files and the woodland did not open.
- HTTP 409 on `api/multi/competition` was not seen in any completed run.

## The owner's own data

The launcher always uses the real `%LOCALAPPDATA%\CCFSimulator` folder. For each desktop run it was renamed out of the
way, then put back. After every completed run, including all 17 during the first repair and all 5 on the final code, all 204
entries matched in name, size, time and SHA-256. No owner setting or save was read into a test.

## Clean-up

No server, launcher, browser or driver process from this task is running. Only this task's own
processes were stopped, by process ID. Ports 33767, 43649, 46593 and 34567 were not touched. Screenshots, logs and
scripts are in `~/.t3/ccf-20261224-t3-resume/`, outside the repository. Logs from the first repair start with
`repair-`, from the second review with `rereview-` and from the second repair with `repair2-`.

## Not tested

- An older launcher in its real window. The round trip used its real settings code with a simulated page.
- Power loss in the middle of a save.
- A settings file held by another program while the real window opens. The tests use the real settings code without a window.
- The real 3D woodland build. Without it, the desktop shows a plain message and Scenario 1 can still be started. The smoke
  script uses a stand-in program for the walk.
- The desktop window at 1280x720, F11, and Restart inside the desktop window.
- The launcher's Linux-only checks, the full package script, a release ZIP and Unity.
