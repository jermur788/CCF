# CCF-2D-25D-SELECTION-20261202: selection contrast, hover cursor and quick-mark clicks. Implementation result

**Role:** sole implementation writer (Claude Opus 5.5). This is not a self-review and claims no acceptance. Next step: Gemini 4 Neon reviews the exact pushed candidate.
**Status:** implemented, verified on native Linux (Playwright Chromium, SwiftShader WebGL2), pushed, **not merged**. **Unity NOT RUN** (out of scope: browser lab only).

## SHAs

| Item | SHA |
|---|---|
| Base (independently APPROVED at 7303c1fb) | `9169983f7b98ae9a254c6824abb1c3fcb0d790bd` |
| Code + tests commit (every verification below ran on it) | `31e6ac8dc1143db7988557095c89af753f58ef45` |
| This handoff | the HEAD of `feat/multi-2d-view25d-selection-polish-20261202-v1` that contains this file (the commit after `31e6ac8d`; docs only) |
| origin/main (protected, unchanged) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| origin/integration/2d-sim (protected, unchanged) | `4aa74016c134e4527628982646f6cdea01eb7f5d` |

Branch: `feat/multi-2d-view25d-selection-polish-20261202-v1`. Claim: https://github.com/jermur788/CCF/issues/903.

## Changed files (all inside the write allowlist)

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | Three-tier crown/trunk shading for standing living trees, plus `management.selectionShade` diagnostics. `makeInstanced` now applies `dimFactor !== 1` (was `< 1`) so the focal lift (> 1) takes effect. Every existing caller passes ≤ 1, so their behaviour is unchanged. The embedded payload is untouched. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Tree hover cursor; stationary right/middle click detection; optional `onQuickMark` mount option; canvas-only suppression of the context menu and middle-click autoscroll; diagnostics `cursor` and `quickMark`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Narrow wiring: `onQuickMark: handleQuickMark` on the 2.5D mount only; `handleQuickMark` routes to the existing `onCrop`, `onAddReference` and `removePending`; `recoveryFor` added to the existing api.js import. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs` | +14 assertions (SP-U01..SP-U14). |
| `…/drive-selection.mjs` (new) | Live Chromium driver SP-01..SP-19 (including SP-14b), plus the two required captures. |
| `…/run-mg-linux.sh` | Runs the selection driver at each viewport. New knobs: `SKIP_MG_DRIVE`, `SKIP_SELECTION`, `SELECTION_OUT` (must be outside the repo). |
| `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-selection-polish/OPUS-IMPLEMENTATION-RESULT.md` | This file. |

`git diff --name-only 9169983f 31e6ac8d` lists exactly the six code/test files above. Protected paths have zero edits:

- Core, wwwroot, `map/view25d/assets`, `renderer-svg.js`, `contract.js`, `store.js`, `api.js`, `commands.js`, `panels/**`, `MultiRoutes.cs`, the csproj, Assets, Packages, ProjectSettings and `Docs/Project`.

The embedded payload suffix (from `const ASSET_PAYLOAD_META` to EOF) is byte-identical: sha256 `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017`. This is checked in the unit suite and was also re-hashed by hand.

## Per-requirement notes

### 1. Two highlight tiers (`geometry.js`)

The multipliers below are display-only instance colours on the crown and trunk instances. They are constants exported from `geometry.js`.

| Tier | When | Multiplier |
|---|---|---|
| Focal | The selected tree (`isSelected`), applied on click whether or not it is a Crop Tree. Also applies before any competition reading arrives (SP-U08). | ×2.0 (`SELECTION_FOCAL_SHADE`) |
| Competitor | Trees in `frame.competition.topFive`, active rack only | ×0.78 (`SELECTION_COMPETITOR_SHADE`) × warm-muted tint `[1.0, 0.9, 0.7]` (`SELECTION_COMPETITOR_WARMTH`) |
| Other | Every other tree | **Unchanged**: the existing 0.52 dim in the active rack while a reading is shown; base 1.0 otherwise and in other racks |

- **Status hues survive the focal lift.** The Pending Fell (amber) and Approved Fell (blue) state tints are kept under the lift (SP-U10).
- **Why ×2.0 and not the first-tried ×1.55.** At ×1.55 the first 1920 capture still made the focal Sitka look like just another pale crown next to its beech competitors, whose foliage texture is naturally lighter. The owner asked for an "unmistakable" focal tree, so I widened the gap.
- **Values for review:**
  - Instance-colour luminance ratio: focal/competitor ≥ 1.6 (SP-U03).
  - Rendered GL read-back, at the same pixels before and after the click:
    - focal crown ×1.40;
    - competitors step down (≤ ×0.90);
    - focal minus the brightest competitor = 40–41 grey levels (SP-16, both viewports).
- **Interpretation choice.** "Non-selected, non-competitor trees: normal base shade, unchanged" is read as "keep the current behaviour". That behaviour already dims them to 0.52 while a competition reading is shown, and the dim is kept.
- **Unchanged:** canopy-height marks, the 10 m ring and depth testing. MGC-01..08, MG02-01, MG06-02 and MGC-03 greyscale readability all pass (crown median 57 vs ring 153–154 vs reticle 255).
- **Dead trees.** Snags and stumps keep their old shading; the brief scoped the tiers to living trees.

### 2. Pointer hover cursor (`adapter.js`)

- **Same test as hitTestClientPoint.** `runHover` (already on rAF) uses the same tree raycast as `hitTestClientPoint` (`treePickAt` over `pickableTreeMeshes`). It sets inline `cursor: pointer` only in Select Tree mode with no button held.
- **When it clears.** `''` returns the cursor to the stylesheet (`grab`, and `:active` → `grabbing`). This happens on:
  - bare ground;
  - pointerdown (so orbit/pan/dolly shows `grabbing`) and any move with buttons held;
  - camera change during a drag;
  - non-tree mode frames;
  - pointerleave and pointercancel;
  - destroy.
- **When it is re-tested.** After a scene rebuild, and after a wheel or programmatic camera change with no button held, it re-tests on the next frame. This means a click that rebuilds the scene does not leave a stale cursor.
- **No conflict with OrbitControls.** OrbitControls never sets a cursor.

### 3. Stationary quick-mark clicks

**Adapter gate (`tryQuickMark`).** In order, it rejects with these outcomes:

| Gate | Outcome on failure |
|---|---|
| Button is 2 (right) or 1 (middle) | `button` |
| Maximum pointer excursion from the press point ≤ 5 px | `drag` |
| Select Tree mode | `mode` |
| `frame.selection` is a tree | `no-selection` |
| Native hit test lands on a tree | `no-tree` |
| That tree is exactly the selected one (same rack + id) | `not-selected-tree` |

- **Excursion, not end offset.** A press that wanders and comes back still counts as a drag (SP-09).
- **Dispatch.** Only when every gate passes does it call `deps.onQuickMark({ action: 'crop'|'fell', areaId, treeId })`.
- **Left-click is unchanged.** It still uses the original end-point threshold.

**Page side (`main.js`, `handleQuickMark`).**

- **Does nothing when:** no woodland is chosen; survey inspection is open (`state.inspection`, the read-only case); the map is not in Select Tree mode; a sapling is selected; the page is busy; the tree is not the current selection; or the tree is not living. While a batch is running it shows the existing "please wait" message.
- **Right-click** → `onCrop()`, the Crop Tree button's own handler (`api/multi/crop/mark|unmark`).
- **Middle-click:**
  - On a Pending Fell tree → `removePending(areaId, treeId)`, the inspector's "Remove from Work Plan".
  - Otherwise → `onAddReference()`, "Fell this tree". It adds exactly one pending order and never approves or executes.
  - Two cases where `onAddReference` would return silently get the existing recovery text instead (no request is sent):
    - Crop Tree → `recoveryFor('CropTreeRetained')`: "Remove the Crop designation before proposing this tree for Fell." (SP-13)
    - Approved Fell → `recoveryFor('WorkPlanAlreadyApproved')`.
  - A Living tree under an approved plan goes through `onAddReference`'s own alert.
- **Engine refusal surfaced honestly.** A right-click on a Pending Fell tree is sent and refused by the engine: `CropAlreadyPlannedForFell`, shown with the standard refusal alert, with no Crop designation and the Pending Fell kept (SP-14).
- **Browser defaults.** `contextmenu`, middle `mousedown` and middle `auxclick` defaults are prevented on the canvas only. A right-click on the side panel keeps the browser default (SP-18).
- **No new forestry or money logic in JS.** No new route or module. The 9-method MapRenderer contract is kept (MG12-02); the callback travels through the mount options object.

## Commands and results (all on `31e6ac8d`)

Tools: `dotnet --version` → `8.0.133` from the lab (global.json); native node 26.13.1; chromium-1223.

| # | Command | Result |
|---|---|---|
| 1 | `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | P0 Core ref sha256 `9a99f781…34b3` |
| 2 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | **0 warnings, 0 errors** |
| 3 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | **0 warnings, 0 errors** |
| 4 | `node build/2d-gate/module-graph.mjs` | **PASS: 31 modules, acyclic**, all reachable from `main.js`, 1 module script tag |
| 5 | Payload suffix sha256 | `7fbb3c6e…07017`, identical |
| 6 | `node tests/view25d-management-graphics/test-mg-units.mjs` | **MG-UNITS PASS: 72 assertions** (58 existing + 14 new) |
| 7 | `TMPDIR=/tmp SELECTION_OUT=<V> BASELINE_DLL=<baseline> bash tests/view25d-management-graphics/run-mg-linux.sh <V>/full-31e6ac8d` | **OVERALL: PASS (143 passed, 0 failed)**, exit 0 |

Breakdown of run 7:

| Component | Result |
|---|---|
| U01 units | 72/72 |
| MG driver 1920×1080 | 47/0 |
| MG driver 1280×720 | 46/0 |
| Selection driver 1920×1080 | 20/0 (SP-01..SP-19, SP-14b) |
| Selection driver 1280×720 | 19/0 (no SP-17 capture at that size) |
| Perf drivers | baseline PASS, candidate PASS |
| Server-stop / stderr gates | all PASS |

`<V>` = `/media/jer/Files/CCF/Verification/View25dSelectionPolish-20261202`. The full log is `<V>/full-31e6ac8d/view25d-management-graphics.log`. Telemetry: `selection-telemetry-*.json`, `mg-telemetry-*.json`, `perf-mg-*.json`.

**Mutant check.** The new unit checks were run against the base `9169983f` source in a `/tmp` copy:

- 12 of 72 fail.
- On the base, the focal/competitor luminance ratios are 1.00 / 1.00 / 1.01. That is the owner's bug reproduced.

### Brief verification item 4: where each requirement is asserted

| Requirement | Asserted by |
|---|---|
| Focal vs competitor distinct, pre-Crop, in colour and greyscale | SP-U02..SP-U08, SP-U10, SP-U11; SP-15, SP-16 (GL luminance is the CSS `grayscale(1)` value, same Rec. 709 weights) |
| Cursor is pointer over a tree; resets over ground and in Inspect Cell | SP-01, SP-02 (no stuck pointer during orbit), SP-03, SP-04 |
| Right-click on an unselected tree does nothing | SP-05, SP-06 |
| Left-click then right-click toggles Crop on and off | SP-07 |
| Right-drag over 15 px moves the camera without toggling | SP-08 (43.9 px), SP-09 |
| Middle-click on an unselected tree does nothing | SP-10 |
| Left-click then middle-click adds and removes Pending Fell without approve or execute | SP-11 |
| Middle-drag over 15 px does not toggle | SP-12 (40.2 px) |
| Mutual exclusion surfaced | SP-13, SP-14 |
| Existing canopy-mark, picking, greyscale and performance checks | MG driver 47 + 46 all PASS (MGC-01..08, MG04-xx picking/hover, MG11 greyscale, MG12 contract/lazy/leaks); perf below |

**Note on SP-08.** With a right-drag, OrbitControls pans (RIGHT = PAN). The brief says "orbits"; what the check asserts is that the camera target moved and nothing was toggled.

## Screenshots (opaque crowns, 1920×1080, from the `31e6ac8d` run)

| File | SHA-256 |
|---|---|
| `/media/jer/Files/CCF/Verification/View25dSelectionPolish-20261202/selection-pre-crop-focal-vs-competitors-opaque-1920x1080.png` | `1806e49bb62123fea0415be5bc1930a35455c834a00d9489f9925f38f2408bce` |
| `/media/jer/Files/CCF/Verification/View25dSelectionPolish-20261202/selection-pre-crop-focal-vs-competitors-greyscale-1920x1080.png` | `7e63e677bbb79f2625cfd0d33088ca191570eb9ed6fe3e8c8ca3ed54a84dc8bc` |

**What the captures show.** Tree R1-31 (Sitka, not a Crop Tree) is selected. It is the palest crown inside the white reticle. Its five engine competitors (R1-35, R1-26, R1-30, R1-29, R1-33) are a warm mid tone; other trees in rack 1 are dimmed. Racks 2–3 at the right keep their base shade (existing behaviour).

**Older dev runs.** `<V>/dev1` (×1.55, before tuning) and `<V>/dev2` are pre-commit runs kept for the record. They are not the evidence.

## Performance (MG-13, 1,440 trees, 1920×1080, SwiftShader)

Same fixture, management state and camera for both builds. The baseline DLL was built from `git archive 9169983f` plus the two linked `Assets/ForestPrototype` sources.

| Scene | Build | Trees | Draw calls | Triangles | Geom/Tex | Meshes | Instances | Frame median / p90 (ms) |
|---|---|---|---|---|---|---|---|---|
| no selection | baseline | 1440 | 33 | 606,434 | 42/13 | 90 | 15,962 | 3103.7 / 3828.4 |
| no selection | candidate | 1440 | 33 | 606,434 | 42/13 | 90 | 15,962 | 3081.9 / 6738.4 |
| Crop Tree selected | baseline | 1440 | 43 | 607,386 | 47/13 | 96 | 16,092 | 3088.8 / 5624.9 |
| Crop Tree selected | candidate | 1440 | 43 | 607,386 | 47/13 | 96 | 16,092 | 3023.0 / 7019.6 |
| selected, crowns reduced | baseline | 1440 | 52 | 902,682 | 47/13 | 96 | 16,092 | 3320.0 / 3454.4 |
| selected, crowns reduced | candidate | 1440 | 52 | 902,682 | 47/13 | 96 | 16,092 | 3346.6 / 3824.7 |

- **Structural parity is exact.** Draw calls, triangles, geometries, textures, meshes and instances match. That is expected: the change only writes different values into existing instance-colour buffers.
- **Frame times are noise.** Medians are within ±2 %. p90/p99 are dominated by host load (load average 5–6 during the run, software rasteriser).
- **Cursor cost.** At most one extra raycast per animation frame, and only after a rebuild or a camera change with no button held. It is not separately profiled.

## NOT TESTED

- **Unity:** not run, not in scope.
- **Survey-inspection gate:** not exercised live; the stand map is hidden during survey inspection. Only the static guard SP-U14 checks that `handleQuickMark` returns early on `state.inspection`.
- **Physical mouse and real GPU:** not tried. All input is CDP-synthesised in headless Chromium with SwiftShader.
- **Real desktop autoscroll and context menu:** the checks prove `defaultPrevented` on the canvas events only. Linux Chromium autoscroll is off by default, so its suppression could not be observed directly.
- **Middle-click on an Approved Fell tree:** that branch (alert with `recoveryFor('WorkPlanAlreadyApproved')`) is untested, and so is a Living tree under an approved plan.
- **Touch / pen:** not tested. Quick marks are mouse-button gestures.
- **Not run (out of scope per brief):** the legacy view25d-slice/assets drivers, selftest.sh, Core/Save sweeps and other 2D UI suites.
- **Unchanged behaviour, not re-verified:** the 2D SVG renderer gets no `onQuickMark` and is unchanged.
- **Owner visual review of ×2.0 vs ×1.55:** pending.

## Blockers

None. Every action was reachable from the allowlist (`onCrop`, `onAddReference`, `removePending` and `recoveryFor` were already exported). No simulation semantics, contract or route changed.
