# Windows package B11: B10 launcher, planted-saplings bridge and the 3daea92 game

Built and tested locally on 2026-12-18 on Linux. **Independent review is pending.** Nothing was pushed, merged or uploaded. The local branch `stage/ccf-unified-windows-b11-20261218` holds two commits on top of the B10 launcher source: the bridge cherry-pick and this file.

## Inputs

- Launcher and server source `991c48c56ce7b5174975f84bb4b1d6adeddc43f8` (`origin/feat/ccf-mgmt-launcher-playtest-fixes-20261217`, the approved B10 launcher source). The local branch starts there.
- Bridge commit `0f81f8585ae1c641e37202721685d13ab9e3bbe5` ("feat(bridge): add optional plantedSaplings to the rack snapshot"), applied with `git cherry-pick -x` as **`33c432b5fe2492e4669ca0ec7d8e79dc2056d592`**. It applied cleanly with no conflict. Its line changes are identical to the original commit (compared line for line). It touches only `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs`, `tests/UnityBridge.Tests/Program.cs` and `tests/UnityBridge.Tests/README.md`. The only change to the original message is the `(cherry picked from …)` line, placed before the `Co-Authored-By` trailer.
- `src/Core/**` is unchanged: `git diff 991c48c5 33c432b5 -- Tools/MultiRackSitkaP1Lab/src/Core` is empty. No Unity `Assets/**`, ProjectSettings, Packages, `global.json` or `.p0ref` change.
- Game: `CCF-S1-20261217-B10-3daea92-Windows-x64.zip`, SHA-256 `cfc5862892570f0e2f0fc213767c8f6f7dadc8d0ef595a35208f4867dee9d4df` (checked before use), build source `3daea9204de2598168f05d3a993af18bd0d46c20`, Unity 6000.6.0f1, built and approved on another machine. Unpacked into a fresh private folder: 157 files, no symlinks.
  - **Unused painting:** absent. No file or `included-assets.txt` entry named `CcfSplashBackground` (or containing "Splash" apart from the folder below). `included-assets.txt` lists **143 images**, matching the reviewed build. The only image in the splash folder is `Art/WoodlandUpgrade/Splash/Resources/CcfOpeningTitle.png`, the opening title in use.
  - Its `build-identity.json` holds the build ID, the 3daea92 commit, the Unity version, platform, stripping and art-pack licence facts. It has no personal name, host path, or generic agent name.
- Frozen P0 reference: `SitkaLab.Core.dll` `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, the required pin. `package.sh` copied it from the existing seed and verified it. It was not rebuilt.
- Comparison package: B10, `CCF-Simulator-20261218-B10-Windows-x64.zip`, SHA-256 `705ad14f41865b7d6f60e2f0cdab44979001ecc7d6e244f826ffd67031ae5564`.

## Result

`CCF-Simulator-20261218-B11-Windows-x64.zip`, SHA-256 **`54b7e2a663cb472eba8772487448161a5c40f3b3543f370aa46f88afd583f0e1`**, 803,413,199 bytes. It holds 553 entries and 500 files, the same counts as B10. It sits in a new B11 build folder with a `.sha256` file. Top-level layout: `CCFSimulator.exe`, `Browser/`, `Notices/`, `README.txt`, `Server/`, `UnityPlayer/` (with `UnityPlayer/CCF.exe`).

Every file under the B06, B07, B08, B09 and B10 build folders and the incoming-inputs folder (28 files) kept its checksum, size and modification time. Snapshots were taken before the build and after the end-to-end run, and compared byte for byte. Nothing was written to the external drive.

## Build settings

The same as B10: SDK 8.0.133, with a `DOTNET_ROOT` that exposes only 8.0.133 (`dotnet --list-sdks` shows just that one), and win-x64 runtime packs 8.0.33 (NETCore, WindowsDesktop and AspNetCore, as chosen by restore and named in `Notices/`). No SDK 10. `TMPDIR` was a short private folder outside the repository.

```bash
export SatelliteResourceLanguages=en
export CustomAfterMicrosoftCommonTargets="$absolutePathToTemporaryTargetsFile"   # B08's b08-publish.targets.txt, unchanged
export UseSharedCompilation=false MSBUILDDISABLENODEREUSE=1
export P0_SEED="$folderWithTheFrozenReference"
bash Tools/CcfUnifiedLauncher/package.sh "$unpacked3daea92Folder"
```

The build printed no warnings.

## Checks

| Check | Result |
|---|---|
| `package.sh` | Completed, exit 0. PE checks passed: `CCFSimulator.exe` PE32+ x64 GUI, `Browser/WebView2Loader.dll` PE32+ x64 DLL, `Server/sitkap1-ui.exe` PE32+ x64 console. The packaged `SitkaLab.Core.dll` matched the pin. |
| Launcher `test.sh` (Linux) | **211 passed, 0 failed.** |
| Bridge (`UnityBridge.Tests`) | **806 passed, 0 failed** (B10: 646). Clean, Release build of the server and the runner (0 warnings, 0 errors), then `--no-build` run, as in the bridge README. Includes "PASS planted saplings, shelters and unchanged B09 fields". |
| Windows file tests (Linux) | **30 passed, 0 failed, 4 skipped.** All four skips need Windows. Build stamp `1.0.0+33c432b5…`. |
| `playtest-fixes-20261217/playtest-fixes.test.mjs` | **25 passed, 0 failed.** |
| Rack UI (`walk-rack/walk.test.mjs`) | **1 passed, 1 failed** — the same known failure as B09 and B10 (expects `Returned from 3D walk — no new marks staged`, gets `Returned from 3D walk`). The cherry-pick does not touch it. Not caused by packaging. |
| UnityPlayer | All **157** files are byte-identical to the 3daea92 game ZIP, and the folder holds exactly those 157 files. No B09 file is left over: against the B10 package, 0 files only in B10, 0 only in B11, 138 unchanged and 19 replaced. |
| Changes vs the B10 package outside UnityPlayer | No files added or removed. Four files changed: `Server/sitkap1-ui.dll` (the bridge change), plus `CCFSimulator.exe`, `Server/sitkap1-ui.exe` and `Server/SitkaP1.Core.dll`, which differ only by the embedded build stamp. With the commit hash `991c48c5…` replaced by `33c432b5…`: `sitkap1-ui.exe` is byte-identical; `SitkaP1.Core.dll` differs in 20 bytes (a 4-byte header field and the 16-byte module ID); `CCFSimulator.exe` differs in 68 bytes (the same two IDs for each of the two embedded copies of the launcher assembly, and the 32-character single-file bundle ID). `README.txt` is identical. The launcher and Core sources did not change. |
| Forbidden contents | PE kinds: **255** PE32+ x64 and **155** IL-only managed (no 32-bit requirement or preference), **0** unrecognised outside UnityPlayer. No symlinks, `DontShip`, `libonigwrap.dll`, `.pdb`, saves, preference files, launcher test leftovers, Razor Pages (files or `deps.json`) or satellite culture folders. |
| Privacy scan | File names and every file as UTF-8, UTF-16LE and UTF-16BE, plus percent-encoded paths, using the guard `Tools/Build/S1B/private_ids.py` at `36a51031`, for account names, Unity IDs, this computer's paths and extra personal-name terms supplied locally. **Exactly one hit:** `Server/SitkaP1.Core.dll`, the repository's public GitHub account inside the two public source URLs from `src/Core/TrustTables.cs` (2 occurrences). With exactly those URLs masked, the DLL gives zero hits. This is the same accepted exception as B08–B10. The guard also reported its five built-in Unity source-path exceptions (two in `UnityPlayer.dll`, three in `included-assets.txt`). A separate scan of every file for the generic agent identity (`CCF Agent`, `agent@ccf.local`, `ccf.local`) and for the commit trailer address found nothing. No personal name or host path anywhere. |

### End to end on Linux

The setup is the same as B10. The real Management page ran in headless Chromium 159 (the system Chromium). It was served by the packaged B11 `sitkap1-ui.dll`, `SitkaP1.Core.dll` and `SitkaLab.Core.dll` on a private Linux .NET 8.0.33 runtime without Razor Pages. A small host stand-in, built against this commit's `Launcher.csproj`, ran the launcher's own `Children` (server start and stop, `WalkAsync`, walk release, close). It passed the page's real `chrome.webview.postMessage` JSON, with the page URL as its source, to `RackWalk.Parse`, and `AddArguments` built the player's command line. All data folders were private and started empty.

**The 3D game was the B09 Linux Player L22 (`36a51031`), not 3daea92.** No Linux build of 3daea92 exists on this computer, because the game was built on another machine. L22 shows the walk arguments, the walk cards and the return paths. It does not read `plantedSaplings`.

New in B11: the player stand-in sent the bridge URL that the launcher built through a small recording proxy on an OS-assigned loopback port. The proxy forwards each request unchanged (Host and Origin reset to the server's own origin) and saves every rack-snapshot response. So the snapshots below are exactly what the walk received.

| Step | Page message → launcher | Return | Rack snapshot the walk received |
|---|---|---|---|
| Scenario 1 opening (Begin on the briefing) | `rackIndex 0, observeOnly true, walkKind intro` → `--ccf-bridge-rack=0 --observe-only --ccf-walk-kind=intro` | `Returned playing=False`, "Returned from 3D walk", unlocked; the page continued to Stage 1 Step 1 in the Tutorial woodland | rack 0, 252 trees, `plantedSaplings: []` |
| Walk This Rack in 3D, rack 1 | `rackIndex 0, walkKind rack` → `--ccf-bridge-rack=0 --observe-only --ccf-walk-kind=rack` | `Returned playing=False`, unlocked | rack 0, `plantedSaplings: []` |
| Walk This Rack in 3D, rack 2 | `rackIndex 1, walkKind rack` → `--ccf-bridge-rack=1 …` | same | rack 1, `plantedSaplings: []` |
| **Plant saplings in rack 1, then walk it (new)** | the page queued a sheltered Sessile oak (Plant + Shelter) and an unsheltered European beech (Plant) in rack 1 (`MA-A`), approved and executed the plan; then `rackIndex 0, walkKind rack` → `--ccf-bridge-rack=0 …` | `Returned playing=False`, unlocked | rack 0, 252 trees, `plantedSaplings` = `PJ0001` SessileOak (5, 3.5) 0.6 m `hasShelter true, shelterActive true`; `PJ0002` EuropeanBeech (10.5, 4) 0.6 m `hasShelter false, shelterActive false`. Each item equals Core's juvenile and shelter state, with the keys in the documented order; `plantedSaplings` comes after `trees`. |
| Cancel from the page (rack 2) | `rackIndex 1, walkKind rack` | "3D walk cancelled" at once, unlocked; the player showed its bridge notice and exited, `Returned playing=False` | rack 1 lists the same two saplings: they lie within the 25 m edge buffer that the player requests |
| Close the player window (rack 2) | as above | `Returned playing=False`, "Returned from 3D walk", unlocked | as above |
| Quit on the Starting Menu | the woodland now had unsaved changes, so the page asked "Quit without saving?" first. After the confirmation it sent exactly `{"type":"ccf-quit-app"}` and nothing after it → `PARSE Quit` | stand-in: `QUIT playing=False hasSession=True`, server stopped normally (`SERVEREXIT unexpected=False`), `CLOSED hasSession=False`, host exit 0 | n/a |

- Planting went through the page's own command code (`onPlantQueue`, `onApprove`, `executeApprovedPlan` with the page's own fences) rather than map clicks. The harness supplied the planting spot (an open point at least 1.5 m from every stem) and the species and shelter choices that the planting pane would hold.
- In each walk, C, H, X and Backspace left the walk live with no changes, marks unchanged and no proposals (checked on the opening and both rack walks, as in B10).
- No player log or output contained a session URL, token, `leaseId`, bridge path or walk ID. There were no page console errors before or after Quit. No server, player, proxy or display process was left behind.
- A first run stopped in the harness, not the package: after the new sapling walk the page stays on rack 1, and the cancel step expected rack 2. The harness now selects rack 2 first. The second run, from empty data folders, passed every step.
- Screenshots and logs stay in the builder's local evidence folder.

## Limits (not tested)

- **Sapling rendering in 3D was not tested.** The 3daea92 game, which draws planted saplings, did not run here. Only the B09 Linux Player ran, and it ignores the field. This run proves that `plantedSaplings` reaches the walk's rack snapshot, and that the extra field does not disturb the B09 client.
- None of this ran on Windows: not `CCFSimulator.exe`, WPF, WebView2, fullscreen, the English-only framework fallback or the Windows 3daea92 Player. The page ran in Chromium with a stand-in for WebView2's message bridge, which did not run the launcher's preference bootstrap.
- The planting pane's map clicks and form controls were not clicked; the page's command functions were called directly.
- The recording proxy is part of the Linux harness only. The packaged launcher passes the server's URL to the player directly.
- Quit's desktop side in WPF is untested (as in B10).
- The rack UI test failure above is in the current source. The Windows file tests' four Windows-only checks were skipped.

## Rerun

Use a fresh checkout at `33c432b5` with the P0 seed, SDK 8.0.133 only, the targets file and the unpacked 3daea92 folder (checked against its ZIP).

1. `bash Tools/CcfUnifiedLauncher/test.sh`; the bridge runner as in its README; `dotnet run -c Release --project tests/WindowsFile.Tests`; `node tests/playtest-fixes-20261217/playtest-fixes.test.mjs` and `node --test tests/walk-rack/walk.test.mjs` from the lab.
2. Run `package.sh` as above. Then compare the result with this ZIP, the 3daea92 game ZIP and the B10 package ZIP: UnityPlayer hashes, files changed outside UnityPlayer with the build stamp normalised, the forbidden-name list, and the privacy guard at `36a51031`. Any accepted hit must be inside the exact TrustTables URLs.
3. End to end: run the B10 harness with the packaged B11 server DLLs. Route the player's bridge URL through a recording loopback proxy. After the rack walks, plant a sheltered oak and an unsheltered beech in rack 1 through the page's commands, approve, execute and walk rack 1. Check the received snapshot's `plantedSaplings` against `multi/view` `ecology.planted` and `ecology.shelters`.
