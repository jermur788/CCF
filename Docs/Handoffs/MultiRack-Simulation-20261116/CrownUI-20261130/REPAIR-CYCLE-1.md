# CCF 2D Simulator (/multi) — Crown UI — Repair cycle 1

- **Task:** CCF-2D-CROWNUI-20261130, bounded repair cycle 1 after the independent review (NEEDS CHANGES at
  `afab3b5866ef729a8c31c31d0fc7401a752c1d26`; review published at `4e62db33`, `INDEPENDENT-REVIEW.md`).
- **Role:** the single implementation builder. Build and verify only: no merge, rebase or force-push.
- **Branch:** `feat/multi-2d-crown-ui-overhaul-20261130-v1`. **Base:** `96609dfaf11044512635c050da33dbb944ffe7da`.
- **Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CrownUI-20261130`.

## Commits (on top of `afab3b58`)

| Commit | Summary |
|---|---|
| `73a7e913` | F3: transparent crown mattes without an opaque interior (18 crowns regenerated; provenance and hashes) |
| `fba6eb0d` | F1, F2, F4, F6, F7: exact-scale focus, camera-only pan/zoom, mini-map space, Sheet v2 controls, new browser checks |
| `5d0d2ea2` | Focused-rack card keeps its content width with few racks (corrects a 2-rack layout regression from `fba6eb0d`) |
| (this commit) | This handoff |

Changed paths: `art/` (script, crops, provenance), `src/Ui/multi/art/crowns/*.png` (18), `src/Ui/multi/` (`dom.js`,
`main.js`, `map/minimap.js`, `map/renderer-svg.js`, `modes/interactive.js`, `multi.css`, `multi.html`,
`panels/fell-draft.js`, `panels/inspector.js`, `panels/work-plan.js`), `tests/crown-ui/` (driver and runner).

No change under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Ui/wwwroot/`, `fixtures/`, `src/Core/` (including
`src/Core/Phase1/`), `build/2d-gate/` or `Docs/Project/`. The four shared drivers named in F5 were not edited. No new .js
file, no route or csproj change, no package, no CSP change (`img-src data:` is kept). `multi.css` and `multi.html`
have no BOM, no CR and no trailing newline. No file-mode change. The P0 pin and `.p0ref` were not touched. There are no
forestry or economic rules in the JavaScript changes; Core is still the authority for crown radii, positions, outcomes and
money.

## Findings and dispositions

| Finding | Disposition | Fix | Evidence |
|---|---|---|---|
| F7 competition-focus scale | **FIXED** | `spreadFocus` / `FOCUS_SCALE` / `separate` removed. Focus now only marks the six crowns (all others dimmed) and places the rank buttons. Every crown sprite and hit disc is drawn from the engine centre and radius. | Real report on **MA-A-001** (selected through the exact tree-ID control): engine `crownRadiusM` **1.616737 m** gives an expected diameter of 3.233474 m. Rendered sprite **3.233 × 3.233 m** (SVG attributes are rounded to 3 decimals), `getBBox` width 3.233 m at (0.194, 36.678) = (u − r, v − r). The five competitors match their own radii too (MA-A-015 r 1.774 gives w 3.548, MA-A-016 r 1.638 gives w 3.277, MA-A-002 r 2.001 gives w 4.002, MA-A-030 r 2.062 gives w 4.124, MA-A-017 r 2.280 gives w 4.560). The geometry check now compares each SVG with the engine-fed scene item (`store.itemOf`), not with the sibling hit disc. |
| F1 camera responsiveness | **FIXED** (criterion met in the reference configuration) | Per-rack crown groups and crown nodes are reused across renders and refilled only when their crowns change. Pan, zoom and Fit call a new `svgRenderer.camera()`. It redraws the viewBox, grid, rack labels, marks, overlays and rank buttons, skips the per-crown scene pass, and re-marks only the trees that carry marks. The required renderer contract methods are unchanged. | Browser assertion: across 13 player pan/zoom clicks, the probed crown `<g>` and its rack group stay the same DOM nodes. The crown-layer fill counter does not change (3 → 3), and 13 of 13 steps were camera-only redraws. Timings are in the next section. |
| F2 mini-map obstruction | **FIXED** | The map fit reserves the mini-map's rectangle: beside the racks or above them, whichever keeps the larger scale. With the full legend open, it reserves the whole right column. The open legend now stops above the mini-map. The mini-map stays on top and compacts (heading hidden, shorter) while the legend is open. Map clicks now resolve to the rack whose real polygon holds the point, because MA-1's irregular racks overlap by bounding box. | At 1280×720 and 1920×1080 on MA-1, with the Work Plan alert open, both with the legend closed and with it open: **0 of 244 crown centres** and **0 rack points** (3 px grid) lie under the mini-map or legend. Hit-tests at the mini-map's Rack 1 / Rack 2 polygons reach the mini-map. A real mouse click on the Rack 2 crown nearest the mini-map corner selects that tree in Rack 2. A mini-map pointer click focuses Rack 1, and keyboard Enter on the mini-map focuses Rack 2, with the legend still open. |
| F3 crown transparency | **FIXED** | `alpha_crown` now uses a colour key times a soft rim fade (0.955 R to R only), with no opaque interior. A pixel's score is the larger of its brightness above the board and its warmth: (R above the board) + (G − B above the board's G − B). The score passes through `smoothstep(10, 26, score)`. The board colour is un-mixed from partly keyed pixels. Icons are byte-identical. Running the extraction twice gives byte-identical output. | **18 / 18 PASS** (previously **0 / 18**). Test: every 256-px output pixel inside 0.92 R whose source area is board-coloured (colour within distance 6 of the board median, which is the board's noise) has alpha ≤ 26 / 255. Every variant now reaches a maximum of 0; before, maxima were 112–255. Review samples: downy-birch-1 (45,118) went from (1,21,19,**255**) to (0,0,0,**0**), and (128,13) from alpha 17 to 0. beech-2 (84,145) went from (11,17,13,**255**) to alpha **27**. Dark foliage stays opaque, for example beech-2 (100,70) at (12,41,8,236). |
| F4 1- and 10-rack full-page evidence | **FIXED as fixtures; live 1 / 10 engine flows NOT TESTED; OWNER DECISION needed** | Test-only, with Core bounds unchanged. CDP `Fetch` interception answers the real page's stand reads with payloads built from **real engine payloads**. 10 racks = the live 8-rack woodland plus two renamed copies of its last two racks, shifted 25 m north. 1 rack = MA-1 without Rack 2. No order is sent in a fixture. The 10-rack page exposed a layout defect at 1280×720: the focused-rack card was squeezed into a tall column, leaving the map pane only **46 px**. This is now fixed: the card keeps a readable width and the rack pills scroll beneath it. The existing synthetic layout and mini-map assertions are kept unchanged. | 10 racks: chips "Rack 1".."Rack 10" and mini-map R1..R10. The real focus handler was driven by mini-map click (Rack 10, shown with Rack 9), dock chip (Rack 5, shown with Racks 4–6; tree table "154 rows shown for Rack 5") and keyboard Enter (Rack 9, shown with Racks 8 and 10). Crown geometry matches the scene in each case. At 1280×720 the summary is 159 px and the map 278 px. 1 rack: mini-map R1, no single-rack toggle, tree table "171 rows shown for Rack 1", 171 crowns match the scene. |
| F5 shared browser drivers | **NOT EDITED (integration condition)** | `tests/map-first-lenses-ui`, `tests/phase1-save-ui`, `tests/phase1-time-history-ui` and `tests/s0c-parity` were not touched. A concurrent lane owns them. | See "Integration conditions". |
| F6 icons, status words, snag, shelter | **FIXED; Plant/Prune rim colour is an OWNER DECISION** | Sheet v2 icons (`svg.btn-icon` + `<use>`, `aria-hidden`, with the visible text unchanged as the accessible name) are now on these controls: the Plant and Spot Clear tools; the Fell add control; Prune add/remove; Clear Undergrowth add/remove; Plant queue; Spot Clear queue; Shelter add/remove; and the Work Plan remove buttons for Fell, Prune, Clear Undergrowth, Plant, Shelter and Spot Clear. Expired Shelter is a labelled `<p>` ("Expired Shelter · map state only · not an action") with the Sheet v2 expired-shelter art in the sapling inspector, and is never a button. Readable map pills sit just below the crown at a constant screen size: **PENDING** (dashed `#edc774` + clock), **APPROVED** (`#88c5e8` + check), **COMPLETED · HISTORY LOG** (slate + clipboard). The standing snag keeps the `#ccf-standing-dead` identity, which now shows the Sheet v2 deadwood picture, with the decay-stage CSS kept. The separate snag badge is gone and the fallen-log mark is kept. | Icons are asserted on 11 inspector/toolbar/drawer controls and on the Work Plan remove rows: the correct symbol, first child, `aria-hidden="true"`, non-empty text and art `ready`. Live pills on MA-A-001: "PENDING" (64×16 px), "APPROVED" (70×16 px), "COMPLETED · HISTORY LOG" (153×16 px), with exact strokes, each clear of the crown and of every rack label. Expired Shelter uses a **real engine record**: oak + 8-year shelter on MA-1, approve, execute, then 9 real years until S-JPJ0001 expires (year 9). It is visible, labelled and non-interactive; no button carries the expired art; the map mark is `data-effective="false"` with `#ccf-shelter-expired`. Snag: 461 real standing snags after one year in the 2,700-stem woodland all draw `#ccf-standing-dead`, which shows `#ccf-deadwood` (ready). |

### Plant / Prune rim colour conflict (owner decision)

The written brief says cyan Plant and orange Prune. The attached Sheet v2 shows a **green** Plant rim and a **gold / yellow**
Prune rim, and the brief also says the sheet is definitive. The page follows the sheet. The raster icons are sheet crops
(green and gold rims), and the vector fallbacks already used green `#7cd458` and gold `#edc774`. No third colour was
introduced. Map rings show order status (amber pending, blue approved), not the verb. **Owner to confirm the sheet colours.**

## Responsiveness (F1)

**Acceptance criterion verified:** in the reference configuration, which is the same as the independent review (headless
Microsoft Edge, `--disable-gpu`, DPR 1), the **median input-to-frame time is ≤ 100 ms for pan and for zoom**, using the
player's own buttons. This holds at 1,300, 2,700 and 3,000 crowns, at 1920×1080 and 1280×720, on a two-rack woodland with
both racks drawn. 100 ms is the usual "feels instant" response budget for a discrete input. Input-to-frame is measured
from the click event's input timestamp, taken in a capture-phase listener, to the first task after the next animation
frame. Each cell has 5 pan and 8 zoom samples. The GPU-allowed run is reported separately as report-only.

| Crowns | Viewport | Software pan median (max) | Software zoom median (max) | GPU-allowed pan median (max) | GPU-allowed zoom median (max) |
|---|---|---|---|---|---|
| 1,300 | 1920×1080 | 41.9 (48.3) | 44.1 (68.4) | 42.3 (63.2) | 51.6 (67.8) |
| 1,300 | 1280×720 | 37.6 (47.6) | 38.2 (41.0) | 37.4 (46.3) | 50.0 (61.2) |
| 2,700 | 1920×1080 | 69.2 (82.9) | 74.2 (88.4) | 65.1 (66.8) | 65.5 (75.2) |
| 2,700 | 1280×720 | 64.7 (82.9) | 69.8 (87.5) | 94.6 (123.1) | 85.6 (136.2) |
| 3,000 | 1920×1080 | 79.8 (96.8) | 78.2 (79.0) | 76.1 (92.2) | 82.9 (92.7) |
| 3,000 | 1280×720 | 71.7 (75.3) | 73.1 (92.5) | **109.0** (148.4) | 78.8 (129.8) |

- The software criterion passes (worst median 79.8 ms). Before the repair the review measured 194.8–246.9 ms per pan step
  and 196.7–285.3 ms per zoom step at 2,700.
- The **GPU-allowed** run omits `--disable-gpu`, and WebGL reports ANGLE Intel UHD Graphics 630, D3D11. It is exercised
  and reported only. It is slower and noisier on this host in headless mode. Its worst median is **109.0 ms** (3,000
  crowns, 1280×720, pan), above the 100 ms budget. Everything else is ≤ 95 ms. A headed GPU browser on a player machine
  was **NOT TESTED**.
- Main-suite run (2,700 crowns, 1920×1080): pan median 70.4 ms and zoom median 75.4 ms. Full-frame `render()` median is
  74.5 ms, down from 200.7 ms. A synchronous `camera()` call takes about 24 ms at 2,700 crowns: the JavaScript plus the
  style and layout it forces. The remaining time is browser layout and paint of the visible crowns. Two experiments
  were measured and rejected: removing per-tree neighbour opacity, and removing the gradient crown shadows. Neither
  changed the time materially.

## Verification (every command actually run)

Environment: WSL Ubuntu, `~/.dotnet/dotnet` 8.0.134, Windows Node, Microsoft Edge over CDP. `TMPDIR` and all evidence
are outside the repository.

| ID | Command | Result |
|---|---|---|
| V1 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj` | **PASS**: 0 warnings, 0 errors |
| V1b | `node build/2d-gate/module-graph.mjs`; `node --check` on every `src/Ui/multi/**/*.js` | **PASS**: 17 modules, acyclic, all reachable; 0 syntax errors |
| V2 | `tests/crown-ui/run-crown-ui-edge.sh <ev>` (main run + server restart + Load run) | **PASS: 102 passed, 0 failed, 86 s** (was 58 / 0) |
| V2b | `CROWNUI_RUN=perf tests/crown-ui/run-crown-ui-edge.sh <ev>` (software, then GPU allowed) | **PASS: 17 passed, 0 failed, 115 s** (GPU-allowed timings report-only) |
| V2c | `NODE=$(command -v node) tests/ui-smoke-multiarea.sh <ev>` (DOM stand-in) | **PASS: 377 passed, 0 failed, 63 s** |
| R4 | `python3 -I -B art/extract_sprites.py …` twice + alpha proof script | **PASS**: 35 files byte-identical across runs; 18 / 18 crowns pass the negative-space alpha test |
| V5 | `git status --short`; protected-path status; byte checks | Clean after commit; protected paths unchanged; `.p0ref` untouched |

New crown-ui assertions:
- R1: real competition report geometry, plus every crown on every woodland compared with the engine scene.
- R2: camera node identity, fill counter and camera-only redraw count, in the main run and the perf run.
- R3: overlay clearance, Rack 2 click, mini-map pointer click and keyboard Enter, at 2 viewports × 2 overlay states.
- R5: action-control icons, map status pills, expired shelter, snag art.
- R6: full-page 10-rack and 1-rack fixtures, plus compact rack strip at 8 and 10 racks.
- Bug fix in the driver: `waitFor` now awaits async conditions. Previously `Boolean(Promise)` made those waits pass at
  once.

Not run (verification diet): the full `build/2d-gate.sh`, `selftest.sh`, Core tests (no Core change), Stage B suites and
the other feature Edge suites.

## Evidence (outside the repository)

`/home/jer/.ccf-orch/repair1-crownui/`
- `evidence/final-full2/`: final V2 run log (`run.log`), `crownui-perf.json` and 37 screenshots, including:
  - `crownui-main-ma1-alert-open-{1280x720,1920x1080}.png` and `crownui-main-ma1-legend-alert-open-{1280x720,1920x1080}.png`
    (2 racks, legend and alert open)
  - `crownui-main-competition-focus-MA-A-001-1920x1080.png`
  - `crownui-main-action-controls-{toolbar,plant-mode}-1920x1080.png`
  - `crownui-main-{pending,approved,completed}-1920x1080.png` (map status words)
  - `crownui-main-snag-deadwood-art-1920x1080.png` and `crownui-main-expired-shelter-state-1920x1080.png`
  - `crownui-main-ten-rack-fixture-{rack10,rack9}-1920x1080.png`, `crownui-main-ten-rack-fixture-rack9-1280x720.png` and
    `crownui-main-one-rack-fixture-1920x1080.png`
  - `crownui-main-eight-racks-1280x720.png`
  - the normal slate map in colour and greyscale: `crownui-main-six-species-zoom[-greyscale]-1920x1080.png`, scots-pine and
    birch-alder zooms, and `crownui-main-gallery-{colour,greyscale}-*.png`
- `evidence/final-perf/`: `run.log`, `crownui-camera-software.json`, `crownui-camera-gpu.json`
- `evidence/gates/`: build, module graph, smoke logs
- `evidence/r4/alpha-samples.txt` and `evidence/r4/crown-composites-1to1-slate-light-grey.png` (every variant at 1:1 over
  slate, a light ground `(196, 206, 168)` and that ground in greyscale)
- `evidence/r4-before/`: the same proof on the previous sprites (0 / 18)
- `scripts/`: the alpha proof, payload capture and run helpers

## Residuals and owner decisions

1. **Owner decision (F4):** the engine creates 2–8 racks (`LaneClipper` / Forest Maker). 1- and 10-rack support is
   verified only as a full-page presentation fixture. **Live 1 / 10-rack engine flows are NOT TESTED**; making them
   playable needs explicit scope to change the Core bounds.
2. **Owner decision (F6):** Plant / Prune rim colours. The sheet (green / gold) is followed; the written brief says
   cyan / orange.
3. **F1 GPU-allowed:** headless GPU-allowed timing exceeds 100 ms in one cell (109.0 ms median, 3,000 crowns, 1280×720,
   pan). A headed GPU browser was not measured.
4. **Not changed (pre-existing, outside this repair):**
   - Rack label pills of north–south stacked custom racks share one x position and overlap at the top of the frame.
     This is the same as at base (`renderer-svg.js` places every label at the frame top).
   - The bottom-right map status text (`#map-status`, `pointer-events: none`) can sit over the racks' bottom-right
     corner; it does not block clicks.
   - Without the deadwood lifecycle option, a natural-dead tree shows both a standing snag and a fallen log. This is base
     behaviour; the decay-stage cues were not exercised in this run because that woodland has no lifecycle.
5. At 1280×720 with the Work Plan alert open, the map pane is 291 px tall. With the full legend open the legend panel is
   about 141 px tall and scrolls, and the mini-map is compact (82 px).

## Integration conditions (F5, unchanged)

`tests/map-first-lenses-ui` (expects 16 legend items and the text "1 lane"; the page has 22 base items and "Single-rack
focus"), `tests/phase1-save-ui`, `tests/phase1-time-history-ui` and `tests/s0c-parity` are owned by a concurrent lane and
were not edited. Sequence their updates with that owner. Keep both assertion sets when combining the parity driver. Adjust
stale UI expectations and shared-frame clicks. Rerun the affected suites at the combined SHA, and classify any residual
failure against a matched base reproduction. The parity driver's outerHTML states now include the action-control icons
and map status pills.

## What remains for re-review

Focused re-review of F1, F2, F3, F6 and F7 at the pushed SHA. Owner decisions on F4 (Core bounds) and the Plant / Prune
rim colours. F5 sequencing at integration.
