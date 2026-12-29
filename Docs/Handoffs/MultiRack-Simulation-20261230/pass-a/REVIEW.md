# Pass A review: tablet and tree controls

**Commit reviewed:** `d8390288a8b80e567be12b3d882eb365d004d07c`, on base `7dd983339f7d84e09d54814d93a3accc507a4240`.
**Player:** `CCF-S1-20261230-A2-d839028-Linux-x64`. Its `build-identity.json` names this commit.

I played 17 Scenario 1 walks in A2 and 2 in the unchanged base player (S3), using real key and mouse input. Every walk ended normally, returned its marks to the Stand Map server and had 0 exceptions in `Player.log`. I used my own screenshots, not the builder's.

## Sign-off

Screenshots are in `~/ccf-scratch/overnight-3d-20261230/pass-a-review/shots/`.

| # | Item | 1280x720 | 1920x1080 |
|---|---|---|---|
| 1 | Left-drag looks around with the tablet raised, quick click inspects, no spraying | VERIFIED (`ctl720-b4.png`, `ctl720-dragged.png`, `ctlb720-click.png`, `ctlb720-click2.png`) | VERIFIED (`ctl1080-tabopen.png`, `ctl1080-dragged.png`, `ctl1080-click.png`, `ctl1080-click2.png`) |
| 2 | Tab and E close their own view, Esc closes either | VERIFIED (`full720-tabclosedfull.png`, `ctlb720-eclosed.png`, `esc720-efullclosed.png`, `esc720-esctree.png`, `esc720-escmap.png`) | VERIFIED (`full1080-tabclosedfull.png`, `ctl1080-eclosed.png`, `esc1080-efullclosed.png`, `esc1080-esctree.png`, `esc1080-escmap.png`) |
| 3 | Fullscreen Tree Info width, no map sidebar on Work Plan, Expand / Collapse label | VERIFIED (`full720-infofull.png`, `plan720-planfull.png`, `plan720-planheld.png`) | VERIFIED (`full1080-infofull.png`, `plan1080-planfull.png`, `plan1080-planheld.png`) |
| 4 | No numbered map tags or trunk numbers, no Ranked Competitors panel, rings only, also with the lens off | VERIFIED (`crop720-offbefore.png`, `crop720-offclick.png`, `crop720-onclick.png`, `crop720-maphalf.png`, `crop720-mapfull.png`) | VERIFIED (`crop1080-offbefore.png`, `crop1080-offclick.png`, `crop1080-onclick.png`, `crop1080-maphalf.png`, `crop1080-mapfull.png`) |
| 5 | Second-half Habitat objective ticks | VERIFIED (`a2habA-o75.png`, `a2habA-o68.png`, `a2habA-i61.png`, `a2habA-i61undo.png`, `a2habA-i61again.png`, `lens720-deep31.png`) | VERIFIED (`a2habB-o68.png`, `a2habB-i63clearedcrop.png`, `a2habB-i57clearedfell.png`, `a2habB-i57card.png`, `a2habB-w2-w2second.png`) |

**Item 1 detail.** The same left drag turned the view about 15 degrees at both sizes. Clicking changed Tree Info from Tree 57 to Tree 32. With the white can in hand, the mark count stayed at zero throughout.

## Item 5: was the reported defect found and removed?

**Yes. I reproduced the symptom in S3, and it no longer happens in A2.**

- **In S3:** I protected Tree 75, then Tree 68. Each time the draft Habitat count rose from 1 to 2 and the objective stayed unticked (`s3hab-s75.png`, `s3hab-s68.png`).
- **Cause:** Both trees are just outside the dashed half. The middle line is at 20.0 m, Tree 68 stands at 21.3 m and Tree 75 at 23.5 m. The count covers the whole rack, but the objective counts only the dashed half. All three trees the game suggests for Habitat in Rack 1 (75, 96 and 122) are outside that half, so following the green rings led to the failure.
- **In A2:** Trees 75 and 68 are refused with a message pointing to the dashed half, and the count does not move. The aim label also says "First half" or "Second half" with the white can in hand.
- **Trees inside the half:** 61 and 63 (both within 1 m of the line), 57, 55 and 31 all ticked.
- **Undo:** It cleared the tick on 61, and spraying again restored it. Undo and respray on 57 changed the marks correctly.
- **From another mark:** A Crop or Fell mark must be cleared with a right-click first. The Habitat spray then ticked the objective (63 from Crop, 57 from Fell).
- **Second walk of the step:** The earlier tick was kept, a new tree inside was accepted and Tree 68 was still refused.

I never saw a missed tick for a tree truly inside the half, in S3 or A2. The evaluation code gives no route to one either: any living Habitat Tree below the line counts.

## Other checks

- **First guided walk:** It reached "See your work from above" at both sizes with 3 Crop, 1 Habitat and 1 Fell (`first720-16.png`, `first1080-16.png`).
- **Controls:** Map pan and zoom worked, as did a drag released over the tablet, spraying after lowering the tablet, and quick repeated E and Tab presses.
- **Text:** The help, hints and guide cards I saw no longer mention the B key, right-drag, or listing and numbering rivals on foot.
- **Diff:** Only permitted paths changed. I found no personal names, device usernames or home paths. All seven commits carry `Executed-By:`.
- **Test records:** The final EditMode record shows 1006 of 1006 passed, and both final records name this commit. I did not rerun the tests.
- **Worktree:** Same commit and clean at the start and end.

## Findings

**Blocking:** none.

**Notes (outside the five items):**

1. **Tree Info still has a numbered "Ranked competitors" table for a Crop Tree.** To see it, mark a Crop Tree and press E (`crop720-cropinfo.png`). It is on the tablet's Tree Info page. Item 4 names the map tags, trunk numbers and the panel opened by clicking a Crop Tree, so I did not count it as a failure. The owner should know it remains.
2. **The Habitat Lens shows no rings during the second-half step.** To see it, press F twice (`lens720-hablens.png`). There are no suggested trees in that half. The full card says no green ring is needed, but the short list does not.
3. **The tablet's bottom bar names only Esc for lowering it.** Tab and E also work, and the Controls page says so (`full720-help.png`).

## Not tested

- Windows, Scenario 2 and the 2D Stand Map screen after returning.
- The second walk of the second-half step at 1280x720. It was played at 1920x1080 only.
- Trying to clear the earlier Habitat Tree 122. My attempt aimed at a neighbouring tree. The code that protects it is unchanged.

APPROVED
