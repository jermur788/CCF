# Independent delta review: Forest Floor V1 with the L117 tablet and inspector

INTEGRATION DECISION: APPROVED

- Reviewed source: `8c12e3fabf33c19626dde8e0fe405b35780f5e41`
- Merge: `341dd867e59aad33ad7a0937237e31880e008f98`, of L117 `94c8bd1a957b1d8b5e3579520c189b408089746a` and floor tip `3e07260b281820afce47883fd6a7fb81a3de7009`
- The floor tip adds only `HANDOFF.md` to approved source `9d0af815ff78a60e87415d8534167fa9fcba50a9` (review `4dd551ba30241a53c51bf494506f5ef39ad910d2`)
- Player: `CCF-S1-20261228-L119-8c12e3f-Linux-x64`

No blocking findings. The combination is clean, and the inspected evidence shows no regression in either scenario. The approval covers this SHA only. It does not authorise a merge or replace the owner's visual acceptance.

## My code review

- **Merge:** repeating the three-way merge from base `9684229f3` gives the same tree as the commit, `bc5f711c4`. There were no conflicts and no hand edits. Only two files changed on both sides.
- **`RackStand.cs`:** the floor side changes only how the ground is built. The L117 side changes the ring, inspection, waypoint and HUD code. Both are present in full and neither uses state changed by the other.
- **`ForestFloor.shader`:** the floor side feeds the rack surface and moss mask. L117 then adds tuft detail and contact light, limited to the root mask. L117's contact light excludes the cutout pieces, where the floor side changes tuft normals. The two sets of changes do not overwrite each other.
- **`RackPaintMarks.Remove`:** this is the only file changed after the merge. It replaces two `Object.Destroy` calls with `CoreUtils.Destroy`, which destroys immediately in edit mode. A running player still uses the normal deferred destroy. The meshes are generated for each stroke, so no shared asset is destroyed. The removed `Object` alias has no remaining use.
- **Scope:** the combined range from `9684229f3` changes only `Assets/ForestPrototype` and handoff documents. No package or project setting changed.

## Recorded evidence, inspected and not rerun

| Check | First export `341dd867e` | Final `8c12e3fab` |
|---|---|---|
| EditMode | 911 of 911 | 911 of 911 |
| PlayMode | 4 of 4 | 4 of 4 |
| Vulkan EditMode | **100 of 101** | 101 of 101 |
| Compile and shader errors | 0 | 0 |

- The one failure was `RootCushionsFollowTheGapPreviewAndReturnWithTheTree`. Its teardown caught `Destroy may not be called from edit mode` for the bark paint and its fitted mesh. The same test passes on the final SHA, and it is the only case whose result changed. The fix addresses the cause, and no test was edited.
- The total of 911 is consistent with L117's 905 plus the six floor tests.
- I compared every final warning list with the 272-line baseline: 0 new.
- I recomputed all 187 player file hashes with no mismatch. The manifest hash `c6df25c385b5d17cd708d4c54ef1f4ede2ed704a1cf2c41c274b6681a473ffa4` matches the build record, and the player identifies as the reviewed SHA.

## Recorded walks

| Walk | 1280 x 720 | 1920 x 1080 |
|---|---|---|
| Scenario 1, flat | 18 screens | 18 screens |
| Scenario 2, hill, rack 2 | 16 screens | 16 screens |
| Scenario 1, 49 fresh cuts | not run | 5 screens |
| Scenario 2, rack 3 | not run | 4 screens |
| Scenario 2, 58 hillside cuts | not run | 3 screens |

All seven walks record exit 0, 0 errors, 0 exceptions, a return to management and one lock release. Each has the four known messages about stripped URP passes. One interrupted 1080p session left two images in `views/partial1080/`. It was superseded by the full run and is not counted.

I viewed all 46 images at 1080p and 12 at 720p as contact sheets, and full-size crops of the gap previews and the hill waypoint:

- **Floor:** moss, needles, leaf drifts, debris and cut stumps are present and grounded. No pink material was found in any of the 80 images. The five 1080p layout records match L114 exactly, with 0 elevated pivots.
- **Spray and inspector:** Sitka 68 and beech 88 show the correct facts. Both sprays were recorded by management and appear on the bark.
- **Tablet and Work Plan:** the map, drawer and pin are readable. Work Plan lists the sprayed tree and shows 50.3 to 50.1 m²/ha in Scenario 1 and 54.9 to 54.8 m²/ha in Scenario 2.
- **Waypoint:** the compass points the shorter way when facing away and centres when facing the tree. The ground ring shows on the new floor in both scenarios. Clearing the pin was recorded.

In the gap preview, the orange paint stays in the air where the hidden tree stood. This is the documented existing design and is the same in both parents. It is not a regression.

## Findings

None is blocking.

1. **Low, not measured.** No frame times were recorded for the combined player. Each parent was timed separately, on different graphics hardware, so their costs cannot simply be added. The known Q preview hitch also remains. Time the default tablet, a root collar and the Q preview on L119 if the owner notices slowness.
2. **Low, visual, carried over.** The sharp moss cushion edge near the trunk in the Scenario 1 `collar` view and the repeated leaf groups remain. Both were disclosed for L114. Owner judgement applies.

## Limits

- I ran no Unity, build, server or player. Test and walk results come from saved summaries. Raw Unity logs, test XML and `Player.log` files were not in the evidence folder.
- The images are still frames. Movement, fades and flicker were not assessed.
- Reference stands were checked by code reading only. Windows was not tested.

Evidence: `~/ccf-scratch/unity-3d-floor-v1-review-and-combine/`

Executed-By: anthropic/claude-opus-5.6/medium
