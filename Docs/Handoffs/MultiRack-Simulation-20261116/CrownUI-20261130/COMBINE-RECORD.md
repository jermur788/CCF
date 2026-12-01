# Combine record — Tree Crown & Map Symbol Overhaul + Unified Rack Screen

- **Date:** 2026-12-01
- **Role:** single integrator (Claude Opus 5.5), under the Manager go-ahead for the crown UI combine
- **Result:** `origin/integration/2d-sim` fast-forwarded `79d56047` → **`901a8b3f525159fa78da5daa7f762c6a0a646944`**
- **Steps:**
  1. Folded the Tutorial Part 1 combine record `docs/2d-tutorial-part1-combine-record` (`d6c3defc`) by fast-forward.
  2. Ran a `--no-ff` merge of `feat/multi-2d-crown-ui-overhaul-20261130-v1` @ `d3c664c7` (APPROVED at `INDEPENDENT-RE-REVIEW-3.md`, `f309cb65`). Parents: `d6c3defc` and `d3c664c7`.
- **Untouched:**
  - `origin/main` (`bdeb6a32`)
  - `src/Core/**` (the engine stays at 2–8 racks, per the owner)
  - `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Ui/wwwroot/**`
  - protected 3D stands
  - `2D_Simulator_Strategic_Roadmap.md` (still v1.38)

## Conflicts (12 files, 49 hunks)

Most conflicts came from both branches renaming lanes to racks. The tutorial did it through server display labels (Forest Maker only). The crown branch did it through `rackName`/`rackText` for every woodland, as part of the unified rack screen.

- **Crown version kept:**
  - rack names on every woodland, the rack strip and the focused-rack card
  - single-rack focus, including on 2-rack woodlands
  - mini-map `R1…Rn` labels and "Rack N focused · K of M racks shown" subtitles
  - Work Plan, Navigator and shortcut wording, and `areaName = rackName`
- **Tutorial version kept:**
  - the tutorial runner import, and the `READINGS_UNAVAILABLE` / `SIMULATED_LIGHT_NOTE` / `FOREST_MAKER_MIX_NAMES` imports, combined with crown's rack imports
  - the woodland preview "Rack N" lines and "Simulated woodland"
  - rack preset titles, now passed through `rackText`
- **Time-history:** the tutorial's plain headers with crown's "Rack" column. Crown kept `CURRENT`/`DERIVED`/`NOT RECORDED`, which the tutorial R23 audit forbids.
- **`renderer-svg.js`:** keeps both label-collision lists. The tutorial's ruler uses `pillBoxes`; crown's callouts use `labelRects`.
- **`multi.css`:** the tutorial block, then the crown block. No trailing LF, as the served-asset rule requires.
- **Carried forward from the Part 1 combine, still intact:** the starter-woodland create path, the custom-woodland badge exclusion, and `MoistureCells` in the full-tier view.

## Driver updates

- `tests/crown-ui/drive-crown-ui.mjs` now seeds the tutorial opening as `none`. Without it, the Tutorial Part 1 modal takes the first legend click on a fresh profile.
- `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` R19 checks now follow the crown wording: "Rack N focused · K of M racks shown" and pills `R1…R5`. "Lane" wording is still banned.

## Verification on `901a8b3f`

All runs used SDK 8.0.133 and the P0 seed `9a99f781…4b3`, verified read-only. Evidence is at `/home/jer/.ccf-orch/evidence/t1-combine-20261201/c2/`.

| Check | Result |
|---|---|
| `build/2d-gate.sh --headless-only` | **G0–G7 PASS** on the first attempt |
| Core.Tests | 372/372 |
| Save tests | 104/104 |
| Frozen anchors | 9/9 |
| v2 golden | Verified |
| Protected-path guard | 456 paths checked |
| UI builds (Debug and Release) | 0 warnings / 0 errors |
| **F5:** `tests/s0c-parity/run-parity-edge.sh` on the combined SHA | **PASS**: 36/36 outerHTML byte-identical. The 5-rank-button wait holds at its camera. |
| `tests/crown-ui/run-crown-ui-edge.sh` | **213 passed, 0 failed**, the same as the reviewer's shipped suite |
| Tutorial 1 Edge suite (4 groups × 1920×1080 and 1280×720) | **432 passed, 4 failed**. Tutorial 1 launches, creates its starter woodland and runs. |

**The 4 Tutorial failures (owner-deferred R15 item).** These are the R15 north-ruler label checks for Rack 1 and Rack 2. Under the unified rack screen, the 2-rack starter woodland is a multi-rack map, so the ruler now spans both racks (0–40 m). The 10 m and 30 m labels fall under the rack-name pills and are skipped by design. All 5 m and 10 m ticks are still drawn.
- At 1920×1080, the labels shown are `0 / 20 / 40 m`.
- At 1280×720, only `40 m` is shown.

This is the multi-rack north-border ruler-label item the owner deferred to the next UI pass. It should be picked up by the Full-Screen Map-First Layout pass. The lesson text refers to "the 5 m / 10 m border ruler".

The R23 New Woodland copy findings from the Part 1 combine no longer fire: crown's `rackText` rewrites that dialog's lane wording.

As instructed, these were skipped: `selftest.sh`, Unity, old-save migration, and unrelated full sweeps.

## Coordination

The live `Docs/Project/coordination/active-tasks.md` is on `origin/main`, which this combine must not touch. The board entry is on the separate branch `coordination/2d-combines-20261201` (based on `bdeb6a32`), for the Manager to merge.
