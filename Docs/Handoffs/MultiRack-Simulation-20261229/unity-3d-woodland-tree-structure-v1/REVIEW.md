# Independent review · Woodland tree structure V1 with pruning lifts

Reviewer: Claude Opus 5.6, medium effort, standard speed, fresh context. 2026-12-29. This replaces the review of `9cdcd02f77d12eaa9ab1f446d54afc934c6cd2dd`.

- Reviewed feature: `6cd37d218c46703f105083f676ca5cf85d47bae8`
- Original base: `27e3d05329381df2c77c56fdcd8644fda3700413`
- Pruning correction base: `9cdcd02f77d12eaa9ab1f446d54afc934c6cd2dd`
- Tested code and player: `3c46e6207295aca3179c5a20bb4c9297b7fec650`. The reviewed commit adds only the handoff and four contact sheets to it.

INTEGRATION DECISION: APPROVED

No blocking findings. This was a read-only audit of the diffs and the recorded evidence. The reviewer did not run Unity or the player.

## Pruning correction

| Requirement | Result |
| --- | --- |
| Cut height comes from completed work | Met. The walk needs an executed lift and a finite, positive `crownBaseHeightM`. The simulation writes that field only when a lift is executed. Plans, Crop marks and the next target clear nothing. |
| Whole branches only | Met. Every vertex of a generated limb, with its twigs and caps, carries one attachment height. The importer gives the modelled stubs the same data. Tests find no triangle with mixed heights. |
| Branches above the lift stay | Met. Mesh, attachment heights and droop are unchanged. See note 1 for a small change in reach. |
| First and later lifts | Met on MA-A-0073 after save and reload: 1 branch removed and 37 kept at 2.5 m, 14 and 23 at 5 m, 10 and 21 at 6.5 m. The unpruned neighbour MA-A-0074 keeps its branches. |
| Broken leader, bark and foliage | Met. The high leader is untagged, and the cut is set only on the deadwood slot and the added limbs. |
| Missing or stale data | Met. A bad height, a changed session or revision, a failed read or a 1.5 s timeout leaves the branches in place. |
| Colour, shadow and depth agree | Met by inspection. All four shader passes use the same cut. |

The disposable Vulkan check compared the shader with a separately filtered mesh in five cases and found 0 mismatched pixels. It covers the two interior forms and the broken top, in the colour pass only.

## Whole feature

- Unpruned Sitka in both scenarios show irregular, drooping dead wood under the green crown. Pine gets one or two high pegs. Oak and beech get none.
- Shape, pose and size are fixed by tree ID, height, DBH and crown. Shapes are shared, and all use the matte `SitkaB11Deadwood` material with instancing on. There is one quality tier.
- New wood starts at 2.3 m, above the highest paint at 2.14 m. Crop, Habitat and Fell marks are clear in the player captures.
- The added wood has no collider, so it cannot block movement, aim, **E** inspection or paint. Stumps are separate and carry no branches.
- The hard moss edge beside the Scenario 1 trunk is gone. Leaf groups vary in layout, size and rotation. The floor code is unchanged by the correction.

## Scope

- 26 files are added or modified against the base, with no deletions and clean whitespace.
- No HUD, Field Tablet, Waypoint, Minimap, Tutorial UI, simulation, light, growth, save, scene, prefab, package or ProjectSettings file is changed. Nothing touches `Tools/MultiRackSitkaP1Lab/**`, `.p0ref` or the protected reference stands.
- A trial merge into `integration/unity-3d` at `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1` has no conflicts. That branch does not contain the base, so this merge also brings in the playtest fixes 4 line.

## Checks

| Check | Before | Reviewed code |
| --- | ---: | ---: |
| EditMode, against earlier V1 | 934 / 934 | 954 / 954 |
| PlayMode, against earlier V1 | 7 / 7 | 8 / 8 |
| PlayMode branch tests on Vulkan | not compared | 3 / 3 |
| Compiler errors / C# warnings, against earlier V1 | 0 / 272 | 0 / 272 |
| Median frame, 1920 × 1080, against original base | 60.10 ms | 61.52 ms |
| Median VRAM, 1920 × 1080, against original base | 1,463 MiB | 1,465 MiB |
| Median frame, pruned views, against earlier V1 | 59.84 ms | 59.55 ms |
| Median VRAM, pruned views, against earlier V1 | 1,417 MiB | 1,417 MiB |

- From the XML, no test failed or was skipped. Four old cases (three test methods) were renamed and rewritten because they asserted the earlier full clearing. No other test was lost.
- The Linux build succeeded. The 51 corrected walks, 12 earlier and 70 base walks all exited cleanly with no exceptions or errors. No walk logged the pruning-read failure.
- The reviewer recalculated paired timing from the CSV files. Against the original base the median paired change over 20 pairs is +1.90 ms, ranging from -2.07 to +3.92 ms. Against earlier V1 it is +0.02 ms over 12 pairs. The correction itself has no measurable cost.
- At 1920 × 1080 the reviewer viewed the correction, detail, branch, low, high, pending, crown, paint, mixed, hillside, floor and comparison sheets. At 1280 × 720 the reviewer viewed the correction detail, branch and comparison sheets.

## Notes, not blockers

1. **Remaining limbs can get slightly shorter.** A lift cuts the simulated crown radius by 8%, and limb reach is capped by that radius. By the reviewer's calculation, reach drops by 0 to 8%. Attachments and vertical shape do not move. The GPU check used one radius for both sides, so it does not show this. The handoff's statement that pruning never changes surviving limbs is slightly too strong.
2. **The first lift is hard to see.** It removes one short stub at 1.88 m on the test tree, because new wood starts above the paint. This follows the 2.5 m rule.
3. **Some modelled stubs cannot be cut.** The engine's coarse Wolf spruce and the pines do not use the tagged B11 deadwood, so stubs built into those models remain. Their added limbs do follow the lift.
4. **A failed stand read shows an uncut tree for that walk.** Only a diagnostic is logged.
5. **The importer depends on the current B11 models.** Recheck its 12 m limit and joining distances if they are re-exported. The per-form limb-count test should catch most changes.
6. **Mixed views cost the most.** The two dearest views rise by about 3 ms in the pooled medians. Fine twigs can also alias against the sky.

## Limits

- Linux, Vulkan and one GPU (GTX 980M) only. Windows was not tested.
- Frame times include a nested display copy and use still views, so they do not predict a physical display. Entry time and draw calls were not measured.
- Player pruning evidence follows one Sitka in Scenario 1. Pruned pine and Scenario 2 lifts were checked in code only.
- The recorded playtest checksum differs before and after the builder's run. The evidence does not say what changed, so this review does not confirm that playtest folders were untouched.
