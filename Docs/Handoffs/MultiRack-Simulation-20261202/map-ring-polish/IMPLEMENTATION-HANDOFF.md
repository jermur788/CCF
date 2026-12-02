# Lane C — Softer Crop-Tree gold ring on the 2D SVG map: implementation handoff

Status: **REVIEWED: NEEDS CHANGES (Gemini 4 Neon, on `1e11ebc8`). Repair R1: G3 FIXED; G2 STOPPED, no candidate met the adoption rule, constant left at 0.46 (see §10). NOT INTEGRATED.** This is the worker's handoff. It is not an acceptance.

## 1. Provenance

| Item | Value |
|---|---|
| Requested model / effort | Set by the coordinator dispatch. Not visible to this worker. |
| Executed model | Claude Opus 5.5 (`claude-opus-5-5`), Claude Code harness, single session. Reasoning effort is not exposed to the worker. |
| Commit author (all lane commits) | `Claude Opus 5.5 <noreply@anthropic.com>` (via `--author`; the committer is the owner's local identity) |
| Worktree | `/media/jer/Files/CCF-Multi-2D-CropRing-20261202` |
| Branch | `feat/multi-2d-softer-crop-ring-20261202-v1` |
| Base (pinned) | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (origin/integration/2d-sim at dispatch) |
| Source commit | `3dbd7d28825af490479baf0561d5728568f766fd` feat(multi-2d): soften Crop-Tree gold ring |
| Harness commit | `079cdfbefa88785703f6586c40ad878680cd1027` test(multi-2d): crop-ring softness harness |
| Code HEAD the final evidence ran on | `079cdfbefa88785703f6586c40ad878680cd1027`, clean tree (`worktree dirty files 0` in run.log), `renderer-svg.js` sha256 `54876238f252b108558c8bbc5bc234a69732e43b64c0917f55e7c30f3c04d341` |
| Feature HEAD | The commit that adds this handoff (it sits on top of `079cdfbe`; the report-back message gives the SHA) |
| Writer custody | Single writer (this session). No writable child agents were used. |

## 2. Change

Only `renderer-svg.js` changed. `multi.html` and `multi.css` were not touched.

- The `use.crop-ring` element made by `statusMarks()` now has a `stroke-opacity` presentation attribute:
  - `0.46` (`CROP_RING_SOFT_OPACITY`) for a marked Crop Tree that is not selected;
  - `1` (`CROP_RING_SELECTED_OPACITY`) for the tree that is actively selected.
- The strokes inside the `#ccf-crop-ring` symbol do not set their own `stroke-opacity`, so they inherit it from the `use`. That covers the outer gold ring, the inner gold ring, the dark backing halo (its own `opacity="0.88"` multiplies on top, so its effective strength is about 0.40) and the gold outline of the C badge.
- Fills are not affected. The dark badge disc and the white `C` look exactly as before.
- Geometry, position, size, colours and `href` are unchanged.
- "Actively selected" comes from a new internal helper, `selectedTreeKey(frame)`. It returns `areaId|treeId` when `frame.mapMode === 'tree'`, `!frame.locked`, `frame.selection.kind === 'tree'` and `selection.id` is set. This is the same rule that decides whether the selection ring (`inspectMarks`/`referenceMarks`) is drawn.
- Each ring is compared with `<its own areaId>|<treeId>`. A selected tree on one rack therefore never brightens a Crop Tree with the same number on another rack.
- `statusMarks(item, mpp, pills, selected = false)` gained an optional internal fourth parameter. Three call sites pass it: the single-area loop, the multi-lane camera-only (`kept.marked`) loop and the multi-lane fresh loop. The legend demo call keeps the default (`false`). Its sample item has `isCrop` unset anyway.
- Cache correctness: `crownCache` and `kept` reuse only crown groups and the list of marked items. Every frame rebuilds all mark nodes, including `use.crop-ring`, from `statusMarks` with a freshly computed `selectedKey`. So a change of selection, lock or area always produces the right strength. R4 tested the selection case in the browser (crisp ring back to 0.46 after Close inspection). The lock and area-switch cases follow from the same per-frame rebuild but were not driven in the browser (see §8).

## 3. Changed files and fence

```
$ git diff --name-only e2fcc76812f2f82737c10a3c2844a719eaa9ec64..HEAD
Docs/Handoffs/MultiRack-Simulation-20261202/map-ring-polish/D091-LANE-ADMISSION-20261202.md
Docs/Handoffs/MultiRack-Simulation-20261202/map-ring-polish/IMPLEMENTATION-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/drive-crop-ring.mjs
Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh
```

Fence verdict: **PASS.** Every path is under one of the three writable roots. Before the docs commit, `git diff --name-only base..079cdfbe` listed only the first three code/test paths.

## 4. Before / after measurements (headless Chromium 156, 1920×1080, Fit zoom)

The same harness ran in both phases on a fresh scratch fixture. Woodland: `preset:fm-064-sitka-edge-broadleaves-v1`, multi-lane render path. Crop Trees R1-53, R1-113, R1-170 and R1-224 (rack MA-A) were marked through `#crop-button`.

| Measurement | Before (base `e2fcc768`, `renderer-svg.js` sha256 `ed620f3c…`) | After (`079cdfbe`) |
|---|---|---|
| Unselected, computed `strokeOpacity` | R1-53=1, R1-113=1, R1-170=1, R1-224=1 | R1-53=0.46, R1-113=0.46, R1-170=0.46, R1-224=0.46 |
| R1-53 selected | 1 (others 1, 1, 1) | **1** (others 0.46, 0.46, 0.46) |
| After Close inspection | all 1 | all 0.46 (no stale crisp ring) |
| Rendered `use.crop-ring` vs marked | 4 / 4 | 4 / 4 |

Exact final gate output (from `run.log`):

```
PASS [1920x1080/after] R2 Starter woodland on screen with 3-4 Crop Trees marked via the UI: woodland choice "preset:fm-064-sitka-edge-broadleaves-v1", crowns drawn, Crop Trees marked via #crop-button 4, view cropTreeIds 4 [R1-53@MA-A, R1-113@MA-A, R1-170@MA-A, R1-224@MA-A], multi-lane render path=true, dialog open=false
PASS [1920x1080/after] R3 Unselected Crop-Tree rings in the soft band and the symbol really inherits it: selected=none, rendered use.crop-ring 4 vs marked 4, matched 4; computed stroke-opacity R1-53=0.46, R1-113=0.46, R1-170=0.46, R1-224=0.46 (band [0.42, 0.55]); pixel probe ring ink plain 85.47 / soft 58.02 / crisp 85.56 (soft ratio 0.679 < 0.75, crisp ratio 1.001 > 0.97), badge disc fill plain 11,22,32 vs soft 11,22,32, C glyph peak luminance plain 255 vs soft 255 (unchanged=true)
PASS [1920x1080/after] R5 Screenshot at Fit zoom with the marked Crop Trees visible: softer-crop-ring-1920x1080.png written; rings in map 4/4, ring sizes 42px 51px 50px 57px, dialog open=false
PASS [1920x1080/after] R4 Selected Crop Tree crisp, others soft, no stale strength after Close inspection: selected R1-53@MA-A (store selection R1-53, mapMode tree) ring stroke-opacity 1; others R1-113=0.46, R1-170=0.46, R1-224=0.46; after Close inspection R1-53=0.46, R1-113=0.46, R1-170=0.46, R1-224=0.46; ring count 4/4 (crisp >= 0.85)
PASS [1920x1080/after] R1 Fresh session load and run: zero console errors / CSP / 404-5xx: at load: console errors 0, CSP 0, 404/5xx 0; whole run: console errors 0, CSP 0, 404/5xx 0
RESULT [1920x1080] phase after: 5/5 gates passed
```

How inheritance was proven: `getComputedStyle(use).strokeOpacity` only shows the value on the `use` itself. To check the symbol's strokes, R3 also places three copies of the real `#ccf-crop-ring` symbol on a white card: plain, with the rendered ring's `stroke-opacity`, and with `stroke-opacity="1"`. It screenshots them and decodes the PNG in node.

- Ring "ink" (mean darkening across the ring band) drops from 85.47 to 58.02 for the soft copy. The crisp copy matches plain (ratio 1.001).
- The badge disc fill and the white C are identical between copies.

So Chromium really does apply the inherited `stroke-opacity` inside the `use` shadow tree. The ratio is 0.68 rather than 0.46 because several translucent strokes stack on top of each other.

## 5. Contract and coupling invariants

- **9-method `MapRenderer` contract unchanged.** The returned object's method lines are byte-identical between base and HEAD (`diff` of the `name(args) { return … }` lines: identical). They are `mount, render, setSelection, focusArea, destroy, hitTestClientPoint, setCamera, getCameraState, setLegendExpanded`, plus the pre-existing `camera()` alias, which is unchanged. The checked list is `MAP_RENDERER_METHODS` in `map/contract.js`, which was not touched.
- **`directHelperCount` 0.** `build/` is unchanged (`git diff --quiet base..HEAD -- Tools/MultiRackSitkaP1Lab/build`). The renderer callsite map still has top-level `"directHelperCount": 0`. No new export or helper was given to callers. `statusMarks` and `selectedTreeKey` are internal to the module.
- **Zero store coupling.** The `import` lines are identical between base and HEAD (`dom.js`, `contract.js` only). The only `store`/`state.` match in the file is a pre-existing comment on line 152, at both base and HEAD. The new code reads only `frame` (`mapMode`, `locked`, `selection`).
- Module graph: `renderer-svg.js` stays in the same topological position, with no new edge.

## 6. Verification table

| Gate | Command | Result |
|---|---|---|
| Build (.NET 8.0.133) | `cd Tools/MultiRackSitkaP1Lab && TMPDIR=/tmp/opencode dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | **0 warnings, 0 errors** |
| Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag** |
| Fence | `git diff --name-only e2fcc768..HEAD` | **PASS:** 5 files, all inside the writable roots |
| Harness baseline | `tests/map-ring-polish/run-crop-ring.sh <evidence> baseline` (base source) | R2 PASS, R1 PASS, R3/R4 BASELINE = 1.0 everywhere |
| Harness after | `tests/map-ring-polish/run-crop-ring.sh <evidence> after` | **5/5 PASS** (R1–R5); console errors 0, CSP 0, 404/5xx 0 |
| Screenshot | `softer-crop-ring-1920x1080.png` | Inspected by the worker (see §7) |

Not run, by packet instruction: `selftest.sh`, Unity, Core/Save sweeps and unrelated UI suites.

## 7. Evidence and screenshot self-check

Evidence folder (outside the repo, mode 700): `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/`

- `run.log`, in order: the baseline run; a first "after" run on an uncommitted tree (same source bytes, before the commits); the final "after" run on clean `079cdfbe`.
- `crop-ring-summary-baseline-1920x1080.json` and `crop-ring-summary-1920x1080.json`.
- `softer-crop-ring-1920x1080.png` (the R5 deliverable) and `softer-crop-ring-selected-1920x1080.png`.
- `baseline-crop-ring-1920x1080.png` and `baseline-crop-ring-selected-1920x1080.png`.
- `before-after-zoom-crop.png`: the same 1100×200 map region before (top) and after (bottom), enlarged 2× with point sampling.
- Redaction check: `grep -E '/s/[0-9a-f]{64}/|127\.0\.0\.1:[0-9]+'` over the folder finds nothing.

What `softer-crop-ring-1920x1080.png` shows:

- Both racks of the starter woodland are at Fit zoom with no dialog open and no tree selected.
- Rack 1 has **4 Crop-Tree rings**. They are now thin, muted gold-tan outlines that sit over the canopy instead of the bright gold and dark double band from before. The canopy art is the dominant visual.
- Each ring's **C badge is still legible**: dark disc, white C, unchanged.
- Honest judgement on requirement 3: the rings can still be found at Fit zoom, mainly because of the C badge and the circular outline. But the gold colour is noticeably less saturated, and R1-113, over a dark gap, is the faintest.
- In the selected screenshot, R1-53 is drawn at full strength next to the selection brackets, and the other three stay soft.

Reproduce:

```
cd /media/jer/Files/CCF-Multi-2D-CropRing-20261202/Tools/MultiRackSitkaP1Lab
export TMPDIR=/tmp/opencode
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug
node build/2d-gate/module-graph.mjs
EDGE=/usr/bin/chromium tests/map-ring-polish/run-crop-ring.sh /home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202 after
VIEWPORT=1280x720 EDGE=/usr/bin/chromium tests/map-ring-polish/run-crop-ring.sh /home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202 after
# The script is git mode 100755 since Repair R1 (68f4ed2c), so it runs directly. Before that, direct invocation failed with exit 126.
# baseline (needs base source): git checkout e2fcc768 -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js, rebuild,
# run with "baseline" (truncates run.log), then restore the file from HEAD and rebuild.
```

## 8. Deviations, limitations, not verified

- **Visual judgement for requirement 3 is left to the reviewer/owner.** 0.46 sits in the middle of the requested 0.42–0.50 aim band. If the rings read as too faint at Fit zoom, raise `CROP_RING_SOFT_OPACITY` towards 0.50–0.55. It is a single constant, and the R3 band allows up to 0.55.
- The softening also applies to the dark backing halo and the badge's gold outline, as the packet intended, because all of them are strokes. Fills are unchanged.
- "Selected" also needs Select Tree mode and an unlocked map, so it matches exactly when the selection ring is drawn. In Inspect Cell, Plant or Spot mode, or while the map is locked, a selected Crop Tree's ring stays soft. This is a deliberate reading of "actively selected"; the reviewer may decide otherwise.
- The browser check covered only the **multi-lane** render path (the starter woodland). The single-area path has the same one-line change and was only code-inspected. Lock and area-switch staleness were not driven in the browser; the per-frame rebuild argument is in §2.
- Only one viewport (1920×1080) was checked. 1280×720 was not run.
- Harness flake seen once: the very first baseline attempt timed out on "woodland created and drawn" (0/1, FATAL). A diagnostic was then added to the FATAL message. Every later run (one baseline and two after) passed that step. The cause was not identified; a cold first server start is the likely candidate.
- The harness reads `store.js` from the page (read-only) to map rings to Crop Trees. This is test code and does not couple the renderer to the store.

## 9. Integration status

Nothing was merged. No PR was opened. `integration/2d-sim` and `main` are untouched. Only `feat/multi-2d-softer-crop-ring-20261202-v1` was pushed. No review branch was created.

**WORKER ASSESSMENT: Ready for review: Conditional.** All mandatory numeric and behavioural gates pass (build 0/0, module graph PASS, fence PASS, harness 5/5). The condition is the reviewer/owner's visual acceptance that the 0.46 rings still read clearly enough as gold Crop markers at Fit zoom (requirement 3). If they do not, a one-constant tune within the ≤ 0.55 band is the fix.

## 10. Repair R1 (bounded, one round)

Executed model: Claude Opus 5.5 (`claude-opus-5-5`), continuing in the same worktree and branch. Review read from `origin/review/multi-2d-softer-crop-ring-20261202-v1:…/INDEPENDENT-REVIEW-20261202.md` (read-only; that branch was not touched).

### 10.1 Findings and outcome

| Finding | Outcome |
|---|---|
| **1. G2: rings too faint at Fit zoom at 0.46** | **STOPPED, constant not changed.** The objective calibration below finds **no** candidate (0.50, 0.52, 0.54) that meets the adoption rule at **either** viewport. As the repair packet instructs, I report this rather than invent a value. `CROP_RING_SOFT_OPACITY` stays `'0.46'` and `CROP_RING_SELECTED_OPACITY` stays `'1'`. `renderer-svg.js` is byte-unchanged in R1. |
| **2. G3: `run-crop-ring.sh` not executable** | **FIXED** in `68f4ed2c`. The script is git mode `100755`, and the direct invocation was run and passes (§10.4). |

### 10.2 Method (in the harness, so the calibration can be re-run)

`drive-crop-ring.mjs` gained a report-only **CAL** step. It does not change R1–R5. It runs after R5, at Fit zoom, with nothing selected and no dialog open:

1. Every rendered `#marks use.crop-ring` gets the same `stroke-opacity` in memory. This is exactly the attribute the constant writes. Levels: 0, the shipped value, each `--calibrate` level (default `0.50,0.52,0.54`) and 1. For each level the viewport is captured.
2. The pixel sets for each ring are fixed once, so every level is measured on the same pixels:
   - **footprint**: every pixel that changes between opacity 1 and 0 (max channel difference > 3). This is the same idea as the review's "After Mean RGB (all changed px)". At 0.46 it reproduces the review's numbers within about 1.5 levels: R1-53 is 70.1, 77.5, 47.8 here vs 68.6, 76.2, 47.4 in the review.
   - **gold-stroke**: pixels the gold strokes brighten (lum(1) > lum(0) + 10). This mirrors the review's gold-stroke luminance set.
3. Rule from the repair packet. Hue is "warm" when footprint mean **R > G**. "Softer" means gold-stroke mean luminance at least **25 %** below its value at opacity 1. A level **meets** the rule when at least **3 of 4** rings are both warm and softer.
4. Afterwards the attributes are restored and checked (`attributes restored=true` at both viewports). Noise check: the untouched frame and the in-memory override at the shipped 0.46 differ by 461 px (1920×1080) and 27 px (1280×720), each by at most 3 levels per channel. The same pixels differ by the same amount after restoring. So the difference is re-raster rounding, not bias from the override, and it is far smaller than the 4–10 level R/G gaps that decide the hue.
5. The same 4 marked Crop Trees were used at both viewports: R1-53, R1-113, R1-170 and R1-224 on rack MA-A of `preset:fm-064-sitka-edge-broadleaves-v1`. Pixel counts (footprint / gold-stroke): 1920×1080 had 771/540, 467/332, 653/427 and 619/473; 1280×720 had 366/282, 257/191, 332/221 and 328/254.

### 10.3 Calibration table (headless Chromium 156, Fit zoom, nothing selected)

Columns: footprint mean RGB, its hue, gold-stroke mean RGB, gold-stroke mean luminance, % softer than full strength, and whether the ring counts towards the rule.

| Viewport | stroke-opacity | Ring (width) | Footprint mean RGB | Hue | Gold-stroke mean RGB | Gold lum | Softer than 1.0 | Counts |
|---|---|---|---|---|---|---|---|---|
| 1920x1080 | 1 | R1-53 (57 px) | 115, 107.7, 63.9 | R>G | 146, 131, 75.6 | 130.2 | 0% | no |
| 1920x1080 | 1 | R1-113 (42 px) | 98.8, 96, 57.8 | R>G | 115.3, 107.6, 64.8 | 106.1 | 0% | no |
| 1920x1080 | 1 | R1-170 (51 px) | 111.1, 105, 61.8 | R>G | 135.6, 123.3, 72.5 | 122.2 | 0% | no |
| 1920x1080 | 1 | R1-224 (50 px) | 108.2, 101.3, 62.9 | R>G | 130.8, 118.5, 71 | 117.7 | 0% | no |
| 1920x1080 | **1** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1920x1080 | 0.46 | R1-53 (57 px) | 70.1, 77.5, 47.8 | G≥R | 81.5, 84.7, 52.8 | 81.7 | 37.3% | no |
| 1920x1080 | 0.46 | R1-113 (42 px) | 64.2, 73.9, 45.9 | G≥R | 68.3, 74.2, 48.6 | 71.1 | 33% | no |
| 1920x1080 | 0.46 | R1-170 (51 px) | 75.8, 82.5, 48.8 | G≥R | 78.9, 82.9, 53.1 | 79.9 | 34.6% | no |
| 1920x1080 | 0.46 | R1-224 (50 px) | 64.1, 69.5, 49.7 | G≥R | 73, 75.5, 52.8 | 73.3 | 37.7% | no |
| 1920x1080 | **0.46** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1920x1080 | 0.5 | R1-53 (57 px) | 74, 79.3, 49.1 | G≥R | 86.9, 87.7, 54.5 | 85.1 | 34.6% | no |
| 1920x1080 | 0.5 | R1-113 (42 px) | 67.4, 75.3, 47 | G≥R | 72.4, 76.5, 50.1 | 73.7 | 30.5% | no |
| 1920x1080 | 0.5 | R1-170 (51 px) | 79.1, 83.8, 49.9 | G≥R | 83.9, 85.5, 54.6 | 82.9 | 32.2% | no |
| 1920x1080 | 0.5 | R1-224 (50 px) | 67.9, 71.4, 50.6 | G≥R | 77.8, 78.3, 54.1 | 76.4 | 35.1% | no |
| 1920x1080 | **0.5** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1920x1080 | 0.52 | R1-53 (57 px) | 75.7, 80.6, 49.6 | G≥R | 89.4, 89.6, 55.4 | 87.1 | 33.1% | no |
| 1920x1080 | 0.52 | R1-113 (42 px) | 68.3, 76.1, 47.1 | G≥R | 73.8, 77.7, 50.4 | 74.9 | 29.4% | no |
| 1920x1080 | 0.52 | R1-170 (51 px) | 80.2, 84.6, 50.3 | G≥R | 85.8, 86.9, 55.4 | 84.4 | 30.9% | no |
| 1920x1080 | 0.52 | R1-224 (50 px) | 69.7, 73, 50.9 | G≥R | 80.2, 80.2, 54.7 | 78.4 | 33.4% | no |
| 1920x1080 | **0.52** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1920x1080 | 0.54 | R1-53 (57 px) | 77.1, 81.3, 50.2 | G≥R | 91.4, 90.8, 56.2 | 88.4 | 32.1% | no |
| 1920x1080 | 0.54 | R1-113 (42 px) | 69.6, 76.8, 47.8 | G≥R | 75.5, 78.8, 51.2 | 76.1 | 28.3% | no |
| 1920x1080 | 0.54 | R1-170 (51 px) | 81.4, 85.2, 50.8 | G≥R | 87.9, 88.2, 56 | 85.8 | 29.8% | no |
| 1920x1080 | 0.54 | R1-224 (50 px) | 71, 73.8, 51.6 | G≥R | 82, 81.4, 55.4 | 79.7 | 32.3% | no |
| 1920x1080 | **0.54** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1280x720 | 1 | R1-53 (36 px) | 93.6, 91.6, 55.6 | R>G | 102.7, 97.4, 59.8 | 95.8 | 0% | no |
| 1280x720 | 1 | R1-113 (28 px) | 87.6, 89.2, 53.3 | G≥R | 91.8, 89.9, 56.7 | 87.9 | 0% | no |
| 1280x720 | 1 | R1-170 (33 px) | 94.4, 93.1, 55.9 | R>G | 101.5, 97.6, 60.6 | 95.8 | 0% | no |
| 1280x720 | 1 | R1-224 (33 px) | 85.9, 84.5, 55.7 | R>G | 96.7, 92, 59.5 | 90.7 | 0% | no |
| 1280x720 | **1** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1280x720 | 0.46 | R1-53 (36 px) | 61.1, 70.9, 44 | G≥R | 62.3, 69.7, 45.7 | 66.4 | 30.7% | no |
| 1280x720 | 0.46 | R1-113 (28 px) | 60.4, 72.4, 43.5 | G≥R | 58, 67.1, 44.7 | 63.5 | 27.8% | no |
| 1280x720 | 0.46 | R1-170 (33 px) | 68.8, 77.5, 46 | G≥R | 64, 71.3, 47.5 | 68 | 29% | no |
| 1280x720 | 0.46 | R1-224 (33 px) | 55.1, 63.5, 46.5 | G≥R | 58.7, 65.1, 47.9 | 62.5 | 31.1% | no |
| 1280x720 | **0.46** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1280x720 | 0.5 | R1-53 (36 px) | 64.1, 72.4, 44.9 | G≥R | 66, 71.9, 46.7 | 68.8 | 28.2% | no |
| 1280x720 | 0.5 | R1-113 (28 px) | 63.2, 73.8, 44.4 | G≥R | 61.4, 69, 45.8 | 65.7 | 25.3% | no |
| 1280x720 | 0.5 | R1-170 (33 px) | 71.4, 78.6, 47 | G≥R | 67.8, 73.3, 48.8 | 70.4 | 26.5% | no |
| 1280x720 | 0.5 | R1-224 (33 px) | 58.1, 64.8, 47.2 | G≥R | 62.4, 67, 48.8 | 64.7 | 28.7% | no |
| 1280x720 | **0.5** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1280x720 | 0.52 | R1-53 (36 px) | 64.7, 73, 44.7 | G≥R | 66.8, 72.7, 46.6 | 69.6 | 27.3% | no |
| 1280x720 | 0.52 | R1-113 (28 px) | 63.9, 74.1, 44.3 | G≥R | 62.3, 69.5, 45.7 | 66.3 | 24.6% | no |
| 1280x720 | 0.52 | R1-170 (33 px) | 71.6, 79.2, 46.7 | G≥R | 68.3, 74.2, 48.6 | 71.1 | 25.8% | no |
| 1280x720 | 0.52 | R1-224 (33 px) | 59, 65.8, 47.2 | G≥R | 63.5, 68.2, 48.9 | 65.8 | 27.5% | no |
| 1280x720 | **0.52** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |
| 1280x720 | 0.54 | R1-53 (36 px) | 66.1, 73.6, 45.7 | G≥R | 68.5, 73.5, 47.6 | 70.6 | 26.3% | no |
| 1280x720 | 0.54 | R1-113 (28 px) | 65, 74.7, 45.2 | G≥R | 63.6, 70.3, 46.8 | 67.2 | 23.5% | no |
| 1280x720 | 0.54 | R1-170 (33 px) | 72.4, 79.5, 47.3 | G≥R | 69.5, 75, 49.2 | 72 | 24.8% | no |
| 1280x720 | 0.54 | R1-224 (33 px) | 59.7, 66.3, 47.8 | G≥R | 64.4, 68.9, 49.6 | 66.5 | 26.7% | no |
| 1280x720 | **0.54** | **rule** | | **0/4 readable (need 3)** | | | | **misses** |

**Decision.** Criterion (b), "≥ 25 % softer", holds at 1920×1080 for every candidate, and at 1280×720 for 0.50 on all four rings. Criterion (a), "warm R > G", **fails on all four rings for every candidate at both viewports** (0/4, while 3 are needed). Criterion (a) decided it. Even full strength (1.0) only just keeps R > G at 1280×720, with 3/4 rings warm (R1-113 is G ≥ R at 87.6 vs 89.2). The gold-stroke subset gives the same picture: at 0.54 it is warm on 2/4 rings at 1920×1080 (R1-53 91.4 > 90.8, R1-224 82.0 > 81.4) and 0/4 at 1280×720. The review said 0.54 restored R > G on 3/4 rings, with mean RGB around 95, 93, 57. I could not reproduce that on either pixel set. I believe the review measured a different pixel subset, but its script for that table is not in the review evidence, so I cannot confirm that.

Visual check (`crop-ring-calibration-crops-*.png`; rows are 0, 0.46, 0.50, 0.52, 0.54 and 1.0, columns are the four rings, 3× nearest-neighbour). From 0.46 to 0.54 the four candidate rows look almost the same: a thin olive-tan double outline. 0.54 is only slightly warmer than 0.46. Only the 1.0 row reads as clear gold. At 1280×720 the candidate rings are faint, especially R1-113 (28 px).

**What this means for the coordinator/owner (no change made).** Under this rule, no stroke-opacity ≤ 0.55 restores a warm gold hue. The ring strokes are about 0.5–1 px wide at Fit zoom, so anti-aliasing coverage already halves them before the opacity applies, and the green canopy dominates the blend. The constraint "only change this one constant" cannot be met. Options for an owner decision, none of them taken: (i) accept a value above 0.55, or full strength at Fit zoom only; (ii) soften the gold strokes but not the dark backing halo, or only at deeper zoom; (iii) relax criterion (a) to a gold-stroke or peak-pixel measure. Each needs a new scope ruling.

### 10.4 Verification (clean tree, HEAD `68f4ed2cf1722d7d92ae2a1858886f0f227e130a`)

| Gate | Command | Result |
|---|---|---|
| Build | `cd Tools/MultiRackSitkaP1Lab && TMPDIR=/tmp/opencode dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | **0 Warning(s), 0 Error(s)** |
| Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag** |
| Harness, direct invocation (no `bash`) | `EDGE=/usr/bin/chromium TMPDIR=/tmp/opencode Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh /home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202` | **exit 0**, `RESULT [1920x1080] phase after: 5/5 gates passed`, `OVERALL [after] PASS (driver exit 0)` |
| Harness, 1280×720 | `VIEWPORT=1280x720 EDGE=/usr/bin/chromium TMPDIR=/tmp/opencode Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh /home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202` | **exit 0**, `RESULT [1280x720] phase after: 5/5 gates passed` |
| CAL verdict (both viewports) | as above | `lowest --calibrate level meeting the rule … = NONE; shipped 0.46 misses` |
| File mode | `git ls-tree HEAD Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/` | `run-crop-ring.sh` **100755**, `drive-crop-ring.mjs` 100644 |

R1–R5 still pass at 0.46 because they check the soft band [0.42, 0.55], crispness when selected, and so on. They do not check readability, so a pass does not mean G2 is resolved. Run note: a calibration-only run at 1920×1080 once hit the flake already listed in §8 ("woodland created and drawn" timed out with the dialog still open). The immediate re-run passed, as did all later runs.

### 10.5 Evidence (outside the repository)

- `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/softer-crop-ring-1920x1080.png`: regenerated on `68f4ed2c`. Byte-identical to the R0 and review captures, as expected with an unchanged constant.
- `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/softer-crop-ring-1280x720.png`: new. 4 marked Crop Trees, no dialog, nothing selected, ring widths 28/33/33/36 px.
- `…/softer-crop-ring-selected-1280x720.png`, `…/crop-ring-summary-1280x720.json` (with a `calibration` block) and `run.log` (appended).
- `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/calibration-r1/`: the calibration runs (`run.log`, `crop-ring-summary-{1920x1080,1280x720}.json` with every level × ring value, and `crop-ring-calibration-crops-{1920x1080,1280x720}.png`).
- Capability URL redaction: `grep -rlE '/s/[0-9a-f]{64}/|127\.0\.0\.1:[0-9]+'` over the evidence folder finds nothing.

### 10.6 Fence and invariants

Changed in R1: `tests/map-ring-polish/run-crop-ring.sh` (mode 100755 plus optional `VIEWPORT`), `tests/map-ring-polish/drive-crop-ring.mjs` (CAL step) and this handoff. `renderer-svg.js`, the 9-method `MapRenderer` contract, the zero-store-coupling imports, `build/` (`directHelperCount` 0) and every forbidden path are unchanged. No force-push, merge or PR. `integration/2d-sim`, `main` and the review branch were not touched.

**WORKER ASSESSMENT (R1): G3 resolved. G2 not resolved and blocked on an owner/coordinator decision**, because the adoption rule has no satisfying candidate ≤ 0.54 at either viewport.
