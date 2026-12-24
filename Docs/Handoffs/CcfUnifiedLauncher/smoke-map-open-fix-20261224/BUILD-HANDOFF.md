# "The map couldn't open" in the Windows smoke test: cause and fix

**Status: built and checked on Windows. Waiting for independent review. Not pushed, not merged.**

## In plain English

- When the simulator closes, Windows needs a moment to finish ending its browser. Until then the browser's data folder stays
  locked. Opening the simulator again in that moment failed at once with "The map couldn’t open."
- **A player could meet this too**, by closing and reopening quickly on a slow or busy computer. It should be rare: an earlier
  review opened the real window 12 times out of 12 in quick succession. **Reopen the map** works once the lock has gone.
- The simulator now waits for the old browser and tries again, for about ten seconds at most. Any other problem is still
  reported straight away, with the same messages as before.
- The smoke script had two faults of its own. It decided too early that the old browser had gone, and it could take a map that
  was still opening for an open one. The second fault explains the other failure, "Timeout waiting for walk and grandchild".
- The smoke script now passes 5 times out of 5, and still fails with a clear message when the map really can't open.
- **The old version also passed 5 out of 5 on the same day**, so those passes alone prove little. The proof is the forced
  test: with the folder locked on purpose for 6 seconds, the old simulator fails and the new one opens the map.

## Commits

| | |
|---|---|
| BASE_SHA | `8a9a71c54f5106ed133e621b4aa2837afc771690` |
| Branch | `feat/windows-launcher-map-open-smoke-fix-20261224` |
| First code commit | `57a56bd377e0eaaa20eb539b94ea6e24fe859aed`: the simulator's wait, its tests, two smoke repairs |
| **Final code commit** | `78a5d34ed59be3f417a565142e21d3b783b3d4e6`: one more smoke repair. Later commits change only documents |

Windows 11 Home build 26300, about 3.4 GB usable memory, .NET SDK 8.0.134, WebView2 package 1.0.2792.45.
`SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, checked, ignored by Git.
The input folder held only the DLL, without the `.sha256` and `provenance.txt` files that `package.sh` also asks for.

| File, under `Tools/CcfUnifiedLauncher` | Change |
|---|---|
| `Core/BrowserStart.cs` | new: when to try again, when to stop |
| `Desktop/ManagementView.cs` | creates the browser through it; removing the view cancels the wait |
| `Tests/BrowserChecks.cs`, `Tests/Program.cs` | nine new checks |
| `smoke.ps1` | three repairs, below |

## Cause 1: the locked folder

Facts, each measured in this task:

- With the browser's `lockfile` held open, creating the browser fails with **`0x800700AA`, "The requested resource is in use"**.
  That is the error recorded in all 3 earlier diagnostic failures. The browser arguments were the same each time, so
  **the changing test port is not needed for this fault**.
- A *running* browser with different arguments on the same folder gives another error, `0x8007139F` (2 of 2). The earlier
  explanation, different arguments on one folder, is therefore not what the diagnostic launcher recorded.
- `smoke.ps1` used `HasExited` to decide that everything had gone. After it was true for every process, the lock file was still
  held in 4 of 6 closes, for 57 to 223 ms, and the processes really ended after 81 to 932 ms.
- After the lock is released, creating the browser again on the same view works.
- The failure happens after the server is ready and before any page is requested. It is not a server readiness, port or
  timeout fault.

Inference: in the earlier failures the lock lasted longer, long enough to meet the next launch, because the laptop was busier.
An earlier trial waited 1.7 to 3.3 s for the old browsers. The natural failure did not happen in this task.

Other ways to reach the same words, from reading the code: `SessionAddress.Failure` for an unknown server exit code,
`Home.OpenMapAsync` when no reason is known, and its last `catch`, which is the one that fired here.

## Cause 2: the walk request that got lost

- The script fetched the window's UI Automation element once, just as the window appeared. In 8 of 10 launches in a tight
  test that element was a plain `Win32` one, and it still showed nothing inside the window half a second after a new
  element did.
- The script read "I can't find the opening message" as "the map is open". With an empty element that is true at once.
- The browser's test port lists the map's address while the page is still `about:blank`. In 4 of 5 launches a walk request
  sent then came from `about:blank`. The launcher ignored it, correctly, and no walk started.
- In one passing run of the base script, the walk was sent half a second before the map had opened. It only just worked.

Inference: this is what happened in the two earlier "walk and grandchild" timeouts. Their logs don't record it.
A player can't cause this: the page they click on has already loaded.

The same empty element also hid a real failure. When the server refused to start, the first version of this fix failed only
after 127 s with "Timeout waiting for map". It now fails in 8 s with the simulator's own message.

## The fix

- **Simulator.** `BrowserStart.CreateAsync` tries again only for `0x800700AA`, after 100, 200, 400, 800 and then 1000 ms, and
  stops trying ten seconds after it began. Then the player gets the usual message. The opening message stays up meanwhile.
- **Closing.** Removing the view cancels the wait, so no browser starts after the window has closed.
- **smoke.ps1** waits on each process until Windows has really ended it, waits for the launcher to show the map, and looks at the
  window afresh each time. There are no fixed sleeps, no repeated modes, and it never presses the button.

**Why it can't hide a real failure:** a missing WebView2 runtime, a server that refuses and every other error skip the wait. A
folder that stays locked is still reported, about ten seconds later than before. That delay is the one cost.

Because the smoke script now waits for the old browser to end, it no longer races the simulator against it. The
forced test and the new checks cover that case instead.

## Results on the final code commit

| Check | Result |
|---|---|
| Release build of Core, Desktop and Tests, warnings as errors | 0 warnings, 0 errors, each |
| Launcher tests on Windows | **236 of 236** in 3 s (base: 227 of 227). The program says its Linux-only checks were skipped |
| `smoke.ps1`, 5 runs in a row | **5 of 5**, 15 of 15 modes, no "The map couldn’t open" |
| Negative checks | all fail as they should, below |

Every smoke run on the final code commit:

| Started | Run | Result | Seconds | Free memory before / after | Free commit before |
|---|---|---|---|---|---|
| 21:19:10 | 1 | pass: kill, close, return | 23.2 | 758 / 1,044 MB | 6,435 MB |
| 21:19:35 | 2 | pass: kill, close, return | 21.2 | 988 / 1,072 MB | 6,431 MB |
| 21:19:58 | 3 | pass: kill, close, return | 21.4 | 1,016 / 1,106 MB | 6,420 MB |
| 21:20:22 | 4 | pass: kill, close, return | 21.3 | 1,043 / 1,121 MB | 6,402 MB |
| 21:20:45 | 5 | pass: kill, close, return | 20.7 | 1,066 / 1,135 MB | 6,397 MB |
| 21:21:17 | server refuses (fixtures removed) | **fails**, "The map couldn’t open the woodland or its saved games…" | 7.7 | 886 / 879 MB | 6,276 MB |
| 21:21:26 | folder locked throughout | **fails**, "The map couldn’t open. Check the game files…" | 19.8 | 884 / 918 MB | 6,315 MB |
| 21:21:48 | no WebView2 runtime | **fails**, "Install Microsoft Edge WebView2 Runtime…" | 8.5 | 916 / 896 MB | 6,373 MB |

Forced lock in the real window, final code commit, times from launch:

| Case | Result |
|---|---|
| **Base**, locked for 6 s | "The map couldn’t open" at 3.4 s |
| **Fixed**, locked for 6 s | map open at 8.0 s |
| Fixed, never released | message at 12.4 s. Then released and **Reopen the map** pressed: map open 1.6 s later |
| Fixed, window closed while waiting | exit code 0, no process left |

Other smoke runs, which do not count towards the five:

| Code | Runs | Result |
|---|---|---|
| Base script and launcher | 5, from 21:22:35 | 5 of 5 passed |
| Base script, with logging | 1 with five modes, 1 with six | passed |
| `57a56bd3` | 5, from 21:10:48 | 5 of 5 passed |
| `57a56bd3`, negative checks | 3 | all failed as they should, but "server refuses" only by the 120 s timeout. That led to the last repair |

## The new checks fail without the fix

In a copy outside the repository, `CreateAsync` was reduced to a single attempt, as before. The suite passed the 227 old
checks, then stopped at `FAIL browser opens once the last one lets go of its folder`. This was run at `57a56bd3`;
`Core` and `Tests` have not changed since.

## Repeating it

1. Rename `%LOCALAPPDATA%\CCFSimulator` aside, with a manifest, so no real settings are touched.
2. Create `%LOCALAPPDATA%\CCFSimulator\WebView\EBWebView\lockfile` and hold it open with no sharing, for example with
   `[IO.FileStream]::new($path, 'OpenOrCreate', 'Write', 'None')`.
3. Start `CCFSimulator.exe`. The base shows "The map couldn’t open" within seconds. Release the file after 6 s and the fixed
   version opens the map.
4. Put the settings folder back and compare manifests.

## The owner's settings

Each live session renamed the real folder aside and put it back. All 204 entries matched in name, size, time and SHA-256
after every session. No server, launcher, browser or test process from this task is running.

## Not tested

- The natural race with the fix in place. It did not occur; the lock was held on purpose instead.
- The launcher's Linux-only checks, `selftest.sh`, `package.sh`, a release ZIP, the real 3D woodland build and Unity.
- F11, fullscreen, and the Auto-switch to Fell setting in the real window. Their code is unchanged and the setting's tests pass.
- A machine under heavy memory pressure. Every smoke run had at least 700 MB free.
- PowerShell itself has no automated test. The smoke script's repairs rest on the runs above.
