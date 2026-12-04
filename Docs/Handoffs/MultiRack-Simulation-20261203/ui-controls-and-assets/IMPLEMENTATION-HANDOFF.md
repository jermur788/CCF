# Implementation handoff — UI & map controls (Stage A) + Sitka floor / extraction rack assets (Stage B)

Lane: `feat/multi-2d-ui-controls-and-floor-assets-v1` (single feature lane). Status: **implemented and locally verified;
awaiting independent review. Not integrated.** Nothing was merged, rebased or force-pushed.

## 1. Identity

| Item | Value |
|---|---|
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Floor-20261204` |
| Base | `d3e8ec8602fc0428ffbe481739a09cec23a20377` (= `origin/integration/2d-sim` at lane start) |
| Commit 1 — Stage A | `8bf495c3` feat(multi-ui): Habitat Tree controls, candidate halos + stepper, batch prune, overhead snap |
| Commit 2 — Stage B | `67d68cbb` feat(view25d): Sitka floor, display-only micro-relief and extraction rack strip |
| Commit 3 — Stage A fixes | `ba52b0a0` fix(multi-ui): CSP-safe growth bars, batch quote on Work Plan open, neutral zero delta |
| Commit 4 — this handoff | the commit that adds this file (its SHA is the branch HEAD reported to the coordinator) |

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

**Untouched (checked with `git diff --name-only d3e8ec86..HEAD`, 0 matches):** `origin/main` (bdeb6a32) was not pushed to or
modified; `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `Tools/MultiRackSitkaP1Lab/src/Core/**`,
`build/**`, `fixtures/**`, `src/Ui/wwwroot/**` have zero changes. No new NuGet/npm/pip package, no Git LFS, no new JS module
(module graph still 31 modules), no new HTTP asset route, no binary file. No evidence, screenshot, `.p0ref`, `bin/` or `obj/`
is committed.

## 2. Check matrix (real observed numbers)

All commands from `Tools/MultiRackSitkaP1Lab` of the worktree, toolchain `~/.dotnet/dotnet` 8.0.134, native node 26.13.1,
Playwright Chromium 1255 (SwiftShader WebGL2). Evidence (logs, screenshots, telemetry JSON) is outside the repo under
`/home/jer/.ccf-orch/evidence/ui-floor-20261204/` (`gates-final/`, `browser-final3/`, `baseline/`, `base-assets-check/`).
Final run was on the tree of `ba52b0a0`.

| # | Command | Result | Baseline at base |
|---|---|---|---|
| 1 | `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | **0 warnings, 0 errors** | 0 / 0 |
| 2 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 warnings, 0 errors** | 0 / 0 |
| 3 | `~/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **395/395 passed** | 395/395 |
| 4 | `~/.dotnet/dotnet build tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release` then `~/.dotnet/dotnet tests/Core/Corridors/bin/Release/net8.0/SitkaP1.Corridors.Tests.dll` | **0/0 build; 75/75 passed** (fingerprint 0fa9079a1b5ec936) | 75/75 |
| 5 | `node build/2d-gate/module-graph.mjs` | **PASS, 31 modules, acyclic**, all reachable from main.js | PASS 31 |
| 6a | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` then `CHROME=…/chromium-1255/… DOTNET=~/.dotnet/dotnet bash tests/view25d-management-graphics/run-mg-linux.sh <evidence>/mg` (viewports 1920x1080 + 1280x720) | **OVERALL PASS 191 passed, 0 failed**: U01 MG units 113 assertions; MG driver 47/0 (1920) and 46/0 (1280); selection driver 26/0 and 25/0; **UI-controls driver 21/0 at both viewports**; servers stop cleanly, stderr empty | 76/0 at 1280 only (pre-lane) |
| 6b | `node tests/view25d-management-graphics/test-mg-units.mjs` | **MG-UNITS PASS: 113 assertions** (86 before; +11 UC-U, +16 GR-U) | 86 |
| 6c | `python3 -I src/Ui/multi/map/view25d/assets/pack-ground.py --exports /mnt/c/Users/hp/CCF-Asset-Workshop/Sitka-Ground-Litter-20261203/exports --check` | **PASS / PASS** (generated block and provenance reproducible) | n/a |
| 6d | `node tests/view25d-assets/test-asset-geometry.mjs`; `node tests/view25d-assets/test-asset-log-orientation.mjs` | **38 / 7 assertions PASS** | same |
| 6e | `bash tests/view25d-assets/run-view25d-assets-linux.sh <evidence>` (asset driver + legacy slice driver) | **FAIL — pre-existing, not caused by this lane** (see §8) | fails at base too |
| 7 | `git status --porcelain` | clean after commits; only intended files in the diff | — |

During the lane the full MG run found two real defects in my own Stage A code (inline style attribute refused by the page
CSP — 97 violations in MG12-05; Work Plan quote not requested at 1920x1080). Both are fixed in `ba52b0a0` and the run above
is the re-run after the fixes.

### New browser coverage (drive-ui-controls.mjs, wired into run-mg-linux.sh as step 3b, `SKIP_UI_CONTROLS=1` to skip)

| Gate | What it proves (real page, CDP clicks / keys) |
|---|---|
| UC-01 | every new control exists |
| UC-02 | candidates (ordinal by tree ID), tree history, batch quote answer read-only; wrong-area / stale-fence reads are 409; plan revision unchanged |
| UC-03 | inspector shows the engine stem form class, crown position and defect note of the selected tree |
| UC-04 | Designate as Habitat Tree lands in the engine; chip "H · Habitat Tree"; 2D ring; **N-1**: prune status ineligible with `HabitatTreePruneExcluded`; no console error |
| UC-05 | the Habitat mark survives a lens switch and the T camera snap |
| UC-06 | Crop ↔ Habitat mutually exclusive (engine) |
| UC-07 | Fell this tree on a Habitat Tree opens the warning; Cancel changes nothing; confirm removes the mark and adds exactly one pending Fell |
| UC-08a/b/c | distinct amber (rgb 240,166,58) and forest-green (rgb 63,155,84) halos in 2D and 2.5D for exactly the engine candidates of the racks shown; halos `pointer-events: none` / non-pickable |
| UC-09 | `< Prev` / `Next >` follow the engine order, select, centre the camera (target on the tree) and open the inspection card |
| UC-10a/b | Work Plan shows the engine quote (count, contractor cost, landowner hours); one click queues exactly the quoted stems, no Habitat Tree among them |
| UC-11 / 11b | T: elevation 50 → 89.99 deg → polar 40 deg, same selected tree, same Work Plan rings, same camera target, 0 view re-reads, no reload; T ignored while typing and while the Work Plan overlay is open |
| UC-12 | after an executed thinning the header pill reads "Avg DBH … (… cm since Thinning 1)" from the engine delta, and the growth record lists SimulationStart / PreThinning / Current |
| UC-20 | 6/6 embedded ground textures decoded; Sitka relief skin on the racks shown; 5 scatter batches with non-zero counts |
| UC-21 | relief display-only: 0 m at every stem base, ≤ 8 cm elsewhere; ground picks return the engine elevation; asset tree bases at their engine elevation |
| UC-22 | fresh woodland: corridor derived on x = 20 m (modules 20 / 20 / 7.5 m) but not drawn — nearest trunk surface 1.014 m < 1.75 m |
| UC-23 | after the engine fells the 14 trunks in the band: 3 strip modules drawn, 798 triangles, **0 standing stems inside a drawn module**; rendered capture saved |
| UC-13 | whole run: 0 failed/404/external requests, 0 console errors, 0 CSP violations |

Rendered captures for review (outside the repo): `browser-final3/mg/selection/uc-rack-strip-*.png`,
`uc-rack-strip-overhead-*.png`, `uc-overhead-*.png`.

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
   untouched; hover is re-evaluated at the still pointer afterwards. `T` sits after the typing / open-dialog guards and is
   refused while the Work Plan overlay is open.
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
  that is exactly 0 within (stem radius + 0.1 m) of every stem and full beyond (radius + 0.8 m). The shown ground meets each
  trunk exactly at its engine base height (diagnostic `stemBaseMaxOffsetM` = 0 on every rack in UC-21 / GR-U11 / GR-U12),
  so no ground patch is lifted above a trunk base or dropped below it there, and no tree moves (asset tree bases checked).
* Tree positions, heights, picking, hit-testing, the hover pill, management marks and every coordinate still read the
  engine values; nothing flows back to Core.

### Corridor placement (argument and test) — and the deviation

* Derived only from the view: Rack 1 and Rack 2 are the first two `knownAreaIds`; both polygons must be axis-aligned
  rectangles sharing a north–south edge, which becomes the centreline (x = 20 m in the Forest Maker stands); the strip runs
  over their common Z extent in modules of up to one 20 m strip (end module rounded down to the 2.5 m rows where the strip's
  0.5 m edge and 1.25 m interior vertices coincide). Only the owner constants are used: 4.0 m strip, 3.5 m clearance band,
  ruts at −1 / +1 m (2.0 m gauge) along Z.
* A module is drawn only when no standing trunk (living, planned, or a standing snag; felled stumps are cut low and driven
  over) lies within the 1.75 m clearance half-width; inside = within half-width + margin of the centreline between the
  module ends, inclusive — the `Year0RackLayoutGenerator.IsInsideUnplantedRack` rule. Tests: GR-U05..U08 (Node: blocked
  module, stump not blocking, inclusive edge, no stem of the view inside a drawn module, refusal reasons), GR-U09/U10 (module
  geometry, ruts below rims, end module), UC-22 / UC-23 (browser, real engine woodland).
* The skin leaves out exactly the drawn modules (seam: the strip's long-edge vertices take the skin's own height); the strip
  is drawn only when both racks carry the relief skin. Strip interior heights come from the 16-bit rack micro-relief
  (ruts pressed into the floor relief), scaled like the skin. The strip material is OPAQUE (`MeshStandardMaterial` with
  albedo / normal / roughness), as the pack specifies; the floor tile is aligned so its litter lines up at the strip edge.
* **Deviation (needs the owner):** a fresh Forest Maker woodland has no 3.5–4.0 m tree-free corridor between Rack 1 and
  Rack 2 — the generator keeps stems only ≥ 0.5 m from each lane edge. Measured tree-free band on the shared edge: 2.25 m
  (650 stems/ha, age 30), 2.03 m (900/22), 1.92 m (1100/20), 1.14 m (2500/12). Drawing the strip there would put trunks in the
  machine track, so in a fresh woodland the strip is **not drawn** (diagnostic reason "no module of the 3.5 m clearance band
  is free of standing trunks"); it appears module by module once the band is actually cleared — e.g. when the player fells
  the boundary rows in a first thinning (UC-23: 14 trunks felled → 3 modules drawn). Making the strip visible from Year 0
  needs a generator change in `src/Core` (read-only for this lane) or an owner decision to accept trunks in the track.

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
| 4.3 rack strip on Rack 1/2 corridor | placement done and tested; **not visible in a fresh woodland** — see deviation above |
| Tutorial copy correction | done (lesson 1) |
| Unit tests in existing suites | +27 MG unit assertions; new driver wired into `run-mg-linux.sh` |

## 6. Residual risks

* geometry.js is now 7.36 MB; first 2.5D mount parses and decodes ~3.8 MB more (decode is lazy, only when 2.5D is opened;
  MG-13 perf comparison was not re-run — see NOT TESTED).
* The moss blend patches Three.js r180 shader chunks (`#include <map_fragment>` / `<begin_vertex>`); a vendor upgrade must
  re-check it (falls back to plain litter if the chunk names change, since the replace then does nothing).
* Ground relief adds ~4,000 vertices per 20 × 48 m rack; scatter adds ~20k triangles for three Sitka racks.
* Habitat marks are session-only in the engine (not saved) — unchanged engine behaviour; the UI does not claim otherwise.
* The inspector gained one line, one button and the growth box; above-the-fold layout suites (screen-polish, fullscreen,
  tutorial UI drivers) were not re-run.

## 7. NOT TESTED

* `tests/view25d-assets/run-view25d-assets-linux.sh` (asset driver, legacy slice driver, perf): **pre-existing failure**
  — the drivers wait for crowns on a fresh load, which the blank-start screen (since 56e05607) never draws. Reproduced
  against a clean Debug build of the base `d3e8ec86` (evidence `base-assets-check/driver.log`: "timed out waiting for fresh
  2D load"). Floor-asset coverage is in UC-20..UC-23 and GR-U01..U16 instead.
* `tests/view25d-slice/test-species-geometry.mjs`: fails identically at the base and at `8bf495c3` ("deadwood + crop
  markers built … cropHalos=1"); pre-existing, not investigated (outside scope).
* MG-13 performance comparison (`BASELINE_DLL=…`), real X11 input (`REAL_INPUT=…`), and the other UI suites (tutorial,
  screen-polish, fullscreen, ui-redesign, phase drivers, `ui-smoke*.sh`) were not run.
* No hardware-GPU browser, Edge or Firefox run; SwiftShader only. Unity, Blender and the Unity project were not involved.
* Visual sign-off of the floor / strip look is the owner's; captures are provided, judgement is not claimed.

## 8. Statement

`origin/main` (bdeb6a32), `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/` and `src/Core` are untouched by this
lane; all engine maths (eligibility, quote, growth history, deltas, candidates) is read from the .NET engine and the page
only renders it and sends fenced commands.
