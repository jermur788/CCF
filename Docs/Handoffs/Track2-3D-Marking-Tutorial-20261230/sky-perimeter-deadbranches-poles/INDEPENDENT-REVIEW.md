# Independent review · sky, stand edge, dead branches and young poles

Commit reviewed: `9fb179fa71763d7597683e0610c1d78571869010` (docs only on top of the built code `50b107a055ac720d0595c9617dc5ad53654f85b4`).
Base: `55af23256dc3c427fbae4a848ac5aa3df5abfe7c`.

All four items look right in the pictures and in my own walks. One agreed limit is broken: after a heavy thinning the new build is 11% to 30% slower than base in every matching view I timed. The limit is 10%. The handoff reports a worst case of 3.8% and does not mention this.

## Items 1 to 4

All proof sheets are in `~/ccf-scratch/sky-perimeter-deadbranches-poles-20261230/proof/`. I opened each at both sizes. My own pictures are in `~/ccf-scratch/sky-perimeter-deadbranches-poles-20261230-review/shots/`.

| Item | Result | Proof sheets (1080p and 720p) | What I saw in my own walks |
|---|---|---|---|
| 1. Lower dead branches | VERIFIED (with screenshot) | `01-dead-branches-lower-r1-124-126-and-coarse-before-vs-after-{1080p,720p}.png` | Trees 124, 126, coarse 75 and low fork 83, each from two sides (`a-thin-*-t124w/t124s/t126e/t126s/c75a/c75b/f83a/f83b`). Thin limbs start just above the paint band, leave the bark cleanly and match the approved render. None float, look thick or hang over a mark. |
| 2. Sky and twigs | VERIFIED (with screenshot) | `02-sky-contrast-and-twigs-before-vs-after-{1080p,720p}.png` | The sky is an even grey overcast. In the slow-pan frames, base twigs break into dots and the new ones stay whole and fade at the tips. I saw no halos and no twigs drawn wrongly over crowns, bark, paint or HUD. |
| 3. Stand edge | VERIFIED (with screenshot) for the look. **The frame-time limit fails, see F1.** | `03-perimeter-enclosure-before-vs-after-{1080p,720p}.png` | From mid-rack, near the edges and after thinning, trees now stand behind the hedge all round (`a-open-*-racN/racS/racE/racW/edgeN/edgeNE/midE`, `a-thin-*`). None float or reach into the stand. They cannot be aimed at and are not on the tablet map. |
| 4. Young poles | VERIFIED (with screenshot) | `04-young-sitka-poles-colour-before-vs-after-{1080p,720p}.png` | Poles are a muted dark green beside mature and coarse Sitka, near and in haze (`a-open-*-racN/upN`). No teal is left. |

## Regression statements

- **HUD and top strip:** no change seen in the matched opening views at both sizes. Fell marking, Tree Info and the tablet map worked at 1080p and 720p (`a-flow-*`).
- **Honest floor light:** unchanged. In four matching views at each size, average floor brightness moved by 0.3 or less on a 0 to 255 scale. The dark and bright ends moved by 1 or less.
- **Other species:** oak, beech, Scots pine, birch and alder keep their colours (`a-mixed`, `a-pine`, `a-wet` at 1080p, plus the builder's before and after sheets). No material of theirs is in the diff.
- **Protected ports:** never used. My servers used random local ports from 50254 to 60960.
- **Paths and privacy:** only permitted paths changed. I found no personal names or absolute home paths in the diff.

## Findings

### F1 · Blocking · Frame time breaks the 10% limit after thinning

Median frame time in ms, base then new. Same stand, position and direction, about 4 seconds per view. The camera stood at (10, 20) and only turned. The thinned stand keeps 24 trees.

| View | Thinned 720p, pair 1 | Thinned 720p, pair 2 | Thinned 1080p | Uncut 720p, pair 1 | Uncut 720p, pair 2 | Uncut 1080p |
|---|---:|---:|---:|---:|---:|---:|
| Opening | 37.7 → 42.2 (+12%) | 37.8 → 42.1 (+11%) | 64.4 → 71.7 (+11%) | +5% | +1% | +3% |
| North | 35.9 → 40.9 (+14%) | 36.0 → 40.7 (+13%) | 61.1 → 69.4 (+14%) | +6% | +2% | +5% |
| East | 34.3 → 39.1 (+14%) | 34.5 → 39.2 (+14%) | 58.5 → 66.3 (+13%) | +4% | +1% | +3% |
| South | 27.3 → 33.2 (+22%) | 27.4 → 33.3 (+22%) | 49.1 → 59.4 (+21%) | +5% | +2% | +5% |
| West | 25.0 → 31.8 (+27%) | 25.0 → 31.6 (+26%) | 44.7 → 57.4 (+28%) | +10% | +7% | +10% |
| West, 20° up | 23.2 → 29.8 (+29%) | 23.2 → 29.6 (+28%) | 41.1 → 53.2 (+30%) | +8% | +6% | +8% |

The builder's own saved logs show the same thing. In the `close` runs, still views after thinning are 8% to 41% slower at 720p and 11% to 44% slower at 1080p. The worst is at the north edge looking out: 15.0 → 21.2 ms and 29.7 → 42.8 ms. The builder's brief set the 10% limit, asked for tests after a heavy thinning and asked for any miss to be reported. The handoff gives only two uncut views.

In fairness, the thinned stand is still faster than the uncut one, so the slowest views in the game barely change. The extra cost is about 4 to 7 ms at 720p and 7 to 13 ms at 1080p.

*Likely cause, not proven:* the edge trees. There are roughly 210 in three rows. The cost is highest when looking out and grows with screen size, which suggests overlapping leaf layers. I did not time the four items separately.

*Reproduce:* from the review scratch folder run `PHOTO=1 KEEP=keep.json bash r.sh b NAME 1280x720 "r r wait2 bench4 face:0 pitch:0 bench4 face:90 bench4 face:180 bench4 face:-90 bench4 pitch:-20 bench4"`, then the same with `a` in place of `b`. `b` is base and `a` is new. `python3 perf.py` prints my saved results.

*To clear it:* bring the thinned views, including looking out from each edge, within 10% of base at both sizes without reopening the gaps. Report those numbers in the handoff. Otherwise the coordinator or owner would need to accept a higher limit.

### Notes, not blocking

- **N1 · Entry gate:** in a mostly Sitka wood with a gate, only one thin row stands behind it, so open field and sky show through and beside the gate (`a-gate-1920x1080-gate.png`). It reads as a farm entrance. Scenario 1 logged no gate.
- **N2 · Edge trees up close:** near the hedge their foliage looks like loose, broad leaf clumps. It is fine from the racks.
- **N3 · Coarse and low-fork limbs:** they are there, but faint against green foliage, mainly at 720p.
- **N4 · Sky:** a fairly dark grey, though not stormy.
- **N5 · Test gap:** no automated test covers frame time, so the full test pass could not catch F1.

## Code reading

I found no blocking defect in the code. Shared branch meshes and the new material are reused between walks and cleared at start-up. Whole branches are cut together when pruned. The twig shader handles flipped projection, fog and instancing. The edge trees have no colliders, tree components or shadows. The Windows graphics path was read only, not run.

## What I ran

- 32 live walks, 23 new and 9 base: **0 Player.log exceptions**, and every player exited normally. Two of them, meant for Habitat marking, stopped early because my script's aim missed a leaning trunk. That is a script fault. Fell marking was then checked in separate walks at both sizes.
- Live pruning: at 2.5 m the low dead limbs on coarse tree 75 disappear and its crown stays. At 5 m tree 73 has a clear lower stem.
- Lowest-branch heights, recalculated from the saved test output: 246 trees, average 2.478 m, range 2.395 to 2.533 m. Base averaged 3.869 m on the 219 trees that had any.
- All 211 raw pictures are identical to the original captures. The before and after panels on all four sheets match them pixel for pixel, at both sizes.

## Not checked

- Unity was not opened. The EditMode (1060) and PlayMode (8) passes were accepted from the coordinator, not repeated.
- Windows and other graphics systems, long sessions, and hilly stands with the new edge trees.
- Clearing a mark in my own walks. I saw only the builder's pictures of that.
- Branch thickness was not measured again. The builder's test reports 5.1 to 18.9 mm.

INTEGRATION DECISION: NEEDS CHANGES
