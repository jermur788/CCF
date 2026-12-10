# Independent Review R3 & Bounded Fix: In-Stand Crop Tree Inspection

## Prominent Owner Complaint (High — Fixed in `8a4c12d7`)

**Complaint:** Even at the highest see-through setting ("Firm 55%"), individual see-through trees' outlines were still hard to make out. Required behaviour: each see-through tree keeps its own colour; its middle is lighter and/or more translucent; its **individual outline** (every tree separately, including its trunk) stays clearly visible in the tree's original colour. Explicitly rejected: a shared border round the group, a white/pale washout ("too white"), and a hardcoded green outline band.

### Root causes found at `279d97ee`

Inspecting [turntable.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js) and the real-browser screenshots at `279d97ee` (`B-cycle0-firm-crop.png`, `B-cycle0-zoom-subtle-crop.png`, `B-cycle0-open.png`) revealed **four compounding causes**:

1. **Sparse radial band on needle cards (`turntable.js:806-831` at `279d97ee`):** The per-instance sideways-distance vertex shader (`vGhostSide` over the 80th-percentile `radialProfileOf`) only operated on existing leaf-card fragments between 68% and 92% of the horizontal radius. Along conifer crown edges, leaf cards are sparse and gappy, so making those few tips opaque produced a faint broken halo rather than a continuous silhouette. Crown apexes, skirts, and jutting branch tips were missed, and narrow trunks (~2–5 CSS px wide) collapsed to ~1 subpixel of edge.
2. **Linear-space white lift turned conifers grey (`turntable.js:827` at `279d97ee`):** `mix(outgoingLight, vec3(1.0) - (vec3(1.0) - outgoingLight) * (1.0 - 0.15), ...)` added `0.15` in **linear** light to dark Sitka foliage (`~(0.015, 0.045, 0.012)` linear), producing `~(0.163, 0.188, 0.160)` linear ≈ `sRGB(112, 120, 111)` — a desaturated grey mist that washed out each tree's green hue.
3. **Zero edge-to-background luminance contrast (`turntable.js:826-829` at `279d97ee`):** The edge used untouched shadowed `outgoingLight` (`~sRGB(25, 45, 22)`), which blended invisibly into dark shadowed stand trees and forest floor behind it.
4. **Shared depth pass erased overlapping tree boundaries (`turntable.js:1017-1078` at `279d97ee`):** Drawing every ghost batch's `ghostDepth` (`renderOrder: 33`) before `ghostColour` (`renderOrder: 34`) caused overlapping see-through trees to occlude each other's edges and trunks without drawing any separating contour between trees.

### Fix implemented (`8a4c12d7`)

Replaced the radial sideways shader hack with a **WebGL2 offscreen per-tree silhouette pass** in [turntable.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L811-L1320) driven from [adapter.js:479-492](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L479-L492):

- **Two offscreen ghost-only scenes & render targets (`colorRT` + `idRT`, allocated lazily and disposed once on close):**
  - `ghostScene` renders only the see-through trees (near neighbours + `faded` in-the-way trees) into `colorRT` (`HalfFloatType` when supported, else `UnsignedByteType`) with a hardware `DepthTexture`, using opaque clones of the stand's exact lit materials (`alphaTest` intact, matching stand sun/sky/fill lights). Overlapping leaf cards z-buffer cleanly inside each tree with zero double-haze.
  - `ghostIdScene` renders the exact same shared geometries and shared `instanceMatrix` buffers (zero mutation of shared stand geometry) using lightweight unlit GLSL3 ID shaders (`createGhostIdMaterial`) that encode `code = uIdBase + gl_InstanceID` into `(R, G)` and `isTrunk` (`p.node === 'Trunk'` or `^trunk[:\-]`) into `B`. All primitives of a tree share one tree ID, while every tree gets a distinct ID.
- **Single hardware-depth-tested fullscreen composite quad (`createGhostCompositeMaterial`, `renderOrder = INSPECTION_ORDER.ghostColour`):**
  - Sets `gl_FragDepth` from `colorRT.depthTexture` with `depthTest: true, depthWrite: false`, so the solid Crop Tree, solid competitors, and foreground solid stand trees occlude see-through trees and their outlines cleanly.
  - **Pinhole-resistant per-tree crown contour:** Scans an 8-direction inner ring (`1.85` CSS px) for tree-ID boundaries (empty space OR a closer front tree overlapping a back tree) and verifies them against a 12-sample outer context ring (`4.5` / `7.4` CSS px, threshold `0.30`). Internal 1–2 px gaps between needle cards stay clean (no speckle), while every individual tree's sides, spire tip, skirt, and overlap boundary over neighbour trees gets a crisp continuous contour — never a merged group border.
  - **Dedicated trunk contour:** Pixels matching `isTrunk` get a crisp `1.5` CSS px bark-coloured silhouette so thin stems stay clearly legible at every zoom.
  - **Own-colour fidelity & contrast:** `ownInteriorColor` scales linear RGB multiplicatively (`1.55×`), keeping conifer interiors a lighter translucent green (not grey/white). `ownOutlineColor` lifts dark shadowed edge pixels proportionally in each tree's exact own RGB hue up to `edgeMinLuma` (`0.095` foliage, `0.071` bark) with mild chroma preservation, so dark Sitka greens and warm bark browns read clearly against both dark shadowed forest and brighter floor circles, and oak/beech/birch/pine automatically inherit their own colours. Outline opacity scales `0.88 / 0.94 / 1.0` across Subtle 25% / Medium 40% / Firm 55%, while `uProgress = 0` matches the stand pixel-for-pixel.
- **Shader warm-up & resource safety:** `prepareInspection` pre-compiles `ghostScene` and `ghostIdScene` via `layer.warmShaders(renderer, camera)`. `renderOffscreen` is a safe no-op for stub renderers without `setRenderTarget`, resizes render targets in place, and every owned geometry, material, light, render target, depth texture, and instance buffer is registered with `createResourceTracker` and disposed once on close.

### Before / after visual evidence (local throwaway captures, not committed)

- **Before (`279d97ee`):**
  - `C:\Users\hp\AppData\Local\Temp\ccf-flyin\out\B-cycle0-zoom-subtle-crop.png` and `B-cycle0-firm-crop.png`: see-through Sitka crowns appear as desaturated grey-green hazy blobs merging together; individual crown edges and trunks are barely distinguishable even at Firm 55%.
  - `C:\Users\hp\AppData\Local\Temp\ccf-flyin\out\B-cycle0-open.png`: at full-stand zoom, see-through trees nearly disappear into the dark stand.
- **After (`8a4c12d7`):**
  - `C:\Users\hp\AppData\Local\Temp\ccf-r3-driver\out\B-cycle0-zoom-subtle.png` / `B-cycle0-zoom-subtle-crop.png`: airy 25% green translucent interiors let floor circles and stems read clearly while every individual tree crown and warm brown trunk keeps a crisp own-colour outline.
  - `C:\Users\hp\AppData\Local\Temp\ccf-r3-driver\out\B-cycle0-medium.png`: balanced 40% translucent body with stronger individual contours.
  - `C:\Users\hp\AppData\Local\Temp\ccf-r3-driver\out\B-cycle0-firm.png` / `B-cycle0-firm-crop.png`: unmistakable, crisp individual Sitka-green crown outlines (including across overlapping trees) and warm bark trunk silhouettes, zero internal needle speckle, zero white washout, and clean depth occlusion behind the solid Crop Tree and competitors 1–5.
  - `C:\Users\hp\AppData\Local\Temp\ccf-r3-driver\out\B-cycle0-open.png`: individual see-through crowns and trunks remain immediately legible even at default stand zoom.
  - `C:\Users\hp\AppData\Local\Temp\ccf-r3-driver\out\B-after-cycles.png`: stand fully restored after 20 open/close cycles.

---

## Scope and Commits Reviewed

| Item | Value |
|---|---|
| Reviewer | Gemini 4 Neon (independent reviewer + bounded fixer) |
| Feature branch | `feat/multi-2d-instand-crop-flyin-v1` |
| Last approved commit (R2) | `98d9964b` |
| Unreviewed commits audited | `01922e2d`, `de5cbe4c`, `b55bf786`, `4a8ab576`, `d0738385`, `4b22c408`, `279d97ee` |
| Bounded fix commit pushed | `8a4c12d7963cc32e021e48415ae3ae0cd7976240` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Frozen `.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |

Files audited across `98d9964b..8a4c12d7`: `src/Ui/multi/map/view25d/turntable.js`, `src/Ui/multi/map/view25d/adapter.js`, `src/Ui/multi/map/view25d/geometry.js`, `src/Ui/multi/main.js`, `src/Ui/multi/multi.html`, `tests/crop-turntable/turntable.test.mjs`, `tests/view25d-slice/test-instand-inspection.mjs`, and `Docs/Handoffs/MultiRack-Simulation-20261208/instand-crop-flyin/BUILD-HANDOFF.md`. Zero forbidden paths touched; zero new dependencies; zero forestry maths in JS; one `<script type="module">` and zero inline `style=` in `multi.html`.

---

## Findings Since `98d9964b`

| # | Severity | Location | Finding | Status |
|---|---|---|---|---|
| R3-1 | **High** | `turntable.js:44`, `turntable.js:806-908` (`279d97ee`) | See-through outlines illegible even at Firm 55% due to sparse radial band on needle cards, linear-space white lift turning dark conifers grey, zero edge luminance contrast against dark forest, and shared depth buffer erasing overlap boundaries. | **Fixed in `8a4c12d7`** (offscreen per-tree ID + depth + lit-colour silhouette pass). |
| R3-2 | **Medium** | `adapter.js:1566-1575` (`279d97ee`) → `adapter.js:1575-1580` (`8a4c12d7`) | **`overhead` flag & `minPolarAngle` desync on close in `keepCamera` mode:** Opening inspection in 2.5D while in Overhead mode (`T`), tilting down with mouse or `ArrowDown`, and closing kept the tilted camera (by design) but unconditionally restored `overhead = ins.saved.overhead` (`true`) and `controls.minPolarAngle = OVERHEAD_POLAR_RAD`. Pressing `T` afterwards snapped angled-to-angled instead of overhead. | **Fixed in `8a4c12d7`** (`finishCropInspection` now syncs `overhead` and `controls.minPolarAngle` from actual `polarNow().phi` when `keepCamera` is true; covered by U25 section 6c(e)). |
| R3-3 | **Low** | `adapter.js:1298-1299` (`279d97ee`) → `adapter.js:1301` (`8a4c12d7`) | **Leftover `renderOrder: INSPECTION_ORDER.background` on management-marks fader:** After follow-up 3 narrowed `fader` to management marks (`mg-*`, `crop-halo`) only, passing `renderOrder: 40` was leftover from whole-forest fading and briefly raised fading marks above footprints (30) and ghosts (34) while keeping `depthWrite` on during the 0.9 s transition. | **Fixed in `8a4c12d7`** (removed `renderOrder` option from `attachInspectionScene`'s marks-only fader; `createMaterialFader`'s option stays intact and unit-tested). |
| R3-4 | **Low** | `main.js:364`, `multi.html:762,766` | **Stale "fly-in / glide back" wording:** Screen-reader announcement (`"Flying in to Crop Tree … Esc or Close glides back"`) and bar hint/title still describe camera flight, even though opening/closing in 2.5D (now the default) fades in place without moving the camera. | **Not fixed** (non-blocking copy polish; easy follow-up if desired). |
| R3-5 | **Low / Info** | `adapter.js:1485-1488` | **Initial orbit pivot in `keepCamera` mode:** Because opening in 2.5D does not move the camera at all, `controls.target` remains at the player's previous stand focus until **Whole trees** or **Floor close-up** is pressed; immediate dragging/arrows therefore orbit around that previous stand point rather than the Crop Tree. Inherent geometric trade-off of zero camera movement on open. | **Not fixed** (by design for no-move open; see improvement ideas below). |
| R3-6 | **Verified OK** | `geometry.js:3685-3720,3842-3848`, `turntable.js:730-795` | **`createAssetTreeLayer.setHidden` & `createStandTreeHider`:** Rewrites instance buckets cleanly, preserves `hidden` across `updateLod()` calls while inspecting, invalidates raycast bounding volumes on `pickMeshes`, and restores every matrix and batch cleanly on `restore()`. | **Verified clean.** |
| R3-7 | **Verified OK** | `turntable.js:305-384`, `adapter.js:1265-1281` | **Blockers (`blockingTreeIds`) & live refresh:** Orthographic ray-cylinder test over inner floor rings (`R/3`, `2R/3`) plus solid stems/crown sides correctly keeps the outermost ring drawn, re-picks on ≥ 1° camera change, and avoids rewriting unchanged blocker sets. | **Verified clean.** |
| R3-8 | **Verified OK** | `main.js:34,2047-2050`, `multi.html:718-719` | **2.5D default & 2D button removal:** Switches once on first woodland draw (`stand25dDefaultTried`), falls back cleanly to 2D on WebGL2 unavailable/context loss without looping; keeping the single `2.5D` button lets a user retry after context loss. | **Verified clean.** |

---

## Gate Results (Verbatim)

Run from `Tools/MultiRackSitkaP1Lab` in WSL Ubuntu (`.NET SDK 8.0.134`, Linux Node `v22.22.1`) at `8a4c12d7`:

1. **Release build** (`$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`):
```text
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

2. **Module graph** (`$HOME/.local/node/bin/node build/2d-gate/module-graph.mjs`):
```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

3. **Turntable unit tests** (`$HOME/.local/node/bin/node tests/crop-turntable/turntable.test.mjs`):
```text
crop-turntable: 43 checks PASS
```

4. **2.5D slice suite** (`SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh /tmp/ccf-r3-evidence`):
```text
PASS U25 test-instand-inspection.mjs (INSTAND-INSPECTION PASS: 78 assertions)
OVERALL: PASS (25 passed, 0 failed)
```

5. **Diff hygiene, `.p0ref`, `origin/main`, protected ports:**
```text
git diff --check -> exit 0 (no output)
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
bdeb6a324acaf4129c10fb0846faac8b64974360	refs/heads/main
PROTECTED_PORTS_FREE (33767, 43649, 46593)
```

6. **Real-browser headless Edge smoke (SwiftShader WebGL2, 1600×900, CDP, Release build, throwaway driver outside repo):**
```text
B prepared in 53.7 ms
PASS B4 20 cycles: GPU geometries and textures flat from cycle 1 to cycle 20 (no per-cycle leak)  {"beforeAny":{"geometries":67,"textures":22},"afterCycle1":{"geometries":72,"textures":22},"afterCycle20":{"geometries":72,"textures":22}}
PASS B5 scene children back to the stand + surround only  {"before":7,"after":7}
PASS B6 stand frame time after the cycles is in line with before (median of 8)  {"beforeMs":1606.5,"afterMs":1616.3999999985099}
PASS B7 Crown opacity toggle still works after closing
PASS B8 tree picking (raycast) still hits trees after the cycles  {"treeHits":14}
PASS B9 WebGL error state clean
PASS Z console: no errors, warnings, 4xx/5xx  []
SUMMARY 17/17 PASS
```

**Unverified / skipped as requested:** Real hardware GPU timing (only SwiftShader was tested in headless Edge), multi-species mixed woodland browser screenshot (only the default all-Sitka woodland was driven; multi-species colour preservation is verified by shader design and Node tests), touch/pinch input, full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, and Unity.

---

## Ideas to Improve the General Approach (Suggestions Only — Not Implemented)

1. **Direct competitor click-to-toggle while inspecting (interaction):** Right now the right-hand tree card and canvas picking are completely `inert`/disabled during inspection, so after inspecting the crowns and floor overlaps the player has to close inspection just to tick competitors 1–5 for the Fell draft. Allowing click-to-toggle on the solid competitors (or leaving ONLY the Competitors checkboxes active, with an optional instant preview where ticked competitors turn lightly hatched/faded as "proposed to fell") would turn inspection from a passive viewer into a seamless crown-release decision tool — still zero forestry maths in JS, just wiring the existing `rank-toggle` intent.
2. **Smoothly re-pivot orbit on first drag / explicit "Centre on Crop Tree" cue (camera UX):** Because opening in 2.5D rightly keeps the camera motionless, an immediate drag orbits around wherever the stand camera happened to be aimed earlier (which can swing the Crop Tree off-screen if the player opened while looking across the rack). Either (a) keep panning enabled with left-drag and right-drag orbiting (matching normal 2.5D muscle memory!), OR (b) when the player clicks **Whole trees** / **Floor close-up**, frame gently around the Crop Tree and add a small tooltip noting that those buttons centre on the Crop Tree. Keeping normal 2.5D left-pan / right-orbit controls while inspecting would also remove the mode-switch surprise where left-drag suddenly orbits instead of panning.
3. **Subtle trunk X-ray peek behind a see-through tree's own crown (presentation):** Currently, where a see-through tree's dense front foliage covers its own upper stem, `colorRT` shows only the front foliage. Drawing a very faint bark-coloured trunk stem line inside `ghostScene` (or a depth-biased trunk hint pass at ~25% opacity when behind the same tree's own crown ID) would let learners trace stem straightness and crown-base height all the way up inside translucent neighbours without cluttering the view.
4. **Adaptive half-res / pixel-ratio cap on `colorRT` + `idRT` for 4K / HiDPI displays (performance):** On 2× HiDPI 4K monitors, allocating `colorRT` and `idRT` at full physical pixels (`3840×2160`) runs the 12–20 tap composite fragment shader over 8M pixels per frame. Capping the offscreen render targets to `dpr <= 1.5` (or CSS pixel resolution) while keeping `uTexelCss` exact would cut fragment bandwidth by 2–4× on high-DPI laptops with virtually indistinguishable 1.8 px outlines.
5. **Distinguish "trees in the way" vs "9.5 m near neighbours" subtly (presentation):** Today both near neighbours (which have floor circles) and distant in-the-way blockers (which do not) share identical see-through styling. Letting distant blockers draw at slightly lower interior opacity (e.g. 60% of the chosen ghost strength) while keeping their crisp own-colour outlines would make the 9.5 m neighbourhood read immediately apart from foreground cutaway trees.
6. **Clean up stale copy and tutorial references (polish):** Update the remaining "fly in / glide back" copy in `main.js:364` and `multi.html:762,766` to match the no-camera-movement 2.5D behaviour, and (in a separate authorised packet) update `tutorial/lessons/01-reading-releasing.js` which still references the removed 2D view button and W/N/S/E pad.

INTEGRATION DECISION: APPROVE
