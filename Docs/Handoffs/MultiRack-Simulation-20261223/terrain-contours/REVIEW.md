# Independent terrain review · 23 December 2026

Reviewed `612e327b86a491b3c4dc9a044c248d5bcc219ca9` against `1eb21b82617ad2838fe07c381aa5549f7c756dc4`. The checkout was clean on `review/multi-2d-terrain-contours-v1`. Only the handoff changed after `c813223ad3038aed8c167abd6552099ca85722d2`.

## Blocking findings

### B1 · Contour labels overlap at playable camera settings

At 1280×720 create the default Demo 1 builder woodland with Rolling hills. Reduce crown opacity, zoom fully out and orbit low across the stand. I used the browser camera helper with target (30, 6, 40), zoom 0.45, polar 76° and azimuth 180°. The +5 m and +10 m labels run into each other on the left. At 112° the rack distance badges cover contour text. Even at polar 55° and azimuth 22° the two upper labels touch.

The 14 m ground separation in `TerrainDisplay.cs` cannot guarantee screen separation. In `map/view25d/terrain.js` lines 281–298 every sprite stays 22 CSS pixels high with no overlap check. Cull colliding labels in screen space as the camera moves, giving rack badges priority. Retest both views at minimum zoom and at ordinary framing.

### B2 · H-03 misses a compiling third consumer

In a scratch copy of the isolated terrain suite with both allowed adapters present, add this file under `src/Core/Extra.cs` and rerun the terrain tests.

```cs
namespace SitkaP1.Core;
internal class Extra
{
    internal static double Step => Terrain.TerrainContourIntervals.ForRelief(12).MinorIntervalM;
}
```

H-03 passed and the suite stayed **71/71**. I compiled the same source alongside the terrain module to verify namespace resolution. Qualifying the call as `SitkaP1.Core.Terrain.TerrainContourIntervals.ForRelief(12)` in the scanned file produced **70/71**, with H-03 alone failing and identifying the extra file. The two paths are precise, but `tests/Core/Terrain/HygieneTests.cs:61` looks only for the full namespace or one grid type. Cover ordinary relative references to module types and retain this negative test. I found no actual third consumer in the reviewed diff.

### B3 · The browser gate accepts a scene with no lines or labels

In a scratch copy of the driver, set the served-module replacement for the no-contours mutation to `rootGroup.add(terrainContours.group); terrainContours.group.clear();`. Run at 1280×720. This leaves an attached, empty group. The driver logged the mutation and passed **41/41**, including the angled, toggle and overhead drawing checks. Lines 298–301 and 380 use precomputed counts and projected label positions. The adapter checks group ancestry, which still succeeds after every child is removed. Require live visible line meshes with drawable geometry and live label sprites, or verify rendered pixels in a controlled view. Keep the empty-group mutation alongside the detached-group case.

## Checks and observations

- SDK 8.0.133, Node 22.22.1, system headless Chromium, private scratch storage and ephemeral servers. Reference DLL SHA-256 matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- Solution and UI Debug builds each passed with 0 warnings and 0 errors. Terrain **71/71** across 9 suites, including D-01 through D-06. Module graph passed with 52 reachable modules and no cycle. Phase1.Save **130/130**, including all four terrain tests, old flat data, malformed blocks, interrupted writes and backup recovery.
- Unmodified browser driver **41/41 at 1920×1080** and **41/41 at 1280×720**. Covered flat Scenario 1, selector, hilly picking and occlusion, toggle, Crop, Mark → Approve → Execute, save, flat replacement, reload, rack change and year advance. Inspected the three requested builder screenshots. Normal overhead framing showed distinct major and minor lines. Dense angled crowns obscured some text. No obvious edge cliff in these views.
- Additional 1280×720 Chromium runs using the driver's launch and input helpers in scratch passed **14/14** and **13/13**. In each view I marked a Crop Tree, pressed Z, waited for its ID to disappear from the Crop list and compared the terrain JSON and contour visibility. After advancing, I opened History, selected Year 1 and returned to the unchanged terrain. History exposes a read-only year detail here. I found no restore-to-year control or route. Separate cross-rack hover and click probes matched MA-B-0001 angled and MA-A-0001 overhead and switched the active rack accordingly.
- C# supplies the presets, sampled grid, intervals, clipped ordered points and labels. The browser interpolates the grid for display, derives surface normals and drapes the supplied polylines. I found no new forestry calculation. Flat input omits the optional block. The recipe hash excludes the presentation choice.
- All 37 changed files were inside the lab and handoff scope. No forbidden path, Unity, frozen Phase 1, V2 codec or legacy web-root edits. Checked added text and six commit messages for personal names, machine paths and player terminology. Diff whitespace check passed.

## Measured payloads

Raw UTF-8 response bytes from fresh custom woodlands, seed 20261128. Terrain is the compact JSON value of `view.terrain`. The whole-view delta also includes per-item heights and any changes in compaction. All listed reads returned HTTP 200.

| Dimensions, racks, living stems | Shape | Whole view | Terrain | All racks |
| --- | --- | ---: | ---: | ---: |
| 80×60, 5, 720 | Flat | 1,120,936 | 0 | 159,918 |
| | Gentle | 1,154,342 | 6,165 | 174,759 |
| | Rolling | 1,157,458 | 9,181 | 177,204 |
| | Valley | 1,156,577 | 7,547 | 176,243 |
| | Steep | 1,158,688 | 9,446 | 178,506 |
| 120×120, 8, 1,643 cleared racks | Flat | 2,402,218 | 0 | 376,318 |
| | Gentle | 2,452,947 | 19,191 | 415,561 |
| | Rolling | 2,456,665 | 23,212 | 417,788 |
| | Valley | 2,454,070 | 19,801 | 416,429 |
| | Steep | 2,454,562 | 19,851 | 418,203 |
| 120×120, 8, 2,952 at 2,050 stems/ha, no clearing | Flat | 2,976,045 | 0 | 526,143 |
| | Gentle | 3,051,776 | 19,191 | 581,356 |
| | Rolling | 3,055,284 | 23,212 | 583,163 |
| | Valley | 3,053,398 | 19,801 | 583,222 |
| | Steep | 3,054,246 | 19,851 | 585,708 |

**Note · Dense stands exceed the soft targets.** Repeat with the last recipe above. MultiViewBudget uses 524,288 bytes through two areas, then multiplies by ceiling(genesis stems / 300) capped at 2,621,440 bytes. Custom filtered reads retain 524,288 bytes. Both dense flat responses already exceed target. Rolling adds 79,239 whole-view bytes and 57,020 all-rack bytes. The dense steep rack read is 61,420 bytes over target. The terrain object itself is small, and all reads stayed below 4,194,304 bytes. I consider the incremental cost acceptable for this soft budget, though dense stands have no soft headroom.

## Limits

I did not repeat the base-versus-feature response archive, nine frozen baseline comparisons, Core.Tests or CustomWoodlandBuilder suite. The builder's drift and full byte-parity claims remain independently unverified. I did not exercise every overlay, log endpoint, snag, nonempty draft during toggle, irregular boundary, physical GPU, or a browser crash. No separate historical rollback was performed. Unity, legacy browser suites, gate selftest and Windows tests were excluded.

First decision (superseded) — NEEDS CHANGES

## Delta re-review of 69a2c090

I reviewed `69a2c09059c67ecee4acc5e2171210a8c9dd4e45` (last code `d77bf6cfd32b72edb63cabbd84eddb74f8b3ce9d`) from a clean detached checkout against `612e327b86a491b3c4dc9a044c248d5bcc219ca9`. The placement repair works in the sampled views. Two gate requirements remain open.

### B3 · Blocking · Either drawing layer can disappear and still pass 57/57

In a scratch copy of the driver, use its response interception for `map/view25d/terrain.js` at 1280×720. Apply each replacement separately, then both together. Keep the existing checks. I also captured the overhead frame at this size.

| Replace | With | Angled / overhead pixels changed | Result |
| --- | --- | ---: | --- |
| `group.add(made.sprite);` | `group.add(made.sprite); made.sprite.material.visible = false;` | 2,554 / 16,444 | 57/57 passed without labels |
| `group.add(mesh);` | `group.add(mesh); mesh.layers.disableAll();` | 442 / 1,338 | 57/57 passed without lines |
| Both | Both replacements | 0 / 0 | 55 passed, 2 failed as expected |

I confirmed each missing layer in the overhead screenshots. In both single failures the live probe reported two drawable meshes and five drawn labels overhead. In `adapter.js:1425–1426` the label filter ignores material visibility and neither filter checks camera layers. The driver's 200-pixel threshold measures both layers together, so either can satisfy it alone. Check camera layers and material visibility for both object types and verify each layer's pixels independently in a controlled frame. Retain the single-layer mutations.

### B2 · Blocking · Original miss fixed, ordinary property now gives a false alarm

The exact allow-list remains `src/Core/MultiArea/WoodlandTerrain.cs` and `src/Ui/MultiApi.Terrain.cs`. With a scratch copy of the compiled suite and source scan tree, the original relative call, a relative namespace alias with a preset type, and an interpolated preset expression each scored **71/72**, correctly failing H-03 alone on `src/Core/Extra.cs`. A string, comment and look-alike property control passed **72/72**.

Replace that file with the following and rerun. H-03 alone fails again (**71/72**), counting an unrelated string property as a third consumer. This file builds standalone without any terrain code (0 warnings, 0 errors).

```cs
namespace SitkaP1.Core;
class Extra { public string TerrainPreset => "Flat"; }
```

`HygieneTests.cs:147` treats every matching identifier as a type use. Distinguish member declarations from type references and keep this negative control alongside the relative-call regression.

### B1 · Resolved in the sampled views

- Independent Chromium probe **68/68** across both sizes. At each size I sampled 44 camera positions around (30, 6, 40), covering polar 76° near azimuths 112° and 180°, 55° near 22° and 5° near 0°, at zoom 0.45 plus ordinary 1.1 angled and overhead sweeps. No overlapping rectangles or repeated on/off flicker in these sweeps. The smallest measured separation along a separating axis was 9.9 CSS pixels at 1280 and 3.1 at 1920.
- All five labels showed at ordinary framing. At the crowded 112° pose all could yield to rack badges. They returned with space. Three additional poses per size stayed clear of lines and labels with Contours OFF. Flat replacement had no live layer. Load and rack change each showed a fresh two-mesh, five-label layer with clear rectangles. Inspected both sets of sweep screenshots and the seven supplied screenshots.
- I found no player state changes from the diagnostics. The seating raycasts require an explicit probe call. Live counts are computed on diagnostics reads. Flat scenes bypass placement. No obvious camera stall attributable to placement. Four Node batches of 10,000 calls to the extracted placement function with five synthetic labels and nine badges averaged 0.0032–0.0066 ms per call. This excludes rendering and is not a GPU frame-rate measurement.

### Flat compatibility and verification

- Built and ran `1eb21b82617ad2838fe07c381aa5549f7c756dc4` in a temporary detached worktree and the reviewed UI on private ephemeral servers with isolated saves. Used Scenario 1 Replica, Scenario 2 and the default flat Demo 1 custom recipe, economy off. Compared raw response bodies for initial view, woodland options and each woodland's new, view, one-year advance and save. **14/14 pairs** matched, all HTTP 200. **3/3** on-disk V3 saves matched (167,910, 630,210 and 619,884 bytes respectively). Removed only the two added terrain choice objects from options and normalized session IDs, saved UTC values and checksums, without reserializing the remaining bytes. Removed the base worktree.
- SDK 8.0.133, reference DLL SHA-256 matched the first review, Node 22.22.1 and system headless Chromium. Solution and UI Debug builds each passed with 0 warnings and 0 errors. Terrain **72/72** in 9 suites, module graph **52/52** reachable and acyclic. Unmodified driver **57/57 at 1920×1080** and **57/57 at 1280×720**.
- **Note on repeatability.** During concurrent attempts the builder once returned a flat state instead of the requested hills (9 passed, 10 failed), and a line mutation missed the second tree click after Crop (54 passed, 12 failed). Three earlier processes exited with signal 15 before final totals. The reported control and mutation counts above use completed reruns. The missed click cascaded into Work Plan timeouts. Consider waiting for the rebuilt map after Crop before locating the next tree.
- Six files in the delta, all within scope. No fenced edits or new terrain calculations in JS. Diff whitespace, added text and three commit messages checked for machine paths, personal names and terminology. No hygiene issue found there.
- I did not rerun Core.Tests, Phase1.Save, CustomWoodlandBuilder, Unity, the gate selftest, legacy browser suites, Windows checks or the full baseline archive. No physical GPU, exhaustive camera paths, other terrain presets or dense-stand performance testing.

Decision for 69a2c090 (superseded) — NEEDS CHANGES

## Delta re-review of a9173197

Reviewed `69a2c09059c67ecee4acc5e2171210a8c9dd4e45..a9173197256f07bdaaf38e5df5e75c5bef8a93f5` from a clean detached checkout of the latter. Last code commit `eea416e09b8003fc5b21fda8ff105763db820e87`. Both blockers are resolved. No new blocking findings or observed map or engine regressions in this delta.

### B3 · Resolved · Independent visibility

Unmodified Chromium runs passed **68/68 at 1920×1080** and **68/68 at 1280×720**. Each pair below gives changed line pixels / changed label pixels against OFF. I ran each mutation separately with `TERRAIN_MUTATE` at 1280×720.

| Run | Angled | Toggle ON | Overhead | Passed / failed |
| --- | ---: | ---: | ---: | ---: |
| 1920 intact | 2,960 / 214 | 1,640 / 257 | 36,104 / 1,263 | 68 / 0 |
| 1280 intact | 2,554 / 442 | 997 / 232 | 16,444 / 1,338 | 68 / 0 |
| `lines-layer-off` via `mesh.layers.disableAll()` | 0 / 442 | 0 / 232 | 0 / 1,338 | 62 / 6 |
| `labels-material-hidden` via `made.sprite.material.visible = false` | 2,554 / 0 | 997 / 0 | 16,444 / 0 | 60 / 8 |

Each mutation failed its own three pixel checks and the combined live checks. Missing labels also failed two layout checks. The surviving layer matched its control exactly. Both intact OFF comparisons and repeat reads had zero residual pixels.

**Note · Diagnostic limits.** In a scratch driver at 1280×720, set each layer's materials separately to `colorWrite = false` or `alphaTest = 2` and flag the materials for update. All four angled probes failed only the intended layer's pixel predicate. Colour writes off also changed live counts. Alpha rejection left two meshes and five labels reported, so the diagnostic alone cannot prove visible pixels. The independent pixel checks caught both cases. This focused driver passed **21/21** expected outcomes. Across all four cases and the restored control, pre/post RGBA buffers matched byte for byte, as did material identity, visibility and object layer masks. The final live readout matched the initial one.

### B2 · Resolved · Exact terrain consumers

In a scratch copy of the Release suite and source tree, I varied `src/Core/Extra.cs` one case at a time. The earlier `public string TerrainPreset => "Flat";` property and a positional record reading `TerrainPreset.Length` each passed **72/72**. Six references each scored **71/72**, failing H-03 alone and naming the extra file.

- The original `Terrain.TerrainContourIntervals.ForRelief(12).MinorIntervalM` from inside `SitkaP1.Core`, a relative preset alias and a globally qualified preset.
- An interpolated preset expression, a string property alongside a real relative preset type and a `TerrainPreset TerrainPreset` declaration.

Moving either `src/Core/MultiArea/WoodlandTerrain.cs` or `src/Ui/MultiApi.Terrain.cs` to the extra path independently also failed H-03 alone (**71/72** each). The allow-list checks both exact paths. The scanner remains token-based. I did not verify every legal C# spelling.

### Tree-click timing · Resolved

The driver waits for the new session, quiet frames, a faded veil and a stable projected hit over two frames. After Crop it waits for the ring and clears selection before the next pick. Both intact runs marked the intended tree and put the next intended tree in the Work Plan. With `wrong-tree-click` at 1280×720 I got **59 passed / 14 failed**, including seven explicit ID mismatches and one selection timeout. A slope click requested `MA-A-0040` and got `MA-A-0041`. Trying another camera angle preserves the earlier failure.

### Scope and limits

- Four files across three commits. Only `HANDOFF.md`, `HygieneTests.cs`, the terrain browser driver and `adapter.js` changed. The adapter changes are confined to live diagnostics and a test hook with no player control. No drawing, picking, camera, server C#, engine, save or Unity changes. No whitespace errors, personal names, machine-specific home or media paths, or rack terminology issues found in the diff or commit messages.
- SDK 8.0.133, Node 22.22.1 and system headless Chromium. Reference DLL SHA-256 matched the first review before and after testing. Release solution and UI builds each had 0 warnings and 0 errors. Terrain **72/72** in 9 suites. Module graph **52/52** reachable and acyclic. Both intact browser runs covered flat and sloped picking, toggles, Work Plan, save/load, rack change and year advance with no reported browser errors.
- I did not repeat the full baseline comparisons, deliberate CPU stress, physical GPU tests, unrelated mutations, Core, Save, CustomWoodlandBuilder, Unity, gate selftest, legacy browser suites or Windows verification.

INTEGRATION DECISION: APPROVED
