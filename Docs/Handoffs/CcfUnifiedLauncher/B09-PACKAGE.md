# Windows package with Unity B09, observe-only walks

Built and tested locally on 2026-12-17 on Linux. **Independent review is pending.** Nothing was pushed or uploaded, and no source file changed. This file is the only commit.

## Inputs

- Launcher and server source `e563786a1e17c20f31dd64645d8fe101db927d1f` (`origin/stage/ccf-unified-windows-preview-20261216`, approved in `903a0437`). Local branch `stage/ccf-unified-windows-b09-20261217`.
- Game: `CCF-S1-20261217-B09-36a5103-Windows-x64.zip`, SHA-256 `26deb8e02cd9be95cb0eb375da603ca092418adbbac7f7c79b1b3321229ade7e`, build source `36a51031c69ecd04a3c4870aad5ed0156e03bf31`. Not the copy in `superseded/`.
- Frozen P0 reference: `SitkaLab.Core.dll` `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, the required pin.

## Result

`CCF-Simulator-20261217-B09-Windows-x64.zip`, SHA-256 **`8e2b7b56a4f9f95a29240258501c2565654cd3566963baad71d7f4a7a4e077a8`**. It holds 553 entries and 500 files. It sits next to the B09 game ZIP with a `.sha256` file. The other 20 files under B06–B09 kept their checksums, sizes and modification times.

## Build settings

These are the same as for B08: SDK 8.0.133, with a `DOTNET_ROOT` that exposes only 8.0.133, and win-x64 runtime packs 8.0.33.

```bash
export SatelliteResourceLanguages=en
export CustomAfterMicrosoftCommonTargets="$absolutePathToTemporaryTargetsFile"   # B08's checks/b08/b08-publish.targets.txt, unchanged
export UseSharedCompilation=false MSBUILDDISABLENODEREUSE=1
bash Tools/CcfUnifiedLauncher/package.sh "$unpackedB09Folder"
```

The Razor Pages exclusion is still safe. `SitkaP1.Ui.csproj` and `src/Ui/Program.cs` are unchanged since the B08 server (`4e9f838d`). The server still uses the empty Kestrel builder with one terminal handler, and nothing under `src/Ui` refers to MVC or Razor. The packaged dependency manifest does not mention Razor Pages. The end-to-end run below used a framework folder with that assembly removed.

## Checks

| Check | Result |
|---|---|
| Launcher `test.sh` (Linux) | **200 passed, 0 skipped.** This includes the Linux-only part the Windows run skipped: starting the player with the exact observe-only arguments, the second player blocked, a forced kill after an ignored interrupt, unexpected exit, server death and restart, closing during a walk, a polite server stop, the preferences file, and no child processes left behind. |
| Bridge (`UnityBridge.Tests`) | 646 passed |
| Windows file tests (Linux) | 30 passed, 0 failed, 4 skipped. All four skips need Windows. |
| Rack UI (`walk-rack/walk.test.mjs`) | **1 passed, 1 failed.** The test expects `Returned from 3D walk — no new marks staged`, but `walkSummary` now returns `Returned from 3D walk`. The intro commit `9a20d504` changed the code but not this test. `walk.js` and the test are identical in `origin/integration/2d-sim` (`36947ee8`), so the failure is in that branch too. This packaging did not cause it. |
| Package contents | All 157 UnityPlayer files are byte-identical to the B09 ZIP. The PE checks pass: 255 PE32+ x64 files and 155 IL-only managed files, with no unrecognised executables. There are no symlinks, no `DontShip` folder, no `libonigwrap.dll`, no `.pdb`, no saves, no preference files, no launcher test leftovers, no Razor Pages and no satellite culture folders. Outside UnityPlayer, the files that changed since the B08 package are `CCFSimulator.exe`, `README.txt`, `sitkap1-ui.dll`, `sitkap1-ui.exe` and `SitkaP1.Core.dll`. |
| Privacy scan | It covers file names and every file as UTF-8, UTF-16LE and UTF-16BE. It searches for account names, Unity IDs, this computer's paths and percent-encoded paths. **Exactly one hit:** `Server/SitkaP1.Core.dll`, the repository's public GitHub account inside the two public source URLs from `src/Core/TrustTables.cs` (2 occurrences). With exactly those URLs masked, the DLL gives zero hits. This is the same accepted exception as B08. The guard also reported its five built-in Unity source-path exceptions, in `UnityPlayer.dll` and `included-assets.txt`. |

### End to end on Linux

This used the real Management page in headless Chromium, served by the packaged `sitkap1-ui.dll`, `SitkaP1.Core.dll` and `SitkaLab.Core.dll` on a private Linux .NET 8.0.33 runtime without Razor Pages. The 3D game was the B09 Linux Player L22 (`36a51031`) at 1280×720 in a private nested display. A small host stand-in ran the launcher's own `Children` (server start and stop, `WalkAsync` and walk release). It passed the page's real `chrome.webview.postMessage` JSON, with the page URL as its source, to `RackWalk.Parse`, and `AddArguments` built the player's command line. All data folders were private.

| Walk | Page message → player arguments | Card / exit button | C, H, X, Backspace | Return |
|---|---|---|---|---|
| Scenario 1 opening (Begin on the briefing) | `rackIndex 0, observeOnly true, walkKind intro` → `--ccf-bridge-rack=0 --observe-only --ccf-walk-kind=intro` | "Explore the Stand (Observe Only)" / "Continue to Management" | walk still live, no changes, marks unchanged, no proposals | exit 0, "Returned from 3D walk", unlocked, the page continued to Stage 1 Step 1 in the Tutorial woodland |
| Walk This Rack in 3D, rack 1 | `rackIndex 0, walkKind rack` → `--ccf-bridge-rack=0 --observe-only --ccf-walk-kind=rack` | "Walking This Rack (Observe Only)" / "Return to Management" | same | exit 0, returned, unlocked, focus on the walk button |
| Walk This Rack in 3D, rack 2 | `rackIndex 1, walkKind rack` → `--ccf-bridge-rack=1 …` | same | same | same |
| Cancel from the page | as for rack 2 | the player shows "Management cancelled the walk…" | n/a | "3D walk cancelled" at once, unlocked. The player then closed and exited 0. |
| Close the player window | as for rack 2 | n/a | n/a | exit 0, "Returned from 3D walk", unlocked |

- No Player log or output contained a session URL, token, `leaseId`, bridge path or walk ID. There were no page console errors. The host closed cleanly and left no server running.
- Screenshots show the hedge, the forest floor and the "View only" bar. The screenshots stay in the builder's local evidence folder: both cards, both pause menus, the cancel notice, walk views and page states.

### Repair after review

The review (`10b02c36`) found that two of the builder's own checks accepted bad input. Both checks are fixed. The ZIP was not rebuilt, and its SHA-256 is still `8e2b7b56…a077a8`. No source file changed.

| Check | Bad input | Before | After | Real package |
|---|---|---|---|---|
| End-to-end recovery | `WALKRESULT 1 UnexpectedExit playing=False`, with the page, walk and lock otherwise normal; also `Returned playing=True` | both accepted | both rejected: every exit must be exactly `Returned playing=False` | all five walks `Returned playing=False` |
| PE kind | the server's `Microsoft.VisualBasic.dll` from the ZIP, with its CLR flags changed in memory from `0x09` to `0x0B` (32BITREQUIRED) | `anycpu` | rejected. The check now reads the CLR header flags and requires IL-only with no 32-bit requirement or preference. | 255 x64 and 155 IL-only files, none rejected |

The rerun on the unchanged ZIP:

- The contents check passed with the same single privacy hit.
- The five-walk end-to-end passed with the same results as the table above.
- No secrets appeared in the logs, and there were no page errors.

## Wording that contradicts observe-only walks (not fixed)

1. `walk.js:231` and `multi.html:1803`: with an approved Work Plan the page says "You can walk this rack, but you cannot add marks until you cancel the approved Work Plan." Its button is "Walk without marking". Both suggest marking in 3D is otherwise possible.
2. `walk.js:148`: while the walk runs, the page says "Press Esc (or F10) → Return to Management when finished." For Scenario 1's opening walk the player's button is "Continue to Management".
3. These are never shown now: `multi.html:1089` "Draft changes from your 3D walk" and the `walkSummary` texts such as "… marks added to your draft Work Plan". They appear only if marks come back from 3D.

## Limits

- None of this ran on Windows: not CCFSimulator.exe, WPF, WebView2, fullscreen, the English-only framework fallback or the Windows Player. The page ran in Chromium with a stand-in for WebView2's message bridge. The stand-in did not run the launcher's preference bootstrap.
- The Player in the nested display does not take focus by itself and waits until focused. The harness focused its window until the opening screen appeared, as the B08 and B09 harnesses did.
- The rack UI test failure above is in the current source.
- The Windows file tests' four Windows-only checks were skipped.

## Rerun

Use a fresh checkout at `e563786a` with the P0 seed, SDK 8.0.133 only, the targets file and the unpacked B09 folder.

1. `bash Tools/CcfUnifiedLauncher/test.sh`, the bridge runner, `node --test tests/walk-rack/walk.test.mjs` and `dotnet run -c Release --project tests/WindowsFile.Tests` from the lab.
2. Run `package.sh` as above, then compare it with this ZIP and the B09 ZIP: UnityPlayer hashes, the forbidden-name list and the privacy guard `Tools/Build/S1B/private_ids.py` at `36a51031`. Any accepted hit must be inside the exact TrustTables URLs.
3. End to end: start the host stand-in on `Launcher.Children` with the packaged server DLLs and the L22 Linux Player behind small wrapper scripts. Then drive `/multi` with Playwright. `exposeBinding` passes `postMessage` JSON and `frame.url()` to `RackWalk.Parse`. Go through intro → briefing Begin, then two rack walks, cancel and window close.
