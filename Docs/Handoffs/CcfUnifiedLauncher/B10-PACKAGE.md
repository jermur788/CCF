# Windows package B10: playtest fixes with the unchanged B09 game

Built and tested locally on 2026-12-18 on Linux. **Independent review is pending.** Nothing was pushed or uploaded, and no source file changed. This file is the only commit on the local branch `stage/ccf-unified-windows-b10-20261218`.

## Inputs

- Launcher and server source `991c48c56ce7b5174975f84bb4b1d6adeddc43f8` (`origin/feat/ccf-mgmt-launcher-playtest-fixes-20261217`, the 14-item playtest fix pass, independently approved). The local branch starts there.
- Game: the unchanged B09 game, `CCF-S1-20261217-B09-36a5103-Windows-x64.zip`, SHA-256 `26deb8e02cd9be95cb0eb375da603ca092418adbbac7f7c79b1b3321229ade7e`, build source `36a51031c69ecd04a3c4870aad5ed0156e03bf31`. Not the copy in `B09/superseded/`. The unpacked folder that `package.sh` used was first compared with a fresh unzip of this ZIP: 157 files, no symlinks, byte-identical (`diff -r`).
- Frozen P0 reference: `SitkaLab.Core.dll` `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, the required pin. `package.sh` copied it from the existing seed and verified it. It was not rebuilt.

## Result

`CCF-Simulator-20261218-B10-Windows-x64.zip`, SHA-256 **`705ad14f41865b7d6f60e2f0cdab44979001ecc7d6e244f826ffd67031ae5564`**, 804,809,067 bytes. It holds 553 entries and 500 files, the same counts as B09. It sits in the new B10 build folder with a `.sha256` file. The B09 game ZIP is referenced, not copied.

All 24 files under B06–B09 kept their checksums, sizes and modification times (snapshots taken before the build and after the end-to-end run, compared byte for byte).

## Build settings

The same as B08 and B09: SDK 8.0.133, with a `DOTNET_ROOT` that exposes only 8.0.133 (`dotnet --list-sdks` shows just that one), and win-x64 runtime packs 8.0.33 (NETCore, WindowsDesktop and AspNetCore, as chosen by restore and named in `Notices/`). No SDK 10. `TMPDIR` was a short private folder outside the repository.

```bash
export SatelliteResourceLanguages=en
export CustomAfterMicrosoftCommonTargets="$absolutePathToTemporaryTargetsFile"   # B08's b08-publish.targets.txt, unchanged
export UseSharedCompilation=false MSBUILDDISABLENODEREUSE=1
bash Tools/CcfUnifiedLauncher/package.sh "$unpackedB09Folder"
```

The build printed no warnings.

The Razor Pages exclusion is still safe. `SitkaP1.Ui.csproj`, `src/Ui/Program.cs` and all of `src/Core` are unchanged since the B09 source (`e563786a`). Nothing under `src/Ui` mentions MVC or Razor. The packaged `sitkap1-ui.deps.json` is byte-identical to B09's and does not mention Razor Pages. The end-to-end run below used a framework folder with that assembly removed.

## Checks

| Check | Result |
|---|---|
| `package.sh` | Completed, exit 0. Its PE checks passed: `CCFSimulator.exe` PE32+ x64 GUI, `Browser/WebView2Loader.dll` PE32+ x64 DLL, `Server/sitkap1-ui.exe` PE32+ x64 console. The packaged `SitkaLab.Core.dll` matched the pin. |
| Launcher `test.sh` (Linux) | **211 passed, 0 failed.** This includes the new Quit parsing checks (exactly `{"type":"ccf-quit-app"}` from the exact page is Quit; extra fields, duplicates, wrong case, other types and other pages are ignored) and the Linux-only process part (player started with observe-only arguments, second player blocked, forced kill, unexpected exit, server death and restart, close during a walk, polite server stop, preferences file, no child processes left). |
| Bridge (`UnityBridge.Tests`) | **646 passed** (clean, build, `--no-build` run, as in the bridge README). |
| Windows file tests (Linux) | **30 passed, 0 failed, 4 skipped.** All four skips need Windows. |
| Rack UI (`walk-rack/walk.test.mjs`) | **1 passed, 1 failed** — the same known failure as B09: the test expects `Returned from 3D walk — no new marks staged`, `walkSummary` returns `Returned from 3D walk`. The B10 source adds three lines to `walk.js` (a `walkActive` hook) and does not touch `walkSummary` or this test. Not caused by packaging. |
| Package contents | All **157** UnityPlayer files are byte-identical to the B09 game ZIP. PE kinds: **255** PE32+ x64 and **155** IL-only managed (no 32-bit requirement or preference), **0** unrecognised outside UnityPlayer. No symlinks, `DontShip`, `libonigwrap.dll`, `.pdb`, saves, preference files, launcher test leftovers, Razor Pages (files or `deps.json`) or satellite culture folders. |
| Changes vs the B09 package | No files added or removed. Outside UnityPlayer exactly five files changed: `CCFSimulator.exe`, `README.txt`, `Server/sitkap1-ui.dll`, `Server/sitkap1-ui.exe` and `Server/SitkaP1.Core.dll`. This matches the source changes: launcher Core/Desktop (`RackWalk.cs`, `Home.xaml(.cs)`, `ManagementView.cs`) → `CCFSimulator.exe`; launcher `README.txt` (the new Quit wording); server `src/Ui` (`MultiApi.History.cs` and the embedded `multi/` page files) → `sitkap1-ui.dll`. `sitkap1-ui.exe` and `SitkaP1.Core.dll` differ only by the embedded build version `1.0.0+<commit>` (now `+991c48c5…`, was `+e563786a…`) and the matching IDs; Core's source is unchanged. |
| Privacy scan | File names and every file as UTF-8, UTF-16LE and UTF-16BE, using the guard `Tools/Build/S1B/private_ids.py` at `36a51031`, for account names, Unity IDs, this computer's paths and percent-encoded paths. **Exactly one hit:** `Server/SitkaP1.Core.dll`, the repository's public GitHub account inside the two public source URLs from `src/Core/TrustTables.cs` (2 occurrences). With exactly those URLs masked, the DLL gives zero hits. The same accepted exception as B08 and B09. The guard also reported its five built-in Unity source-path exceptions (two in `UnityPlayer.dll`, three in `included-assets.txt`). Nothing else. |

### End to end on Linux

This used the real Management page in headless Chromium 159 (the system Chromium), served by the packaged `sitkap1-ui.dll`, `SitkaP1.Core.dll` and `SitkaLab.Core.dll` on a private Linux .NET 8.0.33 runtime without Razor Pages. The 3D game was the B09 Linux Player L22 (`36a51031`) at 1280×720 in a private nested display. A small host stand-in, built against this commit's `Launcher.csproj`, ran the launcher's own `Children` (server start and stop, `WalkAsync`, walk release, close). It passed the page's real `chrome.webview.postMessage` JSON, with the page URL as its source, to `RackWalk.Parse`, and `AddArguments` built the player's command line. On `PageMessage.Quit` the stand-in closes, as `Home.QuitFromPage` closes the window when no walk is playing. All data folders were private. The harness is the B09 one with only the Quit step added.

| Step | Page message → launcher | Card / exit button | C, H, X, Backspace | Return |
|---|---|---|---|---|
| Scenario 1 opening (Begin on the briefing) | `rackIndex 0, observeOnly true, walkKind intro` → `--ccf-bridge-rack=0 --observe-only --ccf-walk-kind=intro` | "Explore the Stand (Observe Only)" / "Continue to Management" | walk still live, no changes, marks unchanged, no proposals | `Returned playing=False`, "Returned from 3D walk", unlocked, the page continued to Stage 1 Step 1 in the Tutorial woodland |
| Walk This Rack in 3D, rack 1 | `rackIndex 0, walkKind rack` → `--ccf-bridge-rack=0 --observe-only --ccf-walk-kind=rack` | "Return to Management" | same | `Returned playing=False`, unlocked, focus on the walk button |
| Walk This Rack in 3D, rack 2 | `rackIndex 1, walkKind rack` → `--ccf-bridge-rack=1 …` | same | same | same |
| Cancel from the page | as for rack 2 | the player shows its bridge notice | n/a | "3D walk cancelled" at once, unlocked; the player then exited, `Returned playing=False` |
| Close the player window | as for rack 2 | n/a | n/a | `Returned playing=False`, "Returned from 3D walk", unlocked |
| **Quit** on the Starting Menu (new) | the page sent exactly `{"type":"ccf-quit-app"}` and nothing after it → `PARSE Quit` | Quit visible on the Starting Menu; the woodland had no unsaved work, so the page posted at once without asking | n/a | stand-in: `QUIT playing=False hasSession=True`, then the server stopped normally (`SERVEREXIT unexpected=False`) and `CLOSED hasSession=False`, host exit 0 |

- No Player log or output contained a session URL, token, `leaseId`, bridge path or walk ID. There were no page console errors before or after Quit. No server, player or display process was left behind.
- Screenshots (cards, walk views, pause menus, cancel notice, page states, the Starting Menu with Quit) stay in the builder's local evidence folder.

## Limits (not tested)

- None of this ran on Windows: not `CCFSimulator.exe`, WPF, WebView2, fullscreen, the English-only framework fallback or the Windows Player. The page ran in Chromium with a stand-in for WebView2's message bridge, which did not run the launcher's preference bootstrap.
- Quit's desktop side in WPF is untested: `Home.QuitFromPage` closing the window, skipping the desktop's own question once after the page asked, and asking it while a 3D walk is still open. The stand-in only shows that the launcher's own parser turns the real page's message into `PageMessage.Quit`.
- The end-to-end run did not click Settings → "Quit the game" and did not reach the page's "Quit without saving?" question (the woodland was clean). Both are covered by the source branch's own page tests, not by this package run.
- The Player in the nested display does not take focus by itself; the harness focused its window until the opening screen appeared, as the B08 and B09 harnesses did.
- The rack UI test failure above is in the current source.
- The Windows file tests' four Windows-only checks were skipped.

## Rerun

Use a fresh checkout at `991c48c5` with the P0 seed, SDK 8.0.133 only, the targets file and the unpacked B09 folder.

1. `bash Tools/CcfUnifiedLauncher/test.sh`, the bridge runner, `node --test tests/walk-rack/walk.test.mjs` and `dotnet run -c Release --project tests/WindowsFile.Tests` from the lab.
2. Run `package.sh` as above, then compare it with this ZIP, the B09 game ZIP and the B09 package ZIP: UnityPlayer hashes, the forbidden-name list and the privacy guard at `36a51031`. Any accepted hit must be inside the exact TrustTables URLs.
3. End to end: start the host stand-in on `Launcher.Children` with the packaged server DLLs and the L22 Linux Player behind small wrapper scripts. Drive `/multi` with Playwright; `exposeBinding` passes `postMessage` JSON and `frame.url()` to `RackWalk.Parse`. Go through intro → briefing Begin, two rack walks, cancel, window close, then Quit on the Starting Menu.
