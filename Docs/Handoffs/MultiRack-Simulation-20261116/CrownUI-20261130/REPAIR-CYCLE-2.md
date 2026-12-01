# CCF 2D Simulator (/multi) — Crown UI — Repair cycle 2

- **Task:** CCF-2D-CROWNUI-20261130, repair cycle 2 (final code cycle) after the independent re-review (NEEDS CHANGES at
  `254fd793f7cc6306304df77b3644db30279ca37d`; re-review published at `cdda1649`, `INDEPENDENT-RE-REVIEW.md`).
- **Role:** the single implementation builder. Build and verify only: no merge, rebase or force-push.
- **Branch:** `feat/multi-2d-crown-ui-overhaul-20261130-v1`. **Base:** `96609dfaf11044512635c050da33dbb944ffe7da`.
- **Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CrownUI-20261130`.
- **Scope:** R1, R2 and R3 only, plus an attempt at F1 headed evidence. F3, F4 and F7 were not reopened. The four shared
  drivers (F5) were not touched.

## Commits (on top of `254fd793`)

| Commit | Summary |
|---|---|
| fix commit (see `git log`) | R1, R2, R3: an overlay-free map viewport, collision-aware rank controls and status pills with leader lines; crown-ui checks for all three, plus the opt-in headed launch |
| (this commit) | This handoff |

Changed paths: `src/Ui/multi/map/renderer-svg.js`, `src/Ui/multi/multi.css`, `tests/crown-ui/drive-crown-ui.mjs`,
`tests/crown-ui/run-crown-ui-edge.sh` and this file.

- **Not changed:** `Assets/`, `Packages/`, `ProjectSettings/`, `src/Ui/wwwroot/`, `fixtures/`, `src/Core/` (including
  `src/Core/Phase1/`), `build/2d-gate/` (frozen anchors), `Docs/Project/`, `Tools/MultiRackSitkaLab/`, or the four shared
  drivers.
- **No additions:** no new .js file, route, csproj change, package or CSP change.
- **Bytes and modes:** `multi.css` and `multi.html` have no BOM, no CR and no trailing newline. No file-mode change.
- **P0:** the pin and `.p0ref` are untouched (`SitkaLab.Core.dll` SHA-256 `9a99f781…34b3`).
- **Geometry:** the engine bounds and the exact crown geometry are unchanged. Every crown sprite and hit disc is still drawn
  at its engine centre and radius, and the crown-ui F7 checks still pass.
- **JavaScript scope:** no forestry or economy maths. The new code only lays out map labels in screen pixels.

## Regressions, fixes and evidence

| Regression | Disposition | Fix | Evidence (final run, real Edge over CDP) |
|---|---|---|---|
| **R1** Overlapping competition rank buttons; a click at the centre of rank 1 toggled rank 2 | **FIXED** | Rank buttons are laid out in screen pixels. Each candidate spot sits on rings around its own crown, starting on the side facing away from the focused cluster. A spot must stay inside the map viewport and must not overlap another button's footprint. The footprint includes the ✓ badge whether or not the tree is chosen, so a toggle never moves a button. A spot also must not overlap a rack label, the Reference/Selected tag and badge, an axis label or the map status line, and must not cover any focused crown's centre. Every button gets a short leader line (halo, line and anchor dot) from its crown edge to its edge. Each button carries `data-rank-toggle=<tree id>`. Crowns are not moved or scaled. | MA-1, **MA-A-001** at Fit, **1280×720 and 1920×1080**. The 5 buttons carry `MA-A-015, MA-A-016, MA-A-002, MA-A-030, MA-A-017`. **0 overlapping hit-area pairs**, ✓ badge included. The centre hit-test reaches the intended button **5/5** in both sizes. Every leader starts on its own crown edge (≤ 1.5 px) and ends on its button edge. A **real pointer click at each button centre toggles exactly that tree** in the local Fell draft (5/5 per size). The button does not move after the toggle, and a second click restores the draft. The same layout checks pass with the 4-order Pending cluster on the map. F7 geometry re-checked at both sizes (MA-A-001 engine r 1.616737 m → 3.233 m sprite; 244 crowns match the scene). |
| **R2** Zoom and pan put rack content under the legend and mini-map | **FIXED** | The map SVG, and the rank-button layer with it, is now sized to the free rectangle that the map fit already computed. That is the space left beside or below the dock, and beside or above the mini-map. With the full legend open it is the space beside the whole legend column. `viewBox()` works in that rectangle at every zoom and pan, so the map never paints under the dock, mini-map or legend. Anything outside is clipped by the SVG viewport and brought in with the pan controls; the pan limits still reach every rack edge. The rank layer uses `overflow: clip`. The legend and mini-map layout is unchanged. | MA-1 with the Work Plan alert open, Rack 2 focused. **Cameras:** Fit; Zoom In ×3 (**1.52×**); then Pan East, Pan West ×2, Pan South and Pan North. **Matrix:** legend closed and legend open (22 entries), at **1280×720 and 1920×1080** (24 camera states). **Result in every state:** viewport ∩ mini-map, legend and dock = **0 px²**; **0 painted crown centres** and **0 rack sample points** (5 px grid) under the mini-map or legend; **0** map hit-test results inside either overlay. **Reach:** panning to the east and south limits brings Rack 2's far corner inside the viewport. **Controls at 1.52×:** a real click on the visible Rack 2 crown nearest the mini-map selects it (MA-B-006); a mini-map pointer click focuses Rack 1; keyboard Enter on the mini-map focuses Rack 2 (all four combinations). |
| **R3** Four nearby Fell orders: overlapping PENDING / COMPLETED pills; dock clipped completed text | **FIXED** | **Placement:** pills are placed after the rank buttons, in tree-id order so a cluster keeps its arrangement between frames. The default spot just below the crown wins when free. Otherwise the nearest free spot among stacked rows below and above, side shifts and beside positions is used. Each moved pill gets a leader line from its crown edge in the pill's status colour (dashed for Pending). **Constraints:** a pill stays fully inside the map viewport. It never overlaps another pill, a rank button, a rack label, the selection tag, an axis label or the map status line, and never covers an order crown's centre. **Sizing:** the text allowance is now 0.7 em per character, so each word fits inside its own background. **Dock clipping:** fixed by R2, since the viewport no longer extends under the dock. **Badge:** no numbered cluster badge was needed or added. | MA-1 with real Fell orders on **MA-A-001, MA-A-015, MA-A-016, MA-A-002**, through Pending, Approve and Execute, at **1280×720 and 1920×1080** (6 states). **Each state:** 4/4 pills show the exact word (`PENDING`, `APPROVED`, `COMPLETED · HISTORY LOG`) inside their own background and fully inside the painted map. **0 directed background-to-text intersections** and **0 overlapping pill pairs** (previously 10 and 9). None sits under the dock, mini-map, legend, status line, a rank button, a rack label, the selection tag or an axis label. **Linking:** each pill touches its crown or has a leader that starts on its crown edge (≤ 1.5 px). **Crowding:** 0 pills fell back to the crowded rule. The isolated-order F6 pill checks still pass. |

## F1 · headed GPU evidence (attempted and obtained, with caveats)

- **Launch:** an opt-in harness mode, `CROWNUI_HEADED=1` with `--gpu 1`, starts a normal **headed** Microsoft Edge 158 window
  (no `--headless`) with a remote-debugging port. The UA has no "Headless" token, `document.visibilityState` was
  `visible`, and WebGL reported ANGLE Intel UHD Graphics 630, D3D11.
- **Off-screen position:** I asked for `-2600,0` with occlusion throttling disabled. **Edge clamped the window back onto the
  desktop** at screenX 782, outer 1138×1032, so it was briefly visible on the user's screen.
- **Viewport:** the 1920×1080 and 1280×720 viewports come from CDP device-metrics emulation inside that window.
- **Controls and metric:** the same player buttons, pan and zoom, at 1,300, 2,700 and 3,000 crowns. The metric is the same
  input-to-frame proxy as before: from the click's input timestamp to the first task after the next animation frame. It is
  not a measurement of displayed-frame latency.

Headed, final code (median ms, max in brackets, 5 pan and 8 zoom samples per cell):

| Crowns | Viewport | Headed pan | Headed zoom | Headless software pan | Headless software zoom | Headless GPU pan | Headless GPU zoom |
|---|---|---|---|---|---|---|---|
| 1,300 | 1920×1080 | 41.0 (55.1) | 40.4 (50.9) | 36.3 (36.7) | 37.7 (45.9) | 43.7 (55.1) | 40.8 (56.7) |
| 1,300 | 1280×720 | 32.9 (35.4) | 51.1 (56.1) | 32.6 (32.8) | 36.1 (37.8) | 47.9 (54.6) | 39.8 (58.7) |
| 2,700 | 1920×1080 | 54.3 (76.8) | 64.9 (80.0) | 64.3 (74.2) | 60.3 (76.4) | 58.4 (76.2) | 77.8 (83.2) |
| 2,700 | 1280×720 | 72.1 (73.2) | 61.0 (80.3) | 59.6 (75.1) | 72.1 (79.9) | 55.9 (72.9) | 60.9 (80.6) |
| 3,000 | 1920×1080 | 62.9 (85.3) | 81.3 (83.1) | 79.3 (87.0) | 66.6 (80.5) | 61.8 (65.3) | 72.5 (84.5) |
| 3,000 | 1280×720 | 62.1 (78.6) | 67.9 (82.0) | 60.2 (60.8) | 67.0 (82.2) | 60.4 (76.9) | 66.8 (85.1) |

- **Headed:** worst median **81.3 ms** and slowest single sample **85.3 ms**, all under the 100 ms budget. A first headed run
  just before the final axis-label change gave 81.3 ms worst median and 87.1 ms slowest.
- **Software criterion** (headless, `--disable-gpu`): **PASS**, worst median 79.3 ms. The GPU-allowed headless run is report-only:
  worst median 77.8 ms.
- **Disposition:** headed GPU evidence was obtained. Because the window could not be kept off-screen, the viewport was
  emulated, the metric is a proxy and each cell is a single run, I leave closing F1 to the re-reviewer. Display latency,
  rapid repeated input and more than 3,000 crowns are **NOT TESTED**.

## Verification (every command actually run, final code)

Environment: WSL Ubuntu, `~/.dotnet/dotnet` 8.0.134, Windows Node 26, Microsoft Edge 158 over CDP. `TMPDIR` and all evidence
are outside the repository.

| ID | Command | Result |
|---|---|---|
| V1 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj` | **PASS: 0 warnings, 0 errors** |
| V1b | `node build/2d-gate/module-graph.mjs`; `node --check` on every `src/Ui/multi/**/*.js` | **PASS:** 17 modules, acyclic, all reachable; 0 syntax errors |
| V2 | `tests/crown-ui/run-crown-ui-edge.sh <ev>` (main run, server restart, Load run) | **PASS: 160 passed, 0 failed, 153 s.** This is the previous 102 checks plus 58 new ones; the R1–R3 checks are part of the main run. |
| V2r | `CROWNUI_RUN=repair2 tests/crown-ui/run-crown-ui-edge.sh <ev>` (R1–R3 only) | **PASS: 61 passed, 0 failed, 68 s** |
| V2p | `CROWNUI_RUN=perf tests/crown-ui/run-crown-ui-edge.sh <ev>` | **PASS: 17 passed, 0 failed, 114 s** (software worst median 79.3 ms) |
| V2s | `NODE=$(command -v node) tests/ui-smoke-multiarea.sh <ev>` (DOM stand-in) | **PASS: 377 passed, 0 failed, 64 s** |
| V4 | `CROWNUI_HEADED=1 node tests/crown-ui/drive-crown-ui.mjs --mode perf --gpu 1 …` | Ran headed; table above |
| V5 | `git status`, protected-path diff, byte checks, `git diff --check` | Clean after commit; protected paths and anchors unchanged; P0 DLL `9a99f781…` |

New crown-ui checks (functions in `drive-crown-ui.mjs`):

- `rankControlChecks`: footprints, centre hit-tests, leader geometry, and real pointer clicks with restore.
- `overlayZoomSuite`: the R2 camera matrix, reach to the far corner, and the Rack 2, mini-map and Enter controls at 1.52×.
- `rankAndClusterSuite` / `clusterPillCheck`: the R3 cluster through Pending, Approved and Completed at both sizes.

Not run (verification diet): the full `build/2d-gate.sh`, `selftest.sh`, Core tests (no Core change), Stage B and the other
feature Edge suites.

## Evidence (outside the repository)

`/home/jer/.ccf-orch/crownui-r2/evidence/`

- **`final2-full/`:** V1 `build.log`, V2 `run.log` and screenshots, including:
  - rank controls: `crownui-main-rank-controls-MA-A-001-{1280x720,1920x1080}.png`
  - zoom 1.52× (the second set is after Pan West ×2):
    - `crownui-main-zoom152-legend-{closed,open}-{1280x720,1920x1080}.png`
    - `crownui-main-zoom152-pan-west-legend-{closed,open}-*.png`
    - `crownui-main-zoom152-pan-south-east-legend-{closed,open}-*.png`
  - clustered pills: `crownui-main-cluster-{pending,approved,completed}-{1280x720,1920x1080}.png`
- **`final2-perf/`:** `run.log`, `crownui-camera-software.json`, `crownui-camera-gpu.json`.
- **`headed2/`:** `run.log`, `crownui-camera-headed-gpu.json`. `headed1/` is the first headed run.
- **`final2-smoke/smoke.log`**.
- **`r2-try3/`:** the R1–R3-only run.
- **`crop2-pending-1920.png`:** a 2× crop of the Pending cluster.
- **`/home/jer/.ccf-orch/crownui-r2/scripts/`:** run helpers and patch scripts.

## Residuals

1. **Crowded maps:** if more pills are in view than fit within about eight rows around their crowns, the least-overlap spot
   is used and the pill is marked `data-placement="crowded"`. A numbered cluster badge was not implemented. The tested
   cluster (4 orders) never needed the fallback.
   - Untested at scale: a map with many historical COMPLETED stumps in view, both its readability and the layout cost.
   - Every felled stump keeps its COMPLETED pill, as in repair cycle 1.
2. **Viewport size:** when zoomed with the full legend open, the map viewport is narrower by design; the legend column is a
   rail. At 1280×720 with the alert and legend open the map is 470 × 291 px, and 540 × 291 px with the legend closed.
3. **Zoom reset:** a mini-map click or Enter refocuses the rack and returns the map to Fit. This is the existing focus
   behaviour; the controls were exercised while zoomed.
4. **Unchanged from earlier cycles:**
   - The bottom-right status line can still sit over the racks' bottom-right corner (pointer-events none); callouts now
     avoid it.
   - North–south stacked rack labels on 10-rack fixtures overlap.
   - The two owner decisions remain: 1/10-rack Core bounds, and the Plant/Prune rim colours.
5. **Text width:** pill text width is an allowance per character. It was verified in Edge 158 (every word inside its own
   background). A different fallback font could change it.
6. **F5:** shared-driver sequencing at integration is unchanged; see `REPAIR-CYCLE-1.md`.

## What remains for re-review

A focused re-review of R1, R2 and R3 at the pushed SHA, and a decision on whether the headed evidence closes F1.
