# Terrain contours and ground relief on the 2D/2.5D map · builder handoff

2026-12-23 · Builder · Pushed to the feature branch only · Not merged, no PR · Unity not touched

| Item | Value |
| --- | --- |
| Base | `1eb21b82617ad2838fe07c381aa5549f7c756dc4` (`origin/integration/2d-sim`, Terrain Elevation Grid Engine Part 1) |
| Feature branch | `feat/multi-2d-terrain-contours-v1` |
| Gates | first round: every check below was run at `c813223ad3038aed8c167abd6552099ca85722d2`. Repair 1: every check was rerun at its last code commit `d77bf6cfd`. Repair 2: the checks it lists were run at its last code commit `eea416e09` (see each section; this file was committed after it) |
| Toolchain | .NET SDK 8.0.133 (lab `global.json`), Node 22 (`NODE_OPTIONS=--no-warnings`), system Chromium headless through raw CDP |
| `.p0ref` | `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, unchanged, not committed |

## Repair 2 (delta re-review of `69a2c090`: NEEDS CHANGES on B2 and B3; tests and diagnostic readout only)

Scope, as authorised: the browser driver, `HygieneTests.cs`, and the read-only diagnostic readout in `adapter.js`. Nothing changed in gameplay, engine maths, rendering, saves or player controls. Each item was reproduced first. All runs used Release builds at 1280x720 unless stated.

| Item | Before | After |
| --- | --- | --- |
| **B3** lines and labels proven separately | Driver and adapter at `69a2c090`, with the review's two patches: `labels-material-hidden` (`made.sprite.material.visible = false`) and `lines-layer-off` (`mesh.layers.disableAll()`). Every terrain and contour check PASSED with only labels or only lines drawing. Both runs ended 54 passed / 12 failed, but all 12 failures were the item 3 click problem (the unmutated old driver also gave 54 / 12 on this build) | Each patch fails its own layer's checks and only those. The other layer's pixel checks still pass (failing checks listed below) |
| **B2** H-03 false alarm | H-03 at `69a2c090` with the review's `src/Core/Extra.cs` (`public string TerrainPreset => "Flat";`): H-03 FAIL naming `src/Core/Extra.cs`, terrain 71/72 | New H-03 with the same file: 72/72. As real files, four forms still fail H-03 (71/72 each): the relative call, a relative alias `using P = Terrain.TerrainPreset;`, an interpolated `{TerrainPreset.Flat}`, and `public TerrainPreset TerrainPreset => TerrainPreset.Flat;`. A file with a harmless member, a `nameof` and a parameter of module type names passes 72/72. The scratch file was removed |
| **3** click timing | Old driver, unmutated: the tree click after Crop missed every time (54 / 12, followed by Work Plan timeouts). The new driver's first version also read the page before the new woodland arrived, so it reported flat ground (11 passed, 12 failed) | 68 / 0 at each size, also under CPU load. Clicks are never retried, and the `wrong-tree-click` mutation fails every tree click |

What changed:
- **B3, readout (`adapter.js`, read-only).** A contour object counts as drawn only when nothing stops the renderer drawing it:
  - the object and all its parents are visible, and it is attached to the live scene;
  - it is on a layer the camera draws;
  - it has one material, which is visible, has opacity above 0 and writes colour;
  - its geometry has vertices and a non-empty draw range;
  - its world scale is not zero.

  `contours.live` gives each line and label `rendered` plus the reasons it is not drawn. A test hook, `contourLayerObjects()`, returns the live line meshes and label sprites and changes nothing itself.
- **B3, driver.**
  - The angled, toggle-ON and overhead checks each measure four frames inside one synchronous task: Contours OFF, lines only (the test hides the label materials), labels only (the test hides the line materials), and both layers hidden. The page is not repainted in between, so the player never sees these frames.
  - The test saves and restores exactly the material visibility it changed, so a layer the code itself hid stays hidden.
  - Lines must change at least 300 pixels against OFF. Labels must change at least 100 pixels, at least 80% of them inside the drawn label rectangles, with at least one label showing 20 or more. The both-hidden frame must match OFF (at most 20 pixels).
  - A new toggle-OFF check compares the OFF frame with the both-hidden frame. Measured: residual 0 pixels; lines 997 to 36,104 pixels; labels 214 to 1,338 pixels.
  - None of this adds a player control.
- **B2 (`HygieneTests.cs`).** H-03 now splits the code into tokens and first collects the names this file declares (members, parameters, locals, lambda parameters, enum members).
  - **Always a module use:** a name in a type position. That covers a declaration's type (including the `Color Color` case), `new`, `typeof`/`default`/`sizeof`, a generic argument, a cast, a base type or constraint, and relative `Terrain.` qualification.
  - **A use unless the file declares that name:** `X.Member`, `nameof(X)`, `is`/`as`/`case X`, and a switch arm.
  - **Never a use:** a declared name, `o.X`, a named argument, a property pattern or object-initializer member, and a call `X(...)`.

  The namespace and relative-using rules and the exact two-file allow-list are unchanged.
- **H-03b samples.** All earlier samples are kept. Added:
  - 12 forms that must be caught (member of module type, `Color Color`, harmless member next to a real use, parameter, `new`, `is`, `typeof`, generic argument, array, cast, switch pattern, base type);
  - 12 harmless controls (the review's file, method, field, parameter, local, enum members, lambda parameter, named argument, object initializer, property pattern, member access, `nameof` of a member).
- **3, timing (driver).** Fixed delays are replaced by waits on real conditions:
  - before the ground shape is chosen, the builder has finished opening, and the choice is checked over four reads before Create Woodland is pressed;
  - Create waits for whichever answer actually comes (the unsaved question or the builder starting);
  - after creating or loading, the new session and its active rack must be in the page;
  - the map must be quiet (no new render across two frames) with the veil faded;
  - a click point must still name the same tree two frames later.

  **Root cause of the missed click:** after Crop, the selected Crop Tree badges its competitors once the engine's competition report arrives. A left click on a badged competitor checks it in the Competitors list instead of selecting it (an existing playtest fix in `onPointerUp`). The old driver clicked before the report arrived on slower runs and after it on faster ones. It now clears the selection (Escape) after Crop. A click that selects any tree other than the target fails at once.
- **New permanent mutations:** `labels-material-hidden`, `lines-layer-off` and `wrong-tree-click`. The driver now has 68 checks.

Failing checks for the two new layer mutations (1280x720):
- `labels-material-hidden`, 60 passed / 8 failed:
  - angled live layer;
  - angled label pixels;
  - toggle-ON live layer;
  - toggle-ON label pixels;
  - overhead live layer;
  - overhead label pixels;
  - overhead label layout and ordinary angled label layout (no drawn labels).

  All three line-pixel checks still pass.
- `lines-layer-off`, 62 passed / 6 failed:
  - angled live layer;
  - angled line pixels;
  - toggle-ON live layer;
  - toggle-ON line pixels;
  - overhead live layer;
  - overhead line pixels.

  All three label-pixel checks still pass.

Repair 2 checks, all at `eea416e09`:

| Check | Result |
| --- | --- |
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Terrain tests | 72/72 |
| `node build/2d-gate/module-graph.mjs` | PASS, 52 modules |
| `drive-terrain-contours.mjs --sizes 1920x1080` | PASS, 68 / 0 |
| `drive-terrain-contours.mjs --sizes 1280x720` | PASS, 68 / 0 |
| Both sizes with the machine busy (three `nice 10` busy loops on 6 cores, load average up to 3.3) | PASS, 136 / 0 (68 per size) |
| `.p0ref` SHA-256 | `9a99f781…34b3`, unchanged |

Core, Save, CustomWoodlandBuilder, Unity, selftest and legacy suites were not rerun; this repair changes none of their code.

Mutations, each logged as applied (`sunk-ground` applies two patches):

| Mutation | Result |
| --- | --- |
| `no-contours` | FAIL, 51 / 17 |
| `empty-group` | FAIL, 55 / 13 |
| `no-lines` | FAIL, 62 / 6 |
| `no-labels` | FAIL, 60 / 8 |
| `labels-material-hidden` (new) | FAIL, 60 / 8 (label checks only) |
| `lines-layer-off` (new) | FAIL, 62 / 6 (line checks only) |
| `flat-ground` | FAIL, 19 / 28 |
| `sunk-ground` | FAIL, 67 / 1 |
| `toggle-moves-camera` | FAIL, 66 / 2 |
| `no-selector` | FAIL, 66 / 2 |
| `pick-through-hills` | FAIL, 65 / 2 |
| `no-declutter` | FAIL, 63 / 5; at 1920x1080 FAIL, 65 / 3 |
| `badges-ignored` | FAIL, 64 / 4 |
| `wrong-tree-click` (new) | FAIL, 59 / 14 (every tree click names the wrong selection) |

Repair 2 limits:
- **H-03** is a careful token scan, not a compiler. It can still be fooled where telling a type from a member needs name lookup:
  - a member access whose object is itself called `Terrain` (`Terrain.TerrainPreset` on a property named Terrain) counts as a use;
  - an unnamed tuple type `(TerrainPreset, int)` is not flagged by this rule (a file needs a caught `using` to name the type at all).
- **Label pixel check.** Labels are depth-tested, so a label behind a crown can show 0 pixels. The check therefore requires the label pixels overall plus at least one clearly drawn label, not every label. The readout still checks each label.
- **Busy-machine run** covered moderate load only; heavier contention was not tried, to avoid disturbing the owner's playtest.

## Repair 1 (review on `612e327b`: NEEDS CHANGES, three blocking findings)

Each finding was reproduced first, then the same reproduction was run again after the fix. All runs below are at 1280x720 unless stated.

| Finding | Before | After |
| --- | --- | --- |
| **B1** contour labels overlap on screen | Old placement code, measured with the new driver: at the review's camera settings (target (30, 6, 40), zoom 0.45; polar 76° azimuth 180°, polar 76° azimuth 112°, polar 55° azimuth 22°, and overhead) the drawn labels overlap each other (up to 5 pairs) and cover rack distance badges (up to 10 hits at azimuth 112°). 5 checks FAIL | Same camera settings: 0 label pairs, 0 badge hits, nothing cut by the view edge; 15 labels hidden for collision across the four settings. Ordinary angled and overhead framing still show all 5 labels. Hidden labels return when there is room. No label flips during a slow orbit. Contours OFF stays off as the camera moves |
| **B2** H-03 misses a relative third consumer | Old H-03 with the review's `src/Core/Extra.cs` (`Terrain.TerrainContourIntervals.ForRelief(12)`, compiles in Core): H-03 PASS, terrain 71/71 | New H-03 with the same file: H-03 FAIL naming `src/Core/Extra.cs`, terrain 71/72. File removed: 72/72 |
| **B3** browser gate passes with every contour removed | The first-round driver with the review's mutation (`rootGroup.add(terrainContours.group); terrainContours.group.clear();`): PASS 41/41 | New driver, `empty-group` mutation: FAIL 50 passed / 7 failed (live layer, pixel change, toggle, overhead and label checks) |

What changed:
- **B1, display only (`map/view25d/terrain.js`, `geometry.js`).**
  - After the badges are placed on every camera change, each contour label is shown only when its whole screen rectangle is inside the view and at least 3 px clear of every badge shown that frame. Badges always win; they include the rack distance ruler and tree marks.
  - Labels already showing are placed first, and a hidden label needs 6 px more room before it returns. This stops flicker.
  - The Contours toggle still hides the whole group.
- **B2 (`tests/Core/Terrain/HygieneTests.cs`).**
  - H-03 now blanks comments and string text, keeping code in interpolation holes. It then flags:
    - any identifier naming a terrain module type, with the list read from the compiled module so new types are covered;
    - the namespace as `[global::][SitkaP1.]Core.Terrain`;
    - relative `using Terrain` directives.
  - The exact two-file allow-list is unchanged. H-03b keeps the review's example and other forms that must be caught (using, static using, aliases, global using, relative and global qualification, bare and generic types, interpolation holes, verbatim identifiers). It also keeps comments, doc `cref`s, regular, verbatim, raw and interpolated string text, and look-alike names (`WoodlandTerrainChoice`, `view.Terrain`, `TerrainBlockKey`), which must not be flagged.
- **B3 (`map/view25d/adapter.js` diagnostics, read-only; driver).**
  - `contours.live` walks the real contour group. It reports line meshes (drawable triangles, opacity, drawn, in view) and label sprites (texture, drawn, in view, and a screen rectangle measured from the sprite itself).
  - `probeTerrainSeating` ray-casts the drawn floor (visible ground and relief-skin meshes) under up to 160 live trunk instances.
  - The angled, toggle and overhead checks now require live line meshes, drawn textured labels and a rendered-pixel change between Contours OFF and ON (canvas read right after each synchronous redraw).
  - The same weakness was in the seating checks: they used build-time reports, and one passed vacuously when no relief-skin rack existed. They are replaced by live checks: trunks on the drawn floor (worst 4.2 mm), trunks at engine heights (worst 0 mm), and varied drawn heights.
- **New driver check:** toggling Contours OFF and ON while the Work Plan holds an unapproved, non-empty draft leaves that draft, the approval state, plan revision, competitor drafts and selection unchanged.
- **New mutations:**
  - `empty-group`, `no-lines`, `no-labels` (next to the detached-group `no-contours`);
  - `sunk-ground` (drawn floor lowered 0.5 m);
  - `no-declutter` and `badges-ignored` (B1).

  `TERRAIN_VERBOSE=1` prints the measured detail of passing checks.

Repair 1 checks, all at `d77bf6cfd`:

| Check | Result |
| --- | --- |
| `dotnet build MultiRackSitkaP1Lab.sln` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj` | 0 warnings, 0 errors |
| Terrain tests | 72/72 (H-03 rewritten, H-03b added) |
| Core.Tests | 543/543, 0 failed, zero drift |
| Phase1.Save.Tests | 130/130 |
| CustomWoodlandBuilder suite | 46/46 |
| `node build/2d-gate/module-graph.mjs` | PASS, 52 modules |
| `drive-terrain-contours.mjs --sizes 1920x1080` | PASS, 57 passed / 0 failed |
| `drive-terrain-contours.mjs --sizes 1280x720` | PASS, 57 passed / 0 failed |
| `.p0ref` SHA-256 | `9a99f781…34b3`, unchanged |

Mutations, each run against `d77bf6cfd` with its patch logged as applied:

| Mutation | Result |
| --- | --- |
| `no-contours` (detached group) | FAIL, 43 passed / 23 failed |
| `empty-group` (group attached, empty) | FAIL, 50 / 7 |
| `no-lines` | FAIL, 54 / 3 |
| `no-labels` | FAIL, 52 / 5 |
| `flat-ground` | FAIL, 17 / 20 |
| `sunk-ground` | FAIL, 56 / 1 (live floor seating) |
| `toggle-moves-camera` | FAIL, 55 / 2 |
| `no-selector` | FAIL, 55 / 2 |
| `pick-through-hills` | FAIL, 54 / 2 |
| `no-declutter` | FAIL, 52 / 5; at 1920x1080 FAIL, 54 / 3 |
| `badges-ignored` | FAIL, 53 / 4 |

Repair 1 limits:
- At the very smallest zoom the whole woodland is only a few badge-widths across. Labels then give way entirely, for example 0 labels at polar 76° azimuth 112°, where five ruler badges fill the stand. They return as soon as the player zooms in.
- Labels avoid each other and the WebGL badges. They do not avoid HTML panels over the map (minimap, tool pills); a label under a panel is covered by it, as before.
- Competitor rank badges expose no screen rectangles, so labels do not give way to them. They float above crowns, well above ground labels.
- The flicker check covers a slow orbit (8 one-degree steps, at most one change per label); fast camera flights were not measured.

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
- `1920x1080-labels-zoomed-out-low.png` and `1280x720-labels-zoomed-out-low.png` (Repair 1: the review's low orbit at azimuth 180°, zoom 0.45, labels clear of each other and the ruler)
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
