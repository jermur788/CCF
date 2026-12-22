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

NVIDIA GTX 980M, driver 580.178.04, Vulkan, private X display. Same constructed fixture, standing point and three views for both players. Two runs each with the order swapped, 7 seconds per view. Each figure is the mean of the two runs.

These are laptop discrete-GPU figures. They are **not** comparable with the Wave 4 integrated-GPU numbers.

| Size | Year | View | Base median / p95 (ms) | New median / p95 (ms) | Change in median | Run spread base, new |
|---|---|---|---|---|---|---|
| 1280x720 | 0 | gap | 38.0 / 41.8 | 38.5 / 42.5 | +0.5 (+1%) | 38.0–38.0, 38.4–38.6 |
| 1280x720 | 0 | rack | 35.0 / 38.9 | 37.0 / 40.6 | +2.0 (+6%) | 34.6–35.5, 36.2–37.8 |
| 1280x720 | 0 | floor | 37.5 / 41.5 | 38.6 / 42.6 | +1.0 (+3%) | 36.9–38.2, 38.6–38.6 |
| 1280x720 | 20 | gap | 37.4 / 41.3 | 39.2 / 42.1 | +1.9 (+5%) | 37.2–37.5, 38.9–39.5 |
| 1280x720 | 20 | rack | 35.4 / 39.0 | 38.0 / 42.5 | +2.6 (+7%) | 35.1–35.6, 37.4–38.5 |
| 1280x720 | 20 | floor | 37.2 / 40.2 | 39.2 / 42.4 | +2.0 (+5%) | 37.1–37.2, 38.8–39.6 |
| 1920x1080 | 0 | gap | 66.6 / 70.9 | 66.7 / 72.4 | +0.1 (+0%) | 66.0–67.2, 66.6–66.8 |
| 1920x1080 | 0 | rack | 64.7 / 67.8 | 65.2 / 75.0 | +0.5 (+1%) | 64.2–65.2, 64.7–65.6 |
| 1920x1080 | 0 | floor | 64.4 / 68.4 | 65.2 / 68.3 | +0.7 (+1%) | 64.0–64.9, 64.8–65.6 |
| 1920x1080 | 20 | gap | 65.9 / 69.7 | 67.0 / 73.4 | +1.2 (+2%) | 65.6–66.1, 66.9–67.2 |
| 1920x1080 | 20 | rack | 63.8 / 70.0 | 65.1 / 70.0 | +1.3 (+2%) | 63.7–63.8, 64.6–65.5 |
| 1920x1080 | 20 | floor | 63.8 / 67.1 | 66.8 / 73.6 | +3.0 (+5%) | 63.7–64.0, 66.7–66.9 |

- **Year 20 gap: a regression of about 2 to 2.6 ms per frame at 1280x720 (5 to 7%)** and 1.2 to 3 ms at 1920x1080 (2 to 5%).
- **Year 0: a smaller one**, 0.5 to 2 ms at 1280x720 (1 to 6%) and under 1 ms at 1920x1080. No plants grow there, so this comes from the loose floor pieces and the defective trees.
- An earlier set of three runs on the same code (`b489c7112`) was noisier, with runs of one player 2 to 7 ms apart. It showed the same Year 20 cost (0.5 to 3 ms) but no clear Year 0 cost.
- The private X display copies every frame, which adds to all of these times. A normal window should be faster for both players.

These figures come from commit `256ddfdd`. Only this document changed afterwards.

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
- **Looking steeply down finds no tree.** On both the base and this player, no trunk of any species can be aimed at when looking down more than about 27 degrees. It was there before this work and the cause was not traced. On a 4 m fork it means standing about 3 m back to mark it.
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
