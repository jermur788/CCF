# Independent review · Woodland tree structure V1

Reviewer: Claude Opus 5.6, medium effort, standard speed, fresh context. 2026-12-29.

- Base `27e3d05329381df2c77c56fdcd8644fda3700413`
- Feature `9cdcd02f77d12eaa9ab1f446d54afc934c6cd2dd` (player built from `9ad1aa24603a248adc487a77938868375c6a2ff0`, and the last commit adds only the handoff and two contact sheets)

INTEGRATION DECISION: APPROVED

No blocking findings. This was a read-only audit of the diff and the recorded evidence. The reviewer did not run Unity or the player.

## Scope

- 22 files, no deletions, no merge commits, clean whitespace. All four commits carry provenance.
- No scene, prefab, package, ProjectSettings, save schema, simulation or light-model file is changed. Nothing touches `.p0ref`, `Tools/MultiRackSitkaP1Lab`, or the Compact30, Legacy40, Enlarged80 and Reference Future v1 stands.
- No HUD, Field Tablet, Waypoint, Minimap or Tutorial script is changed. The `RackStand` hunks are in planting only. The `RackSession` hunk only adds methods.
- A trial merge into `integration/unity-3d` at `acaa375c8` has no conflicts. That branch does not yet contain the base, so merging this feature also brings in the playtest fixes 4 line, which has its own approved review.
- `Spruce.shader` and `ForestFloor.shader` are shared with older displays. The spruce change acts only on a negative fit, which only a pruned rack tree sends. The cushion path needs `_Cushion`, which is set on rack materials.

## Trees

| Requirement | Result |
| --- | --- |
| Irregular, drooping, tapered dead wood with snapped stubs | Met. Count, reach and share of whole limbs rise towards the crown. Eight variants at each of four spruce sizes, plus eight for pine. |
| Deterministic by ID, DBH, height and live crown ratio | Met. Seeded from the tree ID, with width and span from the other three. Repeat pose and mesh are tested. |
| Spray marks clear at eye level | Met. New wood starts at 2.3 m and the highest mark ends at 2.14 m. All three marks are clear in both capture sizes. |
| Pruned bole clears after completed work only | Met. MA-A-0073 is clean after one executed lift, save and reload. MA-A-0074 keeps its branches. Crop marks and pending lifts clear nothing. |
| Pine, oak and beech | Met. Pine gets one or two pegs just below the green. Oak and beech get none. |
| No collision, aiming or stump branches | Met. The added object has only a mesh filter and renderer. Rays through the whorls hit bark only. Stumps are separate displays. |
| One shared matte material | Met. `SitkaB11Deadwood`, instancing on, smoothness 0.15 (roughness 0.85), no metallic. |

The 12 m shader cut is supported by the recorded mesh survey: the lower B11 deadwood ends by 10.08 m and the broken leader starts at 14.94 m.

## Floor

The tree-only build passed its gates at 03:25 GMT and the floor commit followed at 03:32, before the 06:15 limit. The hard, dark cushion edge beside the Scenario 1 trunk is gone at both sizes. Leaf groups now have four layouts per species with seeded rotation and scale. The mean remains nine leaves per group. The recorded probe shows 0 bytes for 32 still draws and 32 refreshes, the same as the base.

## Checks

| Check | Base | Feature |
| --- | ---: | ---: |
| EditMode passed | 909 / 909 | 934 / 934 |
| PlayMode passed | 5 / 5 | 7 / 7 |
| Compiler errors / warning sites | 0 / 272 | 0 / 272 |
| Presented median, 1920 × 1080 | 60.16 ms | 60.65 ms |
| Without display copy, median | 15.50 ms | 16.28 ms |
| Median VRAM, presented | 1,463 MiB | 1,465 MiB |
| Comparison walks with exceptions or errors | 0 of 60 | 0 of 60 |

The reviewer compared the test names in the XML (none lost, none failing or skipped), searched the 120 Player.log files for exceptions and errors (none), and recalculated paired timing from the CSV files. The median paired change is +0.04 ms presented and +0.54 ms (+2.7%) without the display copy. Per-round medians run from -0.50 to +0.85 ms and from -0.38 to +2.02 ms, so the cost is small but close to the run-to-run noise. The largest VRAM increase in any view is 4 MiB.

## Visual review

All ten 1920 × 1080 sheets were viewed, and seven of the ten at 1280 × 720 (not the pruning, detail and lift-detail sheets). Together they cover the shaded rack, sunlit gap, crown transition, three paints, pruned and unpruned Sitka, mixed stand, hillside, moss and leaves. The Sitka stems now read as an unpruned plantation, and the pruned stem is easy to pick out when looking up.

## Notes, not blockers

1. **One lift clears the whole lower bole.** The recorded lift is 2.5 m, but dead wood is removed up to the crown. This matches the requested reward and is disclosed, but it overstates a first lift.
2. **Pruning depends on an optional read.** If the stand view fails, is stale or takes over 1.5 s, a pruned tree shows its branches for that walk and only a diagnostic is logged. Entry can also wait up to 1.5 s in stands with executed work. The recorded walks never hit this.
3. **Pruned trees outside the B11 set keep their modelled stubs.** The clearing works on the B11 deadwood material, so small stubs built into the pine models remain after pruning.
4. **The 12 m cut is tied to the current B11 meshes.** Recheck it if those models are re-exported.
5. **Pine pegs are subtle.** They are hard to see at normal viewing distance.
6. **Fine twigs can alias against the sky,** mostly at 1280 × 720.

## Limits

- Linux, Vulkan and one GPU (GTX 980M) only. Windows was not tested.
- Presented times include a nested display copy and do not predict a physical display.
- Timing used still views. Movement, entry time and draw-call counts were not measured, so batching is judged from the shared meshes and material plus the frame times.
