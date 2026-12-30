# Independent review, round 2 · sky, stand edge, dead branches and young poles

Commit reviewed: `0be6c583ca373561117a63ebd1c3cd86e9c97108` (docs only on top of the built code `3d7074e60ac351faa3b6f3da79cce665a3cf5c71`).
Base: `55af23256dc3c427fbae4a848ac5aa3df5abfe7c`.

The repair works. Every matching view I timed is within the 10% limit, before and after heavy thinning, at both sizes. The gaps stay closed, all four items still look right, and I found nothing broken by the new edge-tree shader.

## Items 1 to 4

Proof sheets are in `~/ccf-scratch/sky-perimeter-deadbranches-poles-20261230/proof/`. I opened all four at both sizes. My own pictures are in `~/ccf-scratch/sky-perimeter-deadbranches-poles-20261230-review2/shots/`; names below exist at 1920x1080 and 1280x720.

| Item | Result | Proof sheets (1080p and 720p) | What I saw in my own walks |
|---|---|---|---|
| 1. Lower dead branches | VERIFIED (with screenshot) | `01-dead-branches-lower-r1-124-126-and-coarse-before-vs-after-{1080p,720p}.png` | Trees 124, 126, coarse 75 and low fork 83 (`a-live-*` and `a-thinwalk-*`, views `t124`, `t126`, `c75`, `f83`). Thin limbs leave the bark cleanly just above the paint band. None float or look like pegs. |
| 2. Sky and twigs | VERIFIED (with screenshot) | `02-sky-contrast-and-twigs-before-vs-after-{1080p,720p}.png` | An even grey overcast with no glare (`a-live-*-up`, `a-thinwalk-*-t124`). In the builder's slow pan, base twigs break into dots; the new ones stay whole and fade at the tips. |
| 3. Stand edge | VERIFIED (with screenshot) | `03-perimeter-enclosure-before-vs-after-{1080p,720p}.png` | Trees stand behind the hedge on all four sides, uncut and thinned (`a-open1-*` and `a-thin1-*`, views `EdgeN/E/S/W`, `MidN/E/S/W`). None reach into the stand. The frame-time limit is now met. |
| 4. Young poles | VERIFIED (with screenshot) | `04-young-sitka-poles-colour-before-vs-after-{1080p,720p}.png` | Pole 71 is a muted dark green beside mature Sitka (`a-thinwalk-*-pole`). No teal is left. |

I compared all 48 sheet panels with the original captures. Each matches pixel for pixel. Every After panel is a new picture from the repaired build, and every Before panel is unchanged. Camera positions within a pair differ by at most 5.4 mm and 0.12°.

Lowest-branch heights, recalculated from the final build's saved test output, average 2.478 m (range 2.395 to 2.533 m). The same test reports branch thickness of 5.1 to 18.9 mm.

## F1 · Frame time: cleared

Median frame time in ms, base then new, averaged over two pairs. The run order was reversed in the second pair. Both builds had identical trees and ground data. The thinned stand keeps 24 trees.

| View | Uncut 720p | Uncut 1080p | Thinned 720p | Thinned 1080p |
|---|---:|---:|---:|---:|
| Opening | 75.7 → 79.2 (+4.6%) | 106.8 → 107.9 (+1.0%) | 37.3 → 38.1 (+2.2%) | 64.2 → 65.0 (+1.3%) |
| North | 67.3 → 70.1 (+4.2%) | 96.6 → 97.7 (+1.1%) | 35.5 → 36.4 (+2.5%) | 60.8 → 61.8 (+1.7%) |
| East | 78.4 → 82.0 (+4.5%) | 112.1 → 113.1 (+0.9%) | 33.9 → 34.9 (+2.8%) | 58.3 → 59.2 (+1.5%) |
| South | 60.5 → 63.0 (+4.0%) | 90.4 → 91.0 (+0.7%) | 27.0 → 27.9 (+3.3%) | 48.8 → 50.0 (+2.6%) |
| West | 46.4 → 48.1 (+3.6%) | 71.0 → 71.9 (+1.3%) | 24.6 → 25.6 (+3.9%) | 44.4 → 46.0 (+3.5%) |
| West, 20° up | 52.8 → 54.3 (+3.0%) | 82.6 → 83.5 (+1.1%) | 22.9 → 23.9 (+4.4%) | 40.9 → 42.3 (+3.4%) |
| Out from north edge | 28.0 → 28.8 (+2.9%) | 48.6 → 50.1 (+3.1%) | 20.6 → 21.5 (+4.4%) | 39.4 → 41.0 (+4.1%) |
| Out from east edge | 23.1 → 24.0 (+3.7%) | 42.0 → 44.1 (+5.0%) | 20.8 → 21.7 (+4.2%) | 40.5 → 42.0 (+3.7%) |
| Out from south edge | 20.9 → 22.4 (**+7.2%**) | 39.9 → 41.3 (+3.7%) | 19.3 → 20.1 (+4.3%) | 39.5 → 41.0 (+3.7%) |
| Out from west edge | 23.1 → 24.4 (+5.6%) | 42.8 → 44.1 (+3.2%) | 20.5 → 21.4 (+4.1%) | 41.0 → 42.4 (+3.5%) |
| At north hedge, 36° up | not timed | not timed | 14.7 → 15.6 (+5.7%) | 29.5 → 31.2 (+5.9%) |

I timed 86 view comparisons in all. The worst average is +7.2% and the worst single pair is +8.1%, both looking out from the south edge at 720p, uncut. The first six views used identical camera positions. Edge views were reached on foot and differ by up to 0.52 m.

*Reproduce:* from the round 2 scratch folder, `jobsA.sh` runs the 16 timing walks and `python3 sumtimes.py` prints every view.

## What the repair could have broken

- **Drawing order:** correct against sky, hedge, trunks, crowns, thin dead branches, paint, ground rings, Crop Lens, reticle, spray can, HUD, tablet and the gap outline (`a-mark-*`, `a-gap-1920x1080-*`).
- **Look:** edge trees are slightly lighter than in the first version, by about 1 to 6 levels on a 0 to 255 scale. Haze still fades them with distance. Leaf cut-outs are clean.
- **Gaps:** the share of bright sky at eye level is within 0.2 percentage points of the first version in six matched views at each size.
- **Popping and flicker:** none in my slow turns at the north edge, at both sizes. With the camera still, the edge trees did not change at all between two pictures.
- **Hills:** two mostly Sitka woods, rolling hills and a steep valley. Edge trees follow the ground (`a-hills-1920x1080-*`, `a-valley-1280x720-*`).
- **Two walks in a row:** both exited normally and look the same, with memory level (`a-two-*`, `a-two-reload-*`). Leaving a walk closes the player, so nothing can carry over. The code also releases both edge materials when the scene closes; I checked that by reading only.

## Regression statements

- **HUD and top strip:** no change. Marking and clearing a tree, the Crop Lens, the tablet and its Stand Map all worked at both sizes.
- **Honest floor light:** unchanged. From identical positions at both sizes, uncut and thinned, average floor brightness moved by 0.2 or less on a 0 to 255 scale. The dark and bright ends moved by 1 or less.
- **Other species:** oak, beech, Scots pine, birch and alder keep their colours in the builder's new before and after pictures. I also saw oak and beech in my hill walks. None of their materials are in the diff.
- **Protected ports:** never used. My servers used random local ports from 50062 to 60669.
- **Paths and privacy:** only permitted paths changed. I found no personal names or absolute home paths.

## Findings

No blocking findings. Notes only:

- **N1 · Entry gate:** open sky still shows around the gate in woods that have one (`a-hills-1920x1080-start.png`, far left). Scenario 1 has no gate.
- **N2 · Edge trees up close:** near the hedge they still read as broad, loose leaf clumps, a little bluer than the mature Sitkas. Fine from the racks.
- **N3 · Coarse and low-fork limbs:** present, but faint against green foliage, mainly at 720p.
- **N4 · Edge bark:** the new shader ignores the bark material's texture stretch. I could not see a difference at that distance.
- **N5 · Test gap:** no automated test covers frame time. The changed test does guard what fixed it: one pass, two shared materials, the draw position and no received shadows.

## Code reading

No defects found in the repair. The edge trees write depth, so they hide each other and are hidden by nearer things. They have no colliders or tree components. For Windows I found nothing specific to Linux or Vulkan in the new shader, but this was reading only.

## What I ran

- 27 live walks, 19 new and 8 base: **0 Player.log exceptions**, and every player exited normally. The logs of both builds list the same four unused Unity effects as missing.
- Everything I started is closed, and home has more than 14 GB free.

## Not checked

- Unity was not opened. EditMode (1060) and PlayMode (8) were accepted from the coordinator; I only confirmed the saved results name the built commit.
- Windows and other graphics systems, and long sessions.
- Live pruning. It was tested in round 1, and the repair does not touch it.
- Scots pine, birch and alder woods in my own walks. I used the builder's pictures.
- Frame time in hilly or mixed woods.

## Round 1

The first review covered `9fb179fa71763d7597683e0610c1d78571869010` and is in commit `40e6bac79`. It verified the look of all four items but returned NEEDS CHANGES for F1: after heavy thinning the build was 11% to 30% slower than base, over the 10% limit.

INTEGRATION DECISION: APPROVED
