# Integration Decision — CCF-2D-25D-CANOPY-20261202 (Canopy-Height Management Marks)

## Integration Decision

- **Status:** `NEEDS CHANGES`
- **Task:** `CCF-2D-25D-CANOPY-20261202` (claim https://github.com/jermur788/CCF/issues/902)
- **Reviewed HEAD:** `9972517a05dd65905188cf6493e5857bdb8d5589` (branch `feat/multi-2d-view25d-canopy-marks-20261202-v1`)
- **Code commit:** `b38ad1f919e7677cedbac6d10bae6ab75106ec82`
- **Base commit:** `3cdfea30fcab54da61c8566c62f16a97d53760f2` (previously APPROVED at `3505ccb1d8a19f6570649d92b88ad8615379ceb0`)
- **Declared trunk base:** `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (verified `git merge-base` with `origin/integration/2d-sim` `4aa74016c134e4527628982646f6cdea01eb7f5d`, moved by another lane; `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360` untouched)
- **Reviewer:** Independent review/test sub-agent (read-only on production source; no repair, merge, rebase, or force-push)
- **Findings:** `0 BLOCKER`, `2 MAJOR`, `0 MINOR`, `2 NIT` (1 new edge-case nit + 1 pre-existing out-of-scope test nit)
- **Reasons:**
  1. **[MAJOR — Finding 1]** Competitor connector arcs shoot into 20–30 m vertical spires (`geometry.js:3654-3658`) whenever a taller crown overlaps near either endpoint of a link, because `lift` divides `(needs[i] - bases[i])` by `Math.max(0.25, Math.sin(Math.PI * ts[i]))` (4× amplification at `i = 1`). Reproduced live on **flat ground at the default 40° camera** in the standard 1,440-tree forest-maker stand (`probe-dense1440-overview-colour.png`, `probe-dense1440-closeup-colour.png`), on steep synthetic slope (`probe-steep-uphill-view-polar40.png`), and deterministically in Node (`apexY = 53.18 m` for an 18 m → 26 m pair).
  2. **[MAJOR — Finding 2]** Unconditional `depthTest = false` across all three overhead material layers (`geometry.js:1765`, `geometry.js:3865`, `geometry.js:3887`) plus disabled overhead badge occlusion (`geometry.js:2583`) causes overhead marks and badges to render **straight through solid opaque terrain** on hillsides (`probe-terrain-bleed-polar76.png`) and **bleed across racks onto foreground crowns** at legal camera orbit angles (`62°–78°`, within `MAX_POLAR_RAD = 79.2°`), creating visual misattribution and visual-vs-picking mismatch (`probe-crossrack-polar76.png`, `probe-steep-downhill-view-polar78.png`, `probe-dense1440-lowangle72-colour.png`).
- **Required fixes:**
  1. Replace the 4×-amplifying `lift / Math.max(0.25, sin(pi * t))` arc formula in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3654-3658` with a bounded smooth arch over the local crown envelope so arcs clear intermediate crowns by ≥ 0.50 m without shooting tens of metres above the canopy, and add an upper-bound `apexY` assertion in `test-mg-units.mjs` for an overlapping taller competitor.
  2. Resolve unconditional `depthTest = false` / disabled occlusion in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:1763-1776,2583,3865,3887` so overhead marks and badges **cannot render through solid terrain/ground** and **cannot misattribute across racks/foreground crowns at low legal orbit angles**. Recommended clean solution: restore `depthTest = true` on the elevated overhead geometry (which already floats `+0.50 m` / `+0.65 m` above crowns and arcs clear crowns) or, if X-ray readability over immediate taller neighbour crowns at ~40° is explicitly required by the owner, enforce terrain depth occlusion and address low-angle cross-rack bleed (e.g. terrain depth mask + constrained pitch/distance attenuation) and document the owner's sign-off.
- **Remaining gates:**
  1. Builder repair pass for Findings 1 & 2, followed by independent re-verification on the repaired HEAD (`test-mg-units.mjs`, `run-mg-linux.sh`, plus re-running the dense-1440 arc-spike, cross-rack low-angle, and terrain-occlusion probes).
  2. Separate docs amendment to the MG quartet (`specs/multi-2d-view25d-management-graphics-v1` at `05f04be6`) for owner Option 1 canopy-height placement.
  3. Real-GPU visual playtest / timing check (only SwiftShader software WebGL2 tested in Linux automation).
  4. 2D Manager G4 merge/integration gate (including reconciliation with `origin/integration/2d-sim` `4aa74016`).

---

## Reviewer Provenance & Environment

- **Worktree:** `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dCanopyMarks-Review-20261202` (started detached & clean at `9972517a05dd65905188cf6493e5857bdb8d5589`; branched to `review/multi-2d-view25d-canopy-marks-20261202-v1` solely to publish this decision document).
- **Toolchain:** `.NET SDK 8.0.133` (via `global.json`; SDK 10 not used), `Node v26.13.1` (runner) / `v26.14.0` (shell), Playwright `Google Chrome for Testing 148.0.7778.96`, WebGL2 renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` (**software WebGL2; no real GPU**).
- **Evidence root (outside repo):** `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/` (`SHA256SUMS.txt` covers all 56 files; verified `sha256sum -c` OK).
- **Builder handoff & captures inspected:** `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-canopy-marks/OPUS-IMPLEMENTATION-RESULT.md` and all 4 builder opaque-crown PNGs under `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/` (SHA-256 verified OK against `SHA256SUMS.txt`, and visually inspected).

---

## Check-by-Check Audit

### 1. Scope and integrity — **PASS**

- `git diff --name-only 3cdfea30..9972517a` returned **exactly** the 7 allowed files:
  1. `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-canopy-marks/OPUS-IMPLEMENTATION-RESULT.md`
  2. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js`
  3. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js`
  4. `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs`
  5. `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/mg-cdp.mjs`
  6. `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/run-mg-linux.sh`
  7. `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs`
- Embedded payload suffix SHA-256 (`const ASSET_PAYLOAD_META`..EOF, byte offset 193006): `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` — exact match. Adjacent `test-asset-geometry.mjs`: **38/38 PASS**.
- Zero changes to `assets/**`, `vendor/**`, `.csproj`, routes, Core, Unity, or `Docs/Project/**`.
- `origin/main` unchanged at `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- `origin/integration/2d-sim` is at `4aa74016c134e4527628982646f6cdea01eb7f5d` (`merge(2d-sim): spacious work plan, graphical history, option e deadwood and authentic intro art (review APPROVED 9647bb47)` — another lane). Verified this task did not push there and `git merge-base 9972517a origin/integration/2d-sim` = `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` as declared.
- Builds & graph gates on clean candidate `9972517a`:
  - `TMPDIR=/tmp bash build/build-p0-core-ref.sh`: `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`
  - `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental`: 0 warnings, 0 errors
  - `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental`: 0 warnings, 0 errors
  - `node build/2d-gate/module-graph.mjs`: `MODULE-GRAPH PASS: 31 modules, acyclic`

### 2. Elevated marks (core acceptance) — **FAIL (Finding 1 [MAJOR])**

- **Verified passing:**
  - Tree-level marks sit above `groundY + heightM` (`pick.topY`): Crop halo `+0.50 m`, Crop ring `+0.52 m`, competitor ring `+0.53 m`, Fell ring `+0.54 m`, Prune ring `+0.55 m`, selection brackets `+0.56 m`, badge anchor `+0.58 m`. Procedural and asset crowns terminate at `groundY + heightM` (worst overshoot `< 1e-4 m` across 27 asset models).
  - 10 m spacing ring sits in one horizontal plane at `maxLocalTopY + 0.65 m` (`MG02-01` flat `21.932 = 21.282 + 0.65`, `MG12-04` slope `29.50 = 28.85 + 0.65`, height spread `0.0 m`), true 10.0 m horizontal radius from the engine centre (`max radius error 4.55e-5 m`), with gold centre stem + 0.6 m cross anchoring to the focal Crop halo.
  - Competitor links derive strictly from `frame.competition.topFive` (`MG03-01` PASS; zero JS ranking/simulation math).
  - Visually at the default 40° camera on the 3-rack stand at both `1920x1080` and `1280x720`, in colour and greyscale, with opaque crowns (`canopy-crop-selected-10m-ring-opaque-1920x1080.png`, `canopy-crop-selected-10m-ring-opaque-1280x720.png`, `canopy-competitors-pending-approved-opaque-1920x1080.png`, `canopy-overview-greyscale-opaque-1920x1080.png`), rings, brackets, `C`, and Pending/Approved badges read cleanly without foliage clipping.
- **Defect found — Finding 1 [MAJOR]:** Competitor connector arcs shoot into 20–30 m vertical spikes when a taller crown overlaps near an endpoint (`geometry.js:3654-3658`), visible on **flat terrain at the default 40° camera** in the 1,440-tree stand and on steep slope. Full details in Findings section below.

### 3. Critical risk — `depthTest = false` — **FAIL (Finding 2 [MAJOR])**

Assessed empirically across low polar angles (`62°–78°`, legal within `MAX_POLAR_RAD = Math.PI * 0.44 ≈ 79.2°`), steep hillsides, multi-rack cross-views, and the 1,440-tree dense stand:

- **Terrain/ground bleed:** **YES — DEFECT.** In `probe-terrain-bleed-polar76.png` (`slopeX=0.60, slopeZ=0.05, base=10`, 120×120 m, polar 76° looking from uphill down across the solid hillside where downhill trees are completely hidden behind the terrain), the downhill Crop halo, brackets, 10 m ring, centre stem, competitor arcs, Pending Fell rings, `[clock] Fell` badges, and `C` badge all draw brightly straight through the solid opaque earth.
- **Cross-rack / foreground-crown bleed & misattribution:** **YES — DEFECT.**
  - Flat 3-rack stand (`probe-crossrack-polar62.png`, `probe-crossrack-polar76.png`): Rack 1 (`MA-A-0013`) marks bleed over foreground Rack 2 (`MA-B-0016`) crowns (`crossRackBleedCount = 1` at 62°, `3` at 76°; `frontOccludedCount = 14/18` at 62°, `15/18` at 76°), and Rack 1 Pending Fell rings + `[clock] Fell` badges appear painted directly onto foreground crowns.
  - Steep slope (`probe-steep-uphill-view-polar78.png`, `probe-steep-downhill-view-polar78.png`) and dense 1,440-tree stand (`probe-dense1440-lowangle72-colour.png`): back-row Pending Fell and Crop marks bleed mid-crown across foreground trees.
  - At pixels where a back-rack ring bleeds onto a foreground crown, picking/hovering hits the **foreground** tree (`MA-B-0016`) while displaying the back-rack tree's mark (`MA-A-0013`).
- **Sky / background & flicker:** Marks extending past stand edges over the dark sky background are geometrically truthful (e.g. a 10 m ring near a border). Distinct Y offsets (`+0.50..+0.56 m`) and fixed `renderOrder` (`30..36`, badges `40`) with `depthWrite = false` produce zero Z-fighting or camera flicker.
- **Hover / pointed crown coverage:** At default 40° pitch (`probe-hover-on-marked-crop.png`), the HTML hover pill (`Sessile oak · R1-13`, `rect [1031, 542, 1168, 569]`) sits cleanly above all WebGL marks and clear of both the crown tip (`apexPx [960, 540]`) and the `C` badge (`rect [1034.1, 517.5, 1056.1, 539.5]`); the translucent hollow halo leaves the crown apex visible. However, cross-rack bleed at low angles causes distant marks to visually cover foreground hover/click targets.
- **Verdict on `depthTest = false`:** **Not acceptable as implemented (Finding 2 [MAJOR]).** While it improves readability over immediate taller neighbours at the fixed 40° angle, disabling depth testing unconditionally without terrain occlusion or cross-rack/low-angle bounds causes glaring terrain X-ray bleed and cross-rack misattribution.

### 4. Interaction and preservation — **PASS**

- **Raycast pass-through (independent check):** Clicking directly through a dash of the floating 10 m ring (`probe-report.json`: `geometricHits: ["mg-spacing-ring"]`, `hits: 0`, `inPickLists: 0`) selected `MA-B-0016` underneath (`clickThroughRing.ok === true`). `MGC-06` also verified clicking through `crop-halo` selects `MA-A-0035` at both 1920×1080 and 1280×720. All overhead objects have no-op `raycast` and are excluded from `pickableTreeMeshes` / `pickableGroundMeshes`.
- **Ground-level items unchanged:** Verified in code, unit test (`test-mg-units.mjs:558-573`), `drive-mg.mjs` (`MG07-01`, `MG08-01..03`, `MG09-01..03`, `MG10-01..03`), and screenshots (`10-spot-clear-reduced`, `11-shelter-expired-reduced`, `13-slope-spacing-ring-reduced`, `15-executed-stumps-reduced`): rack borders, 5/10 m ruler, soil, undergrowth cells, moisture, Spot Clear disks/rings, stumps, logs, snags, shelters, expired-shelter X, and selected sapling brackets all remain on the ground.
- **Crown-transparency toggle:** `MG06-01` PASS — toggles 9 crown/foliage materials to 0.36 and restores cleanly, 48-point pick grid identical, GPU counts steady (101/14), and not required to read overhead marks (`MGC-02`, `MGC-03`, `MG06-02`).
- **Pending → Approved → Executed truth:** `MG05-01..07`, `MGC-04`, `MGC-05` PASS — zero state mutation at Pending or Approve; rings and badges clear immediately on Execute.

### 5. Disclosed limitations — **BOTH ACCEPTABLE**

1. **True crown-edge ring radii (`max(crownRadiusM * 1.02, 1.05)`) on dense 1,440-tree stand:** Inspected on `probe-dense1440-overview-colour.png`, `probe-dense1440-overview-greyscale.png`, `probe-dense1440-closeup-colour.png`, and `probe-dense1440-closeup-greyscale.png` (12 Crop Trees + 24 Pending Fells, including 4 adjacent Pending Fells clustered around focal Crop Tree `MA-A-0331`). Hollow ring outlines overlap cleanly like Venn circles without collapsing into an unreadable mass in either colour or greyscale; badge collision suppression (`37` placed, `12` suppressed of `49`) prevents badge pileups. **Acceptable.**
2. **Stitched Pending | Approved capture (`canopy-competitors-pending-approved-opaque-1920x1080.png`):** Verified `drive-mg.mjs:321-345` and visually inspected both builder and independently re-rendered PNGs (byte-identical sha256 `a9e30ade...`). Both halves are genuine renders from the exact same camera before and after Approve, separated by a 4 px white divider and explicitly captioned (`PENDING (real render, before Approve)` / `APPROVED (real render, same camera, after Approve)`). Because the engine legitimately refuses a new Pending order while a Work Plan is Approved (`HTTP 409`), the labelled two-render composite is **honest and acceptable evidence**.

### 6. Measurement integrity (G3) — **PASS**

- **`mg-cdp.mjs:73` audit:** Bounding `cdp.send('Browser.close')` with `Promise.race([cdp.send('Browser.close'), sleep(2000)])` fixes a real pre-existing CDP teardown hang in `perf-mg.mjs:103-108` where Chromium closing the socket before replying caused Node to exit 0 before writing `perf-mg-*.json` and `PERF-DRIVER ... PASS`. It does **not** weaken any assertion, does **not** suppress perf output (it restores writing the perf artifacts), and does **not** alter gate semantics.
- **Independent harness re-run on `HEAD 9972517a`:**
  - `run-mg-linux.sh` → **`OVERALL: PASS (104 passed, 0 failed)`**, exact match to builder's 104/0:
    - U01 unit suite: **1 PASS** (`MG-UNITS PASS: 55 assertions`)
    - Driver `1920x1080`: **47/47 PASS**
    - Driver `1280x720`: **46/46 PASS**
    - Server lifecycle `Z01`/`Z02`: **8/8 PASS**
    - MG-13 Perf: **2/2 PASS** (`PERF-DRIVER baseline-3cdfea30: PASS` and `PERF-DRIVER candidate-9972517a: PASS`; both JSONs written cleanly on first run)
  - All 4 independently re-rendered `canopy-*.png` captures matched the builder's SHA-256 sums byte-for-byte.
- **Assertion quality:** New and updated checks (`MGC-01..MGC-08`, `MG02-01`, `MG06-02`, `MG12-04`, +25 unit assertions) are meaningful and non-tautological — recomputing `topY`/`maxLocalTopY` from the authoritative store, reading back actual rendered GPU pixels over crowns (`gl.readPixels`), and verifying geometric ray intersection (`Object.getPrototypeOf(o).raycast`) vs no-op raycast and live click selection. (Note: coverage gaps for arc upper-bound `apexY` and low-angle/terrain `depthTest` bleed explain why Findings 1 & 2 were not caught by the suite.)

### 7. Performance (MG-13, 1,440 trees) — **PASS**

Independently built baseline `3cdfea30` and candidate `9972517a` and ran `perf-mg.mjs` back-to-back via `run-mg-linux.sh` (SwiftShader WebGL2, 1920×1080):

| State | Draw calls (cand vs base) | Triangles (cand vs base) | Geo / Tex (cand vs base) | Meshes (cand vs base) | Instances (cand vs base) | DOM (cand vs base) | Review median ms (cand vs base) |
|---|---|---|---|---|---|---|---|
| Unselected | **33 vs 33** | **606,434 vs 606,434** | **42/13 vs 42/13** | **90 vs 90** | **15,962 vs 15,962** | **19,120/2 vs 19,120/2** | 3100.5 vs 3093.1 (+0.2%) |
| Crop selected | **43 vs 42** (+1 stem) | **607,386 vs 607,386** | **47/13 vs 46/13** (+1 stem) | **96 vs 95** | **16,092 vs 15,974** (+118 arc segs) | **19,227/2 vs 19,227/2** | 3056.1 vs 3078.8 (−0.7%) |
| Selected + reduced crowns | **52 vs 51** (+1 stem) | **902,682 vs 902,682** | **47/13 vs 46/13** | **96 vs 95** | **16,092 vs 15,974** | **19,227/2 vs 19,227/2** | 3447.6 vs 3338.2 (+3.3%) |

Deterministic structural parity matches the expected target exactly (0 extra draw calls/triangles/geometries unselected; +1 draw call and +1 geometry for the centre stem when a Crop Tree is selected). Real-GPU frame timing remains **NOT TESTED**.

---

## Detailed Findings

### Finding 1 [MAJOR] — Competitor connector arcs shoot into 20–30 m vertical spikes on overlapping taller crowns
- **File:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3654-3658`
- **Detail:** `lift = Math.max(lift, (needs[i] - bases[i]) / Math.max(0.25, Math.sin(Math.PI * ts[i])))` divides an endpoint-adjacent height difference (`i = 1`, `sin(π/24) = 0.1305` clamped to `0.25`) by `0.25`, amplifying it **4×** at midpoint `t = 0.5`. Because `needAt` includes the taller competitor's own crown disc and any overlapping neighbour crown, any close taller competitor causes a huge vertical needle shooting ~25–30 m above the canopy.
- **Evidence:**
  - Deterministic Node check: 18 m Crop Tree `T1` → 26 m competitor `T2` (`2.8 m` away, `radiusM = 3.5 m`) gives `y0 = 18.52 m`, `y1 = 26.53 m`, **`apexY = 53.18 m`**.
  - Live flat-ground default-40° captures on the standard 1,440-tree stand:
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-dense1440-overview-colour.png` (`a3afb87e95ba1d8457afdad0b239bbf2acb56d5c75d7de1c203c4ea51a3d8a54`)
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-dense1440-closeup-colour.png` (`3fac960e3968bdcc11924283536b97e288fdaa3f81b4b5105e15a94e45eaa49c`)
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-dense1440-lowangle72-colour.png` (`7ca9f433d84bc24db6ebc50306e1016f10275c362f14f6ec37ec6929740ccfaf`)
  - Live steep-slope captures:
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-steep-uphill-view-polar40.png` (`5da02023d38ddabfae32dbcf6f7c56829279ced1d155f2aacce1784a22623251`)
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-steep-uphill-view-polar68.png` (`c54349a315a4976bd39d099281b8dc5146226c7f68d6c3f95a656388550a792f`)

### Finding 2 [MAJOR] — Unconditional `depthTest = false` and disabled overhead badge occlusion render marks through solid terrain and bleed across racks
- **Files:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:1763-1776` (`overhead()` disables `depthTest` on all 7 tree-level ring/halo/bracket materials)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3865` (`lineMat` disables `depthTest` on `mg-spacing-stem` and all 3 competitor link layers)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3887` (`spacingMat` disables `depthTest` on `mg-spacing-ring`)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2583` (`placeBillboards` disables occlusion tests for `!r.overhead` badges, while `materials.badge` has `depthTest: false` at line 1541)
- **Detail:** Marks and badges behind solid terrain or behind closer racks draw directly on top of solid earth and foreground crowns at legal user camera angles (`polarDeg = 62°–78°`, within `MAX_POLAR_RAD = 79.2°`), misattributing Pending Fell and Crop marks onto foreground trees and rendering right through solid hillsides.
- **Evidence:**
  - Terrain bleed: `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-terrain-bleed-polar76.png` (`c3ccad02e52d0567bd50cabe514d607ee5479b1d5df9f4daec4c0aa9634c669b`) — entire downhill stand occluded behind hillside (`lowTop = 25.13 m`, `highEl = 86.49 m`, `ringY = 32.07 m`, `terrainInFrontCount = 4`), yet every overhead mark and badge draws cleanly through the solid ground.
  - Cross-rack & foreground bleed:
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-crossrack-polar62.png` (`bbf451391f5e85e0d10012c779b194cbf298a813724ec8f204fb0fbceedbc62d`) — `crossRackBleedCount = 1`, `frontOccludedCount = 14/18`
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-crossrack-polar76.png` (`51a6ecee11b635c2d795f2205d3930006b9e34580b88e5ab2bfe57f2251f0ced`) — `crossRackBleedCount = 3` (Rack 1 `MA-A-0013` over Rack 2 `MA-B-0016`), `frontOccludedCount = 15/18`
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-steep-downhill-view-polar78.png` (`203d4382f328bf65cbae1518e1da63690661aecad718752408c96d765e03559a`)
    - `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-dense1440-lowangle72-colour.png` (`7ca9f433d84bc24db6ebc50306e1016f10275c362f14f6ec37ec6929740ccfaf`)
    - Quantitative telemetry: `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/probes/probe-report.json` (`46fce68838cb6210a9a10c8b7dabb14d2da79344b7028bca2d871aaff36217bb`)

### Finding 3 [NIT] — Fallen `NaturalDead` item (`standsAsSnag === false`) computes snag-height `topY`
- **File:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3021`
- **Detail:** `topY` checks `item.status === 'NaturalDead'` without checking `item.standsAsSnag`, so if a fallen dead tree without a snag were selected via list navigation, its selection brackets would float at `0.78 * heightM + 0.56 m` above empty ground. Non-blocking.

### Finding 4 [NIT — pre-existing, out of scope] — Legacy `cropHalos === 2` assertion in `test-species-geometry.mjs:133`
- **File:** `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs:133`
- **Detail:** Pre-existing legacy assertion noted in prior approval `3505ccb1`; untouched by this task and outside its write allowlist.

---

## NOT TESTED

- Real GPU hardware rendering and frame times (Linux automation ran SwiftShader software WebGL2 only).
- Unity Editor / Core-Save sweeps / `selftest.sh` / unrelated 2D UI suites (outside task scope).
- Quartet documentation amendment (`specs/multi-2d-view25d-management-graphics-v1`).
- Interactive human visual playtest of orbit ergonomics once Findings 1 & 2 are repaired.

---

## Independent Review Evidence Index

All files verified under `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/review/` (full manifest in `SHA256SUMS.txt`, 56 files):

| File | SHA-256 |
|---|---|
| `mg-run/view25d-management-graphics.log` | `eb89b7e70f16323f75a23206b01d58cb849ba27e696614b26efd81d541906f23` |
| `mg-run/perf-mg-baseline-3cdfea30.json` | `5f8ebb9902bfa62f73ff699306ea35a48c55c1a6f197bf447e9502b2c4a411c8` |
| `mg-run/perf-mg-candidate-9972517a.json` | `8678af16c3f4298da2924180bf3339a4313356f36c9938e43a48da3c110daab0` |
| `canopy/canopy-crop-selected-10m-ring-opaque-1920x1080.png` | `e686ffc6126b2b8ea77bef86e6941623065860e17e139303527b2d84d0441789` |
| `canopy/canopy-crop-selected-10m-ring-opaque-1280x720.png` | `a460e1a9b0f944eeb01860601aeae925d301e84e3ee93527a9c870c37f31c03b` |
| `canopy/canopy-competitors-pending-approved-opaque-1920x1080.png` | `a9e30adee66e339484a518cef2ca92994455591c720f16df4688c75fa6c2154d` |
| `canopy/canopy-overview-greyscale-opaque-1920x1080.png` | `7184d68f81136450eb43876f8fffcf3d84f9dbec96b462bf551189920f7178ad` |
| `probes/probe-report.json` | `46fce68838cb6210a9a10c8b7dabb14d2da79344b7028bca2d871aaff36217bb` |
| `probes/probe-crossrack-polar40.png` | `2033e05e328940991809aceb94b249c4a964ef66635c8c5e117789534ffee62b` |
| `probes/probe-crossrack-polar62.png` | `bbf451391f5e85e0d10012c779b194cbf298a813724ec8f204fb0fbceedbc62d` |
| `probes/probe-crossrack-polar76.png` | `51a6ecee11b635c2d795f2205d3930006b9e34580b88e5ab2bfe57f2251f0ced` |
| `probes/probe-hover-on-marked-crop.png` | `f47907ae57f899f4a296272c6f45593d7d01fc2ffa62147a2284f48b3df32ea5` |
| `probes/probe-steep-uphill-view-polar40.png` | `5da02023d38ddabfae32dbcf6f7c56829279ced1d155f2aacce1784a22623251` |
| `probes/probe-steep-uphill-view-polar68.png` | `c54349a315a4976bd39d099281b8dc5146226c7f68d6c3f95a656388550a792f` |
| `probes/probe-steep-uphill-view-polar78.png` | `5d7e72bf56c34db313064d8c5ba0ed1753b40b3b954aff20ca6423561279048a` |
| `probes/probe-steep-downhill-view-polar78.png` | `203d4382f328bf65cbae1518e1da63690661aecad718752408c96d765e03559a` |
| `probes/probe-terrain-bleed-polar76.png` | `c3ccad02e52d0567bd50cabe514d607ee5479b1d5df9f4daec4c0aa9634c669b` |
| `probes/probe-dense1440-overview-colour.png` | `a3afb87e95ba1d8457afdad0b239bbf2acb56d5c75d7de1c203c4ea51a3d8a54` |
| `probes/probe-dense1440-overview-greyscale.png` | `493f37c98b78993f72fe0c59623a3e57f344b8f316730a5db25c19ed07c7e45d` |
| `probes/probe-dense1440-closeup-colour.png` | `3fac960e3968bdcc11924283536b97e288fdaa3f81b4b5105e15a94e45eaa49c` |
| `probes/probe-dense1440-closeup-greyscale.png` | `4fa7f74aa038567ac101e88d3a40af2f41dc0d5f76086e8ed9819d8ef56a7161` |
| `probes/probe-dense1440-lowangle72-colour.png` | `7ca9f433d84bc24db6ebc50306e1016f10275c362f14f6ec37ec6929740ccfaf` |
