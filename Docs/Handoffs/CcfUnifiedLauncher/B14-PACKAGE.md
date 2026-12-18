# Windows package B13 — Management playtest fixes and the unchanged 3daea92 game

> **Renamed B13 → B14 by the owner after approval (2026-12-18).** The package is now `CCF-Simulator-20261218-B14-Windows-x64.zip` in the B14 build folder. Its bytes and SHA-256 (`a94b82fac56c226cc3ddeb31d1294d0ee26fe23a9c47816536660a1986a604fd`) are unchanged. The text below is as built and reviewed, under the B13 name.

Built locally on Linux on 2026-12-18. **The Management page has the updated opening title and wording. The Unity splash title change (item 1, Unity portion) and visible 3D stumps (item 4) are absent.** The server sends harvested-stump data to the walk. The bundled Unity game is the same one as B11.

The only tracked change on local branch `stage/ccf-unified-windows-b13-20261218` above the source commit is this handoff. No cherry-picks, push, merge, tag, upload or external-drive writes. Independent package review, remote publication and dashboard synchronization remain pending.

## Inputs

- Launcher and server from `4a8786bad1482feb60e3abf364122dad0ccfc4a5`, checked against the fetched `origin/integration/2d-sim`. Includes the playtest fixes through `aee7c5e5`, approval `b6b46b6f` and ledger `46b10d4b`. Project context at `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.
- Approved game `CCF-S1-20261217-B10-3daea92-Windows-x64.zip`, SHA-256 `cfc5862892570f0e2f0fc213767c8f6f7dadc8d0ef595a35208f4867dee9d4df`. Its build identity names commit `3daea9204de2598168f05d3a993af18bd0d46c20`, Unity 6000.6.0f1, Windows x64, Minimal stripping and the art pack. Fresh private extraction yielded 157 files and no symlinks. The asset list has 143 images including one HDR. The only splash image is `CcfOpeningTitle.png`. No `CcfSplashBackground` file or listing.
- Pinned P0 seed `SitkaLab.Core.dll`, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, copied and verified without rebuilding P0.
- Comparison package `CCF-Simulator-20261218-B11-Windows-x64.zip`, SHA-256 `54b7e2a663cb472eba8772487448161a5c40f3b3543f370aa46f88afd583f0e1`. Both input ZIP hashes were checked before use.

## Result

The new B13 build folder contains `CCF-Simulator-20261218-B13-Windows-x64.zip` and its `.sha256` sidecar. The archive is **803,421,316 bytes** with **553 entries, 500 files**. Its SHA-256 matches the package script output.

```text
a94b82fac56c226cc3ddeb31d1294d0ee26fe23a9c47816536660a1986a604fd
```

Under `CCFSimulator/` are `CCFSimulator.exe`, `Browser/`, `Notices/`, `README.txt`, `Server/` and `UnityPlayer/` (including `CCF.exe`).

Before packaging and after the final walk run, the B06–B11 build folders and Incoming produced byte-identical snapshots. All 30 files retained their SHA-256, size and modification time. The existing checksums were included.

## Build settings

Used a private `TMPDIR` outside the checkout and a `DOTNET_ROOT` exposing only SDK 8.0.133. Restore selected 8.0.33 for all three win-x64 runtime packs (NETCore, WindowsDesktop and AspNetCore), with WebView2 1.0.2792.45. The B08 targets file was copied unchanged and checked with `cmp`.

```bash
unset ZIP
export SatelliteResourceLanguages=en
export CustomAfterMicrosoftCommonTargets="$absolutePathToB08Targets"
export UseSharedCompilation=false MSBUILDDISABLENODEREUSE=1
export P0_SEED="$folderWithThePinnedP0Seed"
bash Tools/CcfUnifiedLauncher/package.sh "$unpacked3daea92Folder"
```

The first attempt stopped during the final move because the scratch wrapper exported `ZIP`, which Info-ZIP interpreted as an archive name. A small isolated example reproduced this. The wrapper variable was renamed, the first unpacked output preserved separately and the unmodified script rerun before creating the B13 build folder.

## Checks

| Check | Result |
|---|---|
| `package.sh` | Exit 0, no warnings. PE32+ x64 GUI `CCFSimulator.exe`, x64 DLL `Browser/WebView2Loader.dll` and x64 console `Server/sitkap1-ui.exe`. Packaged P0 pin passed. |
| Launcher `test.sh` | 211 passed, 0 failed on Linux. |
| `UnityBridge.Tests` | 809 passed, 0 failed. Clean Release builds of server and runner with zero warnings and errors. Includes harvested stumps, buffer limits, planted saplings, shelters and unchanged B09 fields. |
| `WindowsFile.Tests` | 30 passed, 0 failed, 4 Windows-only skips on Linux .NET 8.0.34. Build stamp `1.0.0+4a8786bad1482feb60e3abf364122dad0ccfc4a5`. |
| `playtest-fixes-20261217` | 25 passed, 0 failed. |
| `walk-rack/walk.test.mjs` | **1 passed, 1 failed.** Same mismatch as B11. Expected `Returned from 3D walk — no new marks staged`, got `Returned from 3D walk`. |
| `b11-playtest-fixes-20261218/*.test.mjs` | 9 passed, 0 failed. Includes 94 proposals in Working Mixed Forest, Tab cycling, Extend, the review gate, opening text and a Year 4 stump in the harvested rack and adjacent buffer. |
| `b11-playtest-fixes-20261218/drive.mjs` | 7/7 checkpoints passed at 1280 × 720, no page problems. Single title with unobstructed controls, starter example, Tab and Shift+Tab at Years 4 and 12, manual Rack 1 Extend at Years 8 and 12, Stage 4 locked at Years 8 and 11 and started at 12. |
| ZIP and UnityPlayer | Sidecar verified with `sha256sum -c`. All 157 UnityPlayer files match both the approved game ZIP and B11 byte for byte. Neither comparison has missing or extra game files. |
| Outside UnityPlayer vs B11 | No added or removed files. Four changed binaries, detailed below. All other files including `README.txt` match. |
| PE and forbidden contents | 255 PE32+ x64, 155 IL-only managed with no 32-bit requirement or preference, zero unrecognized outside UnityPlayer. No symlinks, duplicate entries, unsafe paths, DontShip, `libonigwrap.dll`, PDBs, saves, preferences, launcher test debris, Razor Pages files or dependency entries, or satellite culture folders. |
| Privacy | Every member name and file passed the guard at `36a51031:Tools/Build/S1B/private_ids.py` after the accepted exception. The sole account match was in two exact public repository URLs in `Server/SitkaP1.Core.dll` from `TrustTables.cs`. Masking those URLs in memory left zero hits. The guard recognized its five built-in Unity source exceptions (two in `UnityPlayer.dll`, three in `included-assets.txt`). No other account, local personal-name, Unity ID, host-path, generic agent identity, local agent domain or trailer-address matches. Checked UTF-8, both UTF-16 byte orders and encoded paths. |

### Four files changed from B11

- `Server/sitkap1-ui.dll` grew from 86,146,560 to 86,155,264 bytes. The changed server endpoints, new snapshot data and embedded Management HTML, CSS and JavaScript ship together in this DLL. There are no separate web-file changes in the ZIP.
- The launcher and Core source trees match B11's `33c432b5`. After normalizing the source stamp from `4a8786ba…` to `33c432b5…`, `Server/sitkap1-ui.exe` matches exactly. `Server/SitkaP1.Core.dll` differs by 20 bytes (4-byte header field and 16-byte module ID). `CCFSimulator.exe` differs by 71 bytes (the same two fields for each embedded copy and 31 differing bytes in the bundle ID).

The first browser driver run used software rendering and was stopped for speed after the Year 4 keyboard check. The complete run used the review's `CCF_ANGLE=gl` setting and fresh data.

### End to end on Linux

The page ran in Chromium 159 at 1280 × 720 with WebGL and GPU acceleration disabled for this run. The harness took `sitkap1-ui.dll`, `SitkaP1.Core.dll`, `SitkaLab.Core.dll` and the fixtures from the final B13 ZIP. It used Linux runtime configuration and a private .NET 8.0.33 runtime without Razor Pages. A host built against this commit's `Launcher.csproj` ran `Children`, passed the actual page messages and source URL to `RackWalk.Parse` and used `AddArguments` for the walk. Data folders started empty.

The game stand-in was the **B09 Linux Player L22** (`36a51031`). A recording proxy on an OS-assigned loopback port forwarded each request with the upstream Host and Origin and recorded the rack response delivered to the Player. The packaged launcher connects directly. Rack indices in the messages start at zero. Each walk used `--observe-only` and requested a 25 m buffer.

The first attempt waited for a duplicate heading that the new CSS intentionally hides. The harness now checks the visible label and the hidden heading separately. A second attempt pressed Space during the Player fade, so the harness now refocuses and retries after the fade. With WebGL enabled at 1600 × 900, the opening and Rack 1 returned successfully, then the Rack 2 bridge logged `TaskCanceledException` before lock acquisition under severe memory pressure. The complete run used fresh data with the browser stand renderer disabled to reduce memory use. The separate seven-checkpoint driver ran with WebGL enabled. No product files changed during these retries.

| Step | Message and result | Recorded rack response |
|---|---|---|
| Begin Scenario 1 | `rackIndex 0, walkKind intro`. One visible title matched the intro, with “Opening the woodland in 3D…” and progress clear of Cancel. No “Loading rack one” or “Loading rack 1”. The walk heading changed to “Walking the woodland in 3D…”. Returned to Stage 1 Step 1 in Tutorial woodland. | 252 standing trees, empty `plantedSaplings` and `stumps`. |
| Walk Rack 1 and Rack 2 | `walkKind rack` with indices 0 and 1. Both returned to Management and unlocked. | 252 trees each, no saplings or stumps. |
| Plant and walk Rack 1 | The page queued Plant + Shelter for Sessile oak and Plant for European beech, approved and executed the plan. The walk returned normally. | Both 0.6 m records matched Core, including field order, positions and shelter states. `PJ0001` SessileOak (5, 3.5) had an active shelter. `PJ0002` EuropeanBeech (10.5, 4) had none. 252 standing trees and no stumps. |
| Thin and walk Rack 1 | Two Release orders in area `MA-A`. Both showed approved fell with no stumps before execution. After execution L22 entered the stand, walked and returned normally. | Exactly those IDs left the standing list (252 → 250). Both saplings remained. Two new `stumps` records matched pre-cut positions and diameters. `MA-A-0001` (0.793, 0.842) 20.4 cm and `MA-A-0002` (3.865, 0.86) 21.8 cm, both year 0, Y 0, rack index 0 and `inBuffer=false`. |
| Cancel on Rack 2 | “3D walk cancelled” and unlocked immediately. Player displayed the bridge notice and closed cleanly. | Both saplings and both stumps in the 25 m buffer. The stumps had `inBuffer=true`. |
| Close the Rack 2 Player window | “Returned from 3D walk” and unlocked. | Same buffered records as Cancel. |
| Quit from Starting Menu | Confirmed “Quit without saving?” and sent exactly one `{"type":"ccf-quit-app"}`. Host parsed Quit with no walk playing, stopped the server normally, closed the session and exited 0. | No further message. |

- Planting used the page's `onPlantQueue`, `onApprove` and `executeApprovedPlan` with open points supplied by the harness. Thinning used the normal `pending/add`, `plan/approve` and `plan/execute` endpoints with the current session and revision, followed by a page reread. The recorded Player responses were checked independently of setup reads.
- All seven walks ended with `Returned playing=False`, no pending changes from the walk and the lock released. C, H, X and Backspace left marks unchanged in the opening and both initial rack walks, with no proposals logged.
- No session URL, token, lease ID, bridge path or walk ID appeared in Player logs or stdout. No page errors before or after Quit. The display, proxy, browser, Player and host processes were stopped. Screenshots, logs, recorded responses and scratch scripts remain in local B13 evidence storage.

## Limits

- No native Windows run. WPF, WebView2, preference bootstrap, fullscreen, English-only fallback, desktop Quit and the Windows Player remain unverified. Four Windows-only file checks were skipped. The known rack text assertion remains open.
- L22 ignored the optional fields and continued to work. This checks delivery and compatibility only. Sapling rendering in 3daea92 was not tested. The Unity title change and stump rendering require a different Unity build.
- The full seven-walk sequence with the browser's WebGL map enabled remains unverified. Planting and thinning used command setup, so this run did not test manual map clicks or the full form workflow.

## Rerun

1. Use a fresh checkout of `4a8786bad1482feb60e3abf364122dad0ccfc4a5`, verify the input hashes and snapshot protected files. Set the SDK, temporary directory and build settings above. Run the package command, save the ZIP in an empty destination and check the new sidecar with `sha256sum -c`.
2. Unset the publish targets and language filter for the Linux tests. Run the following from the repository root with system Chromium on the path.

```bash
unset CustomAfterMicrosoftCommonTargets SatelliteResourceLanguages
export DOTNET="$(command -v dotnet)" CHROMIUM="$(command -v chromium-browser)" CCF_ANGLE=gl
bash Tools/CcfUnifiedLauncher/test.sh
cd Tools/MultiRackSitkaP1Lab
dotnet clean tests/UnityBridge.Tests -c Release
dotnet clean src/Ui -c Release
dotnet build src/Ui -c Release
dotnet build tests/UnityBridge.Tests -c Release
dotnet run --no-build -c Release --project tests/UnityBridge.Tests
dotnet run -c Release --project tests/WindowsFile.Tests
node tests/playtest-fixes-20261217/playtest-fixes.test.mjs
node --test tests/b11-playtest-fixes-20261218/*.test.mjs
node tests/b11-playtest-fixes-20261218/drive.mjs
node --test tests/walk-rack/walk.test.mjs
```

3. Compare uncompressed member hashes against both input ZIPs, normalize the two build stamps in the changed binaries and repeat the PE, forbidden-content and privacy scans. Accept the account match only within the exact public URLs from `TrustTables.cs`.
4. Run the private B13 adaptation of the B11 harness with fresh data and a private display. Use the three packaged server assemblies, packaged fixtures, Linux runtime configuration and the launcher's host stand-in. Record the actual Player requests. Check the opening, both racks, planting, thinning, Cancel, close and Quit as above. Repeat the protected-file snapshot and compare it byte for byte.
