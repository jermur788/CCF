# Independent re-review of the rack walk

Reviewed `6b219256f3af12b56c0374f0821c1221e1fbb8d3` against `c9390ab085648cbae0b9445ef77037000c2d97a4`. The last commit changes only the handoff and a picture. The L64 release code is `8926410b105efa83d2e346986a2950758c070adc`.

## Blocker checks

**Open competitor list — fixed.** In the second half of Rack 1, I marked Tree 31 with C, clicked its trunk to open the list, equipped C and marked Tree 42. Tree 31's card and numbers disappeared. Tree 42's guide and rings appeared without Escape. The server returned Trees 45, 39, 35, 29 and 46. Compare the same view in `runs/mark/b-second-marked-with-list-open.png` and `d-second-list-open.png`.

- With Tree 42's list open, spraying 45 left 39, 35, 29 and 46 ringed. Trying C on 45 left it marked to fell and the list open. U twice undid 45 and 42, closing the list and returning the guide to 31. I marked 42 again, reopened its list, sprayed 45 and right-clicked 45. All five returned. Right-clicking 42 closed its card and returned to 31.
- In a separate look-only walk, Tree 65's rings and numbers appeared only while its card was open. Escape removed them.
- Both L64 Linux Vulkan walks used fresh real Woodland Map servers at 1280×720. Each exited 0, released its lock once and logged 0 exceptions. Each retained the four known depth-of-field and Panini warnings. I inspected all nine marking screenshots and all three look-only screenshots.

**Minimum width test — fixed.** At `Assets/ForestPrototype/Bridge/Resources/RackRing.shader:58`, substituting `float drawn = own;` failed `RackRingTests.AFarRingIsNeverThinnerThanAPixel` at line 155. The separate Vulkan run of `RackRingPicture.Measure` exited 1 at 1280×720 with a minimum of 0.055 pixels. Restored, it exited 0 with minima of 1.486 pixels at 1280×720 and 2.231 at 1920×1080 across 12 views per size. The headless check depends on the exact shader text. Together with the separate check of the actual rendered line, it adequately covers this regression. Keep running both when the shader changes.

## Regression checks

- In a single deliberate break run I also changed `Assets/ForestPrototype/Bridge/RackRelease.cs:34` to close the list only when its own mark is lost. Five stand tests failed on the stale card, covering a new mark, late ranks, Undo, clearing and marking again, and refresh. With the shader failure that made **16 passed, 6 failed, 0 skipped, 0 inconclusive out of 22**. The stand tests use real session proposals, confirmations, list clicks after aiming, HUD updates and mesh vertices. The HTTP responses are simulated.
- Restored Unity 6000.6.0f1 EditMode suite at the review target, **508 passed, 0 failed, 0 skipped, 0 inconclusive** including all nine new stand cases. Zero compiler errors. All 266 distinct complete compiler warning lines appear among the base run's 272 and match the repaired builder run.
- The three-selection test returned from C to B to A. Eight additional assertions on the committed `RackRelease` class passed outside Unity with unrelated types stubbed. These covered clearing an older mark, a nonliving history entry, 1,000 A/B selection cycles, clearing and marking again, and duplicate additions. The stack can store repeated visits. Restoration skips empty snapshots and filters by current living marks. No duplicate active entries or stale returns appeared. The session rejects a refresh that changes the set of markable trees.
- Whole branch from `334cfe6a6decea159834dfc8ca572a623dc50b61` passed the file fence, privacy and whitespace checks. All 24 asset files concern rings, release indicators, daylight or their tests. Six files belong to this handoff. All six commits carry Executed-By trailers. No engine, save or ranking changes.

## Findings and limits

**Note — EditMode material diagnostics.** Run the nine cases in `Assets/ForestPrototype/Editor/RackStandTests.cs:150`. Once per case, `Assets/ForestPrototype/Bridge/RackGround.cs:51` requests a renderer material outside Play mode. Unity warns that this can leak materials. The test explicitly tolerates that message at lines 127–132. Both repaired suite logs contain nine such messages, versus zero in the base and first build. Qualify “no new warning” in `BUILD-HANDOFF.md:33` as applying to compiler warnings. No player leak was established.

No blocking findings remain. Late ranks, a changed mark on refresh and Undo restoring a Crop Tree under another list were exercised in EditMode only. No live tree death, Windows, other GPU, separate memory profiling or repeat of the unchanged performance, brightness and steadiness measurements. Evidence is under `Unity3D-Rings-20261225/rereview`. All probe edits were reverted, the feature checkout was clean at the target, and all review processes exited and temporary licence copies were removed.

## First review history

The first review requested changes for two blockers.

Reviewed `c9390ab085648cbae0b9445ef77037000c2d97a4` against `334cfe6a6decea159834dfc8ca572a623dc50b61`. The last commit adds only the handoff and four images. The release code is `8856b5b27446306dc70eb35ca5f9221c2b6e5b83`.

### Scope and checks

- Both checkouts started clean at the review target. All 24 files are within the fence, with 19 under Assets and five in the handoff. The four commits have Executed-By trailers. Privacy and whitespace checks passed. No changes to the engine, ranking, forestry rules, saves, protected stands, packages, project settings or tools.
- Unity 6000.6.0f1 with URP 17.6.0, full EditMode run on the review target. **499 passed, 0 failed, 0 skipped, 0 inconclusive, 0 compiler errors.** The supplied base run passed 457/457. Both supplied logs have 273 distinct compiler warning lines. The 272 complete lines match exactly. Each extra fragment duplicates a complete CS0618 warning at ForestSceneBuilder.cs:202 or ForestryAssetSetup.cs:183. The warm review compile emitted 266 distinct warnings, all in that same set.
- All 30 model cases passed. The longest crown extent was 0.997 to 1.322 times the ring radius and the mean across 24 directions was 0.617 to 0.979. The ring follows the supplied radius with a minimum clearance around the stem. Irregular crowns leave space inside it on some sides.
- The release state belongs to one stand. Refusals skip confirmation, stale responses are checked against the fence, and refreshed ranks and rival lists are replaced together. Opening a list in a look-only walk does not start a release. The half guide can add another Crop Tree without rewriting the engine's ranks.
- Walking does not change the mesh cache key. The ring mesh and material are allocated once per stand, as before. The standalone walk exits the process. The daylight test restored fog, sun and ambient values and removed the volume. The shader is loaded from Resources.

### Findings

**Blocking — an open competitor list hides every competitor of the newly marked Crop Tree.** `Assets/ForestPrototype/Bridge/RackStand.cs:543` starts the new release but leaves the former tree in `listed`. Line 308 gives that list exclusive control of the rings. Line 678 only closes it if its own tree loses its mark.

1. In the starter woodland, second half of Rack 1, mark Tree 31 as a Crop Tree. Left-click its marked trunk to open its competitor list.
2. Keep the list open, equip C and mark Tree 42. Wait for the blue ring and the draft count to change. Tree 31's card stays up. None of Tree 42's five distinct competitors (45, 39, 35, 29, 46) has its competitor ring.
3. Press Escape without moving. Tree 42's guide and rings appear immediately. Compare `review/runs/new/e-second.png` and `e2-closed.png` in the verification evidence.

Close or retarget the previous list when a different Crop Tree mark succeeds. Keep the list on a refused mark. Exercise the actual confirmation and open-list path in a regression test. The simulated walk in `Assets/ForestPrototype/Editor/RackReleaseTests.cs:47` repeats the release logic and takes the listed tree as a test argument, so it misses this transition.

**Blocking — the minimum-width test passes with the shader clamp removed.** `Assets/ForestPrototype/Editor/RackRingTests.cs:149` checks the default property and lines 150–152 check depth settings and the absence of a time variable. In `Assets/ForestPrototype/Bridge/Resources/RackRing.shader:58`, replace the calculation with `float drawn = own;` while keeping the property. Run `RackRingTests.AFarRingIsNeverThinnerThanAPixel`. It passed even though a projected half-width of 0.1 pixel now yields a 0.2-pixel stroke at 720p. This is a false pass in the check for the original flicker mechanism. Require a regression check that fails when the shader stops applying the minimum, ideally measuring a far line in a rendered view. The submitted shader itself applies the clamp.

**Note — release history only goes back one selection.** `Assets/ForestPrototype/Bridge/RackRelease.cs:27` and line 49 replace and then consume a single previous selection. In free marking, start A, B and C in order, then clear C and B. B returns after C, but A does not return after B. Opening A's list selects it again. The brief does not require an unlimited selection history.

### Release walks and visual evidence

Both Linux Vulkan players ran at 1280×720 on separate real Woodland Map servers with fresh data, in the second half of Rack 1. Each completed walk exited 0, released its lock once and logged 0 exceptions. An earlier L56 comparison was interrupted before marking and rerun. Its log is retained separately. Both releases report the same four warnings about unused depth-of-field and Panini passes. Neither reported a missing ring shader.

- With no list open, mark Tree 31 with C, then spray Tree 24 with the orange can. Both servers had four remaining rivals (33, 32, 41, 26). L56 lost their indicators. L63 showed all four. U restored five, as did spraying 24 again and clearing it by right-click.
- After the open-list case above, spraying Tree 45 left four competitors for Tree 42. Their rings persisted even as the guide returned to Tree 31.
- Inspected before and after screenshots and sampled ten frames each standing, turning and walking per player. Thin strokes stayed visible between stems. Trunks and vegetation occluded them naturally. No obvious pulse or new bark or foliage flicker in these samples. The distant hedge and trunks were clearer. In the central 520 by 540 pixel crop after spraying, stationary 5th, median and 95th percentile luma rose from 43, 70, 152 to 47, 78, 178 on a 0–255 scale. No pixels were at or below 4. Mean absolute change between stationary frames was 0.14 and 0.18 respectively. Motion samples used real input and were not frame-aligned.

### Deliberate breaks and limits

One combined EditMode probe ran 21 ring and release cases. Restricting competitor rings to HalfRival caused nine failures. Scaling stroke width with radius caused one. Removing the shader minimum escaped detection. **Two of three breaks caught, 11 passed, 10 failed, 0 skipped, 0 inconclusive.** Evidence is under `Unity3D-Rings-20261225/review`, including `logs/deliberate.diff`, test XML, player logs and screenshots.

Source and tests covered look-only, returning walks, late ranks, the repair step and daylight restoration. Refusals and the three-selection history note were inspected in source. No live fault injection, same-process scenario switch, opening lesson, Windows, other GPU, repeat frame-time rounds or separate memory profiling. A new process starts with fresh release state. A partly released tree from an earlier walk can be selected again through its list.

All temporary breaks were reverted. The restored run passed 21/21 with zero failures, skips or inconclusive results. The feature checkout was clean at the reviewed commit. Temporary licence copies were removed.

INTEGRATION DECISION: APPROVED
