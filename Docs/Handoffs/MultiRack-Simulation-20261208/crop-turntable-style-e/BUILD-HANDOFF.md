# Build handoff: Crop Tree turntable inspection (Style E "Grounded Ghosts")

**Status:** implemented, gates passed, pushed to the feature branch. **Not merged. Not independently reviewed.**

| | |
|---|---|
| Branch | `feat/multi-2d-crop-turntable-style-e-v1` |
| Base | `4ae2b942b0a3d581f309eb91dde8065898a91976` (`origin/integration/2d-sim`) |
| Feature commit | `7ec71a7e656ab925899f956c0231d26814263bac` (feat(multi-2d): crop-tree turntable inspection (Style E)) |
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CropTurntable-StyleE-20261208` |
| P0 reference | `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (copied from the pinned source; git-ignored; not committed) |

## Objective

An openable, inspect-only Crop Tree turntable on the multi-rack page. The player walks around a selected Crop Tree, its engine-ranked competitors 1–5 and the living trees near it. Crown overlap and open floor are judged from true crown footprints on the floor, and neighbour height from faint silhouettes. Style E means:

- every living tree gets a crown-radius footprint disc with a crisp rim;
- a dark bark dot marks where each stem meets the ground;
- see-through silhouettes rise from the dots (Ghost strength: Subtle 10% by default, Medium 16%, Firm 22%);
- trees felled in an earlier thinning are pale cut stumps only.

The view has orbit and zoom, Whole trees / Floor close-up, and Esc or Close. Nothing is marked, committed, fetched or changed in Core.

## Files changed (feature commit)

| File | Why |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js` (new, layer 3) | `buildTurntableModel` (pure, frozen display records); display constants (`NEIGHBOUR_RADIUS_M = 9.5`, `GHOST_OPACITY`, `VIEW_MODES`); `cameraFraming`; `createResourceTracker`; `openTurntable` → `{ setGhostStrength, setViewMode, close, dispose, stats }`. Imports only vendored Three.js and OrbitControls. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Shows or hides `#turntable-open`. Builds the view's input from the frozen MapFrame and the engine report. Lazy `import('./map/view25d/turntable.js')`. Open/close lifecycle and focus. Esc and a Tab trap while the overlay is open (page shortcuts suspended). Closes on `pagehide`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | `#turntable-open` button in the Crop Tree card, and one hidden `#turntable-overlay` section (header with Ghost strength and View toggles, Close, `#turntable-host`, `#turntable-notice`, legend, competitor list). Still exactly one module `<script>`; no trailing LF added. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | Overlay layout only (inserted mid-file; file end unchanged, no trailing LF). |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` | One route entry for `multi/map/view25d/turntable.js`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj` | One `EmbeddedResource` entry for the module. |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | `LAYER['map/view25d/turntable.js'] = 3`; the module added to `ALLOWED_LAZY_IMPORTS` for `main.js` (plus the comment above that allow-list). No check changed or relaxed. |
| `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs` (new) | 20 plain-Node checks (see Gate 3). |

Nothing under `src/Core/**`, `surround.js`, `Assets/**`, `Packages/**`, `ProjectSettings/**` or `Docs/Project/**` was touched.

## Data contract as implemented

- **Input** (`main.js` → `buildTurntableModel(frameData, cropTreeId)`):
  - `items`: the frozen MapFrame items of the selected rack first, then those of the other racks drawn in the same frame. Racks share one world position frame (checked on the default woodland: adjacent rack polygons share an edge; tree ids are unique across racks), so a neighbour across a rack line is still drawn. Duplicate ids: the first occurrence wins.
  - `competition`: `{ targetTreeId, topFive }`, where `topFive` is the engine report's `topFive` array, unchanged.
- **Crop Tree:** must be a living Crop Tree with a recorded `heightM` and `radiusM`, and the report's `targetTreeId` must equal it. Otherwise the result is `null` and no open control is shown.
- **Competitors:**
  - engine order, `rank = index + 1`;
  - an entry with no drawable tree goes to `competitorsNotDrawn` with its engine rank (no renumbering);
  - `sharePercent` / `blockedReason` are passed only when the engine sent them (the page's own draft-blocking reasons are not passed);
  - the overlay list reads "1 — R1-136 · 9.2%" (share formatted to 1 decimal, as in the Competitors panel).
- **Neighbours:** living items within 9.5 m (`Math.hypot` on `xM` / `zM`, inclusive), excluding the Crop Tree and every engine-listed id.
- **Stumps:** `Felled` items within 9.5 m, sized from the recorded stem diameter or DBH. A stump record has no `radiusM` / `heightM`, so it can never get a footprint or a silhouette.
- **Missing sizes:**
  - a felled tree without a recorded stem size is skipped;
  - a living tree missing `heightM` or `radiusM` gets no 3D record and is counted in `skippedMissingSize` (the overlay says how many were not drawn);
  - other dead trees (`NaturalDead`) are not part of this view.

## Gates (run from `Tools/MultiRackSitkaP1Lab`, final code, after the feature changes)

**Gate 1 — `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`: PASS**
```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```
(`global.json` pins 8.0.133 with `rollForward: latestPatch`; `~/.dotnet` has 8.0.133 and 8.0.134, so the build ran on 8.0.134 / MSBuild 17.8.64.)

**Gate 2 — `node build/2d-gate/module-graph.mjs`: PASS**
```
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.mo…
exit=0
```
Same result with `~/.local/node/bin/node` (v22.22.1).

**Gate 3 — `node tests/crop-turntable/turntable.test.mjs`: PASS (20 checks)**
```
PASS model is built for a living Crop Tree with a matching engine report, and is frozen
PASS competitor ranks follow exactly the engine order (not id or distance order)
PASS an engine entry without a drawable tree is skipped without renumbering the others
PASS shares pass through verbatim; an absent share stays absent (never filled or computed)
PASS competitor tree records copy the frame values unchanged
PASS neighbours are the living trees within the 9.5 m display radius by xM / zM
PASS the Crop Tree and competitors are never double-counted as neighbours
PASS a tree missing heightM or radiusM produces no 3D record (missing is never zero)
PASS felled trees become stumps with no crown footprint fields; other dead trees are not drawn
PASS no model when the tree is not a Crop Tree, has no matching report, or lacks a recorded size
PASS items from another rack in the frame: neighbours across the rack line count once; the selected rack wins
PASS the model does not mutate its inputs
PASS ghost opacities are exactly 0.10 / 0.16 / 0.22 and the default is subtle
PASS the two view modes are the named modes, Whole trees by default
PASS camera framing is deterministic; close-up aims lower with a narrower lens; never below the floor
PASS the resource tracker releases each handle exactly once, newest first; a second dispose is a no-op
PASS a resource added after dispose is released at once; a failing release does not stop the others
PASS a failed open (WebGL2 unavailable) releases the canvas it had created and rethrows
PASS a failure while creating the renderer also releases what was created before it
PASS open refuses a missing host or model before creating anything
crop-turntable: 20 checks PASS
exit=0
```
**Environment note:** in this WSL, `node` on `PATH` (`~/.local/bin/node`, v26.13.1) is a Windows executable. Over the `\\wsl.localhost` UNC path it cannot resolve ESM package scope (`ERR_INVALID_PACKAGE_CONFIG … \\?\UNC\wsl.localhost\package.json`) for any test that imports project modules. The test was therefore run with the Linux build `~/.local/node/bin/node` (v22.22.1). `module-graph.mjs` uses only built-ins and passes under both. A reviewer with a Linux Node 26 should see the same result.

**Gate 4 — hygiene: PASS**
```
git diff --check: clean
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
ports 33767 43649 46593: none listening
```
- No CR bytes in any changed file.
- `multi.css` still ends in `}` and `multi.html` in `>`, with no trailing LF.
- The UI processes I started for the checks below were stopped.
- One unrelated `sitkap1-ui` Debug process (another session's playtest, cwd `/home/jer/Development/CCF-HP/Tools/MultiRackSitkaP1Lab`, not on those ports) was running and was left alone.

**Gate 5 — explicitly skipped (not run, not claimed):** full `build/2d-gate.sh`, browser screenshot matrices, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, Unity.

## Extra verification actually performed (beyond the gates)

These checks used throwaway scripts outside the repository. They are not committed and are not gates.

1. **HTTP smoke on the built UI** (`sitkap1-ui.dll fixtures/derived`):
   - `multi`, `multi/main.js`, `multi/map/view25d/turntable.js` and `multi.css` all return 200;
   - the served `turntable.js` is byte-identical to the source;
   - the served page contains `#turntable-overlay` and `#turntable-open` and exactly one `<script type="module" src="multi/main.js">`.
2. **Module in real WebGL2** (headless Microsoft Edge with SwiftShader; synthetic 13×13 Sitka grid, 47 neighbours, 6 stumps):
   - opens with 0 page errors and `gl.getError() = 0`;
   - 51 tracked resources while open;
   - 20 open/close cycles each leave 0 live resources and an empty host;
   - a forced `WEBGL_lose_context` disposes the view and calls `onClose({ reason: 'context-lost' })` exactly once.
3. **Real `/multi` page** (headless Edge + CDP; default woodland; Crop Tree marked with the real `#crop-button`). 16/16 PASS:
   - T1: a fresh 2D session requests no `three*.js`, `OrbitControls.js` or `turntable.js`. T1b: clean load.
   - T2: the open control is hidden for a tree that is not a Crop Tree. T3: it appears once the Crop Tree's report has loaded.
   - T4: opening moves focus to Close.
   - T5: the competitor list equals the engine `topFive` order and shares ("1 — R1-136 · 9.2% / 2 — R1-149 · 7.5% / 3 — R1-135 · 7.0% / 4 — R1-162 · 6.7% / 5 — R1-122 · 5.6%").
   - T6: the legend line is exact. T7: Subtle is pressed by default. T8: the canvas fills the stage.
   - T9: Three.js and the module load only on open.
   - T10: the Ghost and View toggles update `aria-pressed`.
   - T11: page shortcuts are suspended while the overlay is open.
   - T12: Esc closes the overlay, empties the host and returns focus to `#turntable-open`.
   - T13: three reopen/close cycles each show exactly one turntable canvas, with none left after.
   - T14: the stand view still selects trees afterwards.
   - T15–T16: open and close over the mounted 2.5D stand view keeps the stand canvas, leaves no turntable canvas and produces no console errors, warnings, 404s or 5xx at any point.
   - Screenshots were reviewed; they are local only (not committed).
   - Fixes made from what the screenshots showed:
     - Whole trees now frames a sphere around the floor disc and the tallest tree, so no top, badge or near floor edge is cut off.
     - Overlapping rank badges are lifted apart on screen each frame.
     - The silhouette cones are open at the base, so there are fewer stacked ghost layers.
     - A View switch keeps the side the player has walked to.

## Manual test steps (for the reviewer)

1. From `Tools/MultiRackSitkaP1Lab`: `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`, then `~/.dotnet/dotnet src/Ui/bin/Release/net8.0/sitkap1-ui.dll fixtures/derived`. Open the printed `/multi` URL in Edge.
2. Get past the introduction, then choose a woodland (for example "Just Show Me the Controls", or New Woodland).
3. Click a living crown. The Crop Tree card shows no "Open turntable view".
4. Click "Retain as Crop Tree". Once the Competitors list fills, "Open turntable view" appears beside the Crop Tree actions. Click it.
5. Check the following:
   - every living tree within 9.5 m has a shaded floor circle with a crisp rim (Crop Tree gold, competitors tinted by rank, others neutral);
   - each stem has a dark dot;
   - faint silhouettes rise from the dots;
   - Subtle / Medium / Firm visibly change only the neighbour silhouettes;
   - badges C and 1–5 sit above their trees and never cover each other's number;
   - a woodland with earlier thinnings shows pale cut stumps with no circle.
6. Drag to walk around (the camera never goes below the floor), scroll or pinch to zoom, and switch Whole trees / Floor close-up (the side you walked to is kept).
7. The competitor list under the stage matches the right-hand Competitors panel order and shares.
8. Press Esc (or Close). You are back on the stand view with focus on "Open turntable view". Repeat in the 2.5D stand view. Then confirm that clicking trees, the lens keys and Advance Year still work.

## Not verified

- A normal (non-headless) Edge window with a real GPU; touch pinch / drag on a touch screen; HiDPI; narrow phone-width layouts (only 1600×900 and 1280×800 headless runs).
- A woodland with real old stumps inside 9.5 m of a Crop Tree on the live page. Stumps were seen only in the synthetic WebGL run; the default woodland had none near the chosen Crop Tree.
- A Crop Tree on a shared rack line with trees on both sides. The rack-merge code path is covered by a unit test; the live page case had 0 trees from the other rack within 9.5 m.
- Real WebGL context loss on the live page (it was forced only in the synthetic module run); WebGL2-unavailable on the live page (the notice path is unit-tested only for the module's throw).
- Screen-reader output. The markup has `role="dialog"`, `aria-modal`, labelled groups, `aria-pressed` and a text competitor list, but no assistive technology was used.
- Gate 3 on a Linux Node 26 (ran on Linux Node 22.22.1; see the environment note).

## Residual risks and notes

- **Ghost haze:** with dense stands (~45 neighbours) and Firm 22%, overlapping silhouettes still form a haze above the canopy, as the mockup predicted for ghost styles. The floor footprints stay the primary gap cue; Subtle is the default.
- **Close-up and badges:** in Floor close-up, tall tops (and their badges) run off the top by design. The ranks remain in the competitor list.
- **Woodland edge:** bare floor near the woodland edge can simply be outside the woodland. The legend says so; the stand boundary is not drawn.
- **Single-rack view:** in single-rack view only the selected rack's items are in the frame, so neighbours across a rack line are not drawn there. Adjacent-rack view (the default) includes them.
- **Keyboard:** orbit has no keyboard control (mouse / touch only). The Tab trap keeps focus on the overlay's buttons.

## Next authorised step

Independent review of `feat/multi-2d-crop-turntable-style-e-v1` at `7ec71a7e` (or the docs commit after it). No merge, no PR, no change to `main` or the baseline without the owner's decision.

---

## Repair round 1

Responds to `INDEPENDENT-REVIEW.md` at review commit `27ac2bbf02eb504b953c8292ae0dabd19e2ee7d8` (NEEDS CHANGES). Same worktree and branch, starting from `f21258c3`. No vendored file, Core file or other forbidden path was edited, and no existing test was weakened. The sections above are left as written; where they conflict with this section, this section is current.

### Findings and changes

| # | Finding | Change | Test |
|---|---|---|---|
| B1 | Closing during a Control press leaves the OrbitControls capture `keyup` listener on the document (vendored `disconnect()` removes only `keydown`; the later keyup handler resolves the root through the detached canvas). | `turntable.js` has a new exported `createTurntableControls(camera, canvas, track)`. It captures `canvas.getRootNode()` while the canvas is attached and registers a tracker step `controls:control-key` that removes the vendored `_interceptControlUp` capture listener from that root and clears `_controlActive`. Release order is newest first, so on close: `controls:control-key` → `controls` (`dispose()` → `disconnect()`) → … → `host-canvas` (detach) last. The order is explained in a comment. Vendored OrbitControls and Three.js are unchanged. | `stand-in reproduces the vendored leak…` proves the stand-in shows the bug with the vendored controls alone (1 keyup listener left after dispose, detach and Control release). `turntable controls: no document key listener survives close, Control held or not, over three cycles and after release` uses the real vendored OrbitControls on a DOM-like root stub. Per-cycle document `[keydown, keyup]` counts after close are `[[0,0],[0,0],[0,0]]`, 0 after release, 0 for a close without Control, and 0 canvas listeners. |
| B2 | A renderer that fails to build leaves the acquired WebGL2 context to garbage collection. | Renderer construction is now `createRenderer(canvas, gl)`. On a throw it calls the exported, guarded `releaseWebGLContext(gl)` (`getExtension('WEBGL_lose_context')?.loseContext()`, ignoring a missing extension or a throw), then rethrows. `openTurntable` then disposes everything already tracked (the host canvas). The three listeners the vendored renderer attached before failing cannot be removed without a renderer instance. They stay on the detached, unreferenced canvas until it is collected, while the GPU context itself is released explicitly. | `a renderer that fails to build after the context was acquired: context loss requested, host empty, error rethrown`: the real `WebGLRenderer` constructor throws a `TypeError` on a fake context; `loseContext()` is called exactly once, the host is empty and the tracker released `host-canvas`. `releaseWebGLContext` returns false quietly for `{}`, `null` and a throwing `getExtension`. |
| B3 | `module-graph.mjs` lost its executable bit (100755 → 100644). | Mode restored to 100755 and staged with the repair commit. | `git diff --summary 4ae2b942 HEAD` no longer lists a mode change (output below); `./build/2d-gate/module-graph.mjs` runs directly and passes. |
| M1 | Surrounding context depended on which racks the stand map shows. | `main.js` `turntableFrameData` now takes items from every rack in `allAreas()`. Each rack's items come from the already built frame when that rack is visible, otherwise from the same `buildAreaFrame` the map uses, with the same context. The active rack comes first and the first occurrence of an id wins. The context builder was factored out of `buildMapFrame` as `mapAreaContext(dl, selectedPj)` with identical values (a pure refactor). No new maths; still display-only. | Unit test from the first round (`items from another rack…`). Live page T18 (below): a Crop Tree beside the shared rack line with 3 other-rack living trees within 9.5 m has the same counts line in single-rack view (one rack drawn) as in adjacent-rack view. |
| M2 | An undrawn engine competitor lost its engine share. | `competitorsNotDrawn` records carry `sharePercent` (and `blockedReason`) only when the engine sent them. `main.js` shows e.g. "4 — R1-020 · 9.5% · no recorded size, so not drawn". | `an engine competitor that cannot be drawn keeps its engine share; an absent share stays absent` (12 and 9.5 kept, absent stays absent, a real 0 is kept). |
| M3 | No keyboard orbit or zoom. | Pure `cameraKeyStep(key)` maps ← → (15° azimuth), ↑ ↓ (5° polar; ↑ looks from higher), `+` / `=` (closer, ×0.85) and `-` (further). Pure `applyCameraStep(view, step, limits)` applies the same polar and distance clamps the mouse controls use. The handle has a new `stepCamera(key)`. `main.js` routes these keys only while the overlay is open, without Ctrl, Alt or Meta, and calls `preventDefault()`; focus is not moved and page shortcuts stay suspended. The stage hint, a new legend line and the canvas label explain the keys in plain words. | `keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing`; `keyboard: camera steps stay inside the polar and distance clamps, so the camera never goes below the floor`. Live page T17 (below). |
| L1 | The opener showed for a Crop Tree with no recorded height or crown radius. | `turntableTarget()` also requires a finite `treeIn(...).heightM` and scene `radiusM`, the same fields the model needs. | Code path only; the default woodland has no unsized Crop Tree (see Not verified). |

Repair commit: `056867e9` (fix(multi-2d): turntable cleanup, full-rack context and keyboard orbit). B3 evidence after that commit:
```
$ git diff --summary 4ae2b942b0a3d581f309eb91dde8065898a91976 056867e9
 create mode 100644 Docs/Handoffs/MultiRack-Simulation-20261208/crop-turntable-style-e/BUILD-HANDOFF.md
 create mode 100644 Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
 create mode 100644 Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
$ git ls-files -s Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
100755 1a7707cbeab5b35bd15b895ad90cfdc65a481624 0	Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
```

### Mutation check (throwaway, file restored byte-identical afterwards)

- Removing the `controls:control-key` removal line fails the test run with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` (exit 1).
- Removing `releaseWebGLContext(gl)` from the renderer failure path fails with `AssertionError [ERR_ASSERTION]: WEBGL_lose_context.loseContext() requested exactly once` (exit 1).

### Gates (repair round, from `Tools/MultiRackSitkaP1Lab`)

```
== GATE 1: ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
== GATE 2: node build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, …
exit=0
(same PASS with ~/.local/node/bin/node v22.22.1, and directly: ./build/2d-gate/module-graph.mjs  exit=0, mode -rwxr-xr-x)
== GATE 3: ~/.local/node/bin/node tests/crop-turntable/turntable.test.mjs
crop-turntable: 26 checks PASS
exit=0
== GATE 4
git diff --check: clean
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
ports 33767 43649 46593: none listening
no sitkap1-ui process
```
There are no CR bytes in the changed files. `multi.css` still ends in `}` and `multi.html` in `>`, with no trailing LF. The full test output now has 26 PASS lines: the 20 from the first round, unchanged, plus these six new ones:
```
PASS an engine competitor that cannot be drawn keeps its engine share; an absent share stays absent
PASS a renderer that fails to build after the context was acquired: context loss requested, host empty, error rethrown
PASS stand-in reproduces the vendored leak: dispose + detach while Control is held leaves a document keyup listener
PASS turntable controls: no document key listener survives close, Control held or not, over three cycles and after release
PASS keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing
PASS keyboard: camera steps stay inside the polar and distance clamps, so the camera never goes below the floor
```

### Live page re-check (throwaway headless Edge + CDP driver, not committed)

The driver ran on the rebuilt Release UI against the default woodland, using Crop Tree R1-59 next to the shared rack line. All 18 checks passed: T1–T16 from the first round, plus:

- **T17:** ← ←, ↑, `+`, `- -` each changed the canvas picture. Focus stayed on the focused toggle, the page lens was unchanged, the overlay stayed open and the page did not scroll.
- **T18:** single-rack view keeps the full context. Both views gave the counts line "32 near neighbours and 0 stumps felled in earlier thinnings within 9.5 m of the Crop Tree.", with 3 other-rack living trees within 9.5 m and one rack drawn in single view.

No console errors, warnings, 404s or 5xx appeared at any point. Screenshots are local only.

### Still not verified after this round

- A real browser Control press during close. The listener behaviour is proven with the real vendored controls on a DOM stand-in; the live driver did not hold Control while closing.
- A renderer construction failure in a real browser (Node fake context only), and the browser's actual GPU release timing.
- The L1 opener rule on a live Crop Tree with a missing height or radius (none in the fixtures).
- Keyboard use with a screen reader, and on non-US keyboard layouts where `+` needs Shift (`=` is accepted for that reason).
- Everything listed under "Not verified" above, apart from the shared-rack-line case, which T18 now covers.

### Residual risks

- `createTurntableControls` relies on two underscore members of the pinned vendored OrbitControls (`_interceptControlUp`, `_controlActive`). If the vendored file is upgraded, the regression test fails loudly rather than silently leaking: the stand-in test asserts the leak exists and the turntable test asserts zero listeners.
- Opening the turntable builds frames for racks the stand map does not show, once per open. At current stand sizes this is not noticeable; it was not profiled.
- The ghost haze and the close-up badge notes above still apply. The "Single-rack view" and "Keyboard" residual risks above are resolved by M1 and M3.

### Next authorised step

Independent re-review of `feat/multi-2d-crop-turntable-style-e-v1` at the repair commit. No merge, no PR, no change to `main` or the baseline.

---

## Repair round 2

Responds to the focused re-review at review commit `6fbc70f4ac8cf38b057de3ef0ba6020d6ed04cab`. That review found five findings resolved and two open: full-rack context, and keyboard modifier chords. Starting point: `460f8525`. Only those two items were changed. Paths: `turntable.js`, `main.js`, `multi.html`, `multi.css` and the turntable test, all inside the authorised set. No vendor, Core or forbidden path was edited and no existing test was weakened. The sections above are left as written; where they conflict with this section, this section is current. In particular, the Repair round 1 statement that the context is "complete in every view mode" is superseded: complete context is not always available, and the view now says so.

### 1. Full-rack context: the view reports what it contains

**The view does not fetch and does not change which racks the stand shows.** On woodlands with three or more racks, single-rack view (and adjacent view, for racks off screen) loads detail only for the visible racks (`api.js` lanes request). That loader is untouched. Opening, using or closing the turntable sends no request and does not alter `state.view`, the lane mode or the selection; live check R4 below confirms the stand is unchanged after closing.

- `main.js` `turntableFrameData` now passes one entry per rack of the woodland, selected rack first: `{ areaId, label: rackName(areaId), items }`.
  - A rack whose detail is loaded gives the same frozen frame items as before: from the built frame when the map shows it, otherwise from the same `buildAreaFrame`.
  - A rack the page has not loaded gives no items.
  - The rack list is `allAreas()`: the stand overview's full list when the page has one, otherwise the loaded view, which is then the whole woodland.
- `turntable.js` `buildTurntableModel` accepts `racks` (a plain `items` list is still accepted and counts as one complete rack). It flattens the racks with the same first-occurrence-wins rule and adds completeness facts by counting only: `racks` (`{ areaId, label, loaded }`), `racksTotal`, `racksLoaded`, `loadedRackLabels` and `contextComplete`. A rack with no items counts as not loaded.
- The new pure `contextCaveat(model)` returns `null` when the context is complete. Otherwise it returns, for example, "This view has Rack 2 loaded only. Trees on the other racks are not shown, so bare floor may not be open ground." ("the other rack" when only one is missing; labels joined with "and").
- Overlay:
  - a new `#turntable-context` line under the counts shows the caveat in the notice colour, or is hidden when the context is complete;
  - the counts line now reads "Drawn within 9.5 m of the Crop Tree: N near neighbours and M stumps felled in earlier thinnings.";
  - the second legend line now reads "Bare floor between circles is open ground when every nearby rack is shown (a note below says when one is not); near the woodland edge it can simply be outside the woodland.";
  - the exact legend sentence "Each shaded floor circle is that tree's true crown footprint." is unchanged. The stage hint and the close-up note make no completeness claim, so they are unchanged.

### 2. Keyboard modifier chords: left to the browser, by design

`cameraKeyStep(key, modifiers)` returns `null` for any Ctrl, Meta or Alt chord. The code comment gives the reason: Ctrl/Cmd with `+` / `=` / `-` is browser zoom and Alt+arrows is history navigation, so the turntable must never hijack them. Shift is allowed, because `+` needs Shift on many keyboards. `stepCamera(key, modifiers)` passes the modifiers through. `main.js` now hands the event to `stepCamera`, so this rule lives in one tested place; its own modifier check was removed. Plain arrows and `+` / `=` / `-` behave exactly as before. No other keyboard change.

### New tests (4; total 30)

```
PASS complete context: three racks all loaded -> contextComplete, 3 of 3, no caveat, neighbours from every rack
PASS single-rack input: only the selected rack loaded -> incomplete, 1 of 3, caveat names the loaded rack
PASS a rack listed in the overview with no items counts as not loaded
PASS keyboard: Ctrl / Meta / Alt chords are left to the browser (null); plain and Shift keys still map
crop-turntable: 30 checks PASS
```
- The single-rack test passes one rack with items, one with `items: null` and one with no `items` field.
- The overview test passes three racks, the third with `items: []`, and checks the "Rack 1 and Rack 2 … the other rack" wording. It also checks that a plain items list stays complete with no caveat.
- The keyboard test covers all seven camera keys with Ctrl, Meta and Alt (null) and plain, `{}` and Shift (mapped).

### Gates (repair round 2, from `Tools/MultiRackSitkaP1Lab`)

```
== GATE 1: ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
== GATE 2: node build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, …
exit=0
./build/2d-gate/module-graph.mjs (mode -rwxr-xr-x): same PASS line, exit=0
== GATE 3: ~/.local/node/bin/node tests/crop-turntable/turntable.test.mjs
crop-turntable: 30 checks PASS
exit=0
== GATE 4
git diff --check: clean
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
ports 33767 43649 46593: none listening
no sitkap1-ui process
```
There are no CR bytes in the changed files; `multi.css` still ends in `}` and `multi.html` in `>`, with no trailing LF. No file mode changes in this round.

### Live re-check (throwaway headless Edge + CDP drivers, not committed)

- **Default 2-rack woodland:** the round 1 driver passes all 18 checks again (T1–T18). With two racks the page loads both in either view, so the caveat stays hidden and the counts match (32 and 32).
- **New Woodland preset "0.64 ha Sitka + edge broadleaves (5 racks)", Crop Tree R1-185:**
  - **R1:** adjacent view at 1600 px loads 2 of 5 racks. Counts: "Drawn within 9.5 m of the Crop Tree: 54 near neighbours…". Caveat: "This view has Rack 1 and Rack 2 loaded only. Trees on the other racks are not shown, so bare floor may not be open ground." The legend sentence is unchanged.
  - **R2:** a synthetic Ctrl+`-` keydown inside the open overlay is not default-prevented (left to the browser), while a plain `-` is.
  - **R3:** single-rack view loads 1 of 5 racks. Counts drop to 27 near neighbours, and the caveat reads "This view has Rack 1 loaded only. Trees on the other racks are not shown, so bare floor may not be open ground."
  - **R4:** after closing, the stand is still in single-rack view with one rack loaded.
  - **R5:** no console errors, warnings, 404s or 5xx.

### Integration tip observed (do not rebase; for the integrator)

- `origin/integration/2d-sim` is now `627d0e05f157da4051195001a0b2b19e883356a3` ("Combine Hedgerow Blob Removal (Approved)").
- That is 3 commits ahead of this candidate's base `4ae2b942`, which is an ancestor of it.
- None of those 3 commits touch `main.js`, `multi.html`, `multi.css`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj` or `module-graph.mjs`.
- `origin/main` is still `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- The candidate was not rebased or merged.

### Still not verified / residual risks

- In a stand with three or more racks, the turntable can show only the racks the page has loaded. It now says so instead of filling the gap. Complete context there needs the player to show the neighbouring racks (adjacent view at a wide enough window), or a future authorised change to load surrounding detail. No hidden fetch was added, by instruction.
- A loaded rack that genuinely has no trees counts as "not loaded", as instructed. The caveat is then over-cautious, never over-confident.
- Real-keyboard Ctrl+`-` was checked with a synthetic event (`defaultPrevented` is false), not a native browser zoom key press.
- Everything listed as not verified in the earlier sections still applies.

### Next authorised step

Independent re-review of `feat/multi-2d-crop-turntable-style-e-v1` at the repair round 2 commit. No merge, no PR, no change to `main` or the baseline.
