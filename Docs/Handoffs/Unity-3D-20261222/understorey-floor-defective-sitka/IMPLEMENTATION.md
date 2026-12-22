# Gap undergrowth, loose floor pieces and defective Sitka in the rack walk

Base: `ef5a629831af0e486ab23951a45b37730ad92b85`. Branch: `feat/unity-3d-understorey-floor-defective-sitka-20261222`. Local only: not pushed, not merged, no Windows package.

Everything here is display only. Nothing reads or changes growth, regeneration, marks, saves or the bridge contract.

## What changed

**Defective Sitka.** A tree the engine flags `Wolf` now stands as the Coarse Wolf model. `Forked` and `ForkedB` stand as the low-forked model. When `sitkaVisualForm` is missing (older snapshots), the form is still guessed from the tree ID and keeps its B11 model, because the engine assessed nothing. Habitat and Crop trees follow the engine's form too.

- `RackSitkaForms.Model` chooses the model. Height, crown radius and DBH scaling go through the existing `WoodlandSpruce.Fit`, with stem diameters measured from the bole alone.
- Both models keep their delivered 18 mm burial. The floor rises to meet each stem as it already did, so every point of the root rim is at least 14 mm under the drawn floor.
- Aiming and walking use a collider made from the visible trunk (`RackBroadleafStem`, already used for oak and beech). The gap between two leaders is not a target.
- Paint: the new fork is a short butt with two leaders starting inside its top. `RackPaintMarks.Pieces` now recognises that layout, so strokes stay whole on the butt below the crotch, and are squeezed on small trees by the rule already accepted for oak and beech.

**Gap plants.** Two bracken, two fern and one bramble model, drawn in instanced batches by `RackUndergrowth`.

- `RackCanopy` marks open sky on a 0.5 m grid from the living stems and crown radii in the snapshot. Ground outside the area Management sent counts as closed, never as a gap.
- `RackUndergrowthSites` places plants only outside every crown edge, and only where enough of the canopy within 3 m is open. The worn rack's edge needs less light than ground inside the stand. Small chinks between crowns stay bare.
- Placement is seeded from the area ID and a fixed ground cell, so the same stand looks the same on every walk.
- No frond reaches over the worn strip. Plants keep off trunks, stumps, saplings and the boundary banks.
- Each clump leans half-way with the slope and sinks until its whole foot is under the drawn triangles.

**Loose floor pieces.** The ten props join the Wave 2 clustered litter. They follow the same shelter field, keep off root flares, stump collars and the worn strip, and never use the replacement ground textures. The Wave 2 ground shader, root moss, stump grounding and contact shade are unchanged.

**Materials.** All matte: roughness 0.85–0.96, metallic 0. Foliage uses the existing two-sided `CCF/Woodland/Spruce` cutout, which flips back faces and adds sky fill, so there are no black undersides. Leaf colours are toned down in the material and per plant towards damp olive. The moss cushions use a warmer copy of the floor material to match the ground moss. No shader was added or edited.

## Assumptions: artistic, not ecological data

These rules only decide how the scene looks. They need research before anyone treats them as ecology.

- Bracken in the brightest middle, bramble in patches, ferns towards the shaded edge.
- The light thresholds (26% open sky inside the stand, 16% beside a worn rack) and the 3 m reach.
- Cover is thin just after felling and reaches full size about 3.5 years after the nearest cut.
- Which floor pieces lie near Sitka and near broadleaves, and how many.
- Plants do not suppress planted saplings, and neither affects the simulation.

## Checks

Counts for the final commit are in the evidence folder's `INDEX.md`. That folder sits outside Git.

| Check | Untouched base | This work |
|---|---|---|
| Edit Mode NUnit | 60 of 60 | 90 of 90, none skipped (30 new) |
| Compiler warnings | 266 runtime, 6 Editor | see `INDEX.md` |

The new tests cover form choice (engine against fallback), root contact on slopes for both models at full and small sizes, strokes under the crotch, closed canopy against a gap, chinks, wheel tracks, clearances, repeatability, unsent ground, and matte instanced materials. Twelve deliberate breaks of the rules were each caught by the matching test.

### Frame times

NVIDIA GTX 980M, driver 580.178.04, Vulkan, private X display. Same constructed fixture, standing point and three views for both players. Three runs each with the order swapped, 7 seconds per view. Each figure is the middle run.

These are laptop discrete-GPU figures. They are **not** comparable with the Wave 4 integrated-GPU numbers.

| Size | Year | View | Base median / p95 (ms) | New median / p95 (ms) | Change in median | Run spread base, new |
|---|---|---|---|---|---|---|
| 1280x720 | 0 | gap | 37.9 / 47.5 | 36.1 / 44.3 | -1.7 (-5%) | 35.5–40.6, 35.9–41.0 |
| 1280x720 | 0 | rack | 38.6 / 44.4 | 35.1 / 39.5 | -3.5 (-9%) | 33.4–39.3, 34.7–38.1 |
| 1280x720 | 0 | floor | 37.7 / 42.0 | 36.9 / 42.3 | -0.8 (-2%) | 35.0–39.8, 35.6–41.0 |
| 1280x720 | 20 | gap | 36.8 / 40.6 | 39.7 / 68.0 | +3.0 (+8%) | 35.2–38.3, 36.4–41.9 |
| 1280x720 | 20 | rack | 35.5 / 39.4 | 36.6 / 42.0 | +1.0 (+3%) | 33.2–37.2, 34.7–36.7 |
| 1280x720 | 20 | floor | 36.6 / 39.8 | 38.6 / 41.9 | +2.1 (+6%) | 34.9–36.6, 36.7–40.6 |
| 1920x1080 | 0 | gap | 66.8 / 70.5 | 66.9 / 72.2 | +0.2 (+0%) | 64.6–69.2, 64.2–67.1 |
| 1920x1080 | 0 | rack | 66.8 / 73.4 | 66.5 / 69.7 | -0.3 (-0%) | 63.7–67.7, 64.3–66.7 |
| 1920x1080 | 0 | floor | 65.6 / 69.5 | 66.1 / 73.2 | +0.6 (+1%) | 62.3–67.1, 62.7–66.5 |
| 1920x1080 | 20 | gap | 66.8 / 72.0 | 68.8 / 79.3 | +2.0 (+3%) | 65.7–85.3, 66.8–69.3 |
| 1920x1080 | 20 | rack | 66.6 / 75.0 | 67.0 / 73.7 | +0.5 (+1%) | 65.0–78.2, 66.9–68.5 |
| 1920x1080 | 20 | floor | 64.3 / 74.2 | 64.9 / 70.3 | +0.6 (+1%) | 63.9–98.1, 64.9–67.3 |

- **Year 0:** no measurable cost. The differences sit inside the run-to-run spread, including the ones that look faster.
- **Year 20 gap: a small regression.** The three views cost about 1 to 3 ms more per frame at 1280x720 (3 to 8%) and 0.5 to 2 ms at 1920x1080 (1 to 3%). At 1280x720 one p95 rose from 41 to 68 ms.
- Runs of the same player differ by 2 to 7 ms, and by more in one slow 1920x1080 base run, so single figures here are only good to a few milliseconds.
- The private X display copies every frame, which adds to all of these times. A normal window should be faster for both players.

These figures come from code commit `b489c7112`. This document is the only later change. The repeat on the final commit is in `INDEX.md`.

## Try it

1. Run the tests: Unity 6000.6.0f1, `-batchmode -nographics -projectPath <worktree> -runTests -testPlatform EditMode -testResults results.xml` (no `-quit`). Expect 90 passed.
2. Build from a clean tree: `python3 -B Tools/Build/S1B/build_linux.py --unity <Editor> --license-dir <licences> --output-root <folder> --sequence L01`.
3. Open a rack walk from Management, or run the evidence folder's `tools/scene <player folder> <name> gap`.
4. In a Year 0 closed stand, look along the rows. Expect bare brown litter with cones, twigs, bark and cushions, and no ferns or bracken.
5. In a thinned gap, expect bracken, ferns and bramble between the stumps, thinning towards the crowns, with both wheel tracks clear.
6. Find a tree Management calls forked or coarse branched. Expect a V near head height, or heavy low limbs and stubs. Aim at the trunk, press `C`, `H` or `X`, then left-click. Expect the stroke on single-stem bark, a green ring round a Habitat tree, and a refusal if you try to fell it.

The player reports its layout in one log line, `CCF_RACK_UNDERGROWTH`. With `CCF_LOG_WALK_FRAMES=1` it also lists every plant with its clearance from the worn strip and the nearest crown.

## Known limits

- **Constructed fixtures.** The Year 0 stems are a real Management snapshot. The worn rack opening, Year 16 cuts, gap, saplings and which trees carry a defect flag are constructed. No real Year 20 snapshot was available.
- **Very short defective trees.** On a 4 m fork the crotch is about 0.4 m up, so the stroke is small, low and partly behind moss. On a 5 m Coarse Wolf the stroke stays at the accepted 0.9 m minimum, where the tree's own foliage can hide it. The base ring, map and Work Plan still show the mark.
- **Squared shoulder on the fork.** From some angles the approved model shows a small flat shoulder where the leaders leave the butt. The art was not changed.
- **Repository size.** The copied models and textures add about 42 MB. No Git LFS.
- Not tested: Windows, integrated graphics, a live Management session, or player acceptance.

## Provenance

All models and textures are project-made. The workshop reports record original scripted geometry and generated maps, with no third-party meshes, photographs, scans or downloads. No separate public licence is claimed. Files are byte-for-byte copies; hashes are in the evidence folder's `logs/assets-sha256.txt`.

| Folder under `Assets/ForestPrototype/Art/` | Source workshop | Contents |
|---|---|---|
| `SitkaDefects` | `Defective-Sitka-Trimmed-20261222` | `Sitka_Forked`, `Sitka_CoarseWolf` (19,500 triangles each); `Rind`, `Rind_N`, `Spruce` |
| `RackUndergrowth` | `Understorey-And-Defective-Sitka-20261222` | Five plants; `Gap` |
| `RackUndergrowth` | `Forest-Floor-Detail-20261222` | Ten floor pieces; `Racks_2048` colour, normal and smoothness maps |

The root moss on the two trees reuses the moss and relief textures already in the project.
