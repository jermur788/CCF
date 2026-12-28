# Independent review: Unity 3D Forest Floor Overhaul V1

INTEGRATION DECISION: APPROVED

- Reviewed source: `9d0af815ff78a60e87415d8534167fa9fcba50a9`
- Range: `9684229f3fa28fe57c9344b7428c74ff79095c20..9d0af815ff78a60e87415d8534167fa9fcba50a9` (3 commits, 16 files)
- Branch tip `3e07260b281820afce47883fd6a7fb81a3de7009` adds only `HANDOFF.md`
- Player: `CCF-S1-20261228-L114-9d0af81-Linux-x64`
- Reviewer: fresh, read-only for source and existing evidence. Only this file was added.

No blocking findings. The approval covers this SHA alone. It does not cover a combination with the separate tablet branch, and it does not replace the owner's visual acceptance.

## Results

| Check | Result | Basis |
|---|---|---|
| Code boundaries | PASS | Diff read in full. Presentation code, one shader and tests only. No scene, prefab, package, project setting, 2D, simulation, save or bridge contract change. |
| Reference stands | PASS by code reading | The new floor layer is created only by `RackGround`. Without it, scatter keeps its old meshes, material and moss scale. The shader's other branch keeps its old calculation. Not run live. |
| Protected branches | PASS | On origin, `integration/unity-3d` is `acaa375c8`, as the handoff states. No integration branch was touched by this review. |
| Privacy | PASS | No personal name, handle, host path or secret found in the added lines or handoff commit. |
| Compile | PASS from records | Unity 6000.6.0f1. 0 compile errors, 0 shader errors. The 272 distinct warning lines match the retained moss-lane list once line numbers are removed, and none names a changed script. 0 new warnings. |
| EditMode | PASS from records | 932 of 932 on the exact source SHA. |
| PlayMode | PASS from records | 4 of 4 on the exact source SHA. |
| Player package | PASS | All 187 file hashes recomputed. Manifest hash `c82a967e84c0ad7c07af9e13241678a2a81f8c9ee244c566b72861116ab0e8a1` matches the build record. |
| Colliders, aim and paint | PASS | The new pieces are drawn as instanced meshes with no GameObject or collider. Confirmed live on both scenarios, below. |
| Scenario 2 slope grounding | PASS | Live images, cut stumps and elevated-pivot count, below. |

## Live walks on L114

1920 x 1080, Vulkan, normal presentation, a real isolated management server and disposable data. One player at a time under the shared Unity lock, with no other Unity process running.

| Walk | Observed |
|---|---|
| Scenario 1, flat | 7 views. Aimed at Sitka 68, inspected with E, sprayed with X, and management recorded pending fell. F, Q preview and restore, walking, sprint and jump input, F10 return. |
| Scenario 2, hill, rack 2 | 5 views over oak, beech and Sitka ground. Q preview, F, E, walking and F10 return. |
| Scenario 2, aim repeat | Trees 90, 91 and 81 stayed selected at 14, 26 and 34 degrees down. All three sprays were recorded by management. |
| Scenario 2, harvested rack | 58 fresh cuts. Trees, stumps and regeneration matched after save and reload. Tablet pin set. Crossed the slope both ways. |

All four walks exited with code 0, returned to management and released the walk lock. Every `Player.log` had **0 exceptions and 0 assertions**. The only shader messages were the four stripped post-processing warnings that L112 also prints. Each opening layout logged 0 elevated scatter pivots, and layout hashes matched the recorded candidate runs. No error-magenta pixels were found in the new images.

In the first hill walk, the spray on tree 91 was not recorded. The review script had pressed X again, which put the spray can away. Pressing X once and repeating the same three trees recorded all three. This was a script error, not a product fault.

On the slope, leaves, sticks and moss follow the ground. The inspected stumps meet the soil and their cut faces stay visible. No floating pieces were seen in the inspected frames.

## Performance, recomputed from raw records

Eight matched views, L112 against L114, GTX 980M.

| Measure | Result | Limit |
|---|---:|---:|
| Median of paired median changes | +0.73 ms | +2 ms |
| Median of paired p95 changes | +0.50 ms | +3 ms |
| Worst median change (oak litter) | +1.22 ms | +2 ms |
| Worst p95 change (oak litter) | +1.32 ms | +3 ms |
| Player VRAM, every view | +10 MiB | +300 MB |
| Scatter drawing, 32 still and 32 refresh calls | 0 B managed | 0 B |

L114 ran warmer than L112 in every pair, so these timings are unlikely to flatter the candidate.

## Findings

None is blocking.

1. **Low, combination risk.** The separate tablet branch also edits `ForestFloor.shader` and `RackStand.cs`. Reproduce by combining the branches. Rebuild and recheck root shading, inspection, tablet selection and waypoints before accepting the combined result.
2. **Low, existing issue.** Q preview still hitches. On the flat walk, the longest frames were 120.88 and 120.70 ms here, against 118.34 and 115.85 ms in the L114 record and 115.89 and 114.40 ms in the L112 record. Reproduce by pressing Q twice after marking a tree. These are single samples, so they do not show a regression.
3. **Low, visual.** Rack centres remain smooth at a distance. A sharp cushion edge remains near the trunk in the Scenario 1 `collar` view, and leaf groups repeat under beech. The handoff discloses all three. Owner judgement applies.

## Limits

- The full test suites and the build were not rerun, as instructed. Their summaries and warning lists were inspected. The raw Unity logs and test XML were not in the inspected evidence folder.
- Performance was recomputed, not measured again. The timing samples are short and stationary. The 0 B result covers the scatter draw path on its calling thread, not the whole player.
- Extra loading time from building the floor layer was not measured.
- Fade transitions were not assessed continuously in motion. Jump height was not measured.
- Windows was not tested.

Executed-By: anthropic/claude-opus-5.6/medium
