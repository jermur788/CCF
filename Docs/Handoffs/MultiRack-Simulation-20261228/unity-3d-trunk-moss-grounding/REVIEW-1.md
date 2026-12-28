# Independent review: connected moss from trunk to floor

- Reviewed: `83d12b5740e0cc6526518e6e71a9e7c2e978effe`. Its code is `12067cb6ea0d8a48f6332c6913dea526c0cc4540`; the later commit changes only the handoff folder (checked). Base: `68c70188de0806fc2fb8c661fc5c9f222901ad94`.
- Reviewer: Claude Opus 5.6, medium effort, standard speed, separate read-only thread.
- Players: Before L109 (`f845a52cd`), After L111 (`12067cb6e`). The build identity file matched the full SHA on every run.

## Result

The bark now runs on to the floor, the selection rule is sound, and marking and felling work. Two requirements are not met: the new cushions do not match the moss they sit on in shade, and frame time went up slightly but measurably.

## Blocking findings

### F1. In shade the new cushions look like pale stones against a dark tree foot (visual requirement)

**Seen.** Under canopy, on flat ground and on the hillside, the cushions are clearly brighter than the apron and bark around them. They have a visible rim. On hillside beech 95 a nearly black root edge meets bright cushions, a harder contrast at the soil than in L109. In a sunlit gap the same cushions blend well.

**Measured** from the 1920x1080 player pictures, cushion against the apron directly in front of it, linear luminance:

| Tree | Cushion RGB | Apron RGB | Ratio |
|---|---|---|---:|
| Sitka 76, front cushion | 77/98/39 | 57/76/33 | 1.70 |
| Sitka 76, right cushion | 78/99/40 | 51/63/29 | 2.44 |
| Oak 94, left cushion | 85/106/44 | 58/70/33 | 2.23 |

These are small hand-picked patches. Slope and local shadow account for part of the difference.

**Likely cause, from the code.** In `ForestFloor.shader` the floor branch darkens its colour near a tree (`cover.y`) and then applies the walk's reported light (`cover.b`, `cover.a`, down to 0.70/0.76/0.80). The `_Cushion > .5` branch skips both, and the cushion mesh carries no such data. The handoff's near-equal swatches (66/89/35 and 69/92/36) were rendered outside a walk, so they could not show this. I did not test a fix.

**Why it blocks.** The brief asks for one palette in sun and shade, cushions matched to their surroundings, and says a pasted-on look is not done. No automated test covers it.

**Steps.** Scenario 2, seed 7341, 40 x 40 m, two racks, 20% oak, 20% beech, no mature edge. Flat: enter Rack 1, press R twice, stand 1.9 m from Sitka 76 or oak 94 and look down 38 degrees. SteepMountainSide: do the same at beech 95.

**Suggested repair.** Give the cushions the same base shading and reported light as the floor beneath them, soften the rim, and compare cushion with apron in player pictures taken in shade.

### F2. Frame time rose measurably (performance requirement)

The builder reports this openly, and the raw samples support it. Comparing the mean of the two After medians with the mean of the two Before medians, per view, in each A B B A cycle:

| Resolution, cycle | Middle change | Slower views |
|---|---:|---:|
| 1280x720, cycle 1 (warm-up, unreliable) | +4.6% | 10 of 11 |
| 1280x720, cycle 2 | +0.7% | 10 of 11 |
| 1280x720, cycle 3 | +1.5% | 9 of 11 |
| 1920x1080, cycle 1 | +1.3% | 7 of 11 |
| 1920x1080, cycle 2 | +1.6% | 10 of 11 |

The builder's pairs at equal GPU clocks agree: 37 of 43 slower, by a median of 0.15 ms at 720p and 0.21 ms at 1080p. Pooled p95 hardly moved. A player is unlikely to feel this. It blocks only because the brief says "no measurable frame-time regression". The owner could instead accept about 1%.

**Places to look (not measured).** All cushions are one mesh, about 28,200 triangles in the handoff's stand, with no distance limit and no part-by-part culling. It is drawn in the depth pass and the colour pass. Every floor pixel also samples the new mask, including pixels far from any root.

**Steps.** Recompute from the `before*-bench` and `after*-bench` JSON files.

## Notes (not blocking)

- **N1. Older moss mounds now stand out more.** Rack scatter mounds use the new olive, but ordinary floor moss keeps its duller colour. By Sitka 76 the large mound went from 72/86/41 to 71/94/36 (saturation 0.52 to 0.62) while the floor moss beside it stayed at about 55/67/34. It used to blend in; now it reads as a bright green boulder. Fix this with F1.
- **N2. The shader half of the selection test only checks source text.** It caught the removed guard, but would still pass if the shader drew the wrong amount of moss on a selected tree. The property values it relies on are tested directly on real models. The player pictures cover the rest today.
- **N3. The gap preview rebuilds the whole mask and mesh on each toggle.** This is one-off work, not per frame. The mask can reach 4096 x 4096 on the largest woods. I did not time that toggle.

## Checked and found good

- **Selection.** One decision drives bark, apron and cushions. All five mossy trees I walked up to (52, 61, 76, 94, 95) had a collar, and all three clean ones (58, 65, 79) had none. Mossy and clean trees mix naturally at mid distance, with no stamped rings.
- **Bark to floor.** Bark moss reaches the soil and the apron fades out unevenly. The old floating bands are gone.
- **Hillside.** No floating or flicker in the five of my six walking frames that I examined. One frame has a full-width step from screen-capture tearing; the L109 capture shows the same.
- **Marking.** On oak 94 with real input: aiming low, E Inspector, crop paint and its ring, right-click clear, fell paint, gap preview, restore. After felling and returning there was a stump and no leftover collar.
- **No colliders** on the collar or cushions, and no per-frame rebuild: `LateUpdate` rebuilds only when marked dirty.
- **Tests.** The records show 924 EditMode, 4 PlayMode and 18 targeted passes. The four deliberate breakages failed 13, 2, 1 and 1 tests, as claimed.
- **Scope.** Only `Assets` and the handoff folder changed. No forestry, light, growth, bridge data, save, scene, package or settings change. The three new `.meta` files have unique GUIDs. Commit identity and trailers are right, `git diff --check` is clean, and I found no private paths or names in the diff. "Racks" wording is right.

## What I ran and what I relied on

**Ran:** nine completed player walks in woods the builder did not use, with real keys and mouse. After: flat, hillside, marking and revisit at 1920x1080; sunlit gap and the Scenario 1 replica at 1280x720. Before: flat and hillside at 1920x1080; gap at 1280x720. All exited normally with zero exceptions and only the four known post-processing warnings. Two earlier marking walks also exited normally, but my script pressed the wrong key for the fell mark, so I corrected it and ran again.

**Inspected:** the full code diff, all 12 comparison sheets, the test and breakage records, and the raw timing samples.

**Relied on:** the builder's compile, test, build and timing runs. I did not repeat them.

## Limits

- One Linux machine and one GPU. Windows is untested.
- Before and After positions differ by up to about 0.4 m in my walks. In the After hillside walk my route stopped short of Sitka 76, so that pair is not comparable.
- I did not walk along worn wheel ruts myself. For ruts I relied on the builder's rack sheets, which look right.
- I did not run each view at both sizes, and took no new timings.
- Habitat, wolf and forked forms were not checked close up.

INTEGRATION DECISION: NEEDS CHANGES
