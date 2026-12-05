# Scenario 1 surrounding countryside — three backdrop options (preview only)

**Date:** 2026-12-04
**Status:** Preview built and checked. **Stopped for owner visual sign-off.** Nothing is wired into the live simulator.

This folder is a self-contained, offline browser preview. It shows the Scenario 1 woodland (0.16 ha, two racks, central
extraction rack) as a simple placeholder, surrounded by three alternative countryside backdrops, so they can be compared
side by side at the ~40° stand camera and straight overhead.

## How to open it

Double-click `index.html` (from Windows: open this folder through `\\wsl.localhost\Ubuntu\...` and double-click). No
server, no internet, no install.

| Control | What it does |
|---|---|
| **Backdrop** buttons (keys `0`–`3`) | Flat green baseline, Option 1, Option 2, Option 3 |
| **Angled ~40°** / **Overhead** (key `T`) | The two live camera angles; the tilt keeps your zoom and compass direction |
| **Reset view** (key `R`) | Back to the default framing |
| **Boundary line** | Shows or hides the pale survey line and corner pegs on the exact plot edge |
| **Measure speed** | Draws 120 frames while turning the camera and reports the average cost per frame |
| Mouse | Drag = turn, right-drag = pan, wheel = zoom (same limits as the live view) |

## The three options

Each row is the required pair (angled, overhead). More views are in `screenshots/` (zoomed out, low-angle horizon,
overhead zoomed out, boundary close-up).

| | Angled ~40° | Overhead |
|---|---|---|
| Baseline | ![](screenshots/0-baseline--angled-40deg.jpg) | ![](screenshots/0-baseline--overhead.jpg) |
| 1 · Upland pasture | ![](screenshots/1-upland-pasture--angled-40deg.jpg) | ![](screenshots/1-upland-pasture--overhead.jpg) |
| 2 · Working forest | ![](screenshots/2-working-forest--angled-40deg.jpg) | ![](screenshots/2-working-forest--overhead.jpg) |
| 3 · Valley farmland | ![](screenshots/3-valley-farmland--angled-40deg.jpg) | ![](screenshots/3-valley-farmland--overhead.jpg) |

### Option 1 — Irish upland pasture and hedgerow edge
- **Boundary:** low mossy earth bank with a gappy hedge and gorse on top, post-and-wire on the field side, galvanised
  field gate at the rack mouth.
- **Midground:** rolling rough grazing with rush patches, gorse clumps, a few wind-leaned thorns, sheep, old stone walls.
- **Horizon:** ground rises to the north-north-west and fades into pale Atlantic mist.
- **Trade-offs:** The calmest option; the stand is clearly the strongest thing on screen. At the default zoom most of the
  frame is grass, so it is also the plainest. The stone walls are simple grey bars when zoomed in close.

### Option 2 — Wider working forest compartment
- **Boundary:** forest road along the south edge with a gravel apron at the rack mouth; post-and-wire on the open east
  side; a 7 m grass ride separates the plot from neighbouring conifers on the west and north.
- **Midground:** an older, thinned conifer block to the west (with its own rack lines) and a younger block to the north,
  both greyer and less detailed than the playable trees; young restocked ground south of the road; heather and moor
  grass to the east.
- **Horizon:** further conifer compartments on layered ridges, fading into cool mist.
- **Trade-offs:** Tells the clearest forestry story. It is also the option most likely to compete with the playable
  stems, because the neighbours are the same kind of shape, only quieter. On the west and north there is no physical
  boundary, only the ride gap and the survey line. If the player turns the camera to look from the north or west, the
  10–16 m neighbouring trees stand in front of the stand and hide part of its near edge (not measured; the south and
  south-west were deliberately left low so the default view is clear).

### Option 3 — Sheltered valley farmland and mixed hedgerows
- **Boundary:** thick hawthorn and hazel hedge all the way round, wooden gate at the rack mouth, hedged farm lane past
  the south boundary.
- **Midground:** patchwork of pasture, hay, rushy and barley-coloured fields divided by hedges, hedgerow and field
  trees, a few cattle, a stream with willows on the valley floor, a farmstead up the lane.
- **Horizon:** valley sides with fields and small copses, fading into pale warm mist.
- **Trade-offs:** The richest and most recognisably Irish lowland scene, with a clear boundary on every side. It is also
  the busiest: hedgerow trees at the wood's north corners (6–9 m) overlap the outer crowns from some angles, and the
  hedges look like smooth lumps when zoomed right in.

**Worker's suggestion (owner decides):** Option 3 as the base, or a blend of Option 3's hedged fields with Option 1's
bank-and-fence boundary if a quieter edge is wanted.

## Frame-rate impact

Measured in headless Microsoft Edge 158 on this desktop's Intel UHD Graphics 630 (integrated graphics, a fair stand-in
for a modest laptop), 1280 × 674 canvas, opened from the `\\wsl.localhost` file path. Each figure is the average of 240
frames with a turning camera, each frame forced to finish.

| Backdrop | Triangles | Draw calls | Angled (ms/frame) | Overhead | Zoomed out |
|---|---:|---:|---:|---:|---:|
| Flat green baseline | 10,372 | 3 | 6.4 | 6.5 | 4.6 |
| Option 1 | 100,432 | 19 | 10.5 | 9.0 | 7.9 |
| Option 2 | 193,069 | 16 | 11.2 | 9.5 | 9.2 |
| Option 3 | 199,288 | 19 | 9.9 | 9.5 | 8.9 |

- Each option adds roughly 3.5–5 ms per frame over the baseline on this GPU. All three stay under 16.7 ms (60 fps)
  **in this preview**.
- One run each; differences of about 1 ms between options are within noise and should not decide the choice.
- **Not measured:** the real live stand (realistic tree assets, overlays) is heavier than the placeholder here, so the
  live total will be higher than these figures. Only the *extra* cost of the backdrop should carry over.
- One-off build time when an option is first shown: about 0.4–0.9 s (mostly painting the ground map).
- Each option's painted ground map is one 2048 × 2048 texture (about 22 MB of graphics memory with mipmaps).

## How the shared rules were met

1. **Unmistakable managed boundary** — a physical edge in every option, plus a pale survey line and four corner pegs on
   the exact 40 m × 40 m plot (toolbar toggle, so the owner can judge with and without it).
2. **Visual hierarchy** — every countryside colour is slightly greyed and nudged towards the mist colour; backdrop
   objects are matte and cast no real-time shadows.
3. **No hard map edges** — the land runs 440 m in every direction and fades to the background colour by 400 m.
4. **Lightweight geometry** — one draped ground mesh with one painted map, plus instanced low-detail shapes.
5. **Camera controls** — as listed above; camera angles, zoom limits, sun direction and light colours are copied from
   the live `view25d/adapter.js`.

## Things the owner should know before choosing

- **The live camera is orthographic (no perspective).** That means there is never a true horizon or sky, and ordinary
  fog does nothing when looking straight down. The "mist" here is therefore a fade by map distance from the plot. It
  works from every angle, but distant hills read as a gentle paling, not as a skyline. The low-angle screenshots show
  the strongest horizon effect the live camera can give.
- **Shadows.** Only the stand's own trees cast real shadows (onto the nearby countryside too). Hedges, field trees and
  neighbouring conifers use soft painted shadows, which do not move if the sun direction ever changes.
- **The stand is a placeholder**: 288 simple cone trees, a litter floor and a 3.75 m brash strip. It is there for scale
  and contrast only.
- **Assumption:** the extraction rack opens on the south edge, so the gate, road or lane meets it there. This must be
  checked against the real rack geometry before wiring.
- **Baseline colour.** The packet describes the current surround as a flat green void, so the baseline button shows
  that. In the code on `integration/2d-sim` at `cc6be7ad`, the 2.5D host and WebGL clear colour are dark navy
  (`#0b1523`). The live app was not run in this task, so which one the owner actually sees was not confirmed.
- **Ecology boundary.** Sheep, cattle, rushes, gorse, heather, wind-leaned thorns, the neighbouring age classes, the
  clearfell and restock patches are visual conventions only. They make no ecological claim and drive no simulation. If
  the scenery should match a particular Irish site type, that needs research review before production.
- **Mood references.** The three paintings attached to the task were used as mood references only (soft greens, a
  golden hay field, grey-green mist). They are not copied into the repository.

## Files

| File | Purpose |
|---|---|
| `index.html` | The page: toolbar, canvas, captions |
| `preview.js` | Loads Three.js, camera and lights, option switching, speed test |
| `preview-kit.js` | Shared building blocks: noise, colours, mist, ground mesh and painter, shapes, fences |
| `preview-options.js` | The placeholder stand and the three countryside scenes |
| `vendor/three-vendor-payload.js` | Three.js 0.180.0 (MIT), base64 copies of the three files already vendored under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor`; generated by `vendor/pack-vendor.py` |
| `vendor/provenance.json`, `vendor/LICENSE.txt` | Version, hashes and licence for the vendored library |
| `screenshots/` | 20 comparison screenshots (JPEG, 1280 × 720) |

Why the vendored library is packed: a page opened by double-click cannot load separate JavaScript module files, so the
library is carried as text inside an ordinary script and turned back into modules in memory. No file is fetched from
the network.

Footprint: about 1.1 MB of code and library plus 3.5 MB of screenshots.

## Handoff

```text
IMPLEMENTATION HANDOFF
Task: Scenario 1 Surrounding Countryside Backdrop — Three Visual Alternatives (Preview First)
Worker: Claude Fable 5.2 (Claude Code, local WSL worktree on DESKTOP-DL1BQI7)
Role: Builder (standalone visual preview only)
Branch: docs/multi-2d-scenario1-surround-mockup-20261204-v1 (local, not pushed)
Base: origin/integration/2d-sim @ cc6be7ad099b348eb5a38972ebb5eb6b229f9727
Context commit: cc6be7ad099b348eb5a38972ebb5eb6b229f9727 (origin/main bdeb6a32 untouched)
HEAD: cc6be7ad (work is uncommitted in the worktree)
GITHUB HANDOFF PATH: Docs/Mockups/2d-scenario1-surround-20261204/README.md (this file; not yet on GitHub)
GITHUB HANDOFF COMMIT: none yet — waiting for the owner's go-ahead to commit and push
EXTERNAL EVIDENCE ARCHIVE: ~/.ccf-orch/surround-mockup/ (drivers, run7 result JSON, Edge benchmark JSON)
WHAT CHANGED:
- New offline preview with three countryside backdrops, a flat green baseline and the two live camera angles.
FILES CHANGED:
- Docs/Mockups/2d-scenario1-surround-20261204/** only (all new).
SERIALIZED UNITY FILES TOUCHED:
- None.
PLAYER-FACING RESULT:
- None yet. Preview only; the live /multi view is unchanged.
SIMULATION / SAVE IMPACT:
- None. No forestry or money maths in the preview.
ASSETS ADDED OR MODIFIED:
- 20 JPEG screenshots (3.5 MB). Three.js 0.180.0 re-packed from the copy already in the repository (1.0 MB).
MUST-NOT-CHANGE HASHES / ANCHORS:
- origin/main bdeb6a32; Tools/MultiRackSitkaP1Lab/src/**; Assets/**; Packages/**; ProjectSettings/**; Docs/Project/** — untouched.
INTENTIONALLY CHANGED HASHES / ANCHORS:
- None.
VERIFICATION RUN:
- Headless Chromium 159 (Playwright, WSL, software rendering), page opened from file://, real toolbar clicks and keys.
- Headless Microsoft Edge 158 (Windows, Intel UHD 630), page opened from the \\wsl.localhost file path.
- git status --short in the worktree.
VERIFICATION RESULTS:
- Opens offline from file:// in both browsers: PASS.
- Console messages 0, page errors 0: PASS (both browsers).
- Requests: 5 local files + 3 in-memory blob modules, 0 external: PASS (both browsers).
- Switching baseline and Options 1–3 by button and by key; angled 40.00° and overhead 0.006° reached for every option;
  boundary-line toggle: PASS.
- 20 screenshots captured (angled and overhead for all four, plus four extra views per option): PASS.
- git status touches only Docs/Mockups/2d-scenario1-surround-20261204/: PASS.
- .NET build, Core.Tests, 2d-gate.sh, selftest.sh: NOT RUN (skipped as the packet instructs).
- Visible (non-headless) browser by a person: NOT TESTED. "Smooth switching" was checked by automation and frame
  timing, not by eye.
- Firefox, Safari, phones, high-DPI screens: NOT TESTED.
REMAINING VERIFICATION GATES:
- Owner visual sign-off on one option or a blend.
- Everything for the later wiring task (live renderer, real stand geometry, full gates).
KNOWN LIMITATIONS:
- See "Things the owner should know before choosing" above.
- docs/** task not registered in Docs/Project/coordination/active-tasks.md by this worker (Docs/Project is protected here).
UNRELATED WORK PRESERVED:
- The main checkout's six untracked stray files were left as found. No other worktree was touched.
DECISIONS NEEDED:
- Which option (or blend) wins.
- Keep the pale survey line and pegs, or rely on the physical boundary alone.
- Whether to commit and push this folder (about 4.6 MB) so the handoff is GitHub-tracked.
WORKER ASSESSMENT:
Ready for review: Yes
RECOMMENDED NEXT STEP:
- Owner opens index.html, picks a style; then a separate packet wires the winner into map/view25d.
```
