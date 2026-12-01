# CCF 2D Simulator (/multi) — Crown sprites, Sheet v2 icons and unified rack UI — Implementation handoff

- **Task id:** CCF-2D-CROWNUI-20261130
- **Decision id:** d-ccf-2d-crownui-20261130-1
- **Role:** single implementation builder (build and verify only; no merge). An independent reviewer on a separate fresh
  thread reviews this branch before any merge.
- **Branch:** `feat/multi-2d-crown-ui-overhaul-20261130-v1`
- **Base:** `96609dfaf11044512635c050da33dbb944ffe7da` (`integration/2d-sim`)
- **Code HEAD (verified):** `a72c68f744629793f5222f9096a7ef06427bb7c6`; this handoff is the commit after it (documentation only).
- **Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CrownUI-20261130`
- `origin/main` untouched (`bdeb6a324acaf4129c10fb0846faac8b64974360`). No rebase, no force-push, no merge.

## Commits

| Commit | Summary |
|---|---|
| `e9189d26` | Sheet v2 icon and six-species crown sprites with reproducible extraction (art pipeline, 35 PNGs, embedded routes) |
| `79edb1a4` | Crown sprites on the map, Sheet v2 badges and unified rack UI (all `/multi` page changes) |
| `a72c68f7` | Targeted Edge check (`tests/crown-ui`) and test updates for rack wording and the shared rack frame |
| (this commit) | This handoff |

## Files changed (base..code HEAD)

New:
- `Tools/MultiRackSitkaP1Lab/art/extract_sprites.py`, `art/pngio.py`, `art/crops.json`, `art/PROVENANCE.md`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/art/crowns/*.png` (18) and `src/Ui/multi/art/icons/*.png` (17)
- `Tools/MultiRackSitkaP1Lab/tests/crown-ui/run-crown-ui-edge.sh`, `tests/crown-ui/drive-crown-ui.mjs`

Modified:
- `src/Ui/SitkaP1.Ui.csproj` (35 explicit `EmbeddedResource` entries), `src/Ui/MultiRoutes.cs` (35 explicit `image/png` routes)
- `src/Ui/multi/`: `multi.html`, `multi.css`, `store.js`, `dom.js`, `api.js`, `commands.js`, `main.js`,
  `map/renderer-svg.js`, `map/minimap.js`, `panels/work-plan.js`, `panels/time-history.js`, `dialogs/woodland.js`,
  `dialogs/saves.js`, `modes/interactive.js`
- `tests/ui-smoke-multiarea.sh` (rack wording; map clicks use the shared-frame rack offset)
- `tests/s0c-parity/drive-parity.mjs` (skip `data:` image "requests"; case-insensitive "completed" receipt match)

24 text files, +1,929 / −229 lines, plus the 35 PNGs. Nothing under `Assets/`, `Packages/`, `ProjectSettings/`,
`Tools/MultiRackSitkaLab/`, `src/Ui/wwwroot/`, `fixtures/`, `src/Core/` or `Docs/Project/` changed
(`git diff --name-only base HEAD -- <those paths>` = 0 files). No mode changes. No package or dependency added.

## What changed

### D1 — Sheet v2 icon, badge and overlay parity

- **One identity per verb.** The page already `<use>`s locked symbol ids (`#ccf-action-fell`, `#ccf-shelter-active`, …)
  in the map, the full legend, the compact legend bar and the Work Plan. At start-up the page now fills those symbols
  with the Sheet v2 raster crops, so every place shows the same picture. The hand-drawn vector stays as the fallback
  if a picture does not load. New symbols: `ccf-action-shelter-expired`, `ccf-young-tree`, `ccf-browse`,
  `ccf-undergrowth`, `ccf-spot-patch`, `ccf-selected-tree`, `ccf-crop-tree`, `ccf-deadwood`.
- **Work Plan action icons (7):** Fell, Prune, Clear Undergrowth (dashed 2.5 m cell with green seedlings kept),
  Plant, Active Shelter, Expired Shelter and Spot Clear (dashed soil ring, no plant) are raster crops of the Sheet v2
  circles, cut without captions.
- **Status markers (hand-authored SVG, following the sheet):** `ccf-status-pending` (dashed amber `#edc774` + clock),
  `ccf-status-approved` (solid pale blue `#88c5e8` + check) and `ccf-status-completed` (dark slate + clipboard). The
  Work Plan rows, the receipt and the History Log carry chips with the exact words **PENDING**, **APPROVED** and
  **COMPLETED · HISTORY LOG**. The legend uses the same words.
- **Map badges.** Pending Fell or Prune: dashed amber ring around the crown + the action icon + a clock chip.
  Approved: solid pale-blue ring + action icon + check chip. Felled stump: clipboard (completed) badge. Standing
  snag: deadwood badge. Retained Crop Tree ring: white **C** on a dark disc. The selection reticle is bright gold
  corner brackets. The old text badges `◷P`, `✓A`, `◷✂`, `✓✂`, `X`, `D` and the `☑ Completed · History Log` pill are gone.
- **Ecology overlays.** The bramble and bracken hatches are kept (already distinct geometry). Planted saplings keep
  their per-species symbols (the smoke test pins `#ccf-sapling-oak`); once the Sheet v2 young-tree picture loads, each
  sapling symbol shows it with a species colour dot. The natural-regeneration cohort marker is the Sheet v2 cohort crop.
  Active and expired shelters on the map are the Sheet v2 shelter crops. The **browse marker** is drawn only on
  planted saplings whose engine record has `lastYearBrowsed === true` (existing engine state; no new data). The
  Spot Clear map ring (`#ccf-spot-clear`, r = 0.564 m) has no plant inside. A Clear Undergrowth order marks the whole
  2.5 m cell, and when the engine reports natural seedlings in that cell (`cellsCompact[7] > 0`) their cohort marker
  is drawn inside the cleared cell (`data-spared-seedlings="true"`).
- The full legend now has 22 base entries (was 16) and its heading shows the live count.

### D2 — High-fidelity tree crowns

- 18 crown sprites (sitka-spruce, sessile-oak, beech, scots-pine, downy-birch, common-alder × 3 straight-down
  variants), 256 × 256, from the top row of each board only. Transparent soft circular edge; no dark square,
  seam, border or caption (method in `art/PROVENANCE.md`).
- Geometry unchanged and checked on every crown: `x = u − r`, `y = v − r`, `width = height = 2r`, rotated by the
  existing seeded angle about `(u, v)`. No DBH-to-radius maths in JavaScript.
- Variant per tree: `1 + hash(treeId) mod 3` (same hash family as the rotation): stable across re-render and reload.
- **Loading.** The PNGs are embedded resources served on explicit routes (`multi/art/...`). The page fetches each one
  once, turns it into a `data:` URL and places it in a `<symbol>`. **Deviation:** the page policy is **unchanged**
  (`img-src data:`), instead of adding `'self'`. The gate's S0a live-serving check pins the exact CSP header string,
  and this route needs no policy change at all.
- **Budget:** crowns 2,467,050 B (largest 146,240 B), icons 469,101 B, total **2,936,151 B** (< 4 MB). No base64 JS module.

### D3 — Unified rack UI

- **Rack names.** `rackName(areaId)` = "Rack N", numbered 1..N in the engine's area order (`allAreas()`), and used by
  the map label pills, dock chips, rack strip, focused-rack card, mini-map, tree table caption, inspector, Work Plan,
  receipt, Results, History tables, announcements and dialogs. Engine ids, labels, API fields and C# identifiers are
  unchanged. Server prose (Core labels, woodland titles/badges, refusal messages) goes through one presentation
  mapping, `rackText()` in `store.js`: exact engine area labels → rack names, "Area B" → "Rack 2", "Lane 3" → "Rack 3",
  area/lane → rack. "Basal area" is kept (a forestry measure, not a place).
- **One layout for every rack count.** Every woodland with 2+ racks uses the same world-metre frame: the focused rack
  plus its neighbours (both racks for a 2-rack woodland; 2 or 3 for larger ones depending on width), with the focused
  rack labelled "Rack N · focused" and drawn with the solid border. A 1-rack woodland shows that rack alone. The old
  2-area single-area view (one area at a time) is gone. Ground and overlays are clipped to the real rack polygons, so
  open ground between irregular racks (MA-1) shows as grassland.
- **Mini-map** is always available (1+ racks), labels R1..RN, marks the focused rack, and clicking or pressing Enter
  on a rack focuses it. Rack chips and the rack strip focus a rack the same way. The map, dock, strip, tree table and
  panels stay in sync (`state.areaId` remains the single focus).
- **Single-rack focus toggle** ("○ Single-rack focus: Off" / "◉ … On", `aria-pressed`, key M) works for 2+ racks.
  For 2 racks it changes only the view (both racks are already loaded). For 3+ it re-reads, as before.
- No forestry, economy, Pending → Approve → Execute or engine change.

## Verification (every command actually run)

Environment: WSL Ubuntu, `~/.dotnet/dotnet` 8.0.134, Windows Node, headless Microsoft Edge (`--disable-gpu`) over CDP.
`TMPDIR=/home/jer/.ccf-orch/tmp-crownui` (outside the repo).

| ID | Command | Result |
|---|---|---|
| V1 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj` | **PASS** — 0 warnings, 0 errors |
| V1b | `dotnet build MultiRackSitkaP1Lab.sln`; `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | **PASS** — 0 warnings, 0 errors each |
| V2a | `dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` (this sparse worktree) | 361/367 passed, 6 failed — **environmental**: the sparse worktree has no `Tools/MultiRackSitkaLab/` or `Assets/ForestPrototype/Species/`, which the P0-trust/source-pin tests read (`cannot open path component 'MultiRackSitkaLab'`, `.../Species/SitkaSpruce.asset`) |
| V2b | same suite in a `--shared` clone at base with those paths (`src/Core` + `tests/Core.Tests` verified byte-identical to this branch) | **PASS** — 367/367 |
| V2c | `dotnet run --no-build --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | **PASS** — 104/104 |
| V2d | frozen anchors (`build/2d-gate/frozen-anchors.json` source checks) | **PASS** — anchors 1–6 and 8 match; no diff vs base under `build/2d-gate`, `src/Core`, `tests/Core.Tests`, `tests/Phase1.Save.Tests` |
| G2-sub | `node build/2d-gate/module-graph.mjs` | **PASS** — 17 modules, acyclic, all reachable, 1 module script tag |
| smoke | `NODE=$(command -v node) tests/ui-smoke-multiarea.sh <ev>` | **PASS** — 377 passed, 0 failed (gate floor 363); 65 s. Before the test updates it was 355/18 (map clicks in rack-local metres + old wording) |
| V3 | `tests/crown-ui/run-crown-ui-edge.sh <ev>` (new) | **PASS** — 58 passed, 0 failed, 53 s (main run + server restart + load run) |
| art | `python3 -I -B art/extract_sprites.py ...` twice, outputs compared | **PASS** — byte-identical |
| B1 | `tests/phase1-save-ui/run-edge-e2e.sh` (gate Stage B) | **PASS** — 63/0 |
| B2 | `tests/s0c-parity/run-parity-edge.sh` (gate Stage B, self-check mode) | **PASS** — 36/36 states `outerHTML` byte-identical (after the parity-driver update; before it, the receipt wait and the `data:`-as-network check failed) |
| B3 | `tests/phase1-time-history-ui/run-step2-edge.sh` (gate Stage B) | **FAIL** 55/1 (2 of 2 runs; a third run hit "Edge did not expose a page target") — "timed out waiting for Approved box". **Pre-existing, not caused by this branch:** at 1280×720 with the WorkPlanOpen alert open, `#approve` sits at y 684–742, so its centre is below the 720 px fold and the driver's non-scrolling click lands on `#workspace`. A probe against the **base build** shows the identical rect (y 683.5) and the same failed click, and the base suite itself fails earlier (42/1 at "NB-2 partial refusal Phase2DuplicateOrder", 2 of 2 runs), so it never reaches this step |
| V5 | `git status --short` | clean after the commits; protected-path diff = 0 files; `origin/main` unchanged |

**Not run (by the verification diet):** full `build/2d-gate.sh`, `build/2d-gate/selftest.sh`, `tests/ui-smoke.sh`
(single-area page, untouched), `cli-safety`, `build-output-safety`, `p0-isolation`. Feature Edge suites **NOT TESTED**:
`map-first-lenses-ui`, `custom-woodland-ui`, `phase2a-ui`, `phase2b2a-economy-ui`, `phase2b2b-ui`, `scots-pine-part2-ui`,
`birch-alder-part2-ui`, `jay-windstorms-part2-ui`. Several of them assert the old wording or counts and are
**expected to need updates**. For example, `map-first-lenses-ui` asserts exactly 16 legend items (now 22), and
`phase2a-ui` / `custom-woodland-ui` contain "Lane"/"lane" expectations. The 2-area flows that clicked the map in
area-local metres also need the shared-frame offset, as in `ui-smoke-multiarea`.

### What the new Edge check (V3) asserts

- 18 crown symbols and 17 icon symbols reach `data-art-state="ready"`; every crown decodes with naturalWidth ≥ 256;
  all 35 `multi/art/*` responses are HTTP 200.
- Full legend contains every required identity (fell, prune, clear, plant, shelter, expired shelter, spot clear,
  selected tree, crop tree, PENDING, APPROVED, COMPLETED · HISTORY LOG, deadwood, regeneration cohort, bramble/bracken,
  browse, species crowns) with the exact status words.
- Spot Clear map ring: no green element inside. A real Clear Undergrowth order on a cell with engine-reported
  seedlings draws the whole cell plus the kept seedling marker.
- Pending → Approve → Execute on MA-1: Work Plan row icon `ccf-action-fell` + "PENDING"; map ring + axe badge + clock
  chip; then "APPROVED" + pale-blue ring; then "COMPLETED · HISTORY LOG" + clipboard badge. No placeholder status glyphs.
- Crown geometry checked on every drawn crown (MA-1, 5-rack, 2,700-stem, pine and birch/alder presets); variants
  identical after reload (244 trees); ≥ 3 distinct sprites per woodland; pine, birch and alder sprites drawn on the
  Scots pine and wet-valley presets.
- Racks: 2 (MA-1), 5 (0.64 ha preset), 8 (custom, engine maximum) live; 1 and 10 on synthetic lists (layout rule
  and a synthetic 10-polygon mini-map with labels R1..R10 and jump callback). For each: focused + neighbours shown,
  "Rack N · focused" pill, mini-map with N racks, chips "Rack 1".."Rack N", toggle visible for 2+. Mini-map jumps
  (Rack 2, 5, 3, 8, 4) keep chip, mini-map, map border and tree table in sync; keyboard Enter on a mini-map rack
  works; single-rack toggle on/off.
- Wording audit (visible text + every `aria-label`/`title`/`placeholder` + document title) on 2, 5 and 8 racks:
  zero player-facing "lane"/"area" (basal area excluded).
- Save v3 of the 5-rack woodland → server restart → Load: same experiment id, year, per-rack living counts and rack names.
- Zero 404/5xx, zero external requests, zero console errors, zero CSP violations in both runs.

## Performance (2,700-crown, two-rack custom woodland, both racks drawn, 1920×1080, headless Edge `--disable-gpu`)

- Full frame (`render()` + layout + two animation frames): **median 200.7 ms** (194–217 ms over 7 runs); zoom
  re-render 194–210 ms; renderer JavaScript alone ≈ 28 ms.
- Cold reload: DOMContentLoaded 85 ms, woodland reads done 206 ms, all 2,700 crowns in the DOM 519 ms, all 35 art
  files done 116 ms after navigation start.
- Attribution probe (same page, same frame): raster sprites 210.6 ms, the previous vector crowns 153.2 ms, empty
  crown symbols 133.1 ms. Most of the frame is the existing cost of 2,700 crown groups (hit disc, shadow, `<use>`).
  The raster sprites add about 57 ms per full redraw in software rendering. There is no multi-second stall, but a full
  redraw of a 2,700-crown view is a perceptible ~0.2 s pause in this headless software-raster environment; a
  GPU-backed browser was not measured.

## Evidence (outside the repo)

`/home/jer/.ccf-orch/evidence/ccf-2d-crownui-20261130/`
- `final/` — V3 run log (`run.log`), `crownui-perf.json`, `crownui-expected.json`, and 23 screenshots, including:
  `crownui-main-ma1-two-racks-{1920x1080,1280x720}.png`, `crownui-main-five-racks-{1920x1080,1280x720}.png`,
  `crownui-main-eight-racks-1920x1080.png`, `crownui-main-legend-full-1920x1080.png`, `crownui-main-pending-…`,
  `crownui-main-approved-…`, `crownui-main-six-species-zoom[-greyscale]-…`, `crownui-main-scots-pine-zoom[-greyscale]-…`,
  `crownui-main-birch-alder-zoom[-greyscale]-…`, `crownui-main-gallery-{colour,greyscale}-{1920x1080,1280x720}.png`
  (all 18 sprites side by side), `crownui-load-loaded-five-racks-1920x1080.png`
- `smoke-4/` — passing ui-smoke-multiarea run; `smoke-1..3/` earlier failing runs
- `stageb-1/`, `stageb-3/` — gate Stage B suites; `base-step2/` — base-build step2 run; `probe/`, `probe-base/` — Approve-click geometry at HEAD and base
- `v2/` — Core (worktree and base-clone) and Save logs
- `perf-probe/perf.txt` — raster / vector / empty attribution
- Source boards and previews: `/home/jer/.ccf-orch/sources/crownui-20261130/` (not committed)

## Deviations and why

1. **CSP kept exactly (`img-src data:`)** instead of adding `'self'`. Sprites are still embedded resources with explicit
   routes; the page converts each to a `data:` URL. This avoids touching the gate-pinned header string.
2. **10 racks and 1 rack are not engine-producible** (Forest Maker and the custom builder allow 2–8 lanes; the
   built-ins are 2-area). Verified live with 2, 5 and 8 racks, and 1 and 10 on synthetic lists in the page's own
   layout functions and mini-map. No engine change.
3. **Six species in one live map is not available:** the custom builder's six-species mix produced only Sitka, oak and
   beech adults in the engine's own species map at Year 0 (`ecology.speciesByTreeId` lists only oak + beech; birch
   reports 0 living adults). The page draws what the engine reports. Pine, birch and alder sprites are shown live
   with the Scots pine and wet-valley presets, and all 18 side by side in the gallery screenshots. Whether the
   builder should create those adults is outside this task.
4. **Planted saplings keep per-species symbols** (now showing the Sheet v2 young-tree picture + species colour dot)
   instead of one shared young-tree symbol, so species stays visible and the existing `#ccf-sapling-*` contract holds.
5. **Pending / Approved / Completed are hand-authored SVG + real text**, not crops of the sheet pills (the crops would
   have carried the words as pixels). Map badges use the icon + chip without words (space); the words appear in the
   Work Plan, receipt, History Log and legend.
6. **Test updates** to `ui-smoke-multiarea.sh` and `s0c-parity/drive-parity.mjs` follow intentional changes only
   (wording, shared frame offsets, `data:` images not counted as network).

## Known limitations

- At 1280×720 the mini-map overlaps part of a short map pane (most visible when a tall alert is open). This is
  existing mini-map placement, now also shown for 1- and 2-rack woodlands.
- Greyscale: Sitka spruce (radial star), Scots pine (orange branch skeleton) and downy birch (airy, pale stems) are
  clearly distinct. Oak, beech and alder are distinguishable by leaf texture and density but are the closest trio.
- A full re-render at 2,700 crowns costs ~0.2 s (see Performance).
- The clear-undergrowth screenshot zooms on the map centre, so the cleared cell is not centred in that image; the
  DOM assertion is the evidence for that check.

## Not verified

- Full `2d-gate.sh` and `selftest.sh` (not run, by the verification diet).
- The eight feature Edge suites listed above (expected to need wording/count updates).
- GPU-accelerated browser performance; devices other than headless Edge at DPR 1 (2× DPR was not rendered; the
  sprites are 256 px, so a crown up to 128 CSS px is still ≥ 1 source pixel per device pixel at 2×).
- Phase1 step2 Stage B suite at 55/1 (see B3; pre-existing).

## Push

`GIT_TERMINAL_PROMPT=0 git push -u origin HEAD` uploaded the code commits:
`git ls-remote origin refs/heads/feat/multi-2d-crown-ui-overhaul-20261130-v1` = `a72c68f744629793f5222f9096a7ef06427bb7c6`.
Git then reported "unable to write upstream branch configuration" (local tracking config only; the remote branch is
correct). This handoff commit is pushed the same way with `git push origin HEAD`; the final reply states the
resulting remote SHA. No pull request was opened (not requested); merging is for the independent reviewer and integrator.
