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
