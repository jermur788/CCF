# Lane C — Softer Crop-Tree gold ring on the 2D SVG map: implementation handoff

Status: **IMPLEMENTED, NOT REVIEWED, NOT INTEGRATED.** This is the worker's handoff. It is not an acceptance. An independent review is still needed.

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
tests/map-ring-polish/run-crop-ring.sh /home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202 after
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
