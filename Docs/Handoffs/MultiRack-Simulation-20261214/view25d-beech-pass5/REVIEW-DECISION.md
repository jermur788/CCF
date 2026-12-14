# European beech Pass 5 — 2.5D stand view wiring — independent review decision

**Task:** `view25d-beech-pass5-20261214` (lane `Tools/MultiRackSitkaP1Lab`)
**Review gate:** G2 ACCEPTANCE / G3 MEASUREMENT INTEGRITY / G4 INTEGRATION READINESS (independent cross-family review)
**Reviewed branch:** `feat/multi-2d-beech-pass5-assets-20261214` (read-only; never edited or pushed by reviewer)
**Reviewed feature HEAD:** `904bb8a03c30c74472d2ed4cc4fe71b6d2704357` (implementation commit `d3a93dcfb40cbcd923c437052fc69e865f3e8958`, handoff docs commit `904bb8a03c30c74472d2ed4cc4fe71b6d2704357`)
**Base (`origin/integration/2d-sim`):** `11d7467fe5ff89c5af345b418d0a4a2e293ddc67`
**`origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
**Review branch:** `review/multi-2d-beech-pass5-assets-20261214` (docs-only review commit on top of `904bb8a03c30c74472d2ed4cc4fe71b6d2704357`)

## Reviewer provenance

| Stage | Model | Thought / effort level | Notes |
|---|---|---|---|
| Requested (packet) | Gemini 4 Neon | high | Specified by review assignment prompt |
| Selected (coordinator) | not observable | not observable | No coordinator selection record exposed inside this reviewer session |
| Resolved (host / harness) | Gemini 4 Neon (Antigravity harness via T3 Code) | high | Model and `(High)` setting observed in session runtime metadata |
| Executed (this reviewer) | Gemini 4 Neon (Antigravity harness) | high (harness setting; raw API effort parameter not observable from env) | Independent fresh review; 0 sub-agents started |

* **Reviewer thread (`T3CODE_THREAD_ID`):** `thread:delegated-task:command%3Amcp%3A85b97b30-bf46-4e00-82d9-57ec01eb8435%3Adelegate-task%3Acc614a52-572c-4290-b37b-9d380bdd4bb0`
* **Builder thread:** `thread:delegated-task:command%3Amcp%3Abd836cac-c69c-4331-bef8-6989928139ae%3Adelegate-task%3Ad66430a2-bef3-4046-a5ab-5a2f2c520bb9`
* **Coordinator thread:** `thread:delegated-task:command%3Amcp%3Ab8b799f1-9b14-40f2-9386-c0a8f0cad158%3Adelegate-task%3A81bd58b5-40be-4a08-b8f8-a371e4dcd5c8`

## Independent audit summary (fence, byte identity, privacy, DLL, fallback)

| Check | Result | Verified details |
|---|---|---|
| Write fence (`git diff --name-only 11d7467f..904bb8a0`) | **PASS** | 23 files total: `src/Ui/multi/map/view25d/assets/{README.md,pack-trees.py,trees-provenance.json}`, `src/Ui/multi/map/view25d/geometry.js`, `tests/view25d-slice/**` (6 files incl. rename `test-beech-pass4-r6.mjs` → `test-beech-pass5.mjs`), `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`, and `Docs/Handoffs/MultiRack-Simulation-20261214/view25d-beech-pass5/**` (12 files). Zero edits to `surround.js`, `adapter.js`, `turntable.js`, `tree-manifest.js`, `src/Core`, `tests/Core.Tests`, `src/Ui/wwwroot`, `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, `2D_Simulator_Strategic_Roadmap.md`, or `.p0ref`. |
| Whitespace / patch hygiene (`git diff --check 11d7467f..904bb8a0`) | **PASS** | Exit 0, 0 issues. |
| Privacy / host paths / player copy grep | **PASS** | 0 matches across code commit `d3a93dcf` (excluding base64 lines) and docs commit `904bb8a0` for host-path prefixes, personal names, host usernames, or forbidden copy. |
| Pinned `.p0ref/SitkaLab.Core.dll` | **PASS** | Copied read-only, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` verified; untracked; `build-p0-core-ref.sh` never run. |
| Read-only workshop checksums (`exports/SHA256SUMS.txt`) | **PASS** | **7/7 OK** (`european-beech-woodland-pass5.glb` 1,068,564 B / 21,710 tris, `european-beech-open-pass5.glb` 1,607,416 B / 31,422 tris, 4 PNGs under `exports/textures/`, `asset-manifest.json`). Workshop untouched. |
| Strict non-beech byte identity in `geometry.js` | **PASS** | Independent block + buffer audit vs base `11d7467f`: `CODE_TOP` (477,261 B) and all 7 non-TREES generated blocks (`ASSET` 3,359,718 B, `GROUND` 3,767,686 B, `PINE` 5,734,231 B, `HEDGEROW` 2,863,586 B, `HEDGEBANK` 4,161,028 B, `DEADWOOD` 4,145,506 B, `REGEN` 3,442,050 B) are 100% SHA-256 byte-identical. Inside `GENERATED TREES PAYLOAD`, dereferencing `TREES_PAYLOAD_META.views` into the decoded binary blob proves all 3 `sitka-spruce` models + 4 textures and all 4 `sessile-oak` models + 4 textures are 100% byte-identical. |
| Shared-PNG-once rule | **PASS** | All 4 beech Pass 5 PNGs (`1024x1024` bark + normal, `2048x2048` foliage + normal; 7,248,034 B total) are resolved once from `exports/textures/` and embedded once in `TREES_PAYLOAD_TEXTURES`, matching workshop SHA-256 pins byte-for-byte with zero per-GLB duplication. Woodland variants `dominant`/`mature`/`suppressed` alias the same buffer views (`0..9`); `open` uses `10..19`. |
| Pass 4 R6 fallback & runtime fallback preservation | **PASS** | Verified independently: running `pack-trees.py --beech-pass 4 --beech-workshop <European-Beech-Pass4-20261212> --check` against a scratch copy of base `11d7467f` `geometry.js` reproduced the Pass 4 R6 TREES block byte-for-byte (`f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2`, 44,381,999 B). Runtime V2 fallback loader on TREES texture failure (`draws: 'v2-fallback'`) is unchanged and passes U29 F. |

## Independently executed gates & exact counts

Environment: `.NET SDK 8.0.133` (pinned via `Tools/MultiRackSitkaP1Lab/global.json`), Linux Node `v26.15.0` with `NODE_OPTIONS=--no-warnings`, `python3 -I -B`, Chromium `/usr/bin/chromium` (host GPU ANGLE GL, GTX 980M). Explicitly skipped per packet: `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity. Forbidden ports (`:33767`, `:43649`, `:46593`) never bound or touched; all reviewer servers/browsers stopped cleanly.

| Gate / suite | Base (`11d7467f`) | Feature HEAD (`904bb8a0`) | Delta / notes |
|---|---|---|---|
| `pack-trees.py --beech-workshop <workshop> --check` | — | **PASS (13/13)** | TREES block `a6199bae92172b5d…` (42,308,968 B), reproducible. |
| `pack-trees.py --check` (carry-over) | — | **PASS (13/13)** | Matches `CARRY_SHA256` for all 3 species + all 7 other blocks. |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | — | **PASS (0 warnings, 0 errors)** | Clean Release build under SDK 8.0.133. |
| `node build/2d-gate/module-graph.mjs` (default heap) | — | **PASS (46 modules, acyclic, 1 script tag)** | Exact match. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh` | — | **PASS (30/30 passed, 0 failed)** | U18 29, U27 19, U28 24, U29 (`test-beech-pass5.mjs`) 29, U30 17 assertions. |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS (44)** | **PASS (44)** | Unchanged. |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS (35)** | **FAIL (exit 1 at line 159)** | **REGRESSION:** `beech-01: crownEnvelopeM (4.98) >= decoded max radial envelope (6.911042)`. |
| `tests/view25d-tidy/test-overlay-seam.mjs` | **PASS (17)** | **PASS (17)** | Unchanged. |
| `tests/view25d-tidy/test-scene-material-guard.mjs` | **PASS (7)** | **PASS (7)** | Unchanged. |
| `tests/view25d-tidy/test-tree-manifest.mjs` | **PASS (22)** | **FAIL (exit 1 at line 70)** | **REGRESSION:** pins `beech.pass === 4 && beech.revision === 'R6'` (line 75) and `passLabel('beech') === 'pass4'` (line 78). |

## Headless Chromium verification (`/multi?unlock=builder`, mixed beech + Sitka + oak stand)

Stand: Forest Maker `CustomSplit` `60×48 m`, 3 racks, 40 y, 650 stems/ha, oak 20% / beech 20%, seed `20261202` (`standingDeadwood: true`): 187 stand trees (28 living beech = 20 woodland + 8 open-grown, 112 Sitka, 47 oak) + 119 hedgerow trees (26 hedgerow beech).

* **Runtime hygiene (`1920×1080` and `1280×720`):** 0 console errors, 0 uncaught page errors, 0 failed HTTP requests, 0 WebGL errors, 0 server stderr, 0 horizontal or vertical page-wide overflow (`scrollWidth === innerWidth`, `scrollHeight === innerHeight`).
* **Interactive checks verified live:**
  * `beech.draws === 'pass5'` (woodland 21,710 tris + open-grown 31,422 tris), `oak.draws === 'pass4'`, `sitka.draws === 'pass6'`, `hedgerowTrees.drawn === true`.
  * Overhead (`T` key): transitions cleanly to `camera.overhead === true`, `elevationDeg === 89.99`, and restores angled view on second `T`.
  * Crown Transparency toggle (`#view25d-crown-opacity`): beech foliage material transitions to `opacity: 0.36, transparent: true, depthWrite: false, alphaTest: 0.162` and restores cleanly to `opacity: 1, transparent: false, depthWrite: true, alphaTest: 0.45`.
  * Raycast picking, Work Plan Pending Fell tint, and Stand Inspection: verified on both woodland beech (`R1-47`) and open-grown beech (`R1-50`) via live clicks and middle-click Stand Inspection + zoom close-ups.
* **Metrics spot-check vs `BUILD-HANDOFF.md`:**
  * `1920×1080` Normal: `calls=88` (handoff `88`), `triangles=7,040,967` (handoff `7,040,967`), median `22.1 ms` (handoff `16.5 ms`); 2× zoom median `18.6 ms` (handoff `23.4 ms`).
  * `1280×720` Normal: `calls=88` (handoff `88`), `triangles=7,040,967` (handoff `7,040,967`), median `14.9 ms` (handoff `15.3 ms`); 2× zoom median `14.4 ms` (handoff `16.4 ms`).
  * Structural draw-call (`−5` in stand, `−6` in Stand Inspection) and triangle (`−444,056`) reductions reproduce exactly.
* **Visual inspection findings:**
  * Stand woodland beech (`R1-47`) and open-grown beech (`R1-50`): smooth silver-grey bark, clear ascending V-forks, crisp two-sided leaf spray cutouts (no black box/halo artifacts), clean Pending Fell tint, distinct species colour separation beside Sitka and sessile oak.
  * **Hedgerow beech visual defect (confirmed in `1920×1080` and `1280×720` captures):** bare silvery-grey branches visibly protrude outside the horizontally compressed foliage crown on hedgerow beeches around the woodland border (e.g. along the western `20–30 m` edge and south-western field hedge), visually confirming Finding 1.

## Numbered findings

### 1. [BLOCKER] Hedgerow beech branches protrude past foliage & clearance envelope, breaking `test-hedgerow-hawthorn-oak-beech.mjs` and weakening U29
* **Files:**
  * `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3520-3534` (`buildHedgerowLayer`)
  * `Tools/MultiRackSitkaP1Lab/tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs:150-159`
  * `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass5.mjs:436-447`
* **Evidence:** Pass 5 moves all beech branches into the `Trunk` node (max radial extent `3.636 m` at `12.1 m` height = `0.3005 × h`, or `6.911 m` at the hedgerow layout's `23 m` reference height). `buildHedgerowLayer` (`geometry.js:3530`) applies `crownFitXZ` (`0.591 / 0.616 / 0.620`) only to `prim.node === 'Crown'`, leaving `prim.node === 'Trunk'` at uniform scale `s`. Consequently:
  1. `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` regresses from **35/35 PASS** on base `11d7467f` to **FAIL** at line 159 (`beech-01: crownEnvelopeM (4.98) >= decoded max radial envelope (6.911042)`), exceeding the envelope by `1.93 m` (`+38.8%`) against a `1.15 m` rack-border clearance margin.
  2. Live Chromium captures show bare silver branches visibly sticking out beyond the narrowed hedgerow foliage crowns along the woodland perimeter.
  3. U29 (`test-beech-pass5.mjs:436-447`) replaced the Pass 4 invariant (`reachOf.Trunk[id] < 0.04`, all hedgerow beech geometry inside `env(id)`) with `Math.abs(reachOf.Trunk[id] - ownTrunkRatio) < 2e-3`, weakening the test to assert the broken un-narrowed branch reach instead of preserving clearance.
* **Evaluation of handoff Open Issue 1:** The builder honestly flagged this regression and refused to weaken `test-hedgerow-hawthorn-oak-beech.mjs`, which is good practice. However, the handoff treated fixing it as blocked on frozen `surround.js`. In fact, `buildHedgerowLayer` lives in `geometry.js:3530` (inside `view25d/**`), so applying `crownFitXZ` to both `Trunk` and `Crown` for hedgerow beech when `fit !== 1` (and aligning the drawn-reach formula in `test-hedgerow-hawthorn-oak-beech.mjs:153` and U29 `test-beech-pass5.mjs:436-447`) resolves both the visual protrusion and the test failure with **zero `surround.js` edits** (unless the owner instead prefers widening `surround.js` envelopes or re-exporting Pass 5 with branches in `Crown`).

### 2. [MAJOR] `tests/view25d-tidy/test-tree-manifest.mjs` regresses from PASS to FAIL
* **File:** `Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/test-tree-manifest.mjs:75,78`
* **Evidence:** Passed **22/22** on base `11d7467f`; fails on HEAD at line 70 because line 75 pins `beech.pass === 4 && beech.revision === 'R6'` and line 78 pins `manifest.passLabel('beech') === 'pass4'` (HEAD reports `pass: 5`, `revision: null`, `passLabel: 'pass5'`).
* **Evaluation of handoff Open Issue 3:** The builder properly respected the packet's write fence (`tests/view25d-tidy/**` was excluded), so this is not a fence error by the builder, but `integration/2d-sim` should not absorb a broken `view25d-tidy` test suite. Update lines 75 and 78 (and surrounding Pass 4 R6 comment/message strings) in the follow-up fix commit with explicit write-fence authorization for `tests/view25d-tidy/test-tree-manifest.mjs`.

### 3. [MINOR] Independent `Trunk` vs `Crown` scaling risk when all beech wood resides in `Trunk`
* **Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/tree-manifest.js:45-59`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py:259-270`
* **Evidence:** With all branches in `Trunk`, branches scale horizontally by `D/d` and vertically by `H/h`, whereas leaf sprays (`Crown`) scale horizontally by `R/r` and vertically across `B..H`. On the tested 40-year stand (28 living beeches), `D/d` vs `R/r` are close enough (woodland median `0.87`, open `0.92`) that close-up Stand Inspection looks cohesive on both `R1-47` and `R1-50`. On stands with extreme DBH-to-crown-radius ratios or high `B/H` ratios (far above `0.437` woodland / `0.328` open), branch tips can diverge from sprays. Additionally, open-grown beech (`R1-50`, `H=20.4 m`, `R=2.9 m`) renders noticeably columnar (`sy/sx ≈ 3.26`) because Pass 5 open-grown has `crownRadiusM = 5.5 m` at `11.7 m` height and no `maxCrownStretch` cap applies to beech.
* **Evaluation of handoff Open Issue 2:** Accurately reported by the builder. Not a wiring violation under the current packet (which prohibited scaling/engine edits), but should be included in owner visual review across young/slender and mature/wide stands.

### 4. [MINOR] Stale Pass 4 R6 comments in `geometry.js` non-payload code
* **File:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2367,2522,3030-3036`
* **Evidence:** Comments still refer to "European Beech Pass 4 R6" and "2 cm" beech burial (Pass 5 is 5 cm).
* **Evaluation of handoff Open Issue 4:** Cosmetic only; left untouched to keep zero non-payload edits in `geometry.js`. Can be refreshed alongside the Finding 1 fix in `geometry.js`.

### 5. [NIT] Woodland beech crown-asymmetry tolerance widened from 10% to 15% in U29
* **File:** `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass5.mjs:204`
* **Evidence:** Workshop Pass 5 woodland `boundsM` has `+X = 3.7077 m`, `-X = -3.2923 m` (`11.2%` asymmetry), so widening `0.1` → `0.15` reflects an inherent property of the read-only workshop GLB and is justified (unlike the U29 hedgerow `Trunk` assertion change in Finding 1).
* **Evaluation of handoff Open Issue 5 & 6:** Open Issue 5 is justified; Open Issue 6 (workshop status string "decision pending" + single-run GPU frame-time telemetry) is accurately documented and corroborated by independent spot-checks.

## Required changes before integration

1. **Resolve Finding 1 (Blocker — hedgerow beech branch clearance & visual protrusion):**
   * Either (recommended, zero `surround.js` edits): in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3530` (`buildHedgerowLayer`), apply `crownMatrices[i]` (horizontal `crownFitXZ`) to `Trunk` as well as `Crown` for hedgerow models whose `Trunk` carries crown branches (or whenever `fit !== 1` on hedgerow beech), update `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs:153` to match the drawn matrix so the strict `crownEnvelopeM >= maxR` guard passes cleanly (**35/35**), and restore the strict envelope assertion in `tests/view25d-slice/test-beech-pass5.mjs:436-447` so every drawn hedgerow beech vertex stays within `env(id)`.
   * Or, if the owner prefers un-narrowed hedgerow beech trunks, explicitly authorize either widening the hedgerow beech `crownEnvelopeM` in `surround.js` or re-exporting Pass 5 with crown branches in `Crown`.
2. **Resolve Finding 2 (Major — `view25d-tidy` manifest test):**
   * Authorize a targeted edit to `Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/test-tree-manifest.mjs:75,78` to update the beech Pass 4 R6 pins (`pass: 4, revision: 'R6', passLabel: 'pass4'`) to Pass 5 (`pass: 5, revision: null, passLabel: 'pass5'`) and verify **22/22 PASS**.
3. Re-run `dotnet build -c Release`, `module-graph.mjs`, `view25d-slice` (30/30), `view25d-hedgerows` (both tests PASS), `view25d-tidy` (all 3 tests PASS), and confirm visually in headless Chromium that hedgerow beech branches no longer poke outside their foliage crowns.

INTEGRATION DECISION: NEEDS CHANGES
