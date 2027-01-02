# Task 5 review: matched beech and oak saplings

Independent review of tip `52fd4c107`, code `0e90b7f6d`, base `57528d80d`. Player L05-0e90b7f, real Stand Map server, real keys and mouse, 1920x1080 and 1280x720.
Evidence: `~/ccf-scratch/shift-3d-polish-20270102/review-task5/` (shots/, logs/). 22 completed player runs, 0 exceptions.

## Verdict: NEEDS CHANGES (one blocking finding, small repair)

## Findings

| # | Level | Finding |
| --- | --- | --- |
| B1 | Blocking | Both species change colour between hand or pouch and ground. Details below. |
| N1 | Note | The stem turns when the hand lets go. The hand follows the planting direction, while drafts and living stock always use yaw 0. Seen live as roughly 15 to 20 degrees facing near north. By the code it could reach half a turn facing south (not run). Every planted stem of a species also has the same orientation. |
| N2 | Note | On bright ground the beech is a green, leafy 0.95 m young tree after ONE year (engine 0.60 to 0.95 m). The handoff's "both still have winter buds" at Year 9 holds only for its own site. Size follows the engine and it is not orange. |
| N3 | Note | Living oak on moss is very hard to see from standing height, worst at 720p, because it has no ring after Execute. Real size and no tint were requested, so this is for the owner to judge. |
| N4 | Note | One oak bud shows through the right sleeve when looking down at the pouch. |
| N5 | Note | By code, the held-tool shader applies no haze and the stems cast no shadow, unlike the young forms they replace. No visible fault seen within about 4 m. |

### B1 in detail
- `RackPlantingStock.Seat` puts a MaterialPropertyBlock (`_Planted`) on planted stems. Pouch and hand stems have none. Mesh and material are shared, but the block alone changes the shading.
- Controlled Unity render (same mesh, pose, camera and light, block on or off): beech mean RGB .470/.381/.310 becomes .456/.363/.282, oak .403/.316/.242 becomes .385/.292/.207. Blue drops 9% and 14%. Mean colour difference (dE76) 2.8 and 3.5, 90th percentile 5.4 and 6.5.
- A block holding an unrelated value gives the same shift, and block against seated differs by 0.01 or less. So the cause is the block, not the depth setting. A lost sky reflection outside the SRP Batcher is likely but unproven.
- Turning the plant 20 degrees moves blue by 0.0025 or less, so N1 does not explain it.
- Live at 1080p, oak twigs go from RGB 121/92/65 in the hand to 122/90/56 one sampled frame later in the ground. At 720p, 122/93/67 to 115/85/56. Grey-tan turns redder. I noticed it before measuring. See `colour-hand-vs-ground-1080p.png`.
- The brief fails on "any visible model, scale or colour mismatch between pouch, hand and ground".
- `SameStockFromBagToHandToDraftToLivingTree` cannot see it: it compares material references and `_BaseColor`, not the drawn colour.
- Suggested repair: draw every use the same way, for example by giving pouch and hand stems a block with `_Planted` 0. Add a test that compares rendered colour. Carrying the hand's yaw into the draft would also settle part of N1.

## Requirements

| Requirement | Result |
| --- | --- |
| Same model in pouch, hand, plan, living, both species | VERIFIED live at both sizes |
| Same real size | VERIFIED. Living log 0.537 m beech, 0.497 m oak; tests hold every use within 1 mm |
| Same colour | FAILED, B1 |
| No oversized orange bush | VERIFIED, fresh and at every year viewed |
| Sheltered plan and living | VERIFIED. No twigs through the opaque tube; the stem inside cannot be seen live, so its fit rests on tests |
| About one year on | VERIFIED. Shade: bare, beech 0.57 m, oak 0.50 m. Bright: beech 0.95 m in leaf, oak 0.54 m bare |
| About four years on | VERIFIED. Shade: still bare, 0.63 and 0.51 m. Bright: green and leafy, 2.00 and 1.20 m |
| No abrupt jump | VERIFIED for size: drawn height meets engine height at 0.9 m. Bare to leafy happens in one step (N2) |
| Undo and lift | VERIFIED at both sizes, each removed exactly one order |
| Leave and re-enter with a plan | VERIFIED, both sizes |
| Save and reload | VERIFIED through the server's save and load: saplings identical, then drawn correctly in a new walk |
| Slopes | VERIFIED on Rolling Hills, both species living, beech planted live, about 30% between neighbouring plants. No float or exposed collar seen |
| Draw order | VERIFIED. Trunk hides the beech behind it, stepping aside reveals it, kit in or out; stems sort with pouch and glove. Oak was seen only beside its trunk |
| Bright light | NOT VERIFIED by me at light 1.0; the builder's captures only. My brighter site was the open rack |
| Frame time | Recomputed from the builder's raw logs: 162.7 to 160.0 ms (720p), 189.6 to 186.5 ms (1080p). No regression shown; short runs, not repeated by me |
| Imported files | VERIFIED. All 8 match SHA256SUMS and pack commit `7213a9f4f` |
| GUIDs and .meta | VERIFIED. No duplicate GUIDs, every asset has its .meta, only permitted paths changed |
| Builder's gates | INSPECTED raw XML at the code commit: EditMode 1,314/1,314, affected 500/500, PlayMode 30/30. Warnings match the base list |

## Do the tests fail when matching is broken?
Ten overlays visible only to my Unity process, RackSpadeTests and RackPlantingTests (106 tests):
hand scale, pouch scale, draft scale, old living model, orange tint, missing depth flag, one species for both, no tube fit, no height blend, roots left showing. All ten failed at least one relevant test. Clean code passed 106/106 and compiled with 0 errors. The colour shift in B1 is the gap.

## Not verified
Bright light at 1.0, planting while facing south, a fresh frame-time run, and the owner's own visual acceptance.

Executed-By: claudeAgent/claude-opus-5-6/medium
