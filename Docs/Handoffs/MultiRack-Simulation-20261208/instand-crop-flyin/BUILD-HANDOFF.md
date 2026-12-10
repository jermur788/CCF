# Build handoff: Crop Tree inspection inside the live 2.5D stand view

**Status:** implemented, required gates passed, real-browser smoke passed. **Not merged. Not independently reviewed yet.**

| | |
|---|---|
| Branch | `feat/multi-2d-instand-crop-flyin-v1` |
| Base | `503556ee737b166789fbb439a58581877d40197c` (`origin/integration/2d-sim` at build time) |
| Feature commits | `738b843a` (feature) and the framing / handoff commit after it (see `git log 503556ee..HEAD`) |
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-InStandCropFlyIn-20261208` |
| P0 reference | `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (git-ignored, unchanged, not committed) |
| Protected | `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched |
| Builder | Claude Opus 5.5 |

## What changed for the player

The separate turntable pop-up (its own WebGL canvas with placeholder cone trees) is gone. **Inspect in the stand** on the Crop Tree card now flies the stand's own camera onto the selected Crop Tree:

- **From 2.5D:** the current camera (target, angles, zoom) is saved. One eased flight of about 1.1 s glides down and slightly around onto the tree.
- **From flat 2D:** the page switches to the 2.5D view, starts straight overhead (turned like the 2D map, west up), glides in, and returns to 2D after the glide back.
- **Inside the stand:**
  - The real 3D trees are used. The Crop Tree and its engine-ranked competitors stay solid.
  - Living non-competitors within 9.5 m (all drawn racks, one shared coordinate frame) become faint silhouettes of the same models: Subtle 10% (default), Medium 16% or Firm 22%.
  - Each of those trees gets its true engine crown-radius footprint on the floor, laid on the drawn ground relief, plus a dark stem-contact dot.
  - Nearby cut stumps stay. Distant trees, markers and the countryside surround fade out.
  - The forest floor, the racks and the stand's engine competitor badges (1–5, engine order) stay.
- **Controls:** drag (either mouse button) or ←/→ to walk round, ↑/↓ to look from higher or lower, wheel or +/− to zoom, and Whole trees / Floor close-up.
  - **Esc** or **Close** glides back to the saved view and restores everything.
  - Esc mid-flight turns the flight round from where the camera is. A second Esc lands at once.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, the view snaps in and out.
- **Panels while inspecting:** the left tools rail, the right tree card with its competitor list, and every other map pill stay in place but are `inert`. Page shortcuts, picks, hover, quick marks and page camera buttons do nothing.
- **Framing:** the Crop Tree is framed in the part of the map those pills leave uncovered (a camera view offset; the camera still orbits the tree itself).

Presentation only (D-020): zero forestry, spacing, competition or money maths in JS. Screen copy says "rack".

## Files

| File | Change |
|---|---|
| `src/Ui/multi/map/view25d/turntable.js` | Keeps the pure display model (`buildTurntableModel`, `contextCaveat`, constants, key mapping, resource tracker). Adds:<br>• orthographic framing (`inspectionFraming`)<br>• the flight path (`easeInOutCubic`, `flightPose` with shortest turn and geometric zoom, `returnDurationMs`)<br>• `createMaterialFader` (fade by material, exact restore)<br>• `createInspectionLayer` (solid and two-pass ghost tree copies on the stand's own geometry with cloned materials; conformed footprints, rims and stem dots)<br>Removes the canvas, renderer, OrbitControls, perspective camera and cone scene. |
| `src/Ui/multi/map/view25d/adapter.js` | Adds the inspection controller and six optional renderer methods: `openCropInspection`, `closeCropInspection`, `setCropInspectionGhost`, `setCropInspectionView`, `stepCropInspectionCamera`, `getCropInspectionState`. Also adds `isInspectionFloorObject` and `inspectionInsetsOf`, plus `cropInspection` diagnostics.<br>While open: no pan clamp, input gated, stand LOD held still.<br>A stand rebuild or hedgerow rebuild mid-inspection detaches (exact restore) and reattaches.<br>`destroy` cleans up silently. |
| `src/Ui/multi/main.js` | Replaces the overlay controller: opener sync, 2D→2.5D switch, `inert` panels, inset measurement, Esc / Tab trap / camera keys, return to 2D, context-loss cleanup. |
| `src/Ui/multi/multi.html` | Opener renamed `#crop-inspect-open`. The full-window `#turntable-overlay` is removed. A compact floating `#crop-inspect-bar` sits inside `#map-pane`. Still one module `<script>` and no `style=` attributes. |
| `src/Ui/multi/multi.css` | Turntable overlay rules replaced by the floating bar rules (file end unchanged, no trailing LF). |
| `tests/crop-turntable/turntable.test.mjs` | Rewritten: 37 checks. |
| `tests/view25d-slice/test-instand-inspection.mjs` (new, U25) and `run-view25d-slice-linux.sh` | Mounted-adapter test: 50 assertions. |

Not touched: `surround.js` (the adapter fades the surround group as a whole, so no hook was needed), `geometry.js`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj` and `module-graph.mjs`. `turntable.js` is still a served module and still the one lazy import allowed besides the adapter. Nothing under `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**` or `Docs/Project/**` was touched.

## Design notes for the reviewer

- **Why copies, not per-tree opacity:** stand trees are shared `InstancedMesh` batches (one material per species / LOD / primitive), so one tree cannot be faded on its own. The inspection layer redraws the kept trees as new instanced batches on the **same shared geometry** with **cloned materials**. The clones share the textures, and a hooked material keeps its `onBeforeCompile`. The whole stand fades through its own materials.
  - Solid copies sit exactly on top of their fading stand twins, so nothing visibly changes for them.
  - Ghosts cross-fade in as their twins fade out.
- **Ghosts in two passes:** a depth-only pass (`colorWrite: false`, keeps the leaf cut-out), then the colour pass at the ghost opacity. Overlapping leaf cards therefore do not pile up into a dark crown. The cut-out threshold scales with the opacity, as in the stand's own crown-opacity aid.
- **Fader:** records each touched material once: `transparent`, `opacity`, `depthWrite`, `alphaTest`.
  - It also records the visibility of every drawn object.
  - It never touches kept (floor) objects, materials a kept object also uses, or already-hidden objects (pick proxies, empty LOD batches).
  - `restore()` is exact and runs once.
  - Stand LOD is frozen while inspecting, so LOD visibility cannot drift.
- **Shadows:** the shadow map is re-rendered when the stand goes fully out or starts back, and again on close.

## Gates (run from `Tools/MultiRackSitkaP1Lab`; Linux node `~/.local/node/bin/node` v22.22.1, `~/.dotnet/dotnet` 8.0.134)

1. `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`: **PASS, 0 warnings, 0 errors**.
2. `node build/2d-gate/module-graph.mjs`: **PASS** (41 modules, acyclic, one module script tag; no check changed).
3. Unit tests:
   - `node tests/crop-turntable/turntable.test.mjs`: **37 checks PASS**.
   - `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence dir>`: **OVERALL PASS (25 passed, 0 failed)**, including U25 (50 assertions).
   - At base `503556ee`, the same runner gave 24/24 and the old turntable test 30/30.
4. Repository and environment checks:
   - `git diff --check`: clean.
   - `.p0ref` sha256 unchanged (`9a99f781…34b3`).
   - Ports `:33767`, `:43649` and `:46593` free.
   - `origin/main` = `bdeb6a32`.
5. **Skipped on purpose:** full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity.

## Extra verification: real browser (not a gate; throwaway driver outside the repo, not committed)

Headless Microsoft Edge with SwiftShader WebGL2 at 1600×900, CDP, Release build, default woodland ("Just Show Me the Controls"). The Crop Tree was marked with the real `#crop-button`. Result: **21/21 PASS**.

- **Fresh session:** a fresh 2D session loads no Three.js. A plain tree has no opener. The opener appears once the Crop Tree report loads.
- **From 2D:**
  - The page switches to 2.5D with one stand canvas only. Focus goes to Close, `#side` is inert and the opener is hidden.
  - The flight lands with 5 solid trees, 2 ghosts and 7 footprints and dots. The fader holds 55 objects and 22 materials. `gl.getError() = 0`.
  - → walks 15°, and W (Work Plan) does nothing. Firm and Floor close-up switch.
  - Esc glides back to flat 2D with focus on the opener.
- **From 2.5D:** Esc mid-flight then a second Esc leaves the camera position and zoom exactly as before.
- **20 open/close cycles through the real buttons:**
  - The camera comes back exactly, and the scene ends with the same 7 children.
  - GPU geometries go 64 → 69 on the first open: a one-time upload of the stand's own LOD 0 / LOD 1 tree models, which are shared and cached. They then stay flat at 69 from cycle 1 to cycle 20. Textures stay at 21.
  - Stand frame time is unchanged (median of 8 SwiftShader frames: 1127 ms before, 1125 ms after).
- **After closing:** crown opacity toggles and raycast picking hits trees. No console errors, warnings, 4xx or 5xx at any point.
- **Screenshots** (reviewed, local only): Whole trees shows all trees and the 1–4 badges inside the free area. Floor close-up shows gold, tinted and neutral footprints on the relief with dark stem dots and faint ghost trunks.

Not verified: a real GPU (only SwiftShader), touch / pinch, and very old browsers without `inert`.

## Local launch for a browser playtest (before combine)

```bash
cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-InStandCropFlyIn-20261208/Tools/MultiRackSitkaP1Lab
~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
rm -rf /tmp/flyin-fixture && cp -r fixtures/derived /tmp/flyin-fixture
~/.dotnet/dotnet src/Ui/bin/Release/net8.0/sitkap1-ui.dll /tmp/flyin-fixture
```

Open the printed `http://127.0.0.1:<port>/s/<token>/` URL with `multi` added on the end. Then:

1. Get past the introduction and choose a woodland.
2. Click a living crown, then **Retain as Crop Tree**. Once the Competitors list fills, click **Inspect in the stand**.
3. Try it from both the 2D map and the 2.5D view.

## Repair round 1 (after `INDEPENDENT-REVIEW.md` at review head `9bffe957`: NEEDS CHANGES)

| # | Finding | Repair | Proof |
|---|---|---|---|
| 1 | High: Esc during the 2D→2.5D load reached the tree-card Escape and dropped the selection and its unsent draft. | `main.js`: while an open is still loading, the inspection owns the keyboard. Esc sets a cancel flag (and no page Escape layer or shortcut runs). The open checks the flag after each await, returns to 2D if it had switched, announces "Inspection cancelled." and refocuses the opener. | Browser R1: tick a competitor, open from 2D, press Esc at once. Selection "Rack 2 · Tree 40" and the tick both survive; the page is back in 2D. |
| 2 | High: a fast-repeating Right Arrow could pile the glide goal past 180° and turn left. | `turntable.js` `keyGlideAzimuth`: the next goal is measured from the camera's current azimuth (remaining turn + step), capped at ±90° (`MAX_KEY_GOAL_AHEAD_RAD`). The eased glide's short-way-round turn is therefore always in the key direction. | Unit check over 60 repeats in both directions. U25: 30 repeats at 30 ms give 0 backward frames. |
| 3 | Medium: racks the stand does not draw fed footprints and dots without tree models, and a later rack change kept a stale model. | `main.js` `cropInspectFrameData` takes items only from the racks the stand draws (`frame.visibleAreas`, else the active rack). Undrawn racks give no items, so the context reads incomplete and the caveat shows. `adapter.js` records the drawn-rack key on open. If a rebuild draws other racks, the inspection closes at once with exact restore and reason `stand-changed`, and the page announces why. | U25 (d). |
| 4 | Medium: with "Reduce crown opacity" on, the solid copies inherited the 36% crowns. | `adapter.js` pauses the aid (`primitives.setCrownOpacity(false)`) before the fader records and the layer clones, and switches it back on after the exact restore. The button stays pressed and inert meanwhile. | U25 (a): solid crown copies at opacity 1, opaque, writing depth. After close the aid is back at 36% and every material and the camera are exact. |
| 5 | Medium: fading foreground trees still wrote depth and hid floor marks and ghosts until they vanished. | `createMaterialFader`: while the amount is below 1, faded materials write no depth; `restore()` puts `depthWrite` back exactly. | Unit fader check. U25 (c): mid-flight trunk is see-through with depthWrite false; after close it is opaque with depthWrite true. |
| 6 | Low: context loss dropped keyboard focus. | `main.js`: the context-loss fallback refocuses the opener after the switch to 2D when an inspection was open. | Source (context loss not forced in this round). |

Gates after the repair:
- Release build: 0 warnings, 0 errors.
- Module graph: PASS.
- `turntable.test.mjs`: 38 checks PASS.
- Slice runner `SKIP_DRIVE=1`: 25/25, with U25 at 60 assertions.
- `git diff --check`: clean.
- `.p0ref`: unchanged.
- Protected ports: free.

Real-browser smoke re-run (same throwaway driver plus R1): **22/22 PASS**. GPU geometries stay flat from cycle 1 to cycle 20 (69), and the console stays clean.

## Repair round 2 (owner-approved; after `INDEPENDENT-REVIEW-R1.md` at review head `4c40d59d`: NEEDS CHANGES)

| # | Finding | Repair | Proof |
|---|---|---|---|
| R1-1 | Medium: when an inspection opened from flat 2D, a rack change threw during the return to 2D. The close callback ran inside the stand rebuild; the page's switch to 2D destroyed the renderer, and the rebuild then read `currentBuild.bounds`. | `adapter.js` `finishCropInspection` tells the page in a microtask, after the current call stack (every close path, so the page always hears it the same way). The rebuild also returns if its build has gone. | U25 9(a): an `onEnd` that destroys the renderer, fired by a rack-change rebuild, does not throw. The callback arrives once, after the render, with reason `stand-changed`. |
| R1-2 | Medium: one Left press while a fast Right turn was still pending finished the right turn (+72.63°). | `turntable.js` `keyGlideAzimuth`: a step against the turn still to go drops that turn. The opposite arrow then turns its own way from where the camera is. | Unit check. U25 9(b): 12 fast Right repeats, then one Left, turns exactly −15.00°. |

Gates after round 2:
- Release build: 0 warnings, 0 errors.
- Module graph: PASS.
- `turntable.test.mjs`: 38 checks PASS.
- Slice runner `SKIP_DRIVE=1`: 25/25, with U25 at 64 assertions.
- `git diff --check`: clean.
- `.p0ref`: unchanged.

Browser smoke re-run: **22/22 PASS**, including R1. GPU geometries stay flat at 69 from cycle 1 to cycle 20.

## Owner playtest follow-up (2026-12-09, after the R2 approval of `98d9964b`)

Owner feedback:
1. The first open was slow and not smooth; later opens were smooth.
2. Everything outside the near-neighbour circles vanished, leaving blank floor and mist. The owner wants it "massively faded away, but still there".

| Change | Where |
|---|---|
| **The camera waits, then flies.** The controls appear at once. The camera stays put (phase `preparing`) until the stand's tree textures finish decoding, up to `prepareMaxMs` = 1200 ms. Then one synchronous `renderer.compile` runs while the faded stand and the inspection layer sit in their mid-flight state for that single request; nothing is drawn in between. Then the flight starts. Before this, the first flight compiled every see-through stand program mid-flight, which was the stutter. `compileAsync` was tried and dropped: without `KHR_parallel_shader_compile` (SwiftShader) it throws inside Three.js. Esc while preparing closes at once. | `adapter.js` `openCropInspection` / `prepareInspection` / `closeCropInspection` |
| **Quicker flight:** 1.1 s → 0.9 s; reframe 0.45 s → 0.38 s. | `turntable.js` `INSPECTION_DISPLAY` |
| **Background stays faint.** Every faded object keeps `backgroundOpacity` = 12 %: other trees, deadwood, regeneration and the countryside surround. Management marks, halos and contact shadows still go to 0 (`inspectionFadeFloorOf`). | `turntable.js` `createMaterialFader` `floorOf`; `adapter.js` |
| **One even faint layer.** Faded objects are drawn after the inspection layer (`INSPECTION_ORDER.background` = 40, below the badges at 45) and keep writing depth. Each faint tree is therefore one even layer, not a pile of see-through leaf cards, and it can never hide the footprints or ghosts. Original render orders are restored on close. | fader `renderOrder` option |
| **No shadows from faint trees.** Halfway in, the faint trees stop casting shadows (the solid copies keep theirs). Halfway out they start again, and close restores each object's own setting. | fader `setCastShadows` |

Checks:
- `turntable.test.mjs`: 39 checks PASS.
- U25: 72 assertions, including preparing, Esc while preparing, the warm-up seeing the mid-flight state, faint background trees and surround, no faint-tree shadows, and background draw order.
- Slice runner: 25/25.
- Release build: 0 warnings, 0 errors.
- Module graph: PASS.
- Headless Edge smoke: 23/23. Screenshots show faint stand and hedgerow trees behind the solid Crop Tree group. The console is clean, and GPU geometries stay flat at 69 over 20 cycles.

Not verified: real-GPU timing. In software WebGL the first open from 2D spent about 3.2 s preparing: texture decode plus a CPU shader compile, slowed by about 1 s software frames. On a real GPU this should be much shorter, but it was not measured.

Not independently re-reviewed since `98d9964b`.

## Owner playtest follow-up 2 (2026-12-09)

Owner feedback:
1. The camera angle should not change when "Inspect in the stand" is pressed.
2. The forest fades far too much.

| Change | Where |
|---|---|
| **The camera keeps its angle.** Opening only moves the aim to the Crop Tree and zooms; the tilt and the side the player looks from stay exactly as they were. The 20° approach turn and the fixed 62° / 48° opening tilts are gone; `inspectionFraming` takes the camera's own angle and frames the group for it (62° / 48° remain only as a fallback when no angle is given). The Whole trees / Floor close-up toggle also keeps the angle and only changes the aim height and zoom. Closing glides straight back the same way. | `turntable.js` `inspectionFraming`, `INSPECTION_DISPLAY`; `adapter.js` `inspectionPose`, `openCropInspection`, `setCropInspectionView` |
| **From 2D it stays looking straight down,** as the map was, only closing in. The orbit / arrow-key limit is relaxed to the opening angle (`ins.minPolarRad`) so a steeper-than-usual view is not tipped over on arrival; the player can still tilt with the mouse or arrows. | `adapter.js` `settleInspection`, `stepCropInspectionCamera` |
| **Background raised from 12 % to 50 %.** At 35 % the faint stand trees nearly disappeared against the dark rack floor; at 50 % the rest of the stand and the countryside read clearly but sit behind the solid Crop Tree group. Near-neighbour ghosts keep their own Subtle / Medium / Firm strengths. | `turntable.js` `INSPECTION_DISPLAY.backgroundOpacity` |

Checks:
- `turntable.test.mjs`: 40 checks PASS (new: framing keeps the given angle at 0°–79°, fits the floor disc, no approach turn).
- U25: 75 assertions (new: opening keeps polar and azimuth; Floor close-up keeps the tilt; from 2D it lands still overhead).
- Slice runner: 25/25. Release build: 0 warnings, 0 errors. Module graph: PASS. `git diff --check` clean; `.p0ref` unchanged; protected ports free.
- Headless Edge smoke: 25/25, including K1 (from 2.5D the angle is unchanged: 40° tilt / 22° side before and after) and K2 (from 2D still overhead). Console clean; GPU geometries flat at 69 over 20 cycles.

Not independently re-reviewed since `98d9964b`.

## Owner playtest follow-up 3 (2026-12-09)

Owner feedback: "what really need to happen is just the trees closest need to fade away." The whole-forest fade (12 %, then 50 %) is replaced: the rest of the stand and the countryside are drawn exactly as they are, and only the trees in the way fade.

| Change | Where |
|---|---|
| **Only trees in the way fade.** `blockingTreeIds(model, { azimuthRad, polarRad })` (pure viewing geometry) finds the other trees whose crowns hide the inspected trees or their floor from the current angle: rays from sample points (floor disc rings; Crop Tree and competitor stems and crown sides) towards the camera, tested against each other tree's crown as an upright cylinder from its recorded crown base to its top at its recorded crown radius. Orthographic camera, so it depends on the angle only. | `turntable.js` |
| **Re-picked while walking round.** Re-checked on every camera change once the angle has moved by 1°; only a changed set rewrites anything. | `adapter.js` `refreshInspectionBlockers` (from `onControlsChange`) |
| **Faded copies.** The model now lists `others` (every other living tree with a recorded size in the drawn racks). The layer builds one ghost batch pair per source for them (asset LOD 1 or the procedural batch), empty until `setFaded` packs in the trees in the way. They use the same ghost materials as the near neighbours, so the Subtle / Medium / Firm buttons apply to them too. | `turntable.js` `createInspectionLayer` |
| **The stand hands those trees over.** `createStandTreeHider` leaves the inspected and faded trees out of the stand: asset trees through a new `assetLayer.setHidden(ids)` (rewrites instance data only, like a LOD change), procedural / stump batches by zeroing those instances. `restore()` puts every instance back exactly. Pick proxies and LOD batches are never touched. | `turntable.js`, `geometry.js` `createAssetTreeLayer` |
| **Smooth hand-over.** Ghost copies start fully opaque (the stand as it was) and fade to the ghost strength with the flight, then back on close. | `createInspectionLayer` `applyGhostOpacity` |
| **Fader narrowed.** It now fades only the management marks (`mg-*`, `crop-halo`). Contact shadows, floor scatter, the surround and the hedgerow trees are no longer touched; `backgroundOpacity` is gone. | `adapter.js` `attachInspectionScene` |
| **Key copy:** "faint: other trees nearby and any tree in the way". | `multi.html` |

Checks:
- `turntable.test.mjs`: 42 checks PASS (new: trees in the way by angle, including walking round, overhead, an overhanging crown and the fixture; the stand hider hides only the given trees and restores every matrix exactly; faded copies start empty and fill or empty with `setFaded`).
- U25: 78 assertions (new: surround untouched; stand batches keep their look and shadows; exactly the inspected and in-the-way trees handed over; walking round re-picks; contact shadows stay; close restores every instance matrix exactly, checksummed).
- Slice runner: 25/25. Release build: 0 warnings, 0 errors. Module graph: PASS. `git diff --check` clean; `.p0ref` unchanged; protected ports free.
- Headless Edge smoke: 27/27. K3: from 2.5D, 29 of 237 other trees faded. K4: three Right Arrows re-picked them (46). Console clean; GPU geometries flat at 69 over 20 cycles; picking and the crown aid work after.

Not verified: real-GPU timing. In SwiftShader the first open from 2D now prepares about 4.3 s (it was about 3.3 s); from 2.5D, 0.1 s.

## Owner playtest follow-up 4 (2026-12-09)

Owner feedback: "the outer most ring of trees that is faded away can stay. I cant see the ghosted trees no matter which level of ghosting I see".

| Change | Where |
|---|---|
| **Outermost ring of the way kept.** `blockingTreeIds` samples the floor at the inner two rings (R/3, 2R/3) only, so trees that would hide just the outer edge of the floor stay drawn. From the 2.5D test view the faded set drops from 29 to 16 trees. | `turntable.js` |
| **Ghosts visible.** Ghost strengths raised from 10 / 16 / 22 % to **25 / 40 / 55 %** (labels and buttons follow), and the ghost colour pass gets a pale mist lift on its emissive term (`GHOST_TINT` `#e4ece2` × 0.55, scaled with the flight), so the silhouettes read against the dark floor and forest instead of vanishing into them. Only the inspection's clone materials are tinted; the stand's own materials never are. This deliberately changes the packet's original 10 / 16 / 22 % on owner instruction. | `turntable.js` `GHOST_OPACITY`, `GHOST_LABELS`, `GHOST_TINT`, `ghostMaterials` / `applyGhostOpacity`; `multi.html` buttons |

Superseded in part by follow-up 5 (ghost levels and colour).

Checks: `turntable.test.mjs` 42 PASS (new: a crown over only the outer floor edge stays; ghost tint on every ghost and never on the stand; the button labels match). U25 78 PASS; slice runner 25/25; Release build 0 warnings / 0 errors; module graph PASS; `git diff --check` clean; `.p0ref` unchanged; protected ports free. Headless Edge smoke 27/27; screenshots at Subtle, Medium and Firm show graded pale silhouettes.

Not independently re-reviewed since `98d9964b`.

## Next step

Independent review (GPT-6.2 Sol or Gemini 4 Neon) on a fresh read-only thread, writing `INDEPENDENT-REVIEW.md` in this folder on `review/multi-2d-instand-crop-flyin-v1`. No merge without the single integrator.

## Owner playtest follow-up 5 (2026-12-09)

Owner feedback: zoom and viewpoint still change in 2.5D when the inspection is turned on and off ("I don't want them to move at all"); ghosts too white and translucent, a greener outline would help; no changes or tests to the 2D version; remove the 2D button and make 2.5D the default.

| Change | Where |
|---|---|
| **No camera movement in the stand view.** Opened from 2.5D (`keepCamera`), the open and close are fades only: `flyInspection(ins, null, null, …)` never touches the camera, there is no picture shift (view offset) and no change to the tilt limits. On close the camera stays where the player left it; only the orbit point is slid along the line of sight onto the ground (`settleTargetOnGround`, invisible in an orthographic view) so the stand view's ground snap can never shift the picture afterwards. Orbit, zoom and Whole trees / Floor close-up still move the camera when the player asks. Asset LOD now keeps updating while inspecting (the fader no longer touches LOD batches). The from-2D fly-in path is unchanged. | `adapter.js` |
| **Ghosts greener and more solid.** Levels 25 / 40 / 55 % → **40 / 55 / 70 %**; tint `#b4e09a` × 0.5 (was pale `#e4ece2`). | `turntable.js` `GHOST_OPACITY`, `GHOST_LABELS`, `GHOST_TINT`; `multi.html` |
| **Green outline.** Two extra passes per ghost batch with two shared plain materials (two simple shaders in all): a stencil pass marks each ghost's full silhouette (every leaf card, so the gaps between leaves count), then a flat green band (`#3f9a3a`, 90 %) of the same models grown 5 % across / 2 % up about their centre is drawn only outside that silhouette. Ghosts that touch share one outline round the group. Needs a stencil buffer: `stencil: true` on the WebGL2 context and renderer. | `turntable.js` `GHOST_OUTLINE`, `INSPECTION_ORDER.ghostStencil` / `ghostOutline`; `adapter.js` |
| **2.5D is the default; no 2D button.** The page switches to the 2.5D stand view once, the first time a woodland is drawn. The 2D button is removed (the 2.5D button stays). The flat 2D map remains only as the fallback when WebGL2 is unavailable or the context is lost. No 2D renderer code or 2D tests were changed. | `main.js`, `multi.html` |

Checks: `turntable.test.mjs` 42 PASS (ghost levels; stencil, outline and colour passes; shared outline / stencil materials; outline grown about the model centre; no outline at progress 0). U25 75 PASS (opening and closing in the stand view leave the camera unchanged, the aim only slides along the line of sight; insets never shift or re-zoom). Slice runner 25/25; Release build 0 warnings / 0 errors; module graph PASS; `git diff --check` clean; `.p0ref` unchanged; protected ports free. Headless Edge smoke 17/17 (the from-2D steps were dropped from the throwaway driver): 2.5D by default with no 2D button; K1 open does not move the camera; K5 close does not move it; 20 cycles leak-free; console clean.

Not changed (outside the write fence): the tutorial text in `tutorial/lessons/01-reading-releasing.js` still mentions the 2D map and its W/N/S/E pad.

Not independently re-reviewed since `98d9964b`.

## Owner playtest follow-up 6 (2026-12-09)

Owner feedback: not the intended look ("maybe it's because of the word ghosted"); trees need not be white, just at least partly translucent; the green border round the group makes no sense; every tree's own outline, trunk included, should be visible; the tree keeps its colour, a lighter shade or more translucent, except its outline, which keeps its original colour.

| Change | Where |
|---|---|
| **Green outline, stencil passes and tint removed.** `turntable.js` and its unit test were taken back to `4a8ab576` (this round's earlier changes there were the ghost look only), and the WebGL stencil buffer options came out of `adapter.js` again. The camera-stays-put and 2.5D-default changes from follow-up 5 are kept. | `turntable.js`, `adapter.js` |
| **See-through look with each tree's own outline.** `addGhostEdge` adds a few lines to the copy's lit fragment shader (after any shader change the material already has): where the surface turns away from the camera (view-space normal against the view direction; `GHOST_EDGE` start 0.25 → end 0.6) the opacity rises to fully solid in the tree's own colour, so trunk sides and crown edges outline each tree; the middle stays at the see-through strength and is lifted 15 % towards white (a lighter shade of the same colour). No tint. Both come in with the flight (at progress 0 the copies match the stand trees). Unlit materials keep a plain see-through look. | `turntable.js` `GHOST_EDGE`, `addGhostEdge`, `applyGhostOpacity` |
| **Strengths 25 / 40 / 55 %** (the opacity of each tree's middle). | `GHOST_OPACITY`, `multi.html` |
| **Wording:** the bar reads "See-through" instead of "Ghosts"; key "see-through: other trees nearby and any tree in the way". | `multi.html` |

Checks: `turntable.test.mjs` 42 PASS (own colours kept, edge shader on every copy, outline solid and middle lighter once arrived, identical to the stand at progress 0, stand materials untouched). U25 75 PASS; slice runner 25/25; Release build 0 warnings / 0 errors; module graph PASS; `git diff --check` clean; `.p0ref` unchanged; protected ports free. Headless Edge smoke 17/17 (open and close do not move the camera; console clean; 20 cycles leak-free).

Not independently re-reviewed since `98d9964b`.

## Owner playtest follow-up 7 (2026-12-09)

Owner feedback: even at the highest setting the outlines of the individual trees are basically impossible to see.

Cause: the follow-up 6 outline came from surface normals, and on needle leaf cards (facing every way) that gives scattered speckle, not an outline.

| Change | Where |
|---|---|
| **Outline from each tree's shape.** The see-through copy's vertex shader measures each point's sideways distance (across the view) from the tree's own centre line - per instance, from the instance matrix - over the model's width at that height. Points from 68 % to 92 % of the way out turn solid in the tree's own colour, so every tree, trunk included, has a band down both sides; it does not depend on leaf-card directions and holds where trees overlap. Straight down it becomes a ring round each crown. | `turntable.js` `addGhostEdge`, `GHOST_EDGE` |
| **Width profile per model.** `radialProfileOf(geometry)`: 12 height bands, each the 80th percentile of the points' distances from the centre line (leaf cards reach well past the needles drawn on them, so the widest point would put the band outside the needles); the centre line is the model's origin (trees stand on their trunk) when it lies well inside the model. One copy material per stand material and model, same shader program. | `turntable.js` |

The band position was checked with a throwaway build that painted it red (not committed).

Checks: `turntable.test.mjs` 42 PASS (width profile of a cone: widest at the base, narrowing upwards, never zero; outline shader per copy with the 12-band profile). U25 75 PASS; slice runner 25/25; Release build 0 warnings / 0 errors; module graph PASS; `git diff --check` clean; `.p0ref` unchanged; protected ports free. Headless Edge smoke 17/17 (throwaway driver made tolerant of slow software frames around Esc).

Not independently re-reviewed since `98d9964b`.

## Owner follow-up 8 (2026-12-10): Neon's suggestions, one strength, ring colours / reach, slimmer candidate rings

Builds on the R3 review fix (`8a4c12d7`, INDEPENDENT-REVIEW-R3 APPROVE). Owner direction: tick competitors with the keyboard; keep only the 25 % look; adopt all of Neon's suggestions, with trees only in the way just subtly fainter; plus the "Stand Inspector ring colours, reach & candidate ring thickness" handoff.

| Change | Where |
|---|---|
| **1-5 tick competitors while inspecting** (the same `toggleCompetitorRank` path as outside; shared `tickCompetitorByKey`). A tick changes the frame's draft, the stand rebuilds and re-attaches the inspection, which now takes `proposedIds` from the frame: ticked competitors are drawn see-through (as they would be once felled), keep their rank-coloured ring and badge; untick brings them back solid. | `main.js` `onCropInspectionKey`, `tickCompetitorByKey`; `adapter.js` `attachInspectionScene`; `turntable.js` `inspectionTreeSets(model, proposedIds)`, `createInspectionLayer({ proposedIds })` |
| **One strength (25 %)**: Subtle / Medium / Firm buttons removed; `GHOST_OPACITY = { subtle: 0.25 }` (table shape kept). Hint updated ("Left-drag to pan · right-drag or ← → to walk round · … · 1–5 tick a competitor · Esc or Close to finish"); key names the ring colours. | `turntable.js`, `multi.html`, `main.js` |
| **Usual 2.5D mouse controls while inspecting** (keepCamera): left-drag pans, right-drag orbits; the pan limits apply but the aim keeps its height while inspecting (Whole trees / Floor close-up aim above the floor), and the close slides it onto the ground along the line of sight (invisible). From-2D path unchanged. | `adapter.js` `openCropInspection`, `clampControlsTarget` |
| **Stem peek**: the trunks of see-through trees are also rendered on their own (trunk-only scene → `trunkRT`, sharing the ID materials and instance buffers); inside a tree's own crown its trunk shows as a faint bark line (`STEM_PEEK`). | `turntable.js` `addTrunkPeek`, composite shader |
| **Trees only in the way subtly fainter**: their ID pass writes alpha 0.75 (near neighbours 1.0); the composite multiplies their middle by 0.8 (25 % → 20 %) and outline by 0.9 (`FAR_GHOST_FACTOR`). | `turntable.js` `createGhostIdMaterial(…, isFar)`, composite shader |
| **Offscreen pass capped at pixel ratio 1.5** (`GHOST_MAX_PIXEL_RATIO`): 4K / HiDPI screens render the see-through pass at 1.5 and composite it by screen position; the outline width stays one CSS pixel. | `turntable.js` `renderOffscreen` |
| **Floor rings coloured by role** through a pluggable resolver (`baseRingRoleOf` + `baseRingStyleOf`, `BASE_RING_STYLES`, layer option `ringRoleOf`): Crop Trees gold `#f5d57a`, Habitat Trees green (`#6fbf73` rim, `#3f9b54` fill), ordinary trees white; competitors keep their engine-rank colours (crop > habitat > competitor > ordinary). Uses the frame's existing `isCrop` / `isHabitat` flags (read-only). | `turntable.js` |
| **Rings reach 3 trees deeper**: `model.ringTrees` = other living trees within `ringReachM` = 9.5 m + 3 × the typical tree gap (median nearest-neighbour distance near the Crop Tree, clamped 1.5–6 m; presentation geometry). Ring + stem dot only; those trees are drawn by the stand as usual. | `turntable.js` `typicalSpacingOf`, `buildTurntableModel` |
| **Slimmer Crop Candidate halos** in the regular 2.5D view: their own band `CANDIDATE_HALO_RINGS` (half the width, same outer edge); the Crop Tree halo is unchanged. | `geometry.js` `buildHaloGeometry(rings)`, `unitHaloThin` |

Scope notes: the 2D renderer and its tests are untouched (2D retirement held for a separate pass). The earlier owner-directed 2D-button removal / 2.5D default (follow-up 5) stays on this branch. The keyboard and button changes needed small edits to `main.js` and `multi.html` (inside this task's original write fence; outside the ring handoff's narrower view25d-only fence, by owner request).

Checks: `turntable.test.mjs` 47 PASS (one strength and no buttons; ring roles and colours incl. precedence and fallback; ring reach = 9.5 + 3 × spacing with fixture trees in / out; slimmer candidate band; ticked competitor drawn see-through with its rank ring; far flag on in-the-way copies; trunk-only peek meshes; offscreen pass at 0.75 scale for pixel ratio 2; trunk RT disposed once). U25 81 PASS (usual mouse controls while inspecting; rings reach beyond the see-through ring; one strength; tick / untick re-draws the competitor see-through / solid with the inspection open). Slice runner 25/25; Release build 0 warnings / 0 errors; module graph PASS; `git diff --check` clean; `.p0ref` unchanged; protected ports free. Headless Edge smoke 19/19 incl. K6/K7 (key 1 ticks competitor 1 → see-through, key 1 again unticks) and K1/K5 (no camera movement on open / close); console clean.

Not yet independently reviewed (review requested on a fresh read-only thread).
