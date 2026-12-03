# Sitka closed-canopy forest floor in the 2.5D Stand View: implementation handoff

**Writer:** Claude Opus 5.5 (single writer). **Authority:** owner amendment of 2026-12-03 ("integrate the finished desktop forest floor asset pack"), then the owner's choice of "Small feature branch (Recommended)". **Status:** implemented and verified (results below), pushed to `feat/multi-2d-floor-assets-v1`, **not merged** into `integration/2d-sim`. The next step is owner visual review. No independent review has been run. **Unity: not run** (out of scope; browser lab only).

## SHAs

| Item | SHA |
|---|---|
| Base: `origin/integration/2d-sim` | `a47ffcf72a3e1baa7d55a2b13a681a6ed51fdcfe` |
| Code commit (all checks ran on it) | `ccc1ebce88633a77a263d987c9ff8e88e5c89574` |
| This handoff | the commit after `ccc1ebce` (docs only) |
| `origin/main` (untouched) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

## Why it is not "copy the files in"

The amendment asked for the GLBs and textures to be copied into `src/Ui/multi/assets/…`. That would not have rendered anything:
- The 2.5D view loads no files at runtime.
- The server serves only modules registered in `SitkaP1.Ui.csproj`.
- The existing trees come from a payload generated into `geometry.js` (see `map/view25d/assets/README.md`).

Copying the files would also have added about 150 MB of binaries to Git without LFS. The owner chose a small feature branch that packs the pack the same way the trees are packed.

## What changed (5 files, all under `src/Ui/multi/map/view25d/` and `tests/`)

| File | Change |
|---|---|
| `map/view25d/assets/pack-floor.py` | New offline packer, standard library only. It reuses the helpers in `pack-assets.py`. It pins the 4 input files by SHA-256 and writes its **own** generated `FLOOR` block at the end of `geometry.js`. `--check` proves the block is reproducible. |
| `map/view25d/assets/floor-provenance.json` | New. Records the inputs and their hashes, the licence note, the material mapping, per-prop stats, and what is not embedded and why. |
| `map/view25d/geometry.js` | Adds the generated FLOOR block (917,553 bytes; file grows from 3.56 MB to 4.47 MB). Adds `decodeFloorPayload()`, which is isolated from the tree payload. Adds the per-rack floor choice and the deterministic scatter, plus `build.floor` diagnostics. |
| `map/view25d/adapter.js` | One line: diagnostics expose `floor`. |
| `tests/view25d-management-graphics/test-mg-units.mjs` | The V2 payload guard is narrowed to the V2 block itself, which is still byte-identical (`7fbb3c6e…`). Adds FL-U01..U08. |

**What the player sees:**
- **Floor choice:** a rack whose standing stems are **≥ 75 % Sitka spruce** shows the pack's pale ginger-tan needle-litter floor, on the pack's 4 m tile. Other racks (mixed or broadleaf) keep the existing V2 composite floor, which includes leaf litter.
- **Scatter props on Sitka racks:**
  - Five props: two moss cushions, a mossy hummock, a dead branch and a litter clump.
  - Placement is deterministic per rack: seeded by the rack id, inside the rack polygon, and with 0.3 m of bare ground kept around every stem beyond the prop's own footprint.
  - They are instanced, receive shadows but cast none, and are never picked, so clicks still reach trees and ground.

**Not embedded** (reasons are also in `floor-provenance.json`):
- **Cones and twigs:** sub-pixel at stand scale, and they would roughly double the scene's triangle count.
- **The moss-variant ground tile:** blending it into one tile would make it repeat every 4 m.
- **Normal, roughness, height and micro-relief maps:** the ground is a diffuse-only material shaped by the engine's elevations, and the 29 cm micro-relief would contradict that ground.

## Ecology and honesty notes

- **75 % threshold:** a display rule for which floor to draw. It is not an ecological calculation and feeds nothing back into the engine.
- **Scatter densities:** taken from the workshop's render 01u. They are **visual calibration** (not measured, not simulated) and are not tied to stand age, canopy or any engine state:
  - moss cushions: 0.035/m² each;
  - hummocks: 0.018/m²;
  - dead branches: 0.03/m²;
  - litter clumps: 0.04/m².
- **The dead branch is decorative litter, not simulated deadwood.** Simulated deadwood is still drawn only from engine records. The owner can drop this prop if it reads as deadwood.
- **Provenance:** every embedded asset is original procedural work (Blender 4.5.17 + numpy). The owner reference photo, used only for mean-colour calibration, is not in the repository.

## Commands and results

| Check | Result |
|---|---|
| `python3 -I map/view25d/assets/pack-floor.py --exports <workshop>/exports --check` | PASS: block and provenance reproducible |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` (SDK 8.0.134) | 0 warnings, 0 errors; DLL `1a2e35e1…` |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | MG-UNITS PASS: 94 assertions (86 + FL-U01..U08) |
| `node tests/view25d-assets/test-asset-geometry.mjs` | ASSET-GEOMETRY PASS: 38 assertions |
| `run-mg-linux.sh` at 1920×1080 and 1280×720, perf vs trunk DLL `409d3817…`, `REAL_INPUT=chromium` | **OVERALL PASS (168 passed, 0 failed)**; real X11 input 13/0 |
| `run-view25d-assets-linux.sh` (perf skipped) | 7 passed / 5 failed, **identical on trunk `a47ffcf7`**: U01 `test-species-geometry.mjs` (assertion "deadwood + crop markers built", fails on trunk too), plus the legacy slice and asset drivers timing out on "fresh 2D load" at both viewports. These failures pre-date this branch and are not caused by it. |
| Review captures (pure-Sitka 60 × 48 m, 3-rack stand, 1920×1080, trunk vs floor) | Floor build: both visible racks `sitka-floor` (share 1.0), 304 scatter props, 20,076 triangles. Evidence: `floor-shots/` |

**Performance.** The MG perf scene is the 60 % Sitka recipe, so it keeps the V2 floor. Its numbers (identical calls, triangles and instances; frame medians within run spread) show **no regression on non-Sitka stands**. They do **not** measure the cost of the Sitka scatter. On the pure-Sitka review stand the scatter adds 20,076 triangles over two visible racks. It was **not timed**.

## NOT TESTED

- Owner visual approval of the floor (this is the next gate).
- Frame-time cost of the scatter on a Sitka stand.
- A real GPU (SwiftShader only).
- Firefox.
- Independent review.
- Unity (not applicable).
