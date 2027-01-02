# Task 1 review | Ribbon stake waymark in the 3D walk

Tip `b3198b8c0d212157a368193d4dcfd927134731e8`, code `3a70e8a7dbe7a2794c5f1bcebc7e60861e195373`, base `d886c432f6664f466b5c5c559a0553815bbd8fe5`.
Own runs of the delivered L01 player with the real Stand Map server and real X11 keys and mouse, 1280x720 and 1920x1080.
Evidence is under `~/ccf-scratch/shift-3d-pass3-20270102/review-task1/` (`out/` captures and Player logs, `logs/` Unity results).

| Requirement | Result | Evidence |
| --- | --- | --- |
| Old cyan teardrop gone in every state | VERIFIED real path: arrival, tablet, pause, four HUD steps including the smallest, other-rack pin, observe, Year 12 | `a-*-sun/00..03`, `b2-720-spot-*`, `x-720-stage4`. Before frame checked in the builder's `01-before` |
| Approved model, unchanged | VERIFIED: seven SHA-256 values match the pack. Live shape, tie, band and end grain match its "Exported model" panels | `a-*-shade/02-near, 03-tie` |
| Tails run along -X, side-on from arrival, not clipped | VERIFIED real path. Imported bounds checked by test | `00-arrival`, `05-near` |
| Mask map, keywords, colour space, no plastic sheen | VERIFIED: linear mask in both slots, three keywords, smoothness 1, metallic 0, sRGB colour, +Y normals. Roughness 0.78-0.90 timber, 0.73-0.87 ribbon. No glint seen | `.mat`/`.meta` files, clean test run `logs/mutC`, near and tie frames |
| Colour close to approved renders | VERIFIED. Timber about (130,101,70) in both lights, against (162,107,56) sun and (92,62,34) shade on the sheet. Inputs are correct, so I attribute this to scene light and haze | `out/hd.png` |
| 10 cm skirt, no floating | VERIFIED real path on ordinary ground and a 36 degree local slope (steep hillside stand) | `a-*-shade/04-foot`, `x-*-steep/01-foot` |
| Readable at ~3 m, shade and sun | VERIFIED real path, both sizes | `a-*-sun/05-near`, `a-*-shade/02-near` |
| Readable at 10-13 m, shade and sun | VERIFIED. The ribbon identifies it in both. Weak timber in sun, see N1 | `x-720-far-*/10m, 13m`, `a-1080-*/*far` |
| Compass aligned to the pin | VERIFIED real path. It keeps pointing at the pin when the stake steps aside | `07-planted`, `reentry/00-arrival` |
| Plant and shelter at the exact pin, undo, lift, re-entry | VERIFIED real path, both sizes. Accepted within 3 mm. Stake moves 0.44 m right, returns on undo and lift, and stays clear on re-entry with the planned tree | `a-*-sun/06..10`, `a-*-reentry` |
| Second plant beside it | VERIFIED real path at 720p. Three plants, nearest 0.44 m from the post | `x-720-second/two` |
| No block on walking, aim or paint | VERIFIED. Walked through it. Painted tree 57 as a Crop Tree with the post directly in the line of sight | `11-walked-through`, `t-1080-through` |
| Never inside a living tree or sapling | VERIFIED for pins on a trunk, beside a trunk and on a natural sapling. Limit in N3 | `b1-*-spot-trunk`, `b2-720-spot-sapling` |
| Bracken does not swallow it | VERIFIED at a pin on a bracken root, 720p | `b2-720-spot-bracken` |
| Side-by-side proof at both sizes | VERIFIED present, looked at. See N5 | `task1/03..08` |
| Tests fail when the work is broken | VERIFIED with bind-mounted breakage, below | `logs/mutA`, `logs/mutB` |
| Compile, EditMode 1,320, affected 880, PlayMode 30 | Raw XML inspected, all passed on the code SHA. Warnings identical to base. Not repeated in full | `logs/stake-*` |
| Frame time no worse than base | NOT MET strictly at 720p, accepted as a Note (N4). Builder's figures, not remeasured | `work1/final-stats.txt` |
| No exceptions | VERIFIED: 0 in 27 Player logs (26 new player, 1 base) | `out/*/Player.log` |
| Files within permission | VERIFIED: only `Assets/**` and the handoff folder changed | `git diff --name-only` |
| Player wording | VERIFIED in my screenshots: no "CCF-S1", no "walking the rack" | `out/` |

## Break-the-fix
Each of these made a RackSurveyStakeTests case fail: timber keyword removed, ribbon mask set to sRGB, ribbon mask missing, tails flipped on import, colliders added on import, steep-slope lowering removed, sideways move removed, `ground-pin` element restored. The unbroken code then passed 6/6.

## Findings
No blocking findings.
- **N1, Low. Timber blends into the brown rack in sun at 8-13 m.** Pin (18.75, 21.25), arrive, look ahead at 720p. The cream tail is the cue and the post is hard to see. The smaller stake is less prominent than the old fixed-size marker. The owner should judge this in play.
- **N2, Low. The stake ignores stumps and fallen logs.** Pins at stump (6.335, 29.828) and log (5.68, 24.37) put the post straight through them. Still visible and harmless. In the Year 8 stand a stump touches the post at 1 of 256 square centres. Passing stumps to the same clearance check would fix those.
- **N3, Low. Very thick trunks can defeat the sideways move.** From the code, a pin near the centre of a trunk over about 49 cm DBH has all 12 positions inside the clearance, and the stake returns to the pin. Not reproduced. The thickest tree in the five starting stands or checkpoints I read was 41 cm.
- **N4, Low. +0.96 ms (0.9%) at 720p, -2.6 ms at 1080p.** About 9.41 against 9.32 frames per second on this test display. A player will not notice it.
- **N5, Low, proof and handoff wording.** The sheets use the original mockup panel, not the "Exported model" panel, so knot and end grain look wrongly different. The handoff also says the tablet uses the pin. The tablet map draws no pin, and the base player is the same (`out/tabs.png`), so this is not a regression.
- **N6, Low, test gap.** The collider check reads the imported model only. A collider added in RackSurveyStake at run time would pass.

The 0.44 m move looks natural: the tube stands at the pin with the stake beside it and tails clear.

## Not tested
Real Stage 4 launcher route (Year 12 was reached through the server), re-entry beside a living sheltered tree (builder's evidence only), continuous shimmer in motion, Windows, other graphics cards, slopes above 36 degrees in the player. Bracken, sapling, observe, second plant and Year 12 were run at 720p only. The HUD never hides completely with the keys I used.

APPROVED
