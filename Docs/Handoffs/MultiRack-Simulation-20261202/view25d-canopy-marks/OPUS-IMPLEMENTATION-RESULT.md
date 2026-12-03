# CCF-2D-25D-CANOPY-20261202: canopy-height management marks (owner Option 1). Implementation result

**Role:** sole implementation writer (Claude Opus 5.5). This is not a self-review and does not claim acceptance. Next step: Gemini 4 Neon reviews the exact pushed candidate.
**Status:** implemented, verified on native Linux (SwiftShader WebGL2), pushed, **not merged**. **Unity NOT RUN** (not in scope: browser lab only).

## SHAs

| Item | SHA |
|---|---|
| Base (independently APPROVED at 3505ccb1) | `3cdfea30fcab54da61c8566c62f16a97d53760f2` |
| Code commit (geometry/adapter/tests) | `b38ad1f919e7677cedbac6d10bae6ab75106ec82` |
| Harness fix + this handoff | the HEAD of `feat/multi-2d-view25d-canopy-marks-20261202-v1` that contains this file (it is the commit after `b38ad1f9`) |
| origin/main (protected, unchanged) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| origin/integration/2d-sim, observed 2026-12-03 | `4aa74016c134e4527628982646f6cdea01eb7f5d` (the brief named `19a35db0…`; another lane's merge `4aa74016` moved it. This lane never pushed there) |

Branch `feat/multi-2d-view25d-canopy-marks-20261202-v1`, claim https://github.com/jermur788/CCF/issues/902.

## Changed files (all inside the write allowlist)

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | Overhead marks, 10 m ring, arcs, non-pickable overhead layer, overhead materials, diagnostics. Embedded asset payload untouched |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Two diagnostics-only test hooks: `overheadRaycastAt`, `readCanvasPixels`. Camera, picking and the 9-method contract are unchanged |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs` | +25 assertions (canopy section, payload suffix hash) |
| `…/drive-mg.mjs` | MGC-01..MGC-08; MG02-01, MG06-02 and MG12-04 updated for the overhead placement; canopy captures |
| `…/run-mg-linux.sh` | `CANOPY_OUT` / `--canopy-out` (stays outside the repo) |
| `…/mg-cdp.mjs` | Bounded `Browser.close` in `close()` (harness race; see "Harness fix") |
| `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-canopy-marks/OPUS-IMPLEMENTATION-RESULT.md` | This file |

Protected paths have zero edits. A `git diff --name-only 3cdfea30 HEAD` filtered against the allowlist returns nothing. Embedded payload suffix (from `const ASSET_PAYLOAD_META` to EOF) sha256 = `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017`, byte-identical. The older BEGIN..END block hash `a6cc013c…` is also unchanged.

## Owner-directed spec deviation (record for the quartet amendment; not done here)

The approved MG quartet (`specs/multi-2d-view25d-management-graphics-v1` at `05f04be6`) places tree-level marks and the 10 m ring **on the ground** (MG-01, MG-02, MG-03, MG-05, MG-07 wording). Owner Option 1 supersedes **placement only**:

- Tree-level marks (Crop halo/ring + C, selection reticle, competitor rings, Pending/Approved/draft Fell and Prune rings + badges) now float above each tree's crown apex.
- Competitor connectors are canopy-height arcs instead of straight ground lines.
- The 10 m ring floats above the local canopy as one horizontal plane. Before, it was draped on the ground. It still covers the same 10.0 m horizontal radius about the engine centre.

**Metric truth is unchanged:** radius 10.0 m in the horizontal plane, engine tree centre, authoritative state only, zero JS simulation maths, competitors only from `frame.competition.topFive`. The quartet needs a separate docs amendment.

Field-name note: the brief's `groundElevationM` is this renderer's per-tree ground height `groundY`. That is `item.elevationM` (from the frame's `elevationOf(item) || elevationOf(tree)`), or, when that is 0, the rack's authoritative ground-fit sampler; it is the same value the tree is drawn at. `topY = groundY + item.heightM`.

## Per-requirement notes

1. **Elevated tree-level marks.** `topY = pick.topY`, which is `groundY + heightM` for a standing tree. Marks sit at `OVERHEAD_CLEARANCE_M = 0.50` m above it: halo +0.50, ring +0.52, competitor +0.53, Fell +0.54, Prune +0.55, reticle +0.56, badge anchor +0.58.
   - **Crowns end exactly at the apex.** Procedural crowns are normalised to the top (unit test: pine/birch/alder apex = 17.00000 m for H = 17). Asset crowns span B..H exactly (unit test: worst overshoot over 27 species/variant/LOD models < 1e-4 m). So 0.5 m is a real gap at any pitch.
   - **Drawn without a depth test.** Overhead materials are clones of the ground materials with `depthTest=false`, at render order 30–36, below the badges at 40. A taller neighbour between the mark and the camera cannot hide them either.
   - **Radii are unchanged:** 1.02 × the authoritative crown radius, with a 1.05 m minimum for narrow or young crowns (unit-tested). Rings therefore overlap where real crowns overlap. I kept that because it is the truthful footprint (judgment call for review).
   - **Symbols:** the non-colour grammar (C, brackets, dotted/dashed/solid, clock/check + words) and the 0.46 / 1.0 Crop ring strengths are unchanged. Overhead badges skip the crown-occlusion hide; ground badges (ruler, expired shelter) keep it.
2. **Connector arcs.** Each arc is 24 segments from the Crop ring (y_crop) to the competitor's overhead ring (y_comp). At every sample, any living crown disc that covers the point must be cleared by 0.5 m at its apex. This uses one smooth `h·sin(πt)` lift plus a per-sample floor. Diagnostics report `minCrownClearanceM` per link: ≥ 0.50 in every run. Competitors come only from `frame.competition.topFive`.
3. **10 m ring.** `ringY = maxLocalTopY + 0.65`. `maxLocalTopY` is the highest `groundY + heightM` among standing living trees whose stems lie within 10 m (all visible racks, focal included); snags are excluded. The ribbon centre line is exactly 10.0 m, ±0.07 m band, in one horizontal plane. A gold centre stem runs from the ring plane down to the focal halo, with a 0.6 m cross on the ring plane.
4. **Ground items unchanged.** Rack borders, 10 m grid, 5/10 m ruler, soil/ground, undergrowth cells, moisture, Spot Clear disks/rings, ClearUndergrowth outlines, Plant/Spot previews, stumps, logs, snags, shelters and the expired-shelter X keep their old placement. A selected **sapling's** brackets stay on the ground (regeneration item; unit-tested). The crown-opacity toggle still works (MG06-01 PASS).
5. **Non-blocking picking.** Every overhead object gets a no-op `raycast` and stays out of `pickableTreeMeshes` / `pickableGroundMeshes`. Ground mark meshes get a no-op raycast too. Picking still raycasts only tree and ground meshes; pick proxies and the drag threshold are unchanged (MG04-03 PASS).
6. **Performance and hygiene.** Still instanced/batched: the overhead set adds no new primitive geometry. No dependency, CDN or vendor change. Lazy loading holds (MG12-01) and the 9-method contract holds (MG12-02). No leaks on switches (MG12-03) or year advance (MGC-07).

## Harness fix (pre-existing race, found during this run)

`mg-cdp.mjs` `close()` awaited `Browser.close` without a bound. When Chromium drops the socket before replying, that promise never settles. With no handle left, Node then exits **0** silently, skipping the caller's JSON write and summary line.

It happened to the candidate perf driver in the main run and in perf rerun r2. Both printed their PERF lines and `PASS PERF`, but no `PERF-DRIVER` line and no `perf-mg-candidate*.json`. The fix is a 2 s `Promise.race`. Rerun r3 after the fix wrote both JSONs and both `PERF-DRIVER … PASS` lines. mg-cdp was untouched since `05c4356a`, so this is not caused by the canopy change.

## Commands and results

Toolchain: `dotnet --version` → 8.0.133 (from the lab dir, pinned by global.json); node 26.13.1; Chrome for Testing 148.0.7778.96 (Playwright chromium-1223), SwiftShader.

| Command (from `Tools/MultiRackSitkaP1Lab`) | Result |
|---|---|
| `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | P0 ref sha256 `9a99f781…` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS: 31 modules, acyclic |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | MG-UNITS PASS: 55 assertions (includes the `7fbb3c6e…` suffix check) |
| `CANOPY_OUT=<E> BASELINE_DLL=<baseline dll> PERF_LABEL_BASELINE=baseline-3cdfea30 PERF_LABEL_CANDIDATE=candidate-b38ad1f9 TMPDIR=/tmp bash tests/view25d-management-graphics/run-mg-linux.sh <E>/mg-run` on HEAD `b38ad1f9` | **OVERALL: PASS (104 passed, 0 failed)** |
| `SKIP_DRIVE=1 … run-mg-linux.sh <E>/mg-run/perf-rerun/r{1,2,3}` (r3 after the close fix) | 7/0 each |

`<E>` = `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202`. The baseline dll was built from `git archive 3cdfea30` (lab + the 2 linked `Assets/ForestPrototype/*.cs` files) in `/tmp/ccf-canopy-baseline`, reusing the same pinned `.p0ref`.

**Check counts (main run):**

| Group | Count |
|---|---|
| U01 units | 1 (55 assertions) |
| Driver at 1920×1080 | 47/47 |
| Driver at 1280×720 | 46/46 (MGC-08, the stitched pair, is 1920 only) |
| Server Z01/Z02 | 8/8 |
| Perf PASS | 2/2 |
| **Total** | **104/0** |

New canopy gates (both viewports unless noted):

- **MGC-01:** marks above the store apex (elevation + heightM): Crop halo/ring, reticle, 5 competitor rings and 5 arcs. Stem joins ring plane to halo. 0 trees missing heightM.
- **MGC-02:** opaque crowns, GPU pixel readback. 4/4 reticle corners white, all on pixels where the pick ray hits a crown. 10 m ring gold on 40/40 (1920) and 38/38 (1280) sampled dashes, 31 of them over crowns.
- **MGC-03:** greyscale luminance. Reticle 255, ring median 154, unmarked crowns median 57.
- **MGC-04:** real Pending state: rings and badges 0.54–0.55 m above their apexes.
- **MGC-05:** real Pending → Approved, same.
- **MGC-06:** a real click through the overhead halo crosses it geometrically (stock raycast), yet 0 of the overhead objects intercept it; the tree beneath (`MA-A-0035`) is selected.
- **MGC-07:** GPU geometries/textures 104/14 at every snapshot: selected, 2 reselects, Year 2, Year 3.
- **MGC-08:** stitched Pending | Approved pair written (1920 only).

Existing gates updated:

- **MG02-01:** ring Y = store maxLocalTopY + 0.65 (21.282 + 0.65), radius error 4.6e-5 m.
- **MG06-02:** tree symbols overhead, 0 occluded.
- **MG12-04:** synthetic slope: one horizontal plane (spread 0), maxLocalTopY 28.85 + 0.65, ≥ 16.4 m above the slope.

The real Pending → Approved → Executed transitions pass: MG05-01..07, MGC-04/05.

Mutation checks on the unit suite, scratch copies in `/tmp`:

| Killed | Mutant |
|---|---|
| 9 fails | clearance 0 |
| 4 | ring at the focal apex instead of maxLocalTopY |
| 4 | 11 m local radius |
| 2 | arcs without lift |
| 2 | overhead depthTest on |
| 4 | Crop halo back on the ground |
| 2 | no-op raycast removed from the overhead marker |

Removing the no-op from `addGround` alone is an equivalent mutant: `markOverhead` re-applies it.

## Screenshots (crown transparency OFF, opaque crowns), outside the repo

Directory `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/` (`SHA256SUMS.txt` alongside):

| File | SHA-256 |
|---|---|
| `canopy-crop-selected-10m-ring-opaque-1920x1080.png` | `e686ffc6126b2b8ea77bef86e6941623065860e17e139303527b2d84d0441789` |
| `canopy-competitors-pending-approved-opaque-1920x1080.png` | `a9e30adee66e339484a518cef2ca92994455591c720f16df4688c75fa6c2154d` |
| `canopy-overview-greyscale-opaque-1920x1080.png` | `7184d68f81136450eb43876f8fffcf3d84f9dbec96b462bf551189920f7178ad` |
| `canopy-crop-selected-10m-ring-opaque-1280x720.png` | `a460e1a9b0f944eeb01860601aeae925d301e84e3ee93527a9c870c37f31c03b` |

**`canopy-competitors-pending-approved…` is a labelled side-by-side of two real renders, not one frame.** The engine refuses a new Pending order while a Work Plan is Approved (`api/multi/pending/add` → HTTP 409, observed live), so Pending and Approved rings can never share a frame. The left half is the centre half of the real Pending render. The right half is the same camera after Approve. Each half is captioned. The stitching runs on `about:blank` in a separate browser, so no app page is touched.

The full harness captures (01–16, both viewports), telemetry JSON, log and perf JSON are in `<E>/mg-run/`.

## MG-13 performance (1,440 trees, forest-maker 120 × 120 m, 12 Crop + 24 Pending Fell, same camera, SwiftShader)

Structure (deterministic):

| State | Draw calls | Triangles | Geometries / textures | Meshes | DOM |
|---|---|---|---|---|---|
| Unselected | 33 vs 33 | 606,434 vs 606,434 | 42/13 vs 42/13 | 90 vs 90 | 19,120/2 both |
| Crop selected | 43 vs 42 | 607,386 both | 47/13 vs 46/13 | — | — |

The selected-state extra draw call and geometry are the 10 m ring's centre stem. Candidate instances count +118 when selected (arc segments).

Frame median, candidate vs baseline (ms):

| Run | Unselected | Selected | Selected + reduced crowns |
|---|---|---|---|
| main | 3289 vs 2221 | 3024 vs 2187 | 3292 vs 2412 |
| r1 | 4968 vs 4618 | 3370 vs 4324 | 3299 vs 5108 |
| r2 | 3430 vs 4251 | 3101 vs 5205 | 3392 vs 3487 |
| **r3** | **3073 vs 3030 (+1.4 %)** | **3131 vs 3160 (−0.9 %)** | **3565 vs 3500 (+1.8 %)** |

The host load average was 3.9–7.4 throughout, and the baseline's own selected median ranged 2187–5205 ms across rounds. Timing is therefore noise-dominated. No round shows a consistent candidate penalty; the candidate was faster in 6 of 12 comparisons. **No real-GPU number exists; no absolute target is claimed.**

## NOT TESTED / not verified

- Real GPU (only SwiftShader); real-hardware frame times.
- Quiet-host timing: perf ran under load average 4–7, so the parity claim rests on identical structure plus r3, not on stable timings.
- Camera pitches other than the fixed 40° in the gates, and the 30° shelter shots. 35° and 45° (azimuth 160°) were checked only visually in a dev probe, not as gates.
- Orbit angles beyond default azimuth 22° plus the MG04-03 drag (only the dev probe at 160°).
- Very steep real terrain (only the synthetic slope 0.15/0.05).
- Cross-rack competitors (the engine lists same-rack only; the 10 m local canopy does include other racks' trees, but no fixture puts one within 10 m).
- Unity, Core/Save sweeps, selftest.sh and unrelated 2D UI suites (skipped per brief).
- Quartet docs amendment (separate task).
- A non-author review (Neon's job).

## Judgment calls for the reviewer

1. Overhead marks have `depthTest=false`, beyond the brief's literal "elevate". This guarantees readability when a taller neighbour stands between mark and camera; the trade-off is that marks draw over that neighbour's crown.
2. Ring radii are unchanged (true crown-edge footprint), so rings of adjacent trees overlap where crowns do.
3. maxLocalTopY uses stem distance ≤ 10 m (literal brief). A taller tree just outside 10 m whose crown reaches under the ring is not counted. The ring still draws over it (no depth test).
4. Selected-sapling brackets stay on the ground, treated as a regeneration item.
5. The Pending | Approved capture is stitched (engine 409), as described above.

---

## Repair 1 (review NEEDS CHANGES on `9972517a`, decision `253d2c10`)

One pre-authorised repair pass, limited to review Findings 1–3. Finding 4 (pre-existing `test-species-geometry.mjs:133`) is out of scope and was not touched.

- **Code commit:** `70fd3b9a` (on `9972517a`). **Handoff commit:** the commit that adds this section (HEAD of `feat/multi-2d-view25d-canopy-marks-20261202-v1`).
- **Files changed:** `geometry.js`, `test-mg-units.mjs`, `drive-mg.mjs`. Not changed: ground items, tree/sapling geometry, pick proxies, ring radii, colours, the 9-method contract, the embedded payload, `assets/`, `vendor/`, csproj/routes, `Docs/Project`, `origin/main`, `integration/2d-sim`.

### Per-finding fix

1. **MAJOR — arc spires (`geometry.js` competitor links).** The old line `lift = (need − base) / max(0.25, sin πt)` is gone. Each sample now gets a floor: the straight ring-to-ring height, or the crown it passes over plus 0.5 m, whichever is higher. The arc is the **upper concave hull** of those floors (new exported `upperConcaveHull`) plus a `LINK_ARC_RISE_M = 0.6` m `sin(πt)` arch. A concave hull never rises above its highest point, so **apexY ≤ max(y0, y1, tallest crown passed over + 0.5 m) + 0.6 m**. Clearance of ≥ 0.5 m over every crown passed over still holds by construction. The arc is still pure presentation geometry between the two overhead rings and still uses only `frame.competition.topFive`.
   - **Reading the bound when a taller crown lies between the ends.** Then the arc must go above max(y0, y1) to clear it. This is the brief's "clears every crown it passes by" rule; it only ever adds 0.6 m above that crown's +0.5 m clearance, never a spire.
2. **MAJOR — terrain / cross-rack bleed.**
   - `overhead()` clones (`cropHaloTop`, `cropRingSoftTop`, `cropRingSelectedTop`, `markerSolid/Dashed/DottedTop`, `bracketsTop`) now use `depthTest = true`, `depthWrite = false`.
   - The `lineMat` overhead flag is removed, so the spacing stem and the 3 link layers are depth-tested. The `mg-spacing-ring` material drops `depthTest: false`.
   - `placeBillboards` restores whole-symbol crown occlusion for overhead badges: `occlusionApplies = testOcclusion && !r.fixed`.
   - No terrain depth mask and no pitch attenuation were added; the simple restore was enough (see probes).
3. **NIT — dead-tree top.** `pick.topY` for `NaturalDead` is now `0.78 × H` (min 1.8 m) only when `standsAsSnag`. A fallen dead tree uses 0.5 m, like a stump, so selection brackets on it sit just above the ground.

### Test changes

- `test-mg-units.mjs`, 55 → 58 assertions. Added:
  - **Overlapping taller competitor:** 18 m Crop → 26 m competitor 2.8 m away (r 3.5 m) with a 20 m crown in between. Requires apexY ≤ max(y0, y1) + 3.0 m and ≥ 0.5 m clearance at every interior vertex. Result on the repair: apex 27.11 m (min clearance 0.578 m). On the old code: **FAIL, apex 53.18 m**.
  - **`upperConcaveHull`:** ≥ every sample, ≤ the highest sample, concave.
  - **Dead-tree brackets:** snag top 15.60 m; fallen top 0.50 m. On the old code: **FAIL, 15.60 m**.
  - The existing materials assertion was flipped from `depthTest === false` to `=== true` for all 12 overhead materials. On the old code: FAIL.
- **Mutant run:** the new test file against `git archive 9972517a` gives **5/58 FAIL**, exactly those 5 assertions.
- `drive-mg.mjs` MG06-02 used to assert "0 occluded". It now asserts:
  - the symbols are occlusion-tested;
  - at least 2 are placed;
  - fewer than half are hidden.

  It reports the hidden count. At the default view the result is 4/4 placed, 0 hidden, at both viewports.

### Commands and results (worktree byte-identical to `70fd3b9a`)

| Command | Result |
|---|---|
| `dotnet --version` | 8.0.133 |
| `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | Core dll sha256 `9a99f781…34b3` (unchanged) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` / `-c Release --no-incremental` | 0 W / 0 E each |
| `node build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS: 31 modules, acyclic |
| Payload suffix sha256 (`const ASSET_PAYLOAD_META`..EOF, now at byte 194840) | `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` (unchanged) |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | MG-UNITS PASS: 58 assertions |
| `CANOPY_OUT=<E> BASELINE_DLL=/tmp/ccf-canopy-baseline/…/sitkap1-ui.dll PERF_LABEL_BASELINE=baseline-3cdfea30 PERF_LABEL_CANDIDATE=candidate-repair1 TMPDIR=/tmp bash tests/view25d-management-graphics/run-mg-linux.sh <E>/repair1/mg-run` | **OVERALL: PASS (104 passed, 0 failed)**: U01 1, driver 47 @1920 + 46 @1280, Z 8, perf 2 |

`<E>` = `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202`.

Default-view readability with opaque crowns, from the gate run:
- **MGC-02:** 4/4 reticle corners white (4 over crowns); 10 m ring gold on 40/40 sampled dashes (31 over crowns).
- **MGC-03:** reticle luminance ≥ 255, ring 154, crowns 57.

**MG-13 structure is identical to the first implementation run.**
- Unselected: 33 calls / 606,434 tris / 42 geo.
- Selected: 43 / 607,386 / 47 (+1 call, +1 geo for the centre stem vs the 3cdfea30 baseline).
- Medians were 2246.7 vs 2268.2, 2274.5 vs 2293.8 and 2548.0 vs 2470.5 ms. These are SwiftShader timings under load average ≈ 2.4–5, so they are noise-level.

### Reviewer failure probes (re-run, old vs repaired, same stands / seeds / cameras)

**Setup.**
- `<E>/repair1/probe-repair1.mjs` (derived from `review/probe-review.mjs`) and `run-probe.sh`.
- Flat 60 × 48 m 3-rack stand, plus steep synthetic slope `slopeX=0.60,slopeZ=0.05,base=10`, plus the 1,440-tree 120 × 120 m forest-maker stand.
- The probe ran once on the repaired dll and once on a `9972517a` dll (`/tmp/ccf-canopy-old-9972517a`).

**Metric: "drawn through cover".** Each sample is a point on a mark where the pick ray first hits a different, non-Pending tree whose apex is nearer the camera. A sample counts when the drawn pixel at that point still has the mark's colour (warm gold/amber, or blue for Approved).

**Terrain caveat.** The pick test returns trees before ground, so on the slope the hillside cover shows up as "covered by a nearer crown". The terrain sub-count stayed 0 in both builds, and the terrain case is judged from the screenshots.

| View | Old `9972517a`: drawn through cover / overhead badges placed over cover | Repair 1 |
|---|---|---|
| Flat 3-rack, polar 40 / 62 / 76 (cross-rack azimuth) | 0 / 0 / 2 (2 cross-rack); badges 0 | 0 / 0 / 1 (1 cross-rack crop-ring sample, see note); badges 0, 2 badges now hidden whole at 76° |
| Steep, from uphill, polar 40 / 68 / 76 / 78 | 6 / 12 / 11 / 14; badges over cover 0 / 3 / 3 / 3 | 6 / **0 / 0 / 0**; badges over cover **0 / 0 / 0 / 0** (3 hidden whole) |
| Steep, from downhill, polar 78 | 0 | 0 |
| Dense 1,440, polar 40 / 72 | 4 / 4; badges hidden 0 / 0 | 4 / 2; badges hidden whole 3 / 8 |

**Notes on the table.**
- **The remaining non-zero samples are most likely points where the mark really is in front.** The steep 40° (6) and dense 40° (4) counts did not change when depth testing was restored, so the GPU depth test does not hide them. The probe's "apex nearer" test is approximate: it compares the front tree's apex, not the crown surface under the pixel. The one flat 76° sample is a crop-ring point; I did not inspect it individually.
- **Picking at low angle:** a real click at the 76° cross-rack sample over the `MA-A-0013` crop ring selects foreground **`MA-B-0016`** (`ok: true`).
- **Arc spikes, dense 1,440 stand.** All 12 Crop Trees were selected in turn (60 links).
  - Old: max apex **54.57 m**, max rise above max(y0, y1) **34.32 m**, 38 links over +3 m.
  - Repair: max apex **27.97 m**, max rise **7.20 m**, 14 links over +3 m. **All 14 pass over a crown taller than both ends** (envelope > max(y0, y1) + 2.4 m). Rise above the reconstructed local envelope is ≤ 0.95 m. The probe rebuilds the envelope from store fields at 23 samples, which differs by up to ≈ 0.35 m from the scene's own 24-sample needs. The in-scene bound is 0.6 m by construction, and the unit test checks it.
  - Min crown clearance 0.578 m.
- **Steep-slope arcs:** rises 0.57–0.60 m (old: up to 12.19 m).

**Visual read.**
- `repair1-steep-uphill-view-polar76.png`: the downhill stand's marks are fully hidden behind the hillside and front crowns. In the old build (`pre9972517a-…76.png`) the halo, 10 m ring, a ~10 m arc spire and Fell badges paint over the crowns.
- `repair1-crossrack-polar76.png`: back-rack marks show only above the front rack's skyline. One Crop ring near the right edge is cut by a taller front crown, which is truthful occlusion.
- `repair1-dense1440-closeup-colour.png` at 40°: all rings, Fell badges and Crop `C` read. No spires.

### Does default-view readability survive the depth-test restore?

**Yes, at the default 40° camera used by the gates and the four canopy captures.**
- MGC-02 and MGC-03 pass with opaque crowns at both viewports.
- MG06-02: 4/4 tree symbols are placed, 0 hidden.
- In `canopy-crop-selected-10m-ring-opaque-1920x1080.png` the halo, ring, brackets, dotted competitor rings, 10 m ring and `C` all read.

**Honest limitation.** Where a neighbour is taller than a mark's tree by more than the 0.5 m clearance and stands between it and the camera, the part of the mark behind that crown is now hidden.
- At 40° this is rare: a small segment of a dotted competitor ring or arc.
- At low orbit angles (≥ 62°) it is the intended behaviour, e.g. 8 dense-stand badges hidden whole at 72°.
- Reducing crown opacity still shows everything.
- The judgment-call-3 case changes: a taller tree just outside 10 m can now hide part of the 10 m ring instead of being drawn over.

### Repair 1 screenshots (opaque crowns; same filenames, regenerated in `<E>`)

| File | SHA-256 (Repair 1) | Was (b38ad1f9) |
|---|---|---|
| `canopy-crop-selected-10m-ring-opaque-1920x1080.png` | `e24691fa662281d6d57fd64fcc6faef9688d368f764bcb5c13d7355faead2f38` | `e686ffc6…1789` |
| `canopy-crop-selected-10m-ring-opaque-1280x720.png` | `f954e022d3a8faab5e9c32371c3df7d9f25c612daf09026daa2c24322068c2e4` | `a460e1a9…03b` |
| `canopy-competitors-pending-approved-opaque-1920x1080.png` | `7281901e891dfcb7589d556841b33aa1c571fd2407964626a7b8a54eab25543b` | `a9e30ade…154d` |
| `canopy-overview-greyscale-opaque-1920x1080.png` | `d5cb1cfe0b625343948432ac83e664663e87ec9227d0da8c8c7b88849e6f525c` | `7184d68f…78ad` |

**Manifests.**
- `<E>/SHA256SUMS.txt` (rewritten for the 4 captures).
- `<E>/repair1/SHA256SUMS.txt` (67 files: gate run, perf JSONs, probe scripts, probe PNGs and `probe-report-{repair1,pre9972517a,repair1-dense}.json`).
- The review's own evidence under `<E>/review/` is untouched.

### Exact production / harness diff (`9972517a..70fd3b9a`, excluding the unit-test file)

```diff
diff --git a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js b/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
index f704f5b4..dc7ad42a 100644
--- a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
+++ b/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
@@ -1174,8 +1174,33 @@ export const CROWN_INSPECT_OPACITY = 0.36;
 // apex whose stem is within 10 m of the focal tree. Presentation offsets only; no tree, sapling or simulation value changes.
 export const OVERHEAD_CLEARANCE_M = 0.5;
 export const SPACING_RING_CLEARANCE_M = 0.65;
-// Competitor connector arcs: polyline samples per link (the arc clears every living crown apex it passes over).
+// Competitor connector arcs: polyline samples per link (the arc clears every living crown apex it passes over), and the
+// small arch added on top of the local crown envelope so a link over level canopy still reads as an arc.
 const LINK_ARC_SAMPLES = 24;
+export const LINK_ARC_RISE_M = 0.6;
+
+// Upper concave hull of the points (xs[i], ys[i]) (xs ascending), evaluated back at every xs[i]. The result is >= ys[i] at
+// every sample, concave (arch-shaped) and never higher than max(ys): a bounded envelope for the competitor arcs.
+export function upperConcaveHull(xs, ys) {
+  const hull = [];
+  for (let i = 0; i < xs.length; i++) {
+    // Drop the last hull point while it lies on or below the chord from the one before it to the new point.
+    while (hull.length >= 2) {
+      const a = hull[hull.length - 2], b = hull[hull.length - 1];
+      const cross = (xs[b] - xs[a]) * (ys[i] - ys[a]) - (ys[b] - ys[a]) * (xs[i] - xs[a]);
+      if (cross >= 0) hull.pop();
+      else break;
+    }
+    hull.push(i);
+  }
+  const out = new Array(xs.length);
+  for (let k = 0; k + 1 < hull.length; k++) {
+    const a = hull[k], b = hull[k + 1];
+    for (let i = a; i <= b; i++) out[i] = b === a ? ys[a] : ys[a] + (ys[b] - ys[a]) * ((xs[i] - xs[a]) / (xs[b] - xs[a]));
+  }
+  if (hull.length === 1) out[0] = ys[0];
+  return out;
+}
 // MG-10: drawn size of a tree shelter tube (presentation; the engine supplies position and active/expired state only).
 const SHELTER_TUBE_RADIUS_M = 0.1;
 const SHELTER_TUBE_HEIGHT_M = 1.2;
@@ -1757,12 +1782,13 @@ export function createSharedPrimitives() {
     collar: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }),
   };
   for (const [name, m] of Object.entries(materials)) if (!m.name) m.name = name;
-  // Canopy-height variants of the tree-level marks: same look, but drawn without a depth test so an opaque crown (even a
-  // taller neighbour between the mark and the camera) never hides them. They float above the crowns and sit in the ordered
-  // transparent pass below the badges. Ground-level marks keep the depth-tested materials above.
+  // Canopy-height variants of the tree-level marks: same look, floated above the crowns in the ordered transparent pass
+  // below the badges. They stay depth-tested (no depth writes) so solid terrain and nearer crowns still hide them: a mark
+  // never draws through a hillside or onto a foreground tree in another rack. Their clearance above the crown apex keeps
+  // them readable over their own and neighbouring crowns at the default view.
   const overhead = (m, name) => {
     const c = m.clone();
-    c.depthTest = false;
+    c.depthTest = true;
     c.depthWrite = false;
     c.name = name;
     return c;
@@ -2579,8 +2605,9 @@ function placeBillboards(layer, view) {
     const r = records[i];
     let chosen = null;
     let hidden = false;
-    // Canopy-height symbols (overhead) float above the crowns and are never hidden by them; ground symbols still are.
-    const occlusionApplies = testOcclusion && !r.fixed && !r.overhead;
+    // Whole-symbol occlusion applies to canopy-height symbols too: one floats above its own crown, so only a taller crown
+    // between it and the camera (another tree, often in a nearer rack) can hide it, and then the whole symbol is hidden.
+    const occlusionApplies = testOcclusion && !r.fixed;
     if (onScreen[i] && occlusionApplies && pointOccluded(r.x, r.y, r.z, r.anchorKey, occluders, dir)) hidden = true;
     if (onScreen[i] && !hidden) {
       const fx = r.footprintM * view.pxPerM;
@@ -2943,7 +2970,7 @@ export function buildStandScene(frame, primitives) {
   const cropRingsSelected = [];
   const dottedRings = [];
   const brackets = [];
-  // Canopy-height (overhead) tree-level rings and brackets: horizontal, above the crown apex, never depth-tested or picked.
+  // Canopy-height (overhead) tree-level rings and brackets: horizontal, above the crown apex, depth-tested (no depth writes), never picked.
   const solidRingsTop = [];
   const dashedRingsTop = [];
   const dottedRingsTop = [];
@@ -3018,7 +3045,11 @@ export function buildStandScene(frame, primitives) {
         // top and crown radius so the pill can sit beside the crown instead of over its tip.
         label: typeof item.label === 'string' ? item.label : null,
         speciesLabel: typeof item.speciesLabel === 'string' ? item.speciesLabel : null,
-        topY: groundY + (item.status === 'Felled' ? 0.5 : item.status === 'NaturalDead' ? Math.max(1.8, heightM * 0.78) : heightM),
+        // Drawn top: a stump, a standing snag (existing 0.78 x H convention), a fallen dead tree (nothing stands; its log
+        // lies on the ground, so ground level like a stump) or the living crown apex.
+        topY: groundY + (item.status === 'Felled' ? 0.5
+          : item.status === 'NaturalDead' ? (item.standsAsSnag ? Math.max(1.8, heightM * 0.78) : 0.5)
+          : heightM),
         crownRadiusM: item.status === 'Felled' ? Math.max(0.3, dbhM) : crownRadiusM,
       });
 
@@ -3647,12 +3678,12 @@ export function buildStandScene(frame, primitives) {
         bases.push(targetPoint.y + (c.y - targetPoint.y) * t);
         needs.push(needAt(targetPoint.x + (c.x - targetPoint.x) * t, targetPoint.zM + (c.zM - targetPoint.zM) * t));
       }
-      // One smooth lift h * sin(pi t) sized for the interior samples, plus a per-sample floor as a guarantee near the ends.
-      let lift = 0.6;
-      for (let i = 1; i < n; i++) {
-        if (needs[i] > bases[i]) lift = Math.max(lift, (needs[i] - bases[i]) / Math.max(0.25, Math.sin(Math.PI * ts[i])));
-      }
-      const ys = ts.map((t, i) => (i === 0 ? targetPoint.y : i === n ? c.y : Math.max(bases[i] + lift * Math.sin(Math.PI * t), needs[i])));
+      // Bounded arch over the local crown envelope: the upper concave hull of the endpoints and every interior sample's
+      // height floor (the crown it passes over + clearance, or the straight ring-to-ring line), plus a small sin(pi t) rise.
+      // The hull never exceeds its highest point, so apexY <= max(y0, y1, highest local need) + LINK_ARC_RISE_M (no spires).
+      const floors = ts.map((t, i) => (i === 0 ? targetPoint.y : i === n ? c.y : Math.max(bases[i], needs[i])));
+      const hull = upperConcaveHull(ts, floors);
+      const ys = ts.map((t, i) => (i === 0 ? targetPoint.y : i === n ? c.y : hull[i] + LINK_ARC_RISE_M * Math.sin(Math.PI * t)));
       let minClearance = Infinity;
       for (let i = 1; i < n; i++) if (Number.isFinite(needs[i])) minClearance = Math.min(minClearance, ys[i] - needs[i] + OVERHEAD_CLEARANCE_M);
       for (let i = 0; i < n; i++) {
@@ -3813,7 +3844,8 @@ export function buildStandScene(frame, primitives) {
 
   // 4. Management graphics meshes (MG-01..MG-10). Ground layers are drawn in a fixed order above the floor (render order
   // 1..9, all depth-tested, no depth writes), then shelters. The canopy-height layers (tree-level rings, brackets, the 10 m
-  // ring, its stem and the competitor arcs) follow at render order 30..36 without a depth test, then the billboard symbols
+  // ring, its stem and the competitor arcs) follow at render order 30..36, also depth-tested without depth writes (so
+  // terrain and nearer crowns hide them), then the billboard symbols
   // (40). Every management object is excluded from raycasting, so a click through a mark still reaches the tree or ground
   // beneath (picking itself only ever tests the tree and ground meshes).
   const overheadObjects = [];
@@ -3858,11 +3890,10 @@ export function buildStandScene(frame, primitives) {
     meshCatalog.push({ name, count: pts.length / 6, material: material.name || null, role: 'management' });
     return lines;
   };
-  const lineMat = (hex, opacity, dashed, name, overheadLayer) => {
+  const lineMat = (hex, opacity, dashed, name) => {
     const m = dashed
       ? new LineDashedMaterial({ color: hex, transparent: true, opacity, depthWrite: false, dashSize: 0.45, gapSize: 0.3 })
       : new LineBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false });
-    if (overheadLayer) m.depthTest = false;
     m.name = name;
     return m;
   };
@@ -3884,13 +3915,13 @@ export function buildStandScene(frame, primitives) {
 
   // Canopy-height layers.
   if (spacingGeo) {
-    const spacingMat = new MeshBasicMaterial({ color: MG_COLOURS.cropGold, transparent: true, opacity: 0.62, depthWrite: false, depthTest: false, side: DoubleSide });
+    const spacingMat = new MeshBasicMaterial({ color: MG_COLOURS.cropGold, transparent: true, opacity: 0.62, depthWrite: false, side: DoubleSide });
     spacingMat.name = 'mg-spacing-ring';
     dynamicMaterials.push(spacingMat);
     const ring = new Mesh(spacingGeo, spacingMat);
     ring.renderOrder = 30;
     markOverhead(addMesh(ring, 'mg-spacing-ring', null));
-    markOverhead(addLines(spacingStemPts, lineMat(MG_COLOURS.cropGold, 0.8, false, 'mg-spacing-stem', true), 'mg-spacing-stem', 30, false));
+    markOverhead(addLines(spacingStemPts, lineMat(MG_COLOURS.cropGold, 0.8, false, 'mg-spacing-stem'), 'mg-spacing-stem', 30, false));
   }
   addOverhead(primitives.geometries.unitHalo, primitives.materials.cropHaloTop, cropHalos, 'crop-halo', 31);
   addOverhead(primitives.geometries.unitThinRing, primitives.materials.cropRingSoftTop, cropRingsSoft, 'mg-crop-ring-soft', 32);
@@ -3898,9 +3929,9 @@ export function buildStandScene(frame, primitives) {
   addOverhead(primitives.geometries.unitDottedRing, primitives.materials.markerDottedTop, dottedRingsTop, 'mg-overhead-marker-dotted', 33);
   addOverhead(primitives.geometries.unitRing, primitives.materials.markerSolidTop, solidRingsTop, 'mg-overhead-marker-solid', 34);
   addOverhead(primitives.geometries.unitDashedRing, primitives.materials.markerDashedTop, dashedRingsTop, 'mg-overhead-marker-dashed', 34);
-  markOverhead(addLines(linkPts.competitor, lineMat(MG_COLOURS.neutral, 0.9, false, 'mg-link-competitor', true), 'mg-link-competitor', 35, false));
-  markOverhead(addLines(linkPts.marked, lineMat(MG_COLOURS.pendingAmber, 0.95, true, 'mg-link-marked', true), 'mg-link-marked', 35, true));
-  markOverhead(addLines(linkPts.approved, lineMat(MG_COLOURS.approvedBlue, 0.95, false, 'mg-link-approved', true), 'mg-link-approved', 35, false));
+  markOverhead(addLines(linkPts.competitor, lineMat(MG_COLOURS.neutral, 0.9, false, 'mg-link-competitor'), 'mg-link-competitor', 35, false));
+  markOverhead(addLines(linkPts.marked, lineMat(MG_COLOURS.pendingAmber, 0.95, true, 'mg-link-marked'), 'mg-link-marked', 35, true));
+  markOverhead(addLines(linkPts.approved, lineMat(MG_COLOURS.approvedBlue, 0.95, false, 'mg-link-approved'), 'mg-link-approved', 35, false));
   addOverhead(primitives.geometries.unitBrackets, primitives.materials.bracketsTop, bracketsTop, 'mg-overhead-brackets', 36);
 
   const uprightTilted = (r, m) => {
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs
index 78f2149f..5e9902e4 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs
@@ -494,8 +494,11 @@ async function run(cdp, audit) {
     await shot(cdp, '05-approved-opaque');
     await greyShot(cdp, '06-approved-opaque-greyscale');
     const treeSymO = ovO.items.filter((i) => i.treeId && i.onScreen);
-    check(ovO.occlusionTested && !ovG.occlusionTested && treeSymO.length >= 3 && treeSymO.every((i) => i.overhead && !i.occluded) && treeSymO.filter((i) => i.visible).length >= 2, 'MG06-02',
-      `canopy-height symbols are never hidden by opaque crowns: ${treeSymO.filter((i) => i.visible).length}/${treeSymO.length} on-screen tree symbols placed, 0 occluded (ground symbols still occlusion-tested: ${ovO.occlusionTested}); see-through crowns: ${ovG.placed} placed`,
+    // Repair 1: canopy-height symbols are whole-symbol occlusion-tested again (only a taller crown between the symbol and the
+    // camera can hide one); at the default view most must still read over the opaque canopy.
+    const symVisO = treeSymO.filter((i) => i.visible).length, symOccO = treeSymO.filter((i) => i.occluded).length;
+    check(ovO.occlusionTested && !ovG.occlusionTested && treeSymO.length >= 3 && treeSymO.every((i) => i.overhead) && symVisO >= 2 && symOccO < treeSymO.length / 2, 'MG06-02',
+      `canopy-height symbols over opaque crowns at the default view: ${symVisO}/${treeSymO.length} on-screen tree symbols placed, ${symOccO} hidden whole by a taller crown in front (occlusion-tested: ${ovO.occlusionTested}); see-through crowns: ${ovG.placed} placed, occlusion off`,
       { opaque: { placed: ovO.placed, occluded: ovO.occluded, suppressed: ovO.suppressed, tree: treeSymO.map((i) => [i.tile, i.visible, i.occluded]) }, reduced: { placed: ovG.placed } });
     await toggleInspector(cdp);
     await clearSelection(cdp);
```

### NOT TESTED (Repair 1)

- Real GPU (SwiftShader only) and real-hardware frame times.
- The terrain sub-count in the probe cannot separate hillside from crown cover (the pick returns trees first). Terrain occlusion is shown by screenshot, not a numeric gate.
- The reviewer's exact `probe-terrain-bleed-polar76` camera (it is not in their script). The closest re-run is my steep uphill 76°/78° views.
- Orbit angles other than those listed. No sweep of azimuths.
- A gate for partial occlusion of marks at 40° by taller neighbours. Only visual review and the MGC-02/03/MG06-02 samples cover it.
- Unity, Core/Save sweeps, `selftest.sh`, unrelated 2D UI suites, Finding 4 (`test-species-geometry.mjs`).
- Quartet docs amendment (separate task).
- Non-author re-review of this repair. I authored it and have not reviewed it myself.
