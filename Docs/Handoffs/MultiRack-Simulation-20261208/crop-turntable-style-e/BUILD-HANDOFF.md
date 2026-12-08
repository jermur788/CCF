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
