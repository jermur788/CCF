# INDEPENDENT REVIEW — CCF Lane D, Angled 2.5D Stand View Asset v2

```text
INDEPENDENT REVIEW HANDOFF
Task: CCF Lane D — Angled 2.5D Stand View Asset v2 (Sitka spruce + Sessile oak + European beech)
Reviewer: Independent Review Sub-Agent (Gemini 4 Neon, High; fresh delegated review session, separate from implementing thread)
Role: Reviewer (read-only on candidate source)
Review worktree: /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-20261202
Review branch: review/multi-2d-threejs-25d-assets-v2
Reviewed candidate branch: feat/multi-2d-threejs-25d-assets-v2 (local + origin verified identical)
Reviewed HEAD: 001315970378b599f8bbb2cc7a8b40be4f1ee509
Base: dc69ea8c4707c6908ac111f672fc58f88451ee06 (origin/feat/multi-2d-threejs-25d-slice-v1)
Canonical context commit on branch history: 62e39ec621e38a84030c08b35a171e297056c9ed
Gate: G2 ACCEPTANCE + G3 MEASUREMENT INTEGRITY (asset pass v2; no merge performed)
Reviewer evidence directory: /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/reviewer-rerun
Candidate evidence inspected: /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202
Baseline evidence compared: /home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201
```

## 1. Freshness, Scope and Start Gate Verification

- **Freshness & independence**: Started as a fresh, read-only review session delegated by orchestrator thread `98396d09-d163-4d70-8db7-c6cb6810411d`, completely separate from the implementing worker. Zero candidate source, test, Unity, Core, or main-worktree files were modified.
- **Git start gate**: Verified in `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-20261202`:
  - `git branch --show-current` → `review/multi-2d-threejs-25d-assets-v2`
  - `git rev-parse HEAD` → `001315970378b599f8bbb2cc7a8b40be4f1ee509`
  - `git rev-parse origin/feat/multi-2d-threejs-25d-assets-v2` → `001315970378b599f8bbb2cc7a8b40be4f1ee509`
  - `git rev-parse origin/feat/multi-2d-threejs-25d-slice-v1` → `dc69ea8c4707c6908ac111f672fc58f88451ee06`
  - `git status --short` → clean prior to review report creation.
- **Fence & protected files (`git diff --name-only dc69ea8c4707c6908ac111f672fc58f88451ee06..HEAD`)**: **PASS** — exactly the 6 permitted paths changed:
  1. `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md`
  2. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js`
  3. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js`
  4. `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs`
  5. `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh`
  6. `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs`
  - Zero edits under `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`, `src/Ui/multi/tutorial/**`, `src/Ui/multi/panels/**`, `src/Ui/multi/map/renderer-svg.js`, `view25d/vendor/**`, or `Docs/Handoffs/MultiRack-Simulation-20261201/**`.

## 2. Contract, Authority and Assertion-Integrity Audit

- **9-method `MapRenderer` contract**: **PASS** — `adapter.js:749-760` exports all 9 contract methods (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`) with `getDiagnostics` additive outside `map/contract.js` (untouched).
- **Authority & isolation**: **PASS** — Zero `store.js` or `api.js` imports in `view25d/adapter.js` or `view25d/geometry.js`; zero forestry/ecology/economy math; zero `Math.random()`. Variation is strictly deterministic display-only FNV-1a hashing (`visualHash`) and seeded canvas PRNG for the forest-floor texture.
- **Authoritative dimensions & orientation**: **PASS** — `normalizeEnvelope` enforces exact `radius <= 1`, conifer `y ∈ [0, 1]`, broadleaf `y ∈ [-1, 1]` (verified by `test-species-geometry.mjs`, max error `2.05e-7 m`). Right-handed `zM -> -Z` and `fallenLogYawRad = 90° - B` with narrow tip at `+X` are preserved (`U02` + `A03b` PASS).
- **Pre-existing test assertions (`drive-view25d-slice.mjs`)**: **PASS** — Full diff inspection (`git diff dc69ea8c..HEAD`) confirms only 4 lines were removed: 1 header comment line and 3 `if (saveShots) {` screenshot gates moved to `if (saveLegacyShots) {`. Every pre-existing check (`A01–A16`, `A03b`, `B01–B03`, `C01`, `D01`, `Z01`) asserts the exact same condition as at `dc69ea8c`.

## 3. Commands Executed and Reproduced Results

All checks were run from `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-Review-20261202/Tools/MultiRackSitkaP1Lab` (with `.NET SDK 8.0.134`, Linux Node `v26.14.0`, and Windows Node + Edge CDP). Because git-ignored `.p0ref/` was absent in the clean review worktree, the pinned seed DLL (SHA-256 `9a99f781...`, verified by `VerifyP0CoreReference`) was passed via MSBuild property `-p:P0CorePath=...` so no files were written inside the worktree.

| Command | Result | Details |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -p:P0CorePath=/home/jer/Development/CCF-Multi-2D-Phase2A2-Evidence-20261127/p0ref-seed/SitkaLab.Core.dll` | **PASS** | `0 Warning(s), 0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | **PASS** | `31 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `bash tests/view25d-slice/run-view25d-slice-edge.sh /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/reviewer-rerun` | **PASS** | **70 passed, 0 failed** (`U01` 28 assertions, `U02` log orientation, 1920×1080 32 PASS, 1280×720 32 PASS, flat/slope server `Z01`/`Z02` 4 PASS) |
| Direct Node normal audit on `createSharedPrimitives().crownGeometries` (`sitka`, `oak`, `beech` v0) | **DEFECT FOUND** | `sitka v0 flatTris: 262 / 262`; `oak v0 flatTris: 948 / 948`; **`beech v0 flatTris: 648 / 1356`** (see Finding F-01) |

- **Reviewer rerun evidence**: `/home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/reviewer-rerun/`
  - `view25d-slice-edge.log` (16,830 bytes)
  - `telemetry-1920x1080.json` (13,398 bytes): D01 `calls=11`, `tris=255,760`, `pickMedian=0.3 ms (max 1 ms)`, SwiftShader synced median `242 ms`; E05 `calls=19`, `tris=105,430`, `pickMax=0.5 ms`
  - `telemetry-1280x720.json` (12,304 bytes): D01 `calls=11`, `tris=255,760`, `pickMedian=0.3 ms (max 0.9 ms)`, SwiftShader synced median `172.2 ms`; E05 `pickMax=0.5 ms`
  - Re-captured PNGs: `mixed-sitka-oak-beech-overview-1920x1080.png` (474,787 bytes), `sitka-spruce-closeup-1920x1080.png` (939,818 bytes), `oak-and-beech-closeup-1920x1080.png` (785,110 bytes), `stumps-deadwood-and-crop-ring-1920x1080.png` (714,553 bytes).
- **Not run (out of lane scope)**: `selftest.sh`, Unity, Core/Save suites, `ui-smoke-multiarea.sh`, hardware-GPU FPS profile (`NOT TESTED`).

## 4. Visual Judgement (Full-Resolution Image Inspection)

Inspected all 4 candidate PNGs in `/home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/` at full resolution against all 3 baseline slice-v1 PNGs (`25d-two-rack-overview-r4.png`, `25d-selected-crop-and-pending-r4.png`, `25d-after-fell-and-advance-r4.png`) in `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/`.

| Owner Requirement | Verdict | Observed Evidence |
|---|---|---|
| **Scene, lighting & forest floor** (substantial upgrade vs dark low-poly baseline) | **MEETS** | Huge improvement over slice v1's flat dark slab. Textured grass/moss/litter/twig floor, macro tone variation, warm sun + soft 2048² PCF directional shadows, and soft contact shadows ground the stand convincingly. |
| **Crop Tree marker** (soft semi-transparent gold halo, not garish neon) | **MEETS (ground); PARTIAL (evidence)** | Ground halo, slim muted-gold ring, and trunk collar in `stumps-deadwood-and-crop-ring-1920x1080.png` are tasteful and far better than v1's neon rings. However, the canopy-top halo is clipped above the frame (`ndcY = 1.192`) due to `frameWorldPoint` target-Y clamping (F-03). |
| **Cut stumps** (pale heartwood top + bark ring) | **MEETS** | All 3 cut stumps in `stumps-deadwood-and-crop-ring-1920x1080.png` read crisply with concentric-ringed pale heartwood tops, darker bark rings, and contact shadows. |
| **Standing snags & fallen logs** (bare-branch snag; weathered log with stubs) | **PARTIAL / MISSING EVIDENCE** | One bare-branch snag (`MA-A-0008`) is partially visible behind the crop tree in `stumps-deadwood-and-crop-ring-1920x1080.png`. **Zero screenshots show a fallen log** (disclosed by implementer; F-03). |
| **Sitka spruce** (multi-tiered, irregular, drooping conifer with bark & variation, not a stamped cone) | **MEETS (silhouette); MISFRAMED CLOSE-UP** | Clear upgrade over v1's smooth single cone: stacked whorl tiers, blue-green/spruce-green colour modulation, and reddish-brown bark read clearly as a tiered conifer, though droop is subtle (F-07). However, `sitka-spruce-closeup-1920x1080.png` is centered on two bright-green beeches instead of Sitka (F-03). |
| **Sessile oak** (unmistakably oak at 35–45°: broad irregular lobed multi-cluster crown, forked limbs, gnarled bark) | **DOES NOT MEET** | In `oak-and-beech-closeup-1920x1080.png` and `sitka-spruce-closeup-1920x1080.png`, vertical non-uniform scaling (`sy / r ≈ 2.5–3.5×`) stretches every unit cluster into a tall narrow vertical olive pod/egg on thin vertical V-sticks. Does **not** read as a broad, spreading, flat-topped oak (F-02). |
| **European beech** (smooth silvery-grey trunk, ascending fine branches, dense rounded layered luminous-green dome, distinct from oak & spruce) | **DOES NOT MEET** | The smooth silvery-grey trunk and luminous-green hue read well, but the crown reads as a **faceted tall green egg / upside-down lightbulb sitting on a ring of 7 round balls ("bubble skirt")** — caused by both the `smoothFlags` bug flat-shading the entire central dome (F-01) and ~2.5–3.5× vertical stretching (F-02). |
| **Overview distinguishability** | **PARTIAL** | In `mixed-sitka-oak-beech-overview-1920x1080.png`, three distinct classes are immediately visible by colour and spire-vs-olive-bunch-vs-bright-egg silhouette, so species separation works as data/tokens, **but** the broadleaf silhouettes do not yet read convincingly as oak and beech. |

**Visual quality severity judgement**: The lighting, soft shadows, textured forest floor, cut stumps, ground Crop Tree halo, and tiered Sitka spruce deliver a genuine, substantial upgrade over slice v1. **However, the candidate does NOT yet meet the "unmistakably oak / distinct beech" bar** because of a concrete shading bug on beech (F-01), severe vertical-stretch distortion turning oak into skinny vertical pods on sticks and beech into a faceted egg on a bubble-skirt (F-02), and missing visual proof for fallen logs + misframed close-ups (F-03).

## 5. Numbered Findings

### F-01 [BLOCKING] — `normalizeEnvelope` `smoothFlags` indexing bug destroys smooth shading on European beech's central dome and skirt
- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:312-318` vs `geometry.js:354-367`
- **Evidence**:
  - `mergeParts` allocates `smoothFlags = new Uint8Array(n / 3)` (one entry per **vertex**) and fills it by vertex index `o / 3 .. (o + p.position.length) / 3`.
  - `normalizeEnvelope` loops over triangles with vertex step `for (let t = 0; t < pos.count; t += 3)` and tests `if (flags && flags[t / 3])` — indexing a vertex-indexed array by **triangle index** `t / 3`.
  - In `buildBeechCrownGeometry`, 12 branch cylinders emit 648 non-smooth vertices (`flags[0..647] = 0`) before the smooth foliage blobs (`flags[648..4067] = 1`). As a result, triangles `0..647` all evaluate `flags[t / 3] === 0`, recomputing **flat face normals** over the entire central dome (180 tris) and 252 triangles of the lower skirt cushions.
  - Independently verified in Node: `beech v0 flatTris: 648 / 1356`.
  - Directly visible in `oak-and-beech-closeup-1920x1080.png` and `sitka-spruce-closeup-1920x1080.png`: every beech's central top dome shows hard polygonal triangles directly above smooth-shaded lower cushions, contradicting both `geometry.js:553` and `IMPLEMENTATION-HANDOFF.md:28`.
- **Minimal correction**: Change `flags[t / 3]` to `flags[t]` at `geometry.js:355` (and add an assertion in `test-species-geometry.mjs` verifying beech foliage triangles preserve smooth vertex normals).

### F-02 [BLOCKING] — Broadleaf non-uniform vertical scaling distorts Sessile oak and European beech silhouettes
- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:487-599, 1598-1603`
- **Evidence**:
  - `buildStandScene` scales unit `[-1, 1]` broadleaf crowns by `scale.set(crownRadiusM, crownHeightM * 0.5, crownRadiusM)`. In the real 40-year mixed stand (`650 stems/ha`), standing broadleaves have `heightM ≈ 18–22 m`, `crownBaseM ≈ 34–38%`, `crownHeightM ≈ 12–14 m` (`sy ≈ 6–7 m`), and `crownRadiusM ≈ 2.0–2.5 m` — a **~2.5× to 3.5× vertical stretch** relative to horizontal radius.
  - Because `buildOakCrownGeometry` places small separated blobs (`r = 0.30..0.43`, `yScale = 0.78`) and `buildBeechCrownGeometry` places a `yScale = 0.90` central sphere above a ring of 7 `r = 0.42` balls at `y = -0.36`, the 3× vertical stretch turns:
    - **Sessile oak** into a narrow vertical cluster of stretched olive-green pods/artichokes atop steeply vertical V-sticks (`oak-and-beech-closeup-1920x1080.png` center/lower-center, `sitka-spruce-closeup-1920x1080.png` lower-right);
    - **European beech** into a tall narrow green egg / lightbulb sitting atop a ring of 7 puffy round spheres (`oak-and-beech-closeup-1920x1080.png` center-left, `sitka-spruce-closeup-1920x1080.png` center).
- **Minimal correction**: Keep exact authoritative `[crownBaseM, heightM]` and `crownRadiusM` envelope compliance (zero Core/dimension change), but author broadleaf foliage clusters in unit space with flatter vertical proportions (`yScale ~ 0.28–0.40`) compensated for closed-stand crown aspect ratios:
  - **Oak**: let sturdy gnarled forked limbs occupy the lower crown envelope (`y = -1.0..-0.15`), supporting broader, overlapping, flat-topped irregular lobed foliage pads across the upper/mid crown so stretched clusters read as horizontal spreading oak boughs rather than vertical pods.
  - **Beech**: blend the central dome and layered cushion shelves with flatter vertical proportions and seamless overlap (plus F-01 smooth normals) so the canopy reads as a single cohesive, rounded, layered dome rather than a detached egg on a ball-ring.

### F-03 [BLOCKING] — Missing rendered evidence for fallen logs, clipped Crop Tree canopy halo, and misframed Sitka close-up
- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:702-717`; `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs:450-498, 586-605`; candidate PNGs
- **Evidence**:
  - **Fallen logs**: Zero of the 4 PNGs show a fallen log with stubs (confirmed in `IMPLEMENTATION-HANDOFF.md:204-206`), leaving one of the three required deadwood asset classes visually unverified.
  - **Clipped canopy-top Crop Tree halo**: `adapter.js:708-714` (`frameWorldPoint`) sets `controls.target.set(xM, yM, sceneZ)` and then calls `controls.update()`, which fires `onControlsChange` → `clampControlsTarget()`, snapping `controls.target.y` back to `0` (`telemetry-1920x1080.json:499-503`: `target: [13.13, 0, -3.02]`). Consequently, the crop tree's canopy-top halo projects to `ndcY = 1.192` (`telemetry-1920x1080.json:480`), clipped completely off the top of `stumps-deadwood-and-crop-ring-1920x1080.png`, while snag `MA-A-0008` is partly obscured behind the crop tree's trunk.
  - **Misframed Sitka close-up**: `sitka-spruce-closeup-1920x1080.png` places two bright-green European beeches dead-center (`telemetry-1920x1080.json:408`: `spotFinder('sitka')` picked `MA-A-0020` with score `-15.5`).
- **Minimal correction**: Fix `frameWorldPoint` (or deadwood framing zoom/target) so both the ground and canopy-top Crop Tree halos remain cleanly inside the viewport; frame a clear unobstructed Sitka group for `sitka-spruce-closeup-1920x1080.png`; and ensure a weathered fallen log with stubs plus an unobstructed bare-branch snag and cut stumps are visibly framed in the deadwood screenshot(s).

### F-04 [NON-BLOCKING] — Handoff metadata and minor factual inaccuracies
- **Location**: `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md:6, 10, 28, 38, 149`
- **Evidence**:
  - Line 6 attributes the implementing worker to `T3 thread 98396d09-d163-4d70-8db7-c6cb6810411d`, which is the **orchestrator thread**, not the implementer child thread (confirmed).
  - Line 10 lists `Context commit: dc69ea8c4707c6908ac111f672fc58f88451ee06`; `dc69ea8c` is the implementation base (`fix(view25d)...`), whereas the latest canonical context commit in this branch's history is `62e39ec621e38a84030c08b35a171e297056c9ed`.
  - Line 28 states beech has a "smooth-shaded central dome", contradicted by F-01.
  - Line 38 states logs have "0–4 broken branch stubs", whereas `geometry.js:1704` (`Math.max(0, 3 - Math.floor(stage / 2)) + (lh % 2)` with `stage ∈ [0, 4]`) yields `1–4` stubs (never 0).
  - Line 149 writes `0.288 ha, 3 racks, 187 living; engine Sitka 75 / oak 30 / beech 20` without noting that `75 + 30 + 20 = 125` is the visible 2-rack subset (`areasWithTrees = 2`), not all 187 trees across 3 racks.
  - All evidence file byte sizes, test counts (`70/70`, `28` unit assertions), draw calls, triangle counts, and SwiftShader timings in the handoff table were independently verified exact.
- **Minimal correction**: Correct these lines when re-issuing the handoff after F-01..F-03 fixes.

### F-05 [NON-BLOCKING] — Hardware-GPU 30+ FPS target unverified (acceptable disclosed risk); shadow map needlessly re-rendered during camera movement
- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:228-244, 448-450`
- **Evidence**:
  - On the 0.64 ha / 1,344-tree (538 visible) stand (`D01`), draw calls remain very low (`11`, mixed stand `19`), triangles rose ~8.9× to `255,760` (worst-case 538 all-beech would be ~813k tris plus shadow pass), and SwiftShader software WebGL measured `242 ms` median at 1920×1080 (~4.1 FPS) and `172.2 ms` at 1280×720 (~5.8 FPS).
  - Given `MeshLambertMaterial` + low draw-call instancing + on-demand rendering (no idle `requestAnimationFrame` loop), this is expected to run well above 30 FPS on hardware GPUs, and headless WSL2 Edge CDP cannot measure hardware WebGL. Because the limitation is honestly disclosed, **the unverified hardware-GPU FPS number is an acceptable NON-BLOCKING disclosed risk for this lane** (to be verified on a real GPU during human playtest / G4).
  - **Recommended improvement**: Set `renderer.shadowMap.autoUpdate = false` and set `renderer.shadowMap.needsUpdate = true` only inside `rebuildSceneIfNeeded()` so camera orbit/pan/zoom interactions do not re-render the 2048² shadow map every frame.

### F-06 [NON-BLOCKING] — Shadow camera `near` plane assumes stand reach + lift < 200 m
- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:228-241`
- **Evidence**: `fitSunToBounds` places `sun.position` at a fixed 200 m distance and sets `cam.near = 200 - reach - lift`. Safe for current 0.16–0.64 ha stands (`near ≈ 95–107 m`), but very large custom woodlands (`reach + lift >= 200 m`) would produce `cam.near <= 0`.
- **Minimal correction**: Compute `const sunDist = Math.max(200, reach + lift + 50);` and use `sunDist` for both `sun.position` and `cam.near`/`cam.far`.

### F-07 [NON-BLOCKING] — Sitka spruce whorl droop is subtle at close range
- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:421-478`
- **Evidence**: Sitka reads clearly as a multi-tiered conifer and is a solid upgrade over v1's single cone, though in close-up (`sitka-spruce-closeup-1920x1080.png` left side) the 9-spoke whorl skirts still read somewhat umbrella-like with subtle droop. Slightly stronger radial spoke variation/droop during the F-02 pass would further polish it.

### F-08 [NON-BLOCKING] — Preserved A10 log label still reads "double gold ring"
- **Location**: `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs` (A10), `geometry.js:1637-1646`
- **Evidence**: A10 intentionally remained untouched to preserve pre-existing assertions (`solidRings=3, collars=2` PASS), while `geometry.js` replaced the inner crop ring with `cropHalos`. Documented for awareness; do not weaken A10.

## 6. Integration Decision

INTEGRATION DECISION: NEEDS CHANGES

1. **F-01 (`geometry.js:355`)**: Fix the `smoothFlags` vertex-vs-triangle indexing bug (`flags[t / 3]` → `flags[t]`) that flat-shades European beech's entire central dome and half its skirt (648/1,356 triangles flat-shaded).
2. **F-02 (`geometry.js:487-599`)**: Re-proportion Sessile oak and European beech crown builders for real closed-stand broadleaf vertical aspect ratios (~2.5–3.5× `crownHeight / crownDiameter`) while preserving exact authoritative `[crownBaseM, heightM]` and `crownRadiusM` envelopes, so oak reads unmistakably as a broad lobed crown over forked limbs (not skinny vertical pods on sticks) and beech reads as a cohesive smooth layered dome (not a tall egg on a bubble-skirt).
3. **F-03 (`adapter.js:702-717`, `drive-view25d-slice.mjs:450-605`)**: Capture complete, properly framed visual evidence showing a weathered fallen log with stubs, an unobstructed bare-branch snag, both ground and canopy-top Crop Tree halos (fix `frameWorldPoint` target-Y clamping), and a genuinely Sitka-centered close-up.
