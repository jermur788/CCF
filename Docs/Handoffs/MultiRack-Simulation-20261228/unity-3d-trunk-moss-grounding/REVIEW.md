# Re-review: connected moss from trunk to floor, after the repair

- Reviewed: `376e0b675392db4a3c0cadf7169359034f366747`. Its code is `713aab2ab78581fe1f9b69435775b1c08176bee2`; the last commit changes only the handoff folder (checked). Previously reviewed: `83d12b5740e0cc6526518e6e71a9e7c2e978effe`. Base of the lane: `68c70188de0806fc2fb8c661fc5c9f222901ad94`.
- Reviewer: Claude Opus 5.6, medium effort, standard speed, separate read-only thread.
- Players: Before L109 (`f845a52cd`), After L112 (`713aab2ab`).

## Result

**The visual repair is good. The only thing still blocking is the small frame-time rise (F2).** If the owner accepts that cost, I found nothing else that should stop this work.

| Item | Status |
|---|---|
| F1, pale cushions in shade | **Fixed** |
| N1, bright older mounds | **Fixed** |
| N2, selection test read source text only | **Fixed** when tests run with graphics |
| F2, frame time | **Still open, blocking** |
| N3, preview toggle | Still a note, now with a measured cost (R1) |

## Visual findings

**F1 is fixed.** I went back to Sitka 76, oak 94 and beech 95 in seed 7341 on flat ground, and to all three trees' surroundings on the steep hillside. The pale, stone-like cushions and their rims are gone. Cushions now take the same shade and reported light as the floor under them. The builder's luminance ratios fell from 1.76, 2.57 and 1.92 to 1.06, 1.23 and 1.13. Those are hand-picked patches, but my own pictures agree with them. The new lighting test fails when the floor colours are removed.

**N1 is fixed.** The large mounds by Sitka 76 and oak 94 blend with the floor moss again, in shade and in the sunlit gap.

**The ordinary floor still looks as it did at the base.** I compared 60-pixel tiles in the lower part of five matched L109 and L112 views. The median change was 0 to 1 level out of 255, and 0 in the green tiles of the four views with more than one such tile.

**No pop, float or hole seen.** I walked up to hillside beech 95 from 13 m and backed away to 16 m. In the 24 frames I examined, the feet of nearby trees stayed joined to the ground. By calculation, the largest sinking step is about 2 cm at 10 m, roughly 2 pixels at 1080p. Some moving frames show a full-width step from screen-capture tearing, as in the first review.

**Preview.** Marking Sitka 76 and pressing Q removed the tree and its collar. Pressing Q again restored both. The restored picture matched the original apart from about 135 slightly changed pixels in an 800 x 550 area.

## F2. Frame time is still slightly higher (blocking, performance requirement)

The builder reports that the timing rule fixed in advance failed at 1080p. I recalculated it from the raw samples and agree.

| Size | Pairs at equal GPU clocks | Slower | Middle change |
|---|---:|---:|---:|
| 1280x720 | 2 of 22 | 0 | -0.15 ms |
| 1920x1080 | 10 of 22 | 10 | +0.135 ms |

- At 1080p the change is within the L109 noise, but every matched pair was slower, so the second half of the rule fails.
- At 720p two pairs are too few to show a pass. Over all 11 views, 8 were slower at each size, by a median of 0.17 ms at 720p and 0.19 ms at 1080p.
- The 1080p cost was 0.21 ms in L111 and is now about 0.135 ms, or 0.6 to 0.7% of a frame. A player is very unlikely to notice it.

It blocks only because the brief asks for no measurable regression. **What remains is a choice for the owner:** accept about 0.14 ms at 1080p, or ask for more work on the floor shader. The builder's probe points to the extra work on every floor pixel as the main cost.

**Steps.** Recalculate from the `before1`, `after1`, `after2` and `before2` benchmark JSON files, using only neighbouring pairs whose six sampled GPU clocks are equal.

## New notes (not blocking)

- **R1. Each press of Q now causes a short hitch that L109 did not have.** At 1920x1080 in the seed 7341 wood, the slowest frame after each of six presses was 69 to 74 ms in L112 and about 25 ms in L109. The normal frame was about 23 to 24 ms in both. So this work adds roughly 45 ms, once per press. The handoff gives the hitch but not the L109 figure, so a reader could blame the older preview code. Rebuilding only the moss around the changed trees should help. Larger woods may be worse. *Steps:* mark Sitka 76 to fell, press Q repeatedly and compare the slowest frame in each build.
- **R2. The cushions are now hard to see as raised tufts in deep shade.** At Sitka 76 they almost merge with the apron. They remain faintly visible at beech 95. This is much better than pale stones, but the owner may want slightly more relief.
- **R3. No automated test covers the light lookup used by the older mounds.** The new test covers the root cushions only. The mounds rely on the player pictures.
- **R4. The rendered half of the selection test runs only with graphics.** Headless runs still check source text and property values. The handoff says so.

## Other checks

- **Walking cost.** The builder timed only standing views. I timed walking at 1920x1080 without presenting frames. The once-per-metre cushion update caused no regular spikes: in six L112 passes, the 99th percentile was within 1.1 ms of the 95th. One frame in one pass took 42 ms. I did not find its cause. The update reuses its lists, so I expect no regular garbage, but I did not profile memory.
- **Refresh order.** The floor's shade and light are written before the cushions are rebuilt, and a rebuild also resets the distance update.
- **Other users of the floor shader.** The simplified light formula is equivalent to the old one for the data the floor writes. Materials outside the rack walk keep their older path. I checked this in code, not in those scenes.
- **Scenario 1.** The replica wood opened and looked right. The builder had not walked it with L112.
- **Records.** 926 EditMode, 4 PlayMode and 20 targeted tests passed. The five deliberate breakages failed 15, 2, 1, 1 and 1 tests, as claimed. The build shows no new warnings.
- **Scope.** `git diff --check` is clean, and I found no private paths or names in the text diff from the base.

## What I ran and what I relied on

**Ran:** eight player walks with real keys and mouse. L112 at 1920x1080: flat shade, hillside, hillside approach and retreat, preview toggle, and timed walking. L112 at 1280x720: sunlit gap and the Scenario 1 replica. L109 at 1920x1080: timed walking. All exited normally with zero exceptions and only the four known post-processing warnings.

**Inspected:** the repair diff, all 13 updated picture sheets, the test and breakage records, and the raw timing samples.

**Relied on:** the builder's compile, tests, build, 59 walks and standing-view timings. For felling and the return visit I relied on the builder's pictures. For L109 and L111 close-ups I used pictures from the first review.

## Limits

- One Linux machine and one GPU. Windows is untested.
- I took no new standing-view timings. My walking runs were not alternated or matched for GPU clock, so they show spikes, not a small average difference.
- Camera positions differ slightly between builds in my close-ups. On the hillside my route to oak 94 stopped short, so I saw that tree only from beside beech 95.
- I examined a selection of the walking frames, not all of them.
- I did not time the preview toggle in larger woods.

INTEGRATION DECISION: NEEDS CHANGES
