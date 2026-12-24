# Independent review of the Scenario 1 rack walk

Reviewed `feat/unity-3d-s1-perf-and-twocell-fix-20261224` at `e18f7b0d96d75789f4b5838591b043030cc7aec2` against base `02981886c68197c67b89ccf5032f3be5fd73fbd3`. The code commits are `1ab019330`, `4fbbb8129` and `7d62e1f699b5c012c96caa681b0d7c7c0336a528`. This is a G2/G3 review before integration.

## Findings

No blockers. Three notes for interpreting the results.

- **Low — camera scope.** `RackDepthFirst.cs:29–39` checks the camera type only. Add a second Game camera during a rack walk and it also gets forced depth priming. I found one camera in ForestTest and no second one created by the walk. URP ends rendering through a disposal scope, and disable also restores the renderer. I did not inject a rendering failure.
- **Low — positioning.** `BENCHMARK.md:38` holds for all 66 main timings. In the extra copy-enabled runs, 17 of 30 positions missed by over 0.18 m. Compare the gap target (10, 17.6) with the recorded X and Z in `raw-base-1920x1080-r2-starter_gap-0/bench.json` for the worst case, 0.37 m.
- **Informational — ambiguous grids.** At `RackRegeneration.cs:118–143`, change the bad X in the original pair to 11.23 m instead of 36.25 m. Both readers ignore the pair with null size. The first cell can fit a different grid within the 5 mm tolerance, so it still votes. Giving 2.5 m explicitly keeps the good cell. This fits the competing-grid fallback.

## Floor and behaviour

Fresh Unity 6000.6.0f1 EditMode run, 443 passed, zero failed, skipped or inconclusive. The four regression cases fail in the old-reader XML and pass here. They check both orders and axes, the survivor, odd count and decoration rule. I also ran 36 inputs per release assembly, including negative indices, sign changes, a bad duplicate, distant cells and conflicting grids.

I replayed the original pair on the base player. Its only extra site was the bramble at (10.199, 4.876). On final, bad X first and a negative Z last each gave one survivor, one odd cell and exactly the single-cell control's 468 sites (`B5035E81`). The legacy walk has no regeneration report.

Both live players marked and undid MA-A-0046, returned the walk and left regeneration unchanged. My first base attempt toggled C off before clicking. I corrected the input and repeated both walks. Zero exceptions across 124 builder and 16 review Player logs. All 15 completed review launches exited cleanly and released once. One interrupted timing launch produced no result and was rerun.

## Visual review

I compared all eight handoff pairs and 16 pairs from my 720p release walks. I saw no missing plants, holes, shadow jumps or loss of moss, stumps, paint or lighting while standing, walking, turning quickly and looking down at the edges. All three cans and both Field Tablet orientations looked intact. I found no separate tape tool to exercise. These were sampled frames on Linux Vulkan. Windows and continuous frame-by-frame playback remain unverified.

The shadow check extends off-screen bounds along the sun with more drop than the current relief needs. The solid material pass tests passed. Rechecking 46 averaged 720p images gave a largest 8×8 block change of 1.97 out of 255.

## Timing

The base profile predates edits. I matched all 96 main and copy-enabled medians to frame logs. The five retained runs per player, size and view support the stated 19–32% reduction. The layer replaces acquire and present while keeping draw submissions. These figures measure throughput without desktop presentation. The smaller copy-enabled gains are disclosed. Dropping the cooler first round on both sides was a disclosed decision made during testing. Including it changes the 720p gains by less than half a percentage point.

My 1280×720 release sample used the same layer, an untimed visit then five seconds per view, base then final and the reverse. GPU temperature was 87 °C, clocks 835–986 MHz. Both rounds favoured final.

| View | Base ms, rounds 1 and 2 | Final ms, rounds 1 and 2 | Median reduction |
|---|---|---|---|
| Gap | 14.064, 17.559 | 12.061, 12.595 | 22.0% |
| Canopy | 11.223, 12.573 | 9.873, 9.933 | 16.8% |
| Dense | 14.168, 15.575 | 10.880, 11.119 | 26.0% |

All 31 changed files are in scope. All four commits carry the builder trailer. No private names, machine names, absolute home or media paths, new player terminology or hand model found. Evidence is under `Unity3D-S1Perf-20261224/review/`. No merge or post-integration verification performed.

INTEGRATION DECISION: APPROVED
