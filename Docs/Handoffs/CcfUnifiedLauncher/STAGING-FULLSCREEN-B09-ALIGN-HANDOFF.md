# Staging: fullscreen launcher merged, 3D walk flags matched to B09

Merged and tested locally on 2026-12-17. **Review is pending.** Nothing was pushed or packaged.

- Branch `stage/ccf-unified-windows-preview-20261216`
- Staging before the merge `2afdc8b21c7b2d62d8b29f7d1b83a8e535d3528e`
- Merged in `c7dab247f2c1fe632946fa9e4f7b78a78538d004`, from `feat/ccf-unified-launcher-unified-fullscreen-20261217`
- Merge commit, and the code commit all checks ran on: `2a1085be263314b59da1b06e4f199c0e15daef74`. The next commit adds only this file.

The launcher now opens straight into the simulator in fullscreen. `UNIFIED-FULLSCREEN-HANDOFF.md` describes how it behaves.

## The three conflicts

| File | Result |
|---|---|
| `Core/RackWalk.cs` | The fullscreen branch's version, unchanged |
| `README.txt` | The fullscreen branch's wording, plus staging's note that Windows 11 includes WebView2 |
| `Tests/WalkChecks.cs` | The fullscreen branch's checks, plus staging's five-field messages, the rejection cases that still apply, and its Linux check that a real child process receives the right arguments, now with the new flags |

Every other launcher file, including all of `Desktop/`, is identical to `c7dab247`.

One behaviour differs from staging before the merge. Staging ignored the whole message if `observeOnly` or `walkKind` was malformed, or if only one of them was present. Now a malformed or missing `observeOnly` means observe-only, an unrecognised `walkKind` is dropped, and the walk still starts. An unknown or repeated field still rejects the whole message. Staging's tests for the old behaviour were adapted.

## What CCF.exe receives

`<url>` is this session's bridge address and `<n>` is the rack index, counting from 0. The page always sends rack 0 for the intro walk.

| Message | Arguments |
|---|---|
| Intro, `observeOnly` true | `--ccf-bridge-url=<url> --ccf-bridge-rack=<n> --observe-only --ccf-walk-kind=intro` |
| Rack, `observeOnly` true | `--ccf-bridge-url=<url> --ccf-bridge-rack=<n> --observe-only --ccf-walk-kind=rack` |
| Old three-field message | `--ccf-bridge-url=<url> --ccf-bridge-rack=<n> --observe-only` |

`--observe-only` is left out only when `observeOnly` is exactly `false`. The page on this branch always sends `true` (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/walk.js`, line 246).

The launcher no longer sends `--ccf-bridge-observe-only` or `--ccf-bridge-walk-kind`. This matters only with a player that reads those older flags.

## Checks

Windows 11, .NET SDK 8.0.134, Release.

| Check | Result |
|---|---|
| Build `Desktop` | 0 warnings, 0 errors |
| Build `Tests` | 0 warnings, 0 errors |
| Run `Tests` | 152 passed, 0 failed. The Linux-only part was **skipped, not passed** |
| Build `SitkaP1.Ui` | **Did not build**: 0 warnings, 1 error, "P0 Core reference missing" |

The 152 checks compare the complete argument list for each message in the table above.

`SitkaP1.Ui` needs a generated file, `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`, that a fresh worktree does not have. Creating it was outside this task's allowed paths. The merge changes nothing under `Tools/MultiRackSitkaP1Lab`, so this build still needs to be run in a checkout that has that file.

## Not tested

- The Linux-only checks: starting, cancelling, crashing and closing the player, server shutdown, and the settings file. They compile here but have not run.
- Real window behaviour on the merged build: fullscreen, F11, Alt+F4 and the return after a walk. Earlier results are for the fullscreen branch.
- Any B09 player.
- Packaging, `smoke.ps1` and the Windows ZIP.

## Accepted risk, not fixed

In a rare crash sequence the launcher can come back as a bordered window of the wrong size. The owner accepted this risk for this submission. This merge does not fix it. The details are in `UNIFIED-FULLSCREEN-ACCEPTED-RISK.md` on `review/ccf-unified-launcher-unified-fullscreen-20261217` @ `81548dedbd2542d245ac3c065e407ac6b3d17db5`.
