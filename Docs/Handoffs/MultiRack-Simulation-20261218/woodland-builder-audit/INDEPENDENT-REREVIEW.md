# Independent re-review: Custom Woodland Builder audit, repair 1

* Commit reviewed: `3e3e642906853d3eeb504e87e089441cc0ac2c22` (tip of `origin/feat/multi-2d-woodland-builder-audit-fix-20261218`). The review branch `origin/review/multi-2d-woodland-builder-audit-fix-20261218` is at `bcbe1065`. `git diff --name-only 3e3e6429 bcbe1065` lists only `INDEPENDENT-REVIEW.md`.
* Repair range: `79be0a99..3e3e6429` (5 commits, 13 files). Feature base: `2148787762196efdfa5f82d127a781965350a14e`.
* Scope: the fix for B-1 and anything it could have broken. This was not a second full review.
* Role: independent re-reviewer, read-only on the work under review. This file is the only addition.
* Environment: Linux, .NET 8.0.134, Node 22, headless `/usr/bin/chromium-browser` (ANGLE gl). The pinned P0 reference was copied read-only and verified (`SitkaLab.Core.dll: OK`). I built separate scratch copies of 21487877 and 79be0a99 outside the repository. Every server and browser I started was stopped. None of the reserved ports or playtest processes were touched. There was no Windows launcher or Unity run.

## Decision

**APPROVE.** B-1 is fixed. On every layout I tried, N racks get exactly N − 1 tree-free 4 m strips, each centred on a shared rack boundary and running the full width along it. The gate opens straight onto one of them. The 14 m rule now uses rack depth. Demo 1, the Scenario 1 replica, the Forest Maker presets and the built-ins are byte-identical to the base. Older saves load and grow unchanged. The new checks fail on 79be0a99 and pass on 3e3e6429. I found no blocking issue.

## B-1 re-check

### Geometry (API, my own probe)

I created each stand with `clearRacks: true`, 20–30 edge seed trees and seeds 1 and 26. I measured against the rack polygons returned by the view, not the corridor read-out.

| Field | Racks | Rack depth | Strips | Gate (West, z) | Result |
|---|---|---|---|---|---|
| 60 × 40 | 3 | 13.33 | 0 | none (original surround) | OK: refused by the depth rule |
| 48 × 50 | 3 | 16.67 | 2 at z 16.667 / 33.333 | 16.667 (ER-001) | OK |
| 40 × 40 | 2 | 20 | 1 | 20 | OK |
| 60 × 42 | 3 | 14.00 | 2 | 14 | OK (boundary of the rule) |
| 60 × 41 | 3 | 13.67 | 0 | none | OK |
| 80 × 70 / 80 × 69 | 5 | 14.00 / 13.80 | 4 / 0 | 28 / none | OK |
| 120 × 112 / 120 × 111 | 8 | 14.00 / 13.88 | 7 / 0 | 56 (ER-004) / none | OK |
| 112 × 40 | 8 | 5 | 0 | none | OK (accepted on 79be0a99) |
| 40 × 120 | 3 | 40 | 2 | 40 | OK (refused on 79be0a99) |
| 40 × 112, 37 × 113, 30 × 120 | 8 | 14–15 | 7 | middle strip | OK, including the 14.125 m boundaries |
| 45 × 42, 33 × 30, 120 × 30 | 3 / 2 / 2 | 14–15 | 2 / 1 / 1 | first strip | OK |

On every eligible stand, each strip's `centreZM` equals the shared polygon edge exactly, and each strip runs from x 0 to the full width. No tree (planted or edge seed) lies within 2 m of a strip centre line. The gateway centre is (0, strip centre). The outward normal is (−1, 0), and the rack ends are reported as west/east. The gate index follows the documented rule: the middle strip, or the southern one of the two inner strips.

### The new checks fail on 79be0a99 and pass on 3e3e6429

* Core `--builder-audit` (3e3e6429 test file built against 79be0a99): **4/10**. All four "clearance: 2/3/5/8 racks" checks fail on "runs along entire shared edge", and both depth-eligibility checks fail. On 3e3e6429: **10/10**.
* `tests/woodland-builder-audit-20261218/api.mjs`: fails on 79be0a99 at "4 m clear along each shared rack edge including edge trees". On 3e3e6429: **26 passed**.
* `tests/woodland-builder-audit-20261218/browser.mjs 1366x768`: fails on 79be0a99 at "2 racks clear and gate aligned". On 3e3e6429: **86 passed**, with 0 console errors, exceptions, CSP violations, 404s or failed loads.

The Core clearance check takes its rack boundaries and expected tree set from the independent un-cleared generation, not from the corridor read-out under test, so it cannot pass with the corridors placed wrongly.

## Shared code: Demo 1, scenarios and presets unchanged

The repair touched `RectangularSurroundAnchors.cs`, `Year0RackClearance.cs`, `MultiAreaUiReadout.cs`, `MultiApi.Demo1Builder.cs` and `surround.js`. Every new branch in them is gated on `ClearExtractionRackCorridors && CustomWoodland != null` (Core) or on `gateway.outwardDirection === 'West'` (renderer). Demo 1 recipes have no `CustomWoodland`, and `LayoutFor` still returns `BuildDemo1Layout` for them. The diffs I made between the 21487877 and 3e3e6429 builds:

* **111 Demo 1 builder previews** (the 3 presets plus widths 30–120 × lengths 30/60/120 × 2/3/5/8 racks, mature edge on): byte-identical JSON, including surround anchors, gateway and corridors.
* **Created stands**: Demo 1 (3 presets and 12 sizes), the Scenario 1 replica (stand and preview), the 4 Forest Maker presets, MA-1 and MA-1 mixed. The recipe, anchors, rack polygons, every tree's ID, species and position, and the full view (session ID excluded) are identical.
* **Custom stands without clearance**: identical to the base on every size the base accepts.
* **Rendered**: Demo 1 "3-Rack Mixed Showcase" in Chromium at 1600 × 900. The perspective and Overhead frames are **byte-identical PNGs** to the base build. The page's own `deriveSurroundLayout` output (hedgerow trees, banks, perimeter, entrance, track) and the `demo1-plan` SVG are identical. The gate is still on the south edge, on ER-001, with a 7.5 m straight road. The Demo 1 dialog screenshot differs only in the feature's intro sentence and its "Full custom builder" button, not because of the repair.
* `tests/demo1-builder/demo1-builder.test.mjs` 47/47, `demo1-api-contract.mjs` 72/72, `view25d-hedgerows/test-hedgerow-deblob.mjs` 44/44, `test-hedgerow-hawthorn-oak-beech.mjs` 36/36.

## Older saves

I saved three stands on a scratch build of 21487877 and loaded them on 3e3e6429:

1. Demo 1 preset 1 with one executed fell, Year 1 and a pending order.
2. A custom 80 × 80 m, 5-rack stand with Money On, the same history and a pending order.
3. A custom 48 × 50 m, 3-rack stand with the same history.

After load, the polygons, trees, pending orders, year, cash, corridors and gateway matched the base exactly. After two more years they still matched. The Demo 1 stand kept its 2 strips and the custom stands kept 0.

## Notes (not blocking)

* **N-1: The west approach runs over the neighbouring farmland.** On cleared custom stands, the road leaves the lane, runs north about 13 m outside the west edge, then turns east into the gate. On large stands it crosses the arable patch west of the woodland: the crop texture continues under the road, and on 40 × 112 m the field's own hedge is left as short stubs either side of it (see the Overhead view). It is still clean where it matters: across 13 custom shapes, the road never enters the stand, and no hedgerow tree or bank point (perimeter, lane or field) lies within the road half-width plus margin, apart from the gate itself. Ineligible custom stands already use a similar legacy west track. This is presentation polish only.
* **N-2: Unreleased clearance saves are refused cleanly.** Custom clearance saves made on 79be0a99 (80 × 60/3, 60 × 40/3, 112 × 40/8) are refused on 3e3e6429 with 409 `SaveRecipeGenesisMismatch` or `ForestMakerRackClearanceInvalid`, and the running stand is untouched. That matches the authorised "no compatibility path for unreleased-build clearance saves".
* **N-3: Hint wording.** For an ineligible field the builder says "No cleared extraction racks. Use a whole-metre rectangle with square corners and wider racks to include them." Because custom racks are east–west bands, a player has to make the field deeper or use fewer racks (each at least 14 m). "Wider racks" is technically right but could be clearer.
* **N-4: Earlier first-review notes N-1 to N-8 were not re-tested** beyond what the suites above cover, because the repair did not touch those areas.

## Browser exercise (this re-review)

These ran in headless Chromium with WebGL on ephemeral ports of my own, using `?unlock=builder` (opening introduction → menu → Woodland Builder → Full custom builder):

1. **48 × 50 m, 3 racks.** The preview showed three horizontal rack outlines and two pale 4 m strips exactly on the two rack boundaries (SVG strip centres 16.667 and 33.333). After Create, the perspective and Overhead views showed two rutted strips running east–west along the rack boundaries. The grey track came from the farm lane to a west-edge gate and ran straight onto the southern strip (ER-001), with its ruts continuing into the strip. The perimeter bank was present on both sides of the gate and wrapped the whole stand. Hawthorns 58, oak 44, beech 28. Bank `floatMaxM` 0, `buryMaxM` 0.083 (within the 0.12 skirt). 0 stems in the gate opening.
2. **40 × 112 m and 120 × 112 m, 8 racks.** The preview showed 8 bands with 7 boundary strips. The Overhead view showed 7 east–west strips, with the gate and track entering on the middle strip, ER-004 between MA-D and MA-E. Zoomed crops show the west bank continuous above and below the gate. Bank float 0; hawthorns 48–49.
3. **60 × 40 m, 3 racks** (13.3 m racks): no strips, the "No cleared extraction racks" hint and the original surround.
4. **Demo 1 "3-Rack Mixed Showcase"** on both 3e3e6429 and 21487877: identical frames, as described above.
5. The builder's suite at 1366 × 768 (86/86) covered the 2, 3, 5 and 8-rack creations, Money On/Off resets, the six species, Quick-Mark, save/reload and the Scenario 1 tutorial fit.

## Commands also run

* Release build of the solution and of `src/Ui/SitkaP1.Ui.csproj` for 3e3e6429, 79be0a99 and 21487877: 0 warnings, 0 errors each.
* Disposable probes outside the repository: the API sweep across the three builds, the geometry check, the road clearance check in the page, cross-build saves, the 79be0a99 save refusal and the Chromium drive. All were removed with their temporary data, and no repository file changed apart from this report.
