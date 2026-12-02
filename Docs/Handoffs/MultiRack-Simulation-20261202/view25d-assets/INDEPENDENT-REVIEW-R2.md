# INDEPENDENT RE-REVIEW (R2) — CCF Lane D, Angled 2.5D Stand View Asset v2 Repair

```text
INDEPENDENT REVIEW HANDOFF (Round 2 — Focused Re-Review)
Task: CCF Lane D — Angled 2.5D Stand View Asset v2 Repair (Sitka spruce + Sessile oak + European beech)
Reviewer: Independent Review Sub-Agent (Gemini 4 Neon, High; fresh delegated review session, separate from implementing worker and R1 reviewer)
Role: Reviewer (read-only on candidate source; no merge)
Review worktree: /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-R2-20261202
Review branch: review/multi-2d-threejs-25d-assets-v2-r2
Reviewed candidate branch: feat/multi-2d-threejs-25d-assets-v2 (local + origin verified identical)
Reviewed HEAD: a1f7f7961e8762fd5bf80fb1498359192d1c5f3a
Previous reviewed SHA (R1): 001315970378b599f8bbb2cc7a8b40be4f1ee509
Base: dc69ea8c4707c6908ac111f672fc58f88451ee06 (origin/feat/multi-2d-threejs-25d-slice-v1)
Canonical context commit on branch history: 62e39ec621e38a84030c08b35a171e297056c9ed (verified ancestor of base)
R1 reference: /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-20261202/Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/INDEPENDENT-REVIEW.md
Gate: G2 ACCEPTANCE + G3 MEASUREMENT INTEGRITY (R2 repair re-review; no merge performed)
Reviewer evidence directory: /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/reviewer-rerun-r2
Candidate evidence inspected: /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202
Baseline evidence compared: /home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201
```

## 1. Freshness, Start Gate, and Scope Fence

- **Freshness & independence**: Started as a fresh, independent review session delegated by orchestrator thread `98396d09-d163-4d70-8db7-c6cb6810411d`. Did not write the candidate code and did not perform the R1 review. Zero edits were made to candidate source, tests, implementer worktree, main worktree (`/home/jer/Development/CCF-HP`), `origin/main`, or `origin/integration/2d-sim`.
- **Start gate verification** (in `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-R2-20261202`):
  - `git rev-parse HEAD` → `a1f7f7961e8762fd5bf80fb1498359192d1c5f3a`
  - `git rev-parse --abbrev-ref HEAD` → `review/multi-2d-threejs-25d-assets-v2-r2`
  - `git rev-parse origin/feat/multi-2d-threejs-25d-assets-v2` → `a1f7f7961e8762fd5bf80fb1498359192d1c5f3a`
  - `git status --short` → clean prior to writing this review report (and verified clean after all tests).
- **Cumulative fence audit (`git diff --name-only dc69ea8c4707c6908ac111f672fc58f88451ee06..HEAD`)**: **PASS** — exact same 6 permitted paths as R1:
  1. `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md`
  2. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js`
  3. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js`
  4. `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs`
  5. `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh` (untouched in repair commit `a1f7f796`)
  6. `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs`
  - Zero protected paths, zero serialized Unity assets, zero Core/Save/API/store changes, zero vendor changes.
- **Repair diff audit (`git diff 001315970378b599f8bbb2cc7a8b40be4f1ee509..a1f7f7961e8762fd5bf80fb1498359192d1c5f3a`)**: **PASS** — 5 files changed (`+610 / -270`), strictly scoped to F-01, F-02, F-03, F-04, and optional F-05 (`shadowMap.autoUpdate = false`).

## 2. Contract, Authority, and Regression-Assertion Audit

- **9-method `MapRenderer` contract**: **PASS** — `adapter.js:768-779` exports all 9 contract methods (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`) with `getDiagnostics` additive outside `map/contract.js` (untouched).
- **Authority & isolation**: **PASS** — Zero `store.js` or `api.js` imports in `view25d/adapter.js` or `view25d/geometry.js`; zero forestry/ecology/economy math; zero `Math.random()`.
- **Authoritative orientation & dimensions**: **PASS** — Right-handed `zM -> -Z` (`sceneZFromWorldZ` / `worldZFromSceneZ`), `fallenLogYawRad = (90 - B) * PI / 180` with narrow tip along `+X`, and exact unit envelopes (`normalizeEnvelope`, max placed-instance error `2.05e-7 m`) are preserved.
- **Pre-existing assertions (`git diff dc69ea8c..HEAD -- drive-view25d-slice.mjs`)**: **PASS** — Only 6 lines were removed relative to base `dc69ea8c`: 1 header comment line, 3 `if (saveShots) {` gates moved to `if (saveLegacyShots) {`, and 2 final exit lines replaced by stdout-flush-before-exit. Zero pre-existing checks (`A01–A16`, `A03b`, `B01–B03`, `C01`, `D01`, `Z01`) were deleted, skipped, or loosened.
  - **C01**: Wait time and WebGL2-unavailable fallback logic are completely untouched.
  - **E06 / E07**: Assertion conditions are unchanged; only Phase E inputs changed (`12` year advances instead of `6`, up to `5` felled competitors instead of `3`, and edge-adjacent log/crop selection).
- **Shadow map caching (`adapter.js:264, 456`)**: **PASS** — `renderer.shadowMap.autoUpdate = false` with `renderer.shadowMap.needsUpdate = true` inside `rebuildSceneIfNeeded`, which is the sole place `currentBuild` or `sun` is constructed/refitted.

## 3. Commands Executed and Reproduced Results

All build/test commands were executed from `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-R2-20261202/Tools/MultiRackSitkaP1Lab` (`.NET SDK 8.0.134`, Linux Node `v26.14.0`, Windows Node + Edge CDP). Because git-ignored `.p0ref/` is absent in the clean review worktree, the pinned seed DLL was passed via `-p:P0CorePath=...` so no files were created inside the worktree.

| Command | Result | Observed Output / Counts |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -p:P0CorePath=/home/jer/Development/CCF-Multi-2D-Phase2A2-Evidence-20261127/p0ref-seed/SitkaLab.Core.dll` | **PASS** | `0 Warning(s), 0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | **PASS** | `31 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `bash tests/view25d-slice/run-view25d-slice-edge.sh /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/reviewer-rerun-r2` | **PASS** | **OVERALL: PASS (70 passed, 0 failed)** — `U01` (31 assertions), `U02` (8 finite + 5 non-finite + sloped), `1920×1080` (32 PASS), `1280×720` (32 PASS), `Z01/Z02` flat & slope (4 PASS) |
| Throwaway Node normal audit (`/tmp/verify-f01-r2.mjs`, removed after run) | **PASS** | Beech flat tris: **216 / 2,336** (v0, 9.25%), **216 / 2,416** (v1, 8.94%), **216 / 2,756** (v2, 7.84%); Sitka: 262/298/262 (100%); Oak: 1,472/1,720/1,472 (100%) |

- **C01 flake check**: `C01` **PASSED** at both `1920×1080` and `1280×720` under normal load (`"2.5D Stand view unavailable (WebGL2 unavailable) — staying in 2D Map."`, zero lost selection). Not blocking.
- **Reproduced SwiftShader performance & determinism (`reviewer-rerun-r2/`)**:
  - `D01` (0.64 ha, 1,344 trees, 538 visible): `calls=11`, `tris=255,760`, `pickMedian=0.3 ms (max 1 ms)`, SwiftShader synced-frame median **156.4 ms** (1920×1080; R1 was 242 ms) and **132.4 ms** (1280×720; R1 was 172.2 ms).
  - `E05` (mixed stand): `calls=19`, `tris=145,146`, `pickMedian=0.4 ms / max 3.4 ms` (1920) and `0.1 ms / max 1.7 ms` (1280), SwiftShader synced-frame median **135.5 ms** (1920) and **87.1 ms** (1280).
  - `E06`: `10/10` same-content year pairs identical across Years 1–12 (`geometries: 24 -> 25` when first log appears at Year 5, `textures: 2` constant).
  - `A16`: `memory.geometries = [20, 20, 20]` at both viewports.
  - Re-captured PNGs in `reviewer-rerun-r2/` matched candidate byte sizes identically for 3 of 4 shots (`432,546`, `752,443`, `902,968` bytes) and within 12 bytes for the deadwood shot (`948,717` vs `948,729` bytes, identical camera/target/visibility/`ndcY=0.731`).
- **Not tested (out of lane scope)**: `selftest.sh`, Unity, Core/Save suites, `ui-smoke-multiarea.sh`, hardware-GPU FPS profile (`NOT TESTED`).

## 4. Per-Finding Resolution (R1 F-01 through F-04 + Optional F-05)

### F-01 (Smooth shading on European beech) — **FIXED**
- **Code verification**: `geometry.js:312-319` allocates `vertexSmoothFlags = new Uint8Array(n / 3)` (one flag per vertex, `n` floats) and fills vertex ranges; `geometry.js:355-356` reads `vertexFlags[t]` where `t` is the triangle's first vertex index (`t += 3`).
- **Independent throwaway script verification** (`/tmp/verify-f01-r2.mjs` importing `buildSitkaCrownGeometry`, `buildOakCrownGeometry`, `buildBeechCrownGeometry`):
  - `sitka`: v0 `262/262`, v1 `298/298`, v2 `262/262` (100% faceted, intended).
  - `oak`: v0 `1,472/1,472`, v1 `1,720/1,720`, v2 `1,472/1,472` (100% faceted, intended).
  - `beech`: v0 `216/2,336` (9.25%), v1 `216/2,416` (8.94%), v2 `216/2,756` (7.84%), verified both by identical-vertex-normals and face-normal equality.
  - **Residual flat triangles confirmed as branch cylinders**: In all three beech variants, the 216 flat triangles occupy the exact contiguous range `0..215` (matching `6 × (4×5 + 4×4) = 216` triangles emitted for the 12 branch cylinders before the foliage blobs) with average linear RGB `[0.226, 0.223, 0.194]` (silvery-grey branch bark), while all remaining `2,120 / 2,200 / 2,540` triangles (`216..end`) are 100% smooth-shaded green foliage (`[0.264, 0.478, 0.058]`).
- **Regression test**: `test-species-geometry.mjs:74-97` adds 3 assertions requiring each beech variant to have `flat > 0 && flat / total < 0.15` (all 3 PASS).

### F-02 (Broadleaf vertical proportions) — **FIXED**
- **Code & envelope verification**: `geometry.js:488` introduces `BROADLEAF_DESIGN_ASPECT = 2.4` so oak and beech crowns are authored in realistic closed-stand vertical proportions and mapped back to exact `radius = 1.0000`, `y ∈ [-1.0000, 1.0000]` by `normalizeEnvelope`. All original envelope assertions in `test-species-geometry.mjs` remain unchanged and pass with max placed-instance error `2.05e-7 m`.
- **Visual verification**: Confirmed in `oak-and-beech-closeup-1920x1080.png` and `mixed-sitka-oak-beech-overview-1920x1080.png` (see Section 5). Oak now reads as broad, broken, irregular faceted olive clusters over visible kinked forked limbs; beech reads as a cohesive smooth-shaded layered dome.

### F-03 (Visual evidence & `frameWorldPoint` target-Y clamping) — **FIXED**
- **Code verification**: `adapter.js:73-74, 154, 493, 721-735` adds one-shot `honourFramedTargetY` and `skipChangeDraw` flags inside a `try/finally` around `controls.update()` in `frameWorldPoint`. Normal user orbit/pan/zoom clamping is unchanged; `opts.render === false` suppresses intermediate draws during raycast candidate scoring.
- **Evidence verification**: `stumps-deadwood-and-crop-ring-1920x1080.png` now keeps `target = [5.5, 6.38, -36.23]`, framing the canopy-top Crop Tree halo cleanly inside the viewport at `ndcY = 0.731` (was `1.192` clipped in R1) at `polarDeg = 40°` alongside fallen log `DW0023`, snag `MA-A-0048`, 5 cut stumps, and ground halo/ring/collar. `sitka-spruce-closeup-1920x1080.png` is genuinely Sitka-centred.

### F-04 (Handoff metadata & accuracy) — **FIXED**
- Verified in `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md`:
  - Worker child thread ID (`thread:delegated-task:...att-ccf-25d-assets-v2-01`) accurately distinguished from orchestrator thread `98396d09-d163-4d70-8db7-c6cb6810411d`.
  - Implementation base (`dc69ea8c...`) and context commit (`62e39ec6...`, verified ancestor of base) accurately separated.
  - Fallen-log stub count corrected to `1–4` (matches `geometry.js:1750`).
  - Visible (`125` standing across `2` racks with tree records) vs total (`187` living across `3` racks) clearly stated.
  - Beech smooth shading matches verified counts, all 12 listed evidence file byte sizes match disk to the exact byte, and the `REVIEW RESPONSE` section accurately addresses F-01..F-08.

### Optional F-05 (`shadowMap.autoUpdate = false`) — **APPLIED & VERIFIED**
- Cleanly implemented in `adapter.js:264, 456`; shadows remain visually intact across all 4 refreshed screenshots and SwiftShader synced-frame times improved measurably.

## 5. Image-by-Image Visual Judgement

Inspected all four refreshed 1920×1080 PNGs in `/home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/` at full resolution (plus temporary local crops of the deadwood shot to inspect log stubs and stump growth rings) and compared directly against all three slice-v1 baseline PNGs (`25d-two-rack-overview-r4.png`, `25d-selected-crop-and-pending-r4.png`, `25d-after-fell-and-advance-r4.png`) in `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/`.

1. **`mixed-sitka-oak-beech-overview-1920x1080.png` — PASS (MEETS)**
   - **Readability**: All three species are immediately readable at overview scale: dark blue-green tiered Sitka spires, warm olive open/broken lobed oak crowns with visible limbs, and bright luminous-green smooth-shaded layered beech domes on silvery-grey trunks.
   - **Uplift vs baseline**: Dramatic, unmistakable visual upgrade over slice v1's dark flat-slab uniform cone grid.

2. **`sitka-spruce-closeup-1920x1080.png` — PASS (MEETS)**
   - **Sitka-centred?**: **Yes.** Framed from the west edge (`MA-A-0005`, azimuth 292°, polar 42°, zoom 6), a tight cluster of ~8–10 Sitka spruce fills the foreground and center (`30/31` central raycast hits Sitka, `0` beech in frame), with a single oak behind for contrast. Completely resolves R1's misframing.
   - **Quality**: Multi-tiered irregular whorl skirts, color depth, thin leaders, reddish-brown scaly tapered trunks with root flare, and soft shadows on the textured floor.

3. **`oak-and-beech-closeup-1920x1080.png` — PASS (MEETS)**
   - **Oak vs beech distinguishability & silhouette repair**: **Yes — substantial upgrade over R1.**
     - **Sessile oak** is no longer skinny vertical olive pods on thin V-sticks: sturdy brown trunks fork into visibly kinked spreading primary/secondary limbs carrying broad, separated, irregular, faceted olive-green lobed foliage clusters across an open flattish crown.
     - **European beech** is no longer a faceted egg on a ring of 7 balls: smooth shading works cleanly across the entire foliage canopy (zero polygonal facets on the dome/caps), and the stacked overlapping cushion shelves read as a single cohesive, rounded, layered luminous-green dome on smooth silvery-grey trunks.
   - **Honest aesthetic note (non-blocking)**: Because the authoritative 40-year closed-stand envelope is tall relative to crown radius (`~2.5–3.5×` diameter), beech naturally reads as a tall layered dome and a few rim cushions still have a slightly soft/pillowy cloud-like look; this is transparently disclosed in `KNOWN LIMITATIONS` as the faithful envelope trade-off and does not impair species distinction.

4. **`stumps-deadwood-and-crop-ring-1920x1080.png` — PASS (MEETS)**
   - **Required elements present?**: **Yes — all five are clearly visible in a single 40°-polar frame:**
     - **Fallen log (`DW0023`)**: Lies flat on the forest floor across the lower-left foreground with a grounded shadow, pale end grain, and 3 visible broken branch stubs.
     - **Judgement on ~10 px log width**: **Adequate evidence (NOT blocking).** Fitting both the ground ring and the `21.25 m` canopy-top halo in one 1920×1080 viewport constrains scale to ~20 px/m, so a physically realistic `25–42 cm` diameter log must render at ~6–10 px wide; thickening it artificially would violate authoritative proportions. At 1:1 full size the log, its ground shadow, and protruding stubs are already discernible, and in a close crop all three stubs and pale end grain are crisp.
     - **Standing bare-branch snag (`MA-A-0048`, plus an adjacent snag)**: Clearly visible behind the crop tree's upper crown with jagged broken tops, weathered pale-grey bark, and bare dead branches.
     - **Cut stumps (5)**: All 5 felled competitors (`MA-A-0037/38/39/41/50`) are clearly visible with dark furrowed bark rings and pale heartwood tops showing concentric growth rings.
     - **Crop Tree halos**: Ground soft gold halo + slim muted-gold ring + trunk collar at the base, AND canopy-top soft gold halo completely unclipped inside the frame (`ndcY = 0.731`).

5. **Overall uplift vs first slice (`20261201`)**: **YES — substantial visual uplift** across lighting, soft shadows, textured forest floor, three clearly distinct headline species silhouettes/materials, deadwood (snags, stumps, logs with stubs), and tasteful Crop Tree halos.

## 6. Residual Risks and Non-Blocking Observations

1. **Hardware-GPU 30+ FPS target (`NOT TESTED`)**: Verified only on software SwiftShader WebGL (headless WSL2 Edge CDP). Mixed-stand triangles rose from `105,430` (R1) to `145,146` (R2), while shadow-map caching lowered SwiftShader frame times significantly (`D01`: `156.4 ms` at 1920×1080, `132.4 ms` at 1280×720; `E05`: `135.5 ms` / `87.1 ms`). Real-GPU FPS should be confirmed at G4 / human playtest, especially for broadleaf-heavy stands (where each beech crown is `2,336–2,756` tris).
2. **Unaddressed R1 non-blocking items (explicitly deferred by implementer)**:
   - **F-06**: `fitSunToBounds` fixed 200 m sun distance (`cam.near = 200 - reach - lift`) assumes `reach + lift < 200 m`. Safe for current 0.16–0.64 ha stands; revisit before very large custom woodlands.
   - **F-07**: Sitka spruce whorl droop remains subtle at close range.
   - **F-08**: Preserved `A10` log text still says "double gold ring" (intentionally untouched to preserve pre-existing assertions).
3. **Minor driver stdout flush observation (`NIT`)**: In `reviewer-rerun-r2`, `DRIVER [1920x1080]: PASS (0 failed)` printed cleanly, while `DRIVER [1280x720]` did not appear in the piped `sed | tee` output despite exit code `0`, all 32 `1280x720` `PASS` lines printing, and `OVERALL: PASS (70 passed, 0 failed)`. Logging quirk only; zero effect on check execution or exit codes.
4. **C01 under concurrent heavy load**: Passed cleanly at both viewports in our normal-load rerun; pre-existing timing sensitivity under heavy concurrent disk/git load remains outside this repair's diff.
5. **Out-of-lane test suites (`NOT TESTED`)**: `build/2d-gate/selftest.sh`, Unity, Core/Save suites, and `ui-smoke-multiarea.sh` were intentionally not run per review brief.

## 7. Integration Decision

All three R1 blocking findings (F-01, F-02, F-03) and F-04 handoff inaccuracies are verified fixed, the fence and pre-existing regression assertions are intact, independent reproduction passed `70/70` (`dotnet build` 0 warnings/errors, `module-graph.mjs` PASS, `U01` 31 assertions PASS, `C01` PASS at both viewports), and all four refreshed screenshots deliver adequate, honest evidence of a substantial visual uplift. Ready for integration review.

INTEGRATION DECISION: APPROVE
