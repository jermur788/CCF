# Terrain contours and ground relief on the 2D/2.5D map · builder handoff

2026-12-23 · Builder · Pushed to the feature branch only · Not merged, no PR · Unity not touched

| Item | Value |
| --- | --- |
| Base | `1eb21b82617ad2838fe07c381aa5549f7c756dc4` (`origin/integration/2d-sim`, Terrain Elevation Grid Engine Part 1) |
| Feature branch | `feat/multi-2d-terrain-contours-v1` |
| Gates | every check below was run at the last code commit `c813223ad3038aed8c167abd6552099ca85722d2` (this file was committed after it) |
| Toolchain | .NET SDK 8.0.133 (lab `global.json`), Node 22 (`NODE_OPTIONS=--no-warnings`), system Chromium headless through raw CDP |
| `.p0ref` | `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, unchanged, not committed |

## What the player can do

- **Choose a ground shape for a new woodland.** Both the Demo 1 Woodland Builder (a "Ground shape" row under the edge choice) and the Full custom builder ("Ground shape" fieldset) offer these shapes:
  - Flat ground (the default)
  - Gentle south-facing slope
  - Rolling hills
  - Valley between two ridges
  - Steep south-facing hillside

  The note beside the selector says the shapes are made up and change only how the ground looks: tree growth, light, soil moisture, wind and costs are exactly as on flat ground. The Scenario 1 replica always stays flat.
- **See the relief.** In the angled 2.5D view the ground mesh is shaped by the engine's heights, and everything sits at its engine height: trunks, stumps, brash, logs, undergrowth, rings, spot marks, X marks, soil disks, planting previews, the hedge, the road and the rack borders. Small flat props tilt with the local slope.
- **Contour lines.** These are draped just above the ground in the angled and the Overhead view.
  - Minor lines are thin, pale and translucent. Major lines (every 5th) are thicker and brighter, with labels such as `+5 m`.
  - Lines sit under crowns, rack borders, Work Plan marks and Crop marks. They are drawn only inside the shown racks.
  - Labels keep a readable size at every zoom, and they lift clear of the slope so it never cuts them.
- **Contours button.** It sits in the existing 2.5D view controls, beside Reduce crown opacity and Overhead.
  - On hilly ground it is ON by default, and pressing it hides or shows the lines and labels. Toggling never changes the simulation, camera, selection, drafts or active rack.
  - On flat ground it is disabled, hidden, and titled "Flat ground — no contours to display".
- **Everything else works on slopes.** This includes tree picking, with exact picking on slopes: a tree hidden behind a rise is not picked through the ground. It also includes framing, the minimap, rack switching (`e`), Crop marks, the Work Plan (Mark → Approve → Execute), Advance Year, Save and Load. Switching to a flat woodland leaves no stale relief.

## Engine contract (C# is authoritative)

- `src/Core/Terrain/TerrainDisplay.cs`: the contour interval rule, the clipped and thinned contour geometry, and the label positions and texts. These come from the existing Part 1 grid and marching squares. No file, path or console API is used (H-01 holds).
  - Interval rule (`TerrainContourIntervals.ForRelief`):

    | Relief | Minor / major interval |
    | --- | --- |
    | ≤ 15 m | 1 m / 5 m |
    | ≤ 60 m | 2 m / 10 m |
    | ≤ 150 m | 5 m / 25 m |
    | larger | 10 m / 50 m |

    Negative or non-finite relief throws.
  - Points are thinned (Douglas–Peucker, 0.05 m) and rounded to the centimetre. Each line carries `elevationM`, `isMajor` and its ordered points.
  - Labels go on major lines only: at least 14 m apart, at most 32, one per 45 m of line, and only on lines at least 14 m long.
- `src/Core/MultiArea/WoodlandTerrain.cs`:
  - `WoodlandTerrainChoice` (preset and seed). Wire names are matched exactly; blank means Flat; anything else is refused with `TerrainInvalid` and the session is unchanged. A new woodland on Flat stores nothing.
  - `WoodlandTerrainSurface`: a 2.5 m grid laid over the bounding box of every rack outline, with its display set clipped to the outlines.
- The choice rides on `ForestMakerRecipe.Terrain`. Like `JayWindstorms`, it is not in the canonical recipe bytes or the recipe hash, so the generated stand, experiment id and every simulated year are identical on any shape (Core TW-02 and TW-03). The named-preset match check now ignores it too, as it already ignored `JayWindstorms`.
- Payload: `view.terrain` is sent only for hilly woodlands. It carries:
  - `originXM`, `originZM`, `cellSizeM`, `cols`, `rows`, `elevationsMm` (whole millimetres)
  - `minM`, `maxM`, `reliefM`, `contourIntervalM`, `majorIntervalM`
  - `contours[{elevationM, isMajor, points}]`
  - `labels[{xm, zm, elevationM, text}]`

  Tree and cell heights come from the same mm-rounded engine samples.
- Browser: `src/Ui/multi/map/view25d/terrain.js` only displays and toggles. Its one calculation is grid interpolation for display, using the same bilinear rule and node gradient as the C# grid. The measured trunk-base gap to the drawn ground is ≤ 5 mm (driver check).
- Only `WoodlandTerrain.cs` and `src/Ui/MultiApi.Terrain.cs` use the terrain module outside `src/Core/Terrain`. Terrain test H-03 is now this exact allow-list. H-02 is unchanged, and the terrain test project stays standalone.

## Flat guarantee (evidence)

- These were captured from real servers, base build against this branch, with session ids, save times and checksums normalised:
  - startup view
  - for S1 replica, S2, default flat custom, the first preset and MA-1: new / view / stand / advance responses, save files, load responses and save-slot listings

  31 of 32 files are byte-identical. The one difference is `woodland/options`: removing its new `builder.terrain` and `demo1.terrain` keys makes it identical.
- A flat woodland's save has no `terrain` block and never contains the word (Phase1.Save TERRAIN-S2, Core TW-05). Frozen Phase 1 code (`src/Core/Phase1/**`) and V2 saves are untouched. Every Core.Tests drift and fingerprint check passes against base (for example BFD-07 "zero drift against the base commit").

## Saves

- Save v3 block `terrain` v1, canonical `{"preset":"RollingHills","seed":123}`. It is written only for hilly ground and placed in the ordinal-sorted `blocks`.
- Round trip: every hilly shape is saved and loaded, the next year is advanced, and the shape is the same after re-saving (TERRAIN-S1). Load in the browser gives exactly the same terrain payload (driver).
- A save without the block loads as flat ground with the same stand (TERRAIN-S3).
- Refused with nothing loaded (TERRAIN-S4):
  - an unknown, lower-case, empty or `Flat` preset
  - a seed of 0, negative or above `int.MaxValue`
  - an extra or missing key, the wrong key order or a whitespace change
  - wrong value types, or a non-object
  - block version 2
  - a terrain block on a built-in stand save (no recipe → `SaveInconsistent`)
  - an edited byte without a reseal
- Undo, History and Restore keep the terrain by construction: the choice lives on the session's recipe, which none of them change, and the view's surface is rebuilt from it. Advance Year, economy switch, lane read, Save and Load were checked through the API and the driver; Undo and History restore were not separately driven in the browser.

## Payload size (bytes, measured from real `view` responses)

| Woodland | Ground | View bytes | Terrain part | Notes |
| --- | --- | ---: | ---: | --- |
| Default custom (720 stems; budget 1.5 MiB) | Flat | 1,120,936 | 0 | no `terrain` key |
| | Gentle slope | 1,154,342 | 6,165 | |
| | Rolling hills | 1,157,458 | 9,181 | relief 12 m, 1/5 m, 20 lines, 389 points, 5 labels |
| | Valley and ridge | 1,156,577 | 7,547 | relief 25 m, 2/10 m |
| | Steep hillside | 1,158,688 | 9,446 | relief 32.0 m, 2/10 m |
| Largest (120 × 120 m, 8 racks, 2,291 stems; soft target 2,621,440) | Flat | 2,560,928 | 0 | |
| | Rolling hills | 2,627,663 | 23,212 | about 0.2 % over the soft target, so it takes the existing tier-3 path; `payloadBudgetExceeded` false |
| | Steep hillside | 2,626,056 | 19,851 | relief 61.8 m → 5/25 m; same tier-3 path |
| L-shape | Valley and ridge | 1,563,377 | – | |

## Checks (run after the last code commit)

| Check | Result |
| --- | --- |
| `dotnet build MultiRackSitkaP1Lab.sln` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj` | 0 warnings, 0 errors |
| Terrain tests (`tests/Core/Terrain`) | 71/71 (65 existing + D-01…D-06; H-03 rewritten as an allow-list) |
| Core.Tests | 543/543, 0 failed, zero drift (538 existing + TW-01…TW-05) |
| Phase1.Save.Tests | 130/130 (126 existing + TERRAIN-S1…S4) |
| CustomWoodlandBuilder suite | 46/46 |
| `node build/2d-gate/module-graph.mjs` | PASS, 52 modules (51 + `terrain.js`) |
| `drive-terrain-contours.mjs --sizes 1920x1080` | PASS, 41 passed / 0 failed |
| `drive-terrain-contours.mjs --sizes 1280x720` | PASS, 41 passed / 0 failed |

The driver can fail. Each mutation patches the served module in Chromium only, and each was run at 1280x720 against the final driver. Every run logged that its patch was applied, and every one went red:

| Mutation | What it breaks | Result |
| --- | --- | --- |
| `no-contours` | the contour group is never added to the scene | FAIL, 35 passed / 6 failed |
| `flat-ground` | the renderer ignores the engine terrain | FAIL, 26 passed / 16 failed |
| `toggle-moves-camera` | the Contours button also reframes the camera | FAIL, 39 passed / 2 failed |
| `no-selector` | the Woodland Builder hides the ground shape choice | FAIL, 39 passed / 2 failed |
| `pick-through-hills` | the ground no longer hides trees behind a rise | FAIL, 38 passed / 2 failed |

The first `no-contours` run PASSED. That exposed a weak check: the driver read the contour group's own `visible` flag, which stays true when the group is never added to the scene. The fix, in the last code commit:
- The 2.5D diagnostics now report `contours.drawnInScene` (read-only: the group and every parent visible, reaching the live scene), and the driver checks that.
- The load check now requires a new session (the flat woodland really replaced), and the advance check requires the year to go up by exactly one. A crashed-server run had shown both could pass on stale state.

It also fails on any page exception, console error, WebGL warning, CSP report or HTTP ≥ 400.

Skipped as instructed: Unity, `selftest.sh`, the legacy browser suites, Windows-only tests. The three old intro scripts that already failed at base are out of scope.

## Screenshots

In `/tmp/ccf-terrain-contours-verify/`:
- `1920x1080-angled-contours-on.png`
- `1920x1080-overhead-contours-on.png`
- `1280x720-contours-toggled-off.png`

Also produced:
- `1920x1080-angled-default-crowns.png`
- `1920x1080-low-angle-slope.png`

## Known limits

- **Unity.** The bridge still reports `elevationM = 0`, so a 3D walk of a hilly woodland shows flat ground. The bridge contract is unchanged, nothing in Unity was edited, and the bridge does not break.
- **SVG 2D renderer.** It shows no contours or relief. This work covers the 2.5D view (angled and Overhead) only.
- **Largest hilly woodlands.** Their view is about 0.2 % over the soft payload target, so it takes the existing tier-3 path (well under 4 MiB).
- **Dense crowns.** These hide most contours and labels in the angled view. The screenshots use the existing Reduce crown opacity aid. Overhead shows labels clearly.
- **Contours button on flat ground.** It is hidden as well as disabled (with the flat title), so flat-ground tools are exactly as at base.
- **Long logs.** They tilt by the local slope at their centre, not along their length.
- **Demo 1 Builder.** It got a ground shape selector as well as the Full custom builder. Its Scenario 1 replica preset always clears it to flat.
- **One test-server crash, not reproduced.** One 1280x720 driver run (before the driver fix) lost its server partway through. The test server's .NET runtime crashed with SIGSEGV (`SEGV_ACCERR`) in its background garbage-collector thread around the Save step, and the system recorded a core dump.
  - This branch adds only managed code. Core builds with `AllowUnsafeBlocks` false, and the only native calls are the existing save-slot file helpers, which this branch does not touch.
  - The repeat run passed 41/0, and every run since has passed (the five mutation runs reached the server normally).
  - Worth watching in case it recurs.
- **Presentation only.** The shapes are made-up gameplay ground, not surveyed land. They change no ecology, growth, light, moisture, wind, mortality or money.

## Fences kept

- Only these paths changed:
  - `Tools/MultiRackSitkaP1Lab/` (outside `src/Core/Phase1/**` and `src/Ui/wwwroot/**`)
  - this handoff
- No Unity `Assets/**`, `Packages/**` or `ProjectSettings/**` change. No `.p0ref` change. No new package. No merge and no PR.
- Only ephemeral ports were used; every server and browser the checks started was closed.
