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

INTEGRATION DECISION: NEEDS CHANGES
