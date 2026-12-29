# Pass B review: ground rings, later mark changes, starts and guide position

**Commit reviewed:** `467b4059661ed9205f3f07c5051cf5993ea22dfc`, on base `d8390288a8b80e567be12b3d882eb365d004d07c`.
**Player:** `CCF-S1-20261230-B4-467b405-Linux-x64`. Its `build-identity.json` names this commit.

I played B4 with real key and mouse input against the real server on private saves: 24 walks, 23 of them in Scenario 1. All 24 returned their marks to the server, with 0 exceptions in `Player.log`. Two walks stopped early because my own route script found no path; I replaced them. The sign-off uses my own screenshots.

## Sign-off

Screenshots are in `~/ccf-scratch/overnight-3d-20261230/pass-b-review/shots/`.

| # | Item | 1280x720 | 1920x1080 |
|---|---|---|---|
| 1 | Crop and competitor rings stay visible on uneven ground, 1 to 15 m, Stages 1 and 2 | VERIFIED (Stage 1: `ring-s1-r4-720-m6.png`, `-t6-03.png`, `-end.png`; Stage 2: `ring-s2-r1-720-near3.png`, `-near1.png`, `-turn1-05.png`; lens on: `ring-s2-lens-720-lens4.png`, `-lt-04.png`) | VERIFIED (Stage 1: `ring-s1-r3-1080-near2.png`, `-near4.png`, `-mid10.png`, `-far14.png`; Stage 2: `ring-s2-r3-1080-near4.png`, `-turn4-03.png`, `-mid10.png`; year 4, free walk: `ring-far-1080-far.png`) |
| 2 | An earlier year's Crop or Habitat mark can be swapped, cleared and undone in year 4 | VERIFIED (`swap-s2-720-rings0.png`, `-swapped.png`, `-info.png`, `-u2.png`; second visit: `swap-s2-720-again-info88.png`, `-paint88.png`) | VERIFIED (`rival-s2b-1080-swap80.png`, `-info80.png`, `-swap88low.png`; `rival-s2-1080-clear75.png`; `fell-s2-1080-fellcrop.png`, `-undo88.png`) |
| 3a | Second half starts back in the first half, looking south, tablet down and introduced there | VERIFIED (`spawn-alt-half-720-firstHUD.png`, `-tab.png`; `hud-half-720-down.png`) | VERIFIED (`hud-half-1080-firstHUD.png`, `-down.png`, `-up.png`; first walk without Tab: `first-b-1080-review.png`, `-return.png`) |
| 3b | Stage 2 starts back from the stump, facing it, with the blue trunk in view | VERIFIED (`ring-s2-r1-720-firstHUD.png`, `spawn-alt-s2-720-firstHUD.png`, `spawn-alt2-s2-720-firstHUD.png`) | VERIFIED (`ring-s2-r3-1080-firstHUD.png`, `spawn-alt-s2-1080-firstHUD.png`) |
| 4 | Card and quiet list stay at the top right with no overlap | VERIFIED (`hud-half-720-down.png`, `-first.png`, `-up.png`, `-full.png`, `-back.png`, `-ldown.png`, `-lfirst.png`, `-lup.png`, `-r1.png`, `-r2.png`; `hud-warn-720-warnup.png`, `-warnlist.png`; `first-a-720-longest.png`) | VERIFIED (same names with `hud-half-1080-`, plus `hud-half-1080-warnup.png`, `-warnlist.png`) |

## What I saw

**1. Rings.** I used Crop Trees 19, 28, 31, 75 and 88, not the builder's 57. The rings follow mounds and hollows and stay whole while turning, walking and backing away. In the ring walks I checked, the game's logged ring strength was full at every reading within 15 m apart from the first one or two as the rings fade in. Trunks and the hand hide the rings correctly. They draw neatly over ferns and bramble. I also tried one hilly stand (about 11 m of height, slopes up to 21 degrees) and the rings followed the slope.

**2. Mark changes.** I changed Crop to Habitat (88), Habitat to Crop (80), cleared a Crop Tree (75) and undid changes. X on an earlier Crop or Habitat Tree was refused with a clear reason. Server marks, paint, rings, totals and Tree Info agreed wherever I compared them. No tree carried two marks. A swapped mark was still there after returning to the Stand Map and walking again. A rival already marked to fell stays marked if its Crop Tree is swapped.

**3. Starts.** The second half opens 5.5 m north of the dashed half. The follow-up opens 5.5 m from the stump. I tried three sets of marks and felled trees, and the stump and a blue trunk were in view each time, clear of the card. The guided first walk reached Review and Return to Stand Map without Tab.

**4. Guide position.** The card heading and the list rows were at identical pixel positions with the tablet down, on the first raised frame, raised, and lowered again, at both sizes. The list also held still in all three HUD modes. A two-line warning appears below the list rows and does not move them.

**Diff.** Only `Assets/**` and the Pass B handoff folder change. Every commit has `Executed-By:`. I found no personal names or home paths. The changed tests follow the new behaviour and were not weakened. The existing results (1013/1013 and 5/5) name this commit. The worktree was clean at start and end.

## Findings

None blocking. Two small notes:

1. **An old refusal can linger (minor).** In year 4, press X and click an earlier Crop Tree, then press H and click it. The tree correctly becomes a Habitat Tree, but "This is a Crop Tree. Clear the blue ring before marking it to fell." stays up for a few seconds before the confirmation. The same happens with the Habitat refusal after Undo. The marks are right throughout. Screenshots: `fell-s2-1080-swap88.png`, `swap-s2-720-u1.png`.
2. **The lesson's own stump is dim (minor).** With tree 93 felled, the stump sits in shade and a bramble covers part of it. It is directly under the sight, inside the gold ring and named on the compass, so I could identify it, but it stands out less than in my other two starts. Screenshots: `ring-s2-r1-720-firstHUD.png`, `ring-s2-r3-1080-firstHUD.png`.

## Not tested

- Windows and Scenario 2 play. The hilly stand was used only for rings, at 1280x720.
- Frame rate, and rings behind a hill crest or directly behind a fallen log.
- The longest refusal text in the quiet list. I used a two-line warning there and a three-line one in the card.
- The first walk at 1280x720 did not reach Review in my run, because my script put the orange can away before the rival step. The full run was at 1920x1080.
- The minimap beside a guide card. I opened it only in a walk without a card.
- The test suites were not rerun, as instructed.

APPROVED
