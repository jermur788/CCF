# Independent review: woodland understorey in the rack walk · 31 December 2026

**Reviewed:** `d61c437015c6819e2d7281bc0a86e5a8ecb19396` (player code `4d94961e32d1792696435d46b524a81d1872c7e1`; only the handoff follows it)
**Base:** `6d148b4fa04f0e1db1146a2c110424b8d9441f20`
**Verdict:** APPROVED. There are no blocking findings and six notes.

I played the new and previous players with real mouse and keyboard input on a private display, at 1920x1080 and 1280x720. I took my own matched pictures, measured the drawn plants, and broke the feature on purpose in three test rounds. Every completed player run ended with exit 0, no exceptions, and a return to the Stand Map.

## Notes (none blocking)

1. **The balance of bracken and bramble has changed. This is for the owner to judge.** Leaf-covered ground is up 14 to 21% in the gap, closed, dense, hill and mixed-wood stands. Bracken is up by half to double, while bramble is down by a fifth to a third. The year-5 gap looks clearly denser, brighter and more bracken-led than before. The handoff gives cover figures for the gap only.
2. **Distant red rival rings stand out a little less.** Red ring pixels are 7% fewer over 23 matched views. In the two worst views, strongly red pixels fall by 26 to 29%, because the see-through red now lies over brighter green. The lines are still visible.
3. **No test covers the wheel-lean check.** I removed the lean part of the wheel-track check and no test failed. The delivered plants do stay clear of the wheel strip.
4. **No test covers drawing the ring over plants.** I removed that draw and no test failed. This gap is older than this change, and the packet did not ask for the test.
5. **Hard fern falls from 15 to 12 plants in the mixed wood.** This is a side effect of placement that the handoff does not mention.
6. **The stiff upright leaves on `bramble_edge_b` can be seen up close.** This is the known flaw already accepted for viewing.

## Measurements

| Check | Result |
|---|---|
| 2a. Crop Tree rings | Blue ring pixels new/old 1.019; visible ring arc 1.015 (23 matched views, three trees, four sides, 2.4 and 4.5 m) |
| 2a. Rival rings | Red pixels new/old 0.93 |
| 2a. Paint bands | Pixels new/old 1.03 |
| 2c. Closed stand | Still nearly bare: 57 of 1,600 m² under leaves (3.6%), was 48 m² |
| 2d. Feet on slopes | 1,200 random spots per plant: every root at least 7 mm below soil; deepest pivot 0.080 m; highest top 0.798 m |
| 2d. Wheel strip | Nearest real leaf point is 0.129 m outside it |
| 2e. Wrong kind | None. Every bracken and bramble centre is in a cell where the engine reports that plant |
| 2e. Zero cover | With reports altered to zero, 164 bracken and 82 bramble were drawn, none in a zeroed cell |
| 2e. Repeatable | Repeat visits gave the same layout, and it matches the builder's |
| 2f. Walking back, 5 to 34 m | No popping at either screen size. At 1080, the mean single-frame change beyond 20 m was 0.46 points (was 0.43) |
| 2f. Shimmer | Tiny-step flicker 3.49 levels (was 3.21); strongly flickering pixels 0.48% (was 0.56%) |
| 2g. Flowers | Bluebells 30 to 23, wood sorrel 46 to 44. Both now read clearly as their species; the old ones looked like leafy tufts |

The largest single-frame changes at the end of the walk back are a trunk entering the view.

### 2b. Bracken and bramble cover

Ground truly under leaves, in m² of 1,600, before to after:

| Stand | Bracken | Bramble | Either | Engine, each kind |
|---|---|---|---|---|
| Year-5 gap | 134 to 207 | 150 to 120 | 253 to 288 | 419 |
| Closed | 20 to 39 | 29 to 19 | 48 to 57 | 49 |
| Dense | 12 to 26 | 21 to 14 | 33 to 40 | 33 |
| Hill | 22 to 41 | 32 to 23 | 53 to 64 | 47 |
| Mixed wood | 71 to 123 | 90 to 67 | 154 to 181 | 168 |

By the packet's own reach formula, gap bracken goes from 230.8 to 299.8 and bramble from 228.9 to 271.5, against 418.6 reported.

**Section 8e is met.** The prescribed method is used, total cover stays close to the previous player, and neither kind exceeds the engine's figure. Note 1 records the changed balance.

## Deliberate breaks

| Round | Broken on purpose | Failing tests |
|---|---|---|
| A | Bramble edge plant left out of the report check; bracken foot widened; wheel-lean check removed | 5. The wheel-lean break was not caught (note 3) |
| B | Height limit raised to 0.95 m; wrong leaf picture; cover fill changed | 7 |
| C | Slope refusal switched off; old tint restored; ring-over-plant draw removed | 2. The ring draw break was not caught (note 4) |

The six changed old tests are sound and were not loosened. The per-kind height limit is backed by fixed heights in a new test, the list of retired art must match exactly, and the bramble checks now cover both bramble plants.

## Scope and files

- All eight models and six leaf pictures are byte-identical to the approved pack, and the pack's checksums pass.
- No file was deleted. The old art is kept. `Spruce.shader`, packages and project settings are untouched.
- Existing `.meta` identities are unchanged and there are no duplicates. Import settings are correct.
- Provenance is recorded. I found no personal names, handles, emails or home paths.
- The handoff is accurate apart from the omissions in notes 1 and 5.

## Not tested

- Laptop GTX 980M speed, which is a later step. Timings here are advisory.
- Windows.
- The full EditMode and PlayMode suites were not repeated; I ran the rack tests only.
- I did not reproduce the player's recorded folder checksum, because my listing format differs. Its build record names the reviewed code commit.
- Rings from views other than the 23 matched ones.

Evidence is kept outside the repository in the task's `review-1` folder.
