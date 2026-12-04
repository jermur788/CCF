# Implementation handoff — UI & map controls (Stage A) + Sitka floor / extraction rack assets (Stage B)

Lane: `feat/multi-2d-ui-controls-and-floor-assets-v1` (single feature lane). Status: **implemented; independent review
(`INDEPENDENT-REVIEW-gpt62sol-20261204.md`, verdict NEEDS CHANGES) answered by one bounded repair loop; the re-review
(`INDEPENDENT-REVIEW-gpt62sol-r2-20261204.md`, on `review/…-r2` @ `e1c092b3`) found F6 not fixed, answered by one final
narrow F6 repair (§10), locally re-verified; awaiting re-review. Not integrated.** B3-01 (no strip in a fresh Year 0 stand)
remains an **owner decision** (§9). Nothing was merged, rebased, amended or force-pushed; repair commits are appended.

## 1. Identity

| Item | Value |
|---|---|
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Floor-20261204` |
| Base | `d3e8ec8602fc0428ffbe481739a09cec23a20377` (= `origin/integration/2d-sim` at lane start) |
| Commit 1 — Stage A | `8bf495c3` feat(multi-ui): Habitat Tree controls, candidate halos + stepper, batch prune, overhead snap |
| Commit 2 — Stage B | `67d68cbb` feat(view25d): Sitka floor, display-only micro-relief and extraction rack strip |
| Commit 3 — Stage A fixes | `ba52b0a0` fix(multi-ui): CSP-safe growth bars, batch quote on Work Plan open, neutral zero delta |
| Commit 4 — first handoff | `d8546378` docs(handoff): UI & map controls + Sitka floor / rack assets implementation handoff |
| Repair 1 — B3-02, B2-01 | `da18e750` fix(view25d): gate the rack strip on its drawn 4.0 m footprint; pin the relief skin under trunks |
| Repair 2 — A5-01 | `a8b875f0` fix(view25d): keep the hovered tree through the overhead snap |
| Repair 3 — A2-01, A4-01 | `c93286fe` fix(multi-ui): admit the inspector reads in a read-only survey; engine-supplied batch window text |
| Repair 4 — A2-02 | `eda49c1c` fix(multi-ui): restore the Habitat mark when the Fell after it is not queued |
| Repair 5 — tests | `48f7c480` test(multi-ui): assert the real strip footprint, drawn relief, held hover, survey reads and Fell restore |
| Repair 6 — handoff update | `a9b6749f` docs(handoff): repair loop after the independent review |
| F6 repair 1 — fix | `921563d6` fix(multi-ui): bind the Habitat Fell recovery to its woodland; keep it when the refresh fails |
| F6 repair 2 — tests | `2522570f` test(multi-ui): Habitat Fell recovery across a woodland switch, a failed refresh and truthful copy |
| F6 repair 3 — tests | `31db36a7` test(multi-ui): UC-07c asserts the replacement woodland is wholly unchanged |
| F6 repair 4 — this update | the commit that updates this file (its SHA is the branch HEAD reported to the coordinator) |

Repair diffstat `git diff --stat d8546378..48f7c480` (code + tests; repair 6 changes only this file):

```
 .../MultiRackSitkaP1Lab/src/Ui/MultiApi.Habitat.cs |   7 +
 .../src/Ui/MultiWoodlandInspection.cs              |   6 +
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js |  46 +++++-
 .../src/Ui/multi/map/view25d/adapter.js            |  32 +++-
 .../src/Ui/multi/map/view25d/geometry.js           | 117 ++++++++++++--
 .../src/Ui/multi/panels/work-plan.js               |  22 +--
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js    |   2 +
 .../drive-ui-controls.mjs                          | 170 +++++++++++++++++----
 .../view25d-management-graphics/test-mg-units.mjs  | 147 +++++++++++++++---
 .../tests/woodland-inspection-part2-api.sh         |  34 ++++-
 10 files changed, 501 insertions(+), 82 deletions(-)
```

The generated GROUND block in geometry.js is unchanged (pack `--check` PASS/PASS after the repair); all geometry.js
edits are in the hand-written part.

Original lane diffstat (before the review):

`git diff --stat d3e8ec86..ba52b0a0` (code commits; commit 4 adds only this file):

```
 .../MultiRackSitkaP1Lab/src/Ui/MultiApi.Habitat.cs |  205 +++
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs |    5 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs  |   22 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs    |   12 +
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js      |    9 +
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js |   49 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js     |  170 +-
 .../src/Ui/multi/map/contract.js                   |   17 +
 .../src/Ui/multi/map/renderer-svg.js               |   36 +
 .../src/Ui/multi/map/view25d/adapter.js            |   92 +-
 .../src/Ui/multi/map/view25d/assets/README.md      |   21 +
 .../map/view25d/assets/ground-provenance.json      |  195 +++
 .../src/Ui/multi/map/view25d/assets/pack-ground.py |  459 ++++++
 .../src/Ui/multi/map/view25d/geometry.js           | 1618 +++++++++++++++++++-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css   |   35 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html  |   43 +-
 .../src/Ui/multi/panels/inspector.js               |  108 +-
 .../src/Ui/multi/panels/work-plan.js               |   72 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js    |   34 +-
 .../multi/tutorial/lessons/01-reading-releasing.js |   17 +-
 .../drive-ui-controls.mjs                          |  450 ++++++
 .../view25d-management-graphics/run-mg-linux.sh    |    7 +
 .../view25d-management-graphics/test-mg-units.mjs  |  181 ++-
 23 files changed, 3811 insertions(+), 46 deletions(-)
```

(The geometry.js line count is dominated by the generated GROUND block: 3,767,686 bytes in ~920 long lines.)

**Untouched (checked with `git diff --name-only d3e8ec86..48f7c480`, 0 matches after the repair):** `origin/main` (bdeb6a32) was not pushed to or
modified; `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `Tools/MultiRackSitkaP1Lab/src/Core/**`,
`build/**`, `fixtures/**`, `src/Ui/wwwroot/**` have zero changes. No new NuGet/npm/pip package, no Git LFS, no new JS module
(module graph still 31 modules), no new HTTP asset route, no binary file. No evidence, screenshot, `.p0ref`, `bin/` or `obj/`
is committed.

## 2. Check matrix (real observed numbers, after the repair)

All commands from `Tools/MultiRackSitkaP1Lab` of the worktree, toolchain `~/.dotnet/dotnet` 8.0.134, native node 26.13.1,
Playwright Chromium 1255 (SwiftShader WebGL2). The final pass ran on the committed tree of `48f7c480` (worktree clean before
and after). Evidence is outside the repo under `/home/jer/.ccf-orch/evidence/ui-floor-repair-20261204/` (`final/` = the gate
pass below with `summary.txt`; `bite-units.log` = the revert variants of §2.2; pre-repair evidence stays in
`/home/jer/.ccf-orch/evidence/ui-floor-20261204/`).

| # | Command | Result after repair | Before repair (d8546378) |
|---|---|---|---|
| 1 | `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | **Build succeeded, 0 warnings, 0 errors** | 0 / 0 |
| 2 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 warnings, 0 errors** | 0 / 0 |
| 3 | `~/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **395/395 passed** | 395/395 |
| 4 | Corridors build, then `~/.dotnet/dotnet tests/Core/Corridors/bin/Release/net8.0/SitkaP1.Corridors.Tests.dll` | **0/0 build; 75/75 passed**, fingerprint `0fa9079a1b5ec936` | 75/75, same fingerprint |
| 5 | `node build/2d-gate/module-graph.mjs` | **PASS, 31 modules, acyclic** | PASS 31 |
| 6a | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` then `DOTNET=… NODE=… CHROME=…/chromium-1255/… bash tests/view25d-management-graphics/run-mg-linux.sh <evidence>/final/mg` | **OVERALL PASS 197 passed, 0 failed**: U01 MG units 118; MG driver 47/0 (1920) and 46/0 (1280); selection 26/0 and 25/0; **UI-controls 24/0 at both viewports**; MG12-05 / SP-19 / UC-13: 0 console errors, 0 failed / 404 / external requests, 0 CSP violations at both viewports; servers stop cleanly | 191/0 (UI-controls 21/0) |
| 6b | `node tests/view25d-management-graphics/test-mg-units.mjs` (`MG_UNITS_VERBOSE=1` prints every PASS) | **MG-UNITS PASS: 118 assertions** (+GR-U05b, GR-U05c, GR-U05d, GR-U11b, UC-U11b; GR-U05/07/11/12 rewritten) | 113 |
| 6c | `python3 -I src/Ui/multi/map/view25d/assets/pack-ground.py --exports "/mnt/c/Users/hp/CCF-Asset-Workshop/Sitka-Ground-Litter-20261203/exports" --check` | **PASS / PASS** (generated block unchanged) | PASS / PASS |
| 6d | `node tests/view25d-assets/test-asset-geometry.mjs`; `node tests/view25d-assets/test-asset-log-orientation.mjs` | **38 / 7 assertions PASS** | same |
| 6e | `DOTNET=… NODE=… CHROME=… PERF_GPU_MODES= bash tests/view25d-assets/run-view25d-assets-linux.sh <evidence>/final/assets` | **TESTED AND FAILING, also at the base: OVERALL FAIL (7 passed, 5 failed)** — U01 `test-species-geometry.mjs` exit 1, and the asset and legacy drivers at both viewports time out "waiting for fresh 2D load" (blank-start screen); see §7 | review: base 7/5, feature 7/4 (one failure printed without the FAIL prefix) |
| 6f | `DOTNET=… bash tests/woodland-inspection-part2-api.sh <evidence>/final/inspection` | **139 passed, 0 failed** (new R-habitat-mark, R-habitat-unmark, R-batch-queue refusals; R10–R13 admitted reads; batch quote during the survey answered HTTP 200) | not run before; review reproduced the 409s |
| 7 | `git status --porcelain` | clean before and after the gate pass; only intended files in the diff | — |

### 2.1 Browser coverage (drive-ui-controls.mjs, step 3b of run-mg-linux.sh, `SKIP_UI_CONTROLS=1` to skip)

Rows marked *corrected* replace wording in the first handoff that overstated what the assertion proved (review R9).

| Gate | What it proves (real page, CDP clicks / keys / pointer) |
|---|---|
| UC-01 | every new control exists |
| UC-02 | candidates (ordinal by tree ID), tree history, batch quote answer read-only; wrong-area / stale-fence reads are 409; plan revision unchanged |
| UC-03 | inspector shows the engine stem form class, crown position and defect note of the selected tree |
| UC-04 | Designate as Habitat Tree lands in the engine; chip "H · Habitat Tree"; 2D ring; **N-1**: prune status ineligible with `HabitatTreePruneExcluded`; no console error |
| UC-05 | the Habitat mark survives a lens switch and the T camera snap |
| UC-06 | Crop ↔ Habitat mutually exclusive (engine) |
| UC-07 | Fell this tree on a Habitat Tree opens the warning; Cancel changes nothing; confirm removes the mark and adds exactly one pending Fell |
| **UC-07b** (new; T1 after the F6 repair) | a second client queues another tree with the same fence between the page's unmark and its Fell, so the Fell is refused `PlayerPlanStateStale`; the page re-marks the tree (habitat true, status Living, chip back), `sessionChanged=false`, and the alert says "Fell order not queued … designation was restored in this woodland" |
| **UC-07b-T4** (F6) | with that second client's order pending (pending 0 → 1), the alert never says "Nothing else changed" and says orders from elsewhere may still be pending or approved |
| **UC-07d** (F6, T3) | the page's real unmark commits; every rack read (`GET api/multi/stand`) after it fails until the page sends its Fell. The page still sends the Fell (`habitat/unmark → pending/add → habitat/mark`); it is refused `PlayerPlanStateStale` (stale fence) and the guarded restore re-marks the tree. A direct engine read shows the tree a Habitat Tree again with no pending Fell — never unmarked with no Fell; the alert says the racks could not be re-read, the Fell was not added and the designation was restored; no generic "Rack refresh failed" |
| **UC-07c** (F6, T2) | between the page's real unmark and its Fell, a second client starts a new woodland from the same recipe and seed (new session, same tree IDs). The Fell is refused `PlayerSessionMismatch`; **no `habitat/mark` is sent**; the same-ID tree exists in the new woodland and is unmarked (0 Habitat Trees there); the new woodland's plan revision, source, pending / approved orders and every rack's Habitat / Crop designations are identical to the second client's own creation reply; the alert says the woodland changed and nothing was marked in the woodland now shown |
| UC-08a/b/c | distinct amber and forest-green halos in 2D and 2.5D for exactly the engine candidates of the racks shown; halos non-pickable |
| UC-09 | `< Prev` / `Next >` follow the engine order, select, centre the camera and open the card |
| UC-10a/b | Work Plan shows the engine quote; one click queues exactly the quoted stems, no Habitat Tree among them |
| UC-11 / 11b | T: elevation 50 → 89.99 deg → polar 40 deg, same selection, rings and target, 0 view re-reads, no reload; T ignored while typing or with the Work Plan open |
| **UC-11c** (new) | the driver first finds a pixel whose tree differs between the angled and the overhead view, hovers that tree with a real pointer move, then snaps there and back without moving the pointer: the same tree ID is named before, mid-snap, overhead and back at 40° (1920: MA-A-0036 while the pixel shows MA-A-0039 overhead; 1280: MA-A-0046 while the pixel shows no tree); a real pointer move ends the hold |
| UC-12 | after an executed thinning the header pill shows the engine delta and the growth record lists SimulationStart / PreThinning / Current |
| UC-20 | 6/6 embedded ground textures decoded; Sitka relief skin on the racks shown; 5 scatter batches |
| UC-21 *corrected* | relief display-only, measured on the **drawn mesh**: the interpolated skin triangle surface at every stem centre is within 1 µm of the engine height (observed 0.0 m at 173 of 173 stem records; 917 vertices pinned under trunks); ≤ 8 cm elsewhere (max 0.0754 m); ground picks return the engine elevation; 40 asset tree bases at their engine elevation. *The first handoff said "exactly 0 at every stem base", but its assertion only sampled the continuous fade function (B2-01).* |
| UC-22 *corrected* | fresh woodland (900/ha, age 22): corridor derived on x = 20 m (modules 20 / 20 / 7.5 m) but not drawn — nearest trunk surface 1.014 m < 2.0 m (the drawn strip half-width); reason "no module of the 4.0 m rack strip is free of standing trunks (sides and ends)" |
| **UC-23a** (new) | the review's sequence: the 14 living trunks of the 3.5 m band are felled → now only module 1 (z 20–40) is drawn; modules 0 and 2 stay withheld by exactly the review's trunks (MA-A-0004, MA-A-0027; MA-A-0074, MA-A-0079, MA-B-0074, MA-B-0082); actual module mesh rectangle vs standing trunk circle overlaps = 0 over 159 standing stems |
| UC-23 *corrected* | the remaining 6 living trunks touching the 4.0 m footprint are felled → 3 modules drawn, mesh x 18.000..22.000 each, 798 triangles; **actual mesh rectangle vs standing trunk circle overlaps = 0 (sides and ends, touching counts)** and 0 stems inside a drawn module by the inclusive edge rule. *The first handoff's "0 standing stems inside a drawn module" was measured against the 3.5 m band only; the review found 6 trunks under the 4.0 m modules (B3-02).* |
| UC-13 | whole run: 0 failed / 404 / external requests, 0 console errors, 0 CSP violations |

Rendered captures (outside the repo): `final/mg/selection/uc-rack-strip-*.png`, `uc-rack-strip-overhead-*.png`,
`uc-overhead-*.png` (the strip captures now show the 3-module state after the full 4.0 m clearance).

### 2.2 Do the new assertions bite?

Unit assertions — **demonstrated** by copying the repaired lab UI + tests to a scratch tree outside the repo, reverting one
fix per variant and running the new `test-mg-units.mjs` (`scratch/bite_units.sh`, log `bite-units.log`; nothing committed):

| Variant (one fix reverted) | New assertions that fail |
|---|---|
| gate on the old 3.5 m half-band (`corridorClearanceM[0] / 2`) | GR-U05 (gate value), GR-U05b (both review trunks drawn over), GR-U05d (36 mesh-rectangle overlaps in the sweep) |
| no stem pins in the relief skin | GR-U11b (raycast 2.7 mm at off-grid stem centres, flat and sloped), GR-U12 (production skin 2.7 mm) |
| restore the "12–22 cm" / "6 m" literals | UC-U11b |
| (control) old axis-separate gate at the full 2.0 m half-width | none — expected: that form is more conservative at the corners than the circle rule, never less, so it draws over no trunk |

Running the new unit file against the untouched `d8546378` source also fails (UC-U11b, GR-U05, GR-U05b, then a crash on
the missing `circleTouchesRectXZ`), log `bite-units-old-source.log`.

Browser and API assertions — **by reasoning from the old code** (no browser run against a rebuilt `d8546378` server):
UC-11c builds its pixel so the tree under it differs overhead, and the old adapter hid the pill on every camera change and
re-picked at the still pointer after the snap (the review observed MA-A-0033 → MA-A-0043), so `hover.treeId`/`held` fail.
UC-07b: the old confirm called `onAddReference()` after the unmark and never re-marked; the refused Fell leaves
`habitat = false` and no `habitatFellOutcome`, so it fails. UC-21 now requires the drawn-mesh measure and pinned vertices
(the old diagnostic sampled the continuous function; the no-pin unit variant shows the 2.7 mm). UC-23a/UC-23: with the old
gate the review's 14-stem state drew 3 modules with 6 trunk overlaps (review R7; GR-U05d variant above). R10–R12 of the
survey test: the review observed `409 WoodlandInspectionReadOnly` for all three reads at `d8546378`.

## 3. Stage A — what changed

1. **N-1 fixed** (`MultiApi.Habitat.cs`, applied in `MultiApi.View.cs` and `MultiApi.Stand.cs`). Core's Stage 4 read-out and
   `ecology.pruneStatusByTreeId` report only the species pruning guards; the engine's Prune command refuses a Habitat Tree.
   Both projections are corrected once, before any budget tier is chosen (view, command replies, lane stand reads): for a
   living Habitat Tree `pruneEligible/eligible = false`, refusal code `HabitatTreePruneExcluded` with the engine's own
   wording, `nextPruneEligibleYear = null`. *Deviation from the packet wording:* the packet named the two `ProjectStage4…`
   lines; the tier-0 path serialises Core's read-out untouched and the inspector prefers `ecology`, so fixing only those two
   lines would have left the defect. The fix sits at the single upstream choke point instead.
2. **Routes** (all registered in `MultiRoutes.cs`): `habitat/mark`, `habitat/unmark` (fenced commands via `RefusableMulti`,
   standard `MultiTreeMembers`); `prune/batch/queue` (fenced, one atomic engine command); read-only POSTs with the caller's
   fence: `prune/batch/quote` (engine quote + server-formatted money/time strings + exclusions counted by engine reason
   code), `candidates` (one `ReadMarteloscope()` call → Crop and Habitat lists from one root), `tree/history`. Read routes run
   under `multiHost.SyncLock`, which every command also takes, so fence check and read see one committed root.
3. **View DTO:** trailing `thinningCount` (count of recorded pre-thinning baselines; omitted while 0, so pre-thinning payloads
   are byte-identical) so the header can name the thinning.
4. **Inspector:** stem form class, crown position, defect note (enum → words only); Designate / Remove Habitat Designation
   (`aria-pressed`) with an honest note (mutual exclusivity, planned-tree refusal); diameter-growth checkpoints (start / at
   thinning / now; bars are display scaling only); Fell this tree on a Habitat Tree opens `#habitat-fell-dialog` — confirm =
   unmark, then add the one Fell (the engine refuses to fell a Habitat Tree). Competitor rows list a Habitat Tree as
   "Retained Habitat Tree — open it to fell".
5. **Map:** Show Crop / Habitat Candidates toggles (real buttons, `aria-pressed`) draw amber / forest-green halos in the 2D
   SVG renderer and the 2.5D view; retained Habitat Trees get a green ring; `< Prev | Next >` steps through the engine lists
   (Crop then Habitat, ordinal by tree ID), loading an unloaded rack first, then selects, centres (new renderer-neutral
   camera command `focus`) and opens the card. Halos are `pointer-events: none` / no-op raycast.
6. **Work Plan:** "Prune All Eligible Crop Trees" section with the engine count, contractor cost (+ per-tree and rate) and
   landowner hours, exclusions by reason; button disabled with the engine's `blockedCode`; one click → `prune/batch/queue`.
   JS does no money / time arithmetic (unit guard UC-U11).
7. **2.5D overhead snap:** `Overhead (T)` button + `T` key → camera command `overhead`. The adapter animates only the polar
   angle (420 ms) to 1e-4 rad (OrbitControls gimbal-locks at exactly 0; azimuth kept so the camera-up projection does not
   flip), widening `minPolarAngle` during overhead and restoring it at 40°. Target, zoom, scene, selection and marks are
   untouched. *Repaired (A5-01):* the tree hovered when T is pressed is held — its pill follows the crown during the snap
   and stays on it afterwards; hit-based hover resumes only on real pointer movement (or leave, press, rebuild, mode change
   or another camera move). `T` sits after the typing / open-dialog guards and is refused while the Work Plan overlay is
   open.
8. **Header pill:** `Avg DBH 24.3 cm (+1.8 cm since Thinning 1) · BA …` from `woodlandSummary.deltaDbhSinceLastThin`.
   *Deviation:* the owner example has a colon ("Avg DBH: 24.3 cm"); the existing wording without colon is kept because
   `tests/tutorial-part1-ui` asserts it.
9. **Tutorial copy (lesson 1)** now names the controls that exist (stem-form class, Show Habitat Candidates + Designate as
   Habitat Tree, Prune All Eligible Crop Trees, the header delta, the inspector growth record). "Advance 5 Years (Review
   Cycle)" still does not exist and is still described as a pending follow-up.

## 4. Stage B — approach, footprint, provenance

**Approach (DEFAULT of the packet):** a new offline std-lib packer `src/Ui/multi/map/view25d/assets/pack-ground.py`
(imports `pack-assets.py` helpers by path; structure taken from the unmerged prototype `pack-floor.py` @ ccc1ebce, not
cherry-picked) writes one generated `GROUND` block at the end of `geometry.js`, decoded once per page with `atob` / `Image`
(no fetch, no object URL, no new route). The V2 tree block stays byte-identical (unit guard narrowed to that block, as the
prototype did). `--check` proves reproducibility.

**Footprint:** generated block **3,767,686 bytes (3.59 MiB)**: 6 PNG textures 2,509,549 bytes (needle litter 512² 571,879;
needle moss 512² 583,591; scatter atlas 256² 106,256; rack albedo 512² RGB 557,804; rack normal 512² 520,404; rack roughness
512² 169,615) + 305,040-byte binary blob (5 props, rack strip 218 v / 336 t, floor relief 256×256 uint16, rack relief 128×640
uint16), base64-encoded. Plus `pack-ground.py` 25,001 bytes and `ground-provenance.json` 9,138 bytes. geometry.js grows from
3,556,485 to 7,362,311 bytes. Total added ≈ 3.84 MB (cap 25 MB). The ~150 MB export set is not copied.

**Provenance** (all pinned by SHA-256 = the pack's `PACKAGE-SHA256.txt`; source path
`C:\Users\hp\CCF-Asset-Workshop\Sitka-Ground-Litter-20261203\exports`):

| File | Bytes | SHA-256 |
|---|---|---|
| `asset-manifest.json` | 29822 | `d3f10b75aca695de520948b79f743c7df836d2c6b9cd148218e5f3b29b087c2f` |
| `glb/sitka_extraction_rack_strip.glb` | 6153200 | `ca61a8a3076c484a7c785815830ef6232efa60142b19b48db231108584bc09a8` |
| `glb/sitka_floor_scatter_pack.glb` | 2872576 | `1823f4410b25ad53ea0df6beafb3e4eaec651a45d9fb19698458753df299b65d` |
| `textures/sitka_floor_microrelief_height_16bit.png` | 510010 | `7ba57dd819b3a3e9ec387060fcca91054449b78db77783325700c0a25f06482d` |
| `textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_albedo.png` | 1196094 | `3412fc87faa9a1299081248d6f3c7f42617c3e6b1dc23491eb26b7dc4b6af028` |
| `textures/sitka_needle_litter/sitka_needle_litter_1024_albedo.png` | 2350824 | `030b8fac4df0085fdb7cd4f16f5d93ded1e6e98fe3204bd938e8dc6518d6012a` |
| `textures/sitka_needle_moss/sitka_needle_moss_1024_albedo.png` | 2450904 | `f4458af3db9f599ad4853b39d3e828b8a98b7f9acfcaf7009c0af8e77654a223` |
| `textures/sitka_rack_microrelief_height.png` | 628884 | `6008098dca5fc63210907b606f6c24697bc2c7ccbe92b1ab76eda4142d0b12c1` |
| `textures/sitka_rack_overlay_1024_albedo.png` | 3063707 | `4d7aa1d86a3ff021ea7dc85c305b8838c36ce4aa44f221b55889747e9643d61e` |
| `textures/sitka_rack_overlay_1024_normal.png` | 2173700 | `e58c090833525487eae04227be4766a91fd03a06ddc8d694d3ab97a4b01984a1` |
| `textures/sitka_rack_overlay_1024_roughness.png` | 587813 | `911cb157fcedd36a5f8778decf4075ba0230510c4cb18c4460a85879b076f259` |

Cross-checks in the packer: GLB triangle / vertex counts and dimensions against the manifest; GLB-embedded atlas, rack albedo
and rack normal byte-identical to the standalone PNGs; GLB roughness (glTF metallic-roughness image) G channel equal to the
grey roughness PNG; heightmap sizes against the manifest. Licence note (from the workshop's
`PROVENANCE-AND-LICENCES.md`, recorded in `ground-provenance.json`): original procedural work generated in Blender 4.5.17 LTS
+ numpy, no third-party textures, models, HDRIs or scans; the owner reference photo used for colour calibration is not
included. Not embedded (with reasons in the provenance): cones / twigs, ground-tile normal/roughness/height, 2048 masters
and WebP copies, the DirectX normal map.

**Scene use (geometry.js, presentation only):** racks with ≥ 75 % Sitka standing stems get the needle floor, blended
towards the needle-moss tile by a slow display noise (a small `onBeforeCompile` mix after the map); a display-only relief
skin; deterministic scatter (seeded by rack ID, inside the rack, clear of stems and off the strip). Other racks keep the V2
floor unchanged.

### Micro-relief is display-only (argument)

* The relief skin is a separate mesh with a no-op `raycast`; the original flat ground mesh at the engine elevations stays
  in `pickableGroundMeshes` (hidden, still raycast — Three.js raycasting ignores `visible`). Ground picks therefore return the
  engine elevation (UC-21: picks exactly 0 m on a flat stand while the skin is displaced; GR-U12 in Node).
* Displacement = 0.5 × the pack micro-relief (authored 29 cm peak-to-peak → about −7 / +8 cm), multiplied by a stem fade
  that is 0 within (stem radius + 0.1 m) of every stem and full beyond (radius + 0.8 m). *Repaired (B2-01):* the fade is a
  continuous function but the skin is drawn as triangles that interpolate between vertices, which left about 7 mm at stem
  centres. Every vertex of every skin quad that reaches within (stem radius + 1 cm) of a stem centre is now set exactly to
  the engine height, so the triangles under each trunk carry no relief. The diagnostic `stemBaseMaxOffsetM` now measures
  the drawn triangle surface at each stem centre (`reliefSkinSurfaceAt`, the same two-triangle interpolation the GPU uses,
  checked against a Three.js raycast within 1e-13 m). Observed: 0.0 m at 173/173 stem records in UC-21; ≤ 1 µm by raycast
  through the actual mesh on flat and sloped engine ground in GR-U11b / GR-U12. Scatter heights and the strip's long-edge
  heights read the same drawn surface. No tree moves (asset tree bases checked).
* Tree positions, heights, picking, hit-testing, the hover pill, management marks and every coordinate still read the
  engine values; nothing flows back to Core.

### Corridor placement (argument and test) — and the deviation

* Derived only from the view: Rack 1 and Rack 2 are the first two `knownAreaIds`; both polygons must be axis-aligned
  rectangles sharing a north–south edge, which becomes the centreline (x = 20 m in the Forest Maker stands); the strip runs
  over their common Z extent in modules of up to one 20 m strip (end module rounded down to the 2.5 m rows where the strip's
  0.5 m edge and 1.25 m interior vertices coincide). Only the owner constants are used: 4.0 m strip, 3.5–4.0 m corridor
  clearance (kept as information), ruts at −1 / +1 m (2.0 m gauge) along Z.
* *Repaired (B3-02):* a module is drawn only when no standing trunk (living, planned, or a standing snag; felled stumps are
  cut low and driven over) touches the module's **actual drawn footprint**: trunk circle (radius = DBH / 2) against the
  rectangle x = centre ± 2.0 m (the full 4.0 m strip) over the module's own Z extent, sides, ends and corners, touching
  counts (`circleTouchesRectXZ`). The gate half-width is `max(strip width, clearance) / 2` = 2.0 m, never narrower than the
  drawn strip. (The first version gated on the 1.75 m clearance half-band, so 6 trunks stood under drawn modules in the
  review's case.) Tests: GR-U05..U08 (blocked module, the review's two trunks, the rectangle rule at sides / ends /
  corners, a 240-corridor sweep against each module's mesh rectangle, stumps, inclusive edge at 2.0 m, refusal reasons),
  GR-U09/U10 (module geometry, ruts below rims, end module), UC-22 / UC-23a / UC-23 (browser, real engine woodland,
  against the mesh rectangle recorded in `d.ground.rackStrip.meshRects`).
* The skin leaves out exactly the drawn modules (seam: the strip's long-edge vertices take the skin's own height); the strip
  is drawn only when both racks carry the relief skin. Strip interior heights come from the 16-bit rack micro-relief
  (ruts pressed into the floor relief), scaled like the skin. The strip material is OPAQUE (`MeshStandardMaterial` with
  albedo / normal / roughness), as the pack specifies; the floor tile is aligned so its litter lines up at the strip edge.
* **Deviation (needs the owner):** a fresh Forest Maker woodland has no 3.5–4.0 m tree-free corridor between Rack 1 and
  Rack 2 — the generator keeps stems only ≥ 0.5 m from each lane edge. Measured tree-free band on the shared edge: 2.25 m
  (650 stems/ha, age 30), 2.03 m (900/22), 1.92 m (1100/20), 1.14 m (2500/12). Drawing the strip there would put trunks in the
  machine track, so in a fresh woodland the strip is **not drawn** (diagnostic reason "no module of the 4.0 m rack strip is
  free of standing trunks (sides and ends)"); it appears module by module once the footprint is actually cleared — after
  the repair, the review's 14-trunk 3.5 m band clearance draws only module 1, and felling the remaining 6 living trunks that
  touch the 4.0 m footprint draws all 3 (UC-23a / UC-23). With the corrected gate this absence is the universal result in
  every sampled fresh stand. Making the strip visible from Year 0 needs a generator change in `src/Core` (read-only for this
  lane) or an owner decision — see B3-01 in §9.

## 5. Changed vs. deliberately deviated

| Packet item | Result |
|---|---|
| 3.1 N-1 + habitat + batch endpoints | done; fix placed upstream of both projections (and ecology) — see §3.1 |
| 3.2 inspector form/defect/vigor, habitat action, Fell warning, growth display | done; growth rows labelled "At thinning" (the engine records the stand as the thinning begins; a retained tree keeps that size through it), not "post-thinning" |
| 3.3 candidate toggles + halos + stepper | done (2D and 2.5D) |
| 3.4 batch prune in Work Plan | done |
| 3.5 overhead snap + T + header deltas | done; header keeps "Avg DBH " without colon (existing test) |
| 4.1 ingest floor pack | done via generated block (≈3.84 MB) |
| 4.2 scatter + textures + 16-bit relief | done (display-only relief on Sitka-dominated rectangular racks only; non-rectangular racks keep the flat textured floor) |
| 4.3 rack strip on Rack 1/2 corridor | placement done and tested on the real 4.0 m footprint; **not visible in a fresh woodland** — owner decision B3-01 (§9) |
| Tutorial copy correction | done (lesson 1) |
| Unit tests in existing suites | +32 MG unit assertions (113 → 118 in the repair); new driver wired into `run-mg-linux.sh`; survey API test extended |

## 6. Residual risks

* geometry.js is now 7.36 MB; first 2.5D mount parses and decodes ~3.8 MB more (decode is lazy, only when 2.5D is opened;
  MG-13 perf comparison was not re-run — see NOT TESTED).
* The moss blend patches Three.js r180 shader chunks (`#include <map_fragment>` / `<begin_vertex>`); a vendor upgrade must
  re-check it (falls back to plain litter if the chunk names change, since the replace then does nothing).
* Ground relief adds ~4,000 vertices per 20 × 48 m rack; scatter adds ~20k triangles for three Sitka racks.
* Habitat marks are session-only in the engine (not saved) — unchanged engine behaviour; the UI does not claim otherwise.
* The inspector gained one line, one button and the growth box; above-the-fold layout suites (screen-polish, fullscreen,
  tutorial UI drivers) were not re-run.

## 7. Tested and failing at the base (pre-existing), and NOT TESTED

**Tested and failing, also at the base `d3e8ec86` (not caused by this lane):**

* `tests/view25d-assets/run-view25d-assets-linux.sh` (matrix row 6e): OVERALL FAIL 7 passed / 5 failed on `48f7c480`. The
  asset and legacy slice drivers wait for crowns on a fresh load, which the blank-start screen (since 56e05607) never draws
  ("timed out waiting for fresh 2D load", both viewports). The review reproduced the same failure on the base (7/5).
* Its U01 `tests/view25d-slice/test-species-geometry.mjs` exits 1 ("deadwood + crop markers built … cropHalos=1"), at the
  base and here. Not investigated (outside scope). Floor-asset coverage is in UC-20..UC-23a and GR-U01..U16 instead.

**NOT TESTED:**

* MG-13 performance comparison (`BASELINE_DLL=…`), real X11 input (`REAL_INPUT=…`), and the other UI suites (tutorial,
  screen-polish, fullscreen, ui-redesign, phase drivers, `ui-smoke*.sh`).
* A browser run against a rebuilt `d8546378` server for the new browser assertions (their bite is argued in §2.2).
* No hardware-GPU browser, Edge or Firefox run; SwiftShader only. Unity, Blender and the Unity project were not involved.
* Visual sign-off of the floor / strip look is the owner's; captures are provided, judgement is not claimed.

## 8. Statement

`origin/main` (bdeb6a32), `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/` and `src/Core` are untouched by this
lane; all engine maths (eligibility, quote, growth history, deltas, candidates) is read from the .NET engine and the page
only renders it and sends fenced commands.

## 9. Review findings disposition (INDEPENDENT-REVIEW-gpt62sol-20261204.md)

| Finding | Severity | Disposition | Commit | Evidence |
|---|---|---|---|---|
| B3-01 Year 0 strip absent | blocking | **Owner decision — not fixed, by instruction.** `src/Core` unchanged; no strip is drawn through standing trunks and no corridor is faked. Options for the owner: (a) accept that the strip appears only once thinning clears the footprint; (b) authorise a separate Core generator lane that reserves a clear 4.0 m strip at Year 0; (c) accept trunks in the track (not recommended — it would contradict B3-02). | — | UC-22 (fresh stand: not drawn, reason given), UC-23a / UC-23 |
| B3-02 4.0 m strip gated by the 3.5 m band | blocking | **Fixed** — gate on the actual footprint (2.0 m half-width, module Z extent, circle vs rectangle, touching inclusive) | `da18e750` (tests `48f7c480`) | GR-U05/05b/05c/05d/07, UC-23a (review sequence → only module 1 drawn, 0 overlaps), UC-23 (0 overlaps) |
| A5-01 hover identity changes during the snap | major | **Fixed** — hovered tree held and reprojected through the snap; pointer hit-testing resumes on real movement | `a8b875f0` (tests `48f7c480`) | UC-11c at both viewports |
| B2-01 rendered relief not zero at stem centres | major | **Fixed** — skin quads under trunks pinned to the engine height; diagnostic and tests measure the drawn mesh | `da18e750` (tests `48f7c480`) | GR-U11b, GR-U12 (raycast ≤ 1 µm), UC-21 (173/173 stem records 0.0 m) |
| A2-01 read-only survey rejects the new reads | major | **Fixed** — candidates, tree/history, prune/batch/quote admitted; habitat mark / unmark and batch queue still refused (re-checked) | `c93286fe` (tests `48f7c480`) | survey test R10–R13, R-habitat-mark, R-habitat-unmark, R-batch-queue (139/0) |
| A2-02 unmark + add can lose the designation | minor | **Fixed** — Fell added for the confirmed tree; a Fell that is not queued re-marks the tree and says whether that worked; an unconfirmed outcome is not guessed. *Re-review r2 (F6): NOT FIXED — cross-session wrong-tree mark, untrue "Nothing else changed", and no recovery after a failed refresh. Repaired in §10.* | `eda49c1c` (tests `48f7c480`); F6: `921563d6`, `2522570f`, `31db36a7` | UC-07b (forced stale fence) at both viewports; F6: §10 |
| A4-01 hardcoded display thresholds | minor | **Fixed** — quote display DTO carries `dbhWindowDisplay` / `minHeightDisplay` from Core `BatchPruneRules`; no rule number left in the copy | `c93286fe` (tests `48f7c480`) | UC-U11b |
| R6-01 new routes vs "no new route" | note | **No change needed — packet wording artifact.** The owner's specification explicitly requires the Habitat mark / unmark, candidates, tree history and batch quote / queue endpoints; R6's "no new route" means no new asset (JS module / HTTP asset) route, and none was added (module graph still 31). Routes kept. | — | module-graph PASS 31 |
| R9 handoff coverage overstated | docs | **Fixed** — UC-21 / UC-22 / UC-23 rows and the §4 arguments corrected to what the new assertions prove; row 6e kept as tested and failing at the base and removed from NOT TESTED | this update | §2.1, §4, §7 |

**Explicit statements for the repair loop:** B3-01 remains an owner decision. Nothing in `Tools/MultiRackSitkaP1Lab/src/Core`,
`build/`, `fixtures/`, `src/Ui/wwwroot/`, `Docs/Project/`, `Assets/`, `Packages/` or `ProjectSettings/` changed
(`git diff --name-only d3e8ec86..48f7c480` → 0 matches). No new package, no LFS, no new JS module or asset route, no
generated-block change.

## 10. Re-review r2 — F6 final narrow repair (INDEPENDENT-REVIEW-gpt62sol-r2-20261204.md)

Scope: only the Habitat unmark → Fell recovery path. `git diff --stat a9b6749f..31db36a7`: `src/Ui/multi/commands.js`,
`src/Ui/multi/api.js`, `src/Ui/multi/store.js` (one comment), `tests/view25d-management-graphics/drive-ui-controls.mjs`.
No engine change, no Core transaction, the two-command model (unmark, then Fell) is unchanged. F1–F5, F7 and F8 code is
untouched (their gates are re-run below and still pass).

### 10.1 Disposition

| r2 item | Severity | Disposition | Exact new behaviour |
|---|---|---|---|
| (a) recovery marks a tree in another woodland (`commands.js:293`) | major, blocking | **Fixed** (`921563d6`) | At confirmation the page captures the woodland identity from the fence: `sessionId` plus `source.domain`, `experimentId`, `manifestContentHash`, `areaIds`. Before any `habitat/mark` restore it compares the current fence's identity. If it differs, **or** the Fell was refused `PlayerSessionMismatch`, no mark is sent; `habitatFellOutcome = { fellQueued:false, restored:false, sessionChanged:true, markCode:'NotSent' }` and the alert says: the woodland changed before the Fell was added (code), the Fell was not added, the designation removed in the previous woodland was not restored, and nothing was marked in the woodland now shown. A same-session stale refusal is still restored, only while the identity matches. (The engine refuses any fence from an old session, `PlayerSessionMismatch`, so a restore sent with an unrefreshed old-session fence cannot land elsewhere either.) |
| (b) "Nothing else changed" is false (`commands.js:307`) | minor | **Fixed** (`921563d6`) | The phrase is gone. The alert says only what the page knows: the Fell was not added (code), and the designation was restored **in this woodland** ("This page made no other change") or could not be restored (code; the tree "is now unmarked with no Fell order from this page"). After `PlayerPlanStateStale`, `PlayerSourceStale`, `PlayerSessionMismatch`, `WorkPlanAlreadyApproved` or a failed refresh it adds: the Work Plan may have been changed elsewhere before the Fell arrived, so orders from another window or player — including a Fell of this tree (or "a Fell of X is pending in it now" when the current view shows one) — may still be pending or approved: check the Work Plan. |
| (c) failed refresh after a successful unmark exits before recovery (`api.js:807`) | open | **Fixed** (`921563d6`) | `run()` takes an optional 6th argument `{ onRefreshFailed(payload, kind) }`. When given and the command committed but the frame read failed (lane read not `ok`, or a malformed direct frame), `run()` shows no generic alert and calls it. Without it — every other caller — behaviour is unchanged ("Rack refresh failed after …" with Re-read). The Habitat Fell path uses it: the Fell is still attempted for the confirmed tree; with the stale fence it is normally refused, then the guarded restore (a) runs and the alert begins "The racks could not be re-read after the designation was removed." A `superseded` read (a newer read answered) is treated as a normal success. |

### 10.2 Tests (drive-ui-controls.mjs, real page and real engine, both viewports)

| Test | Gate | Result (1920x1080 / 1280x720) |
|---|---|---|
| T1 same-session refused Fell → mark restored, "Fell order not queued … restored in this woodland" | UC-07b | PASS / PASS |
| T2 cross-session: new woodland (same recipe + seed, same tree IDs) started between unmark and Fell → `PlayerSessionMismatch`, **no `habitat/mark` request**, same-ID tree unmarked, 0 Habitat Trees, new woodland's plan revision / source / orders / designations identical to its creation | UC-07c | PASS / PASS |
| T3 unmark commits, every rack read after it fails until the Fell → Fell still sent, refused `PlayerPlanStateStale`, guarded restore, engine shows Habitat Tree and no pending Fell (never neither), truthful alert, no generic refresh alert | UC-07d | PASS / PASS |
| T4 another client's order pending → no "Nothing else changed"; "may still be pending or approved" | UC-07b-T4 | PASS / PASS |

T2 is a browser-level test against the real `woodland/new` route, not a unit stand-in. `commands.js` needs the DOM, so no
unit-level copy was added.

**Do they bite?** (1280x720, evidence `bite/`): with the previous source (`a9b6749f` `commands.js` / `api.js` / `store.js`)
and the new tests, the driver is **FAIL 23 passed / 4 failed**: UC-07b and UC-07b-T4 ("… restored. Nothing else
changed."), UC-07d (only `habitat/unmark` sent; engine: habitat false, pending Fell false; generic "Rack refresh failed"),
and UC-07c — which **reproduces the r2 counterexample**: `habitat/mark` was sent, MA-A-0008 in the new woodland is marked
(1 Habitat Tree there) and its snapshot changed. With the fix minus the `PlayerSessionMismatch` shortcut (identity guard
alone) the driver passes 27/0, so the identity comparison alone prevents the wrong-tree mark.

### 10.3 Gate matrix (final pass on the committed tree `31db36a7`, worktree clean before and after)

Evidence: `/home/jer/.ccf-orch/evidence/ui-floor-f6-20261204/final/` (`summary.txt` and one log per row); iterations and
bite runs alongside it.

| # | Command (from `Tools/MultiRackSitkaP1Lab`) | Result |
|---|---|---|
| 1 | `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | 0 warnings, 0 errors |
| 2 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| 3 | `SitkaP1.Core.Tests.dll` (Release) | **395/395** passed |
| 4 | Corridors build (0/0) + `SitkaP1.Corridors.Tests.dll` | **75/75**, fingerprint `0fa9079a1b5ec936` |
| 5 | `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic |
| 6a | Debug build (0/0) + `run-mg-linux.sh` | **OVERALL PASS 203 passed, 0 failed** (≥ 197 required): MG units 118; MG driver 47/0 and 46/0; selection 26/0 and 25/0; **UI-controls 27/0 at both viewports** (was 24/0: + UC-07b-T4, UC-07c, UC-07d); MG12-05 / SP-19 / UC-13: 0 console errors, 0 failed / 404 / external requests, 0 CSP violations at both viewports |
| 6b | `node tests/view25d-management-graphics/test-mg-units.mjs` | MG-UNITS PASS: 118 assertions |
| 6c | `pack-ground.py --exports … --check` | PASS / PASS (generated block unchanged) |
| 6d | `test-asset-geometry.mjs`; `test-asset-log-orientation.mjs` | 38 / 7 assertions PASS |
| 6f | `tests/woodland-inspection-part2-api.sh` | 139 passed, 0 failed |

Row 6e (`run-view25d-assets-linux.sh`, failing at the base, §7) was not re-run; nothing it covers changed.

### 10.4 Statement

A Habitat Fell recovery can no longer mark a tree in another woodland: the restore is sent only when the current fence's
session and source identity equal those captured at confirmation and the engine did not answer `PlayerSessionMismatch`;
otherwise no `habitat/mark` request is made (UC-07c, with its bite on the previous source). The recovery alert no longer
claims anything the page cannot vouch for, and a failed refresh after the unmark no longer leaves the tree unmarked with
no Fell attempt. Nothing outside `src/Ui/multi/{commands,api,store}.js`, the UI-controls driver and this file changed in
this repair; `src/Core`, `build/`, `fixtures/`, `wwwroot/`, `Docs/Project`, `Assets/`, `Packages/` and `ProjectSettings/`
are untouched. Not tested: Unity, hardware-GPU browsers, Firefox/Edge.
