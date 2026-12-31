# Independent review 2: repair round 1

Commit reviewed: `735bfc30a4f8d3be1dfb6ea1c1da32377f51c379` (built code `cae07a76ee4ae80a21da070e4973f508ff771f54`, rejected commit `29741b99bf8add26dd104def9b45e4b779dfef71`, base `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`).

Player: `~/ccf-scratch/s2-click-compass-tablet-20261230/build/CCF-Linux-x64/CCF.x86_64`. I recomputed the folder digest before and after my walks: `e7afa40782309c0b43bcc437aca1b5dd92712e48684f332eefef25a36d24e599`, as stated.

My frames, logs and scripts are in `~/ccf-scratch/s2-click-compass-tablet-20261230-review2/`. Screenshot names below are in its `shots/`, for example `cy4720-NW_pin` is `shots/cy4720-NW_pin.jpg`. "Sheet 01" to "Sheet 04" are the builder's proof sheets at the matching size.

**Result.** B1, N1 and N2 are fixed. I found no regression in the four owner items and no blocking finding. Three small notes are below.

## Sign-off

"Now" means checked in this review with the repaired player. "Carried" means taken from REVIEW.md, on code the repair did not touch.

| Item or Fail Condition | 1920x1080 | 1280x720 | Checked |
|---|---|---|---|
| 1. Year 4: clear R1-57, aim at R1-62, click, mark. R1-62 is taken, no neighbour's rings | VERIFIED `yearb1080-click`, `-result`, Sheet 01 | VERIFIED `yearb720-click`, `-result`, Sheet 01 | Now |
| 1. Compare R1-61, then mark R1-62: the unrelated group closes | VERIFIED `yearb1080-group`, `-other` | VERIFIED `yearb720-group`, `-other` | Now |
| 1. Click R1-62 before the server confirms the clear of R1-57 | VERIFIED `delayc1080-u1`, `-u2`, `-confirmed` | VERIFIED `delayc720-u2`, `-confirmed` | Now. Closes the first review's gap |
| 1. The server refuses a clear, in play | UNCONFIRMED in play. EditMode case only | UNCONFIRMED in play. EditMode case only | Carried |
| 1. Stage 1 direct trunk click | VERIFIED `n1a1080-click`, `n1b1080-otherclick` | VERIFIED `n1a720-click`, `n1b720-otherclick` | Now |
| 1. Other trees and cans, repainting, Undo, a held group | VERIFIED, see REVIEW.md | VERIFIED, see REVIEW.md | Carried |
| **1. Fail Condition:** snaps to a neighbour, or no regression test | VERIFIED not met | VERIFIED not met | Now (sequence), carried (test) |
| 2. Compass without a waypoint, with one, and after clearing | VERIFIED `turn1080-free0`, `-pin16`, `-cleared`, Sheet 02 | VERIFIED `turn720-free0`, `-pin16`, `-cleared`, Sheet 02 | Now |
| 2. Full circle, unpinned and pinned | VERIFIED 360.000° each, 60 steps of 6°, `turn1080-free31` | VERIFIED 360.000° each, 60 steps of 6°, `turn720-free31` | Now |
| **2. Fail Condition:** vanishes, does not turn, or overlaps the top corners | VERIFIED not met, also with the inspection card open: `tall1080-tallcard` | VERIFIED not met, also with the inspection card open: `tall720-tallcard` | Now |
| 3. Opens on the whole active rack | VERIFIED `ui1080-hand`, ×1.121 | VERIFIED `ui720-hand`, ×1.120 | Now |
| 3. Zoom, reopen, pin and clear | VERIFIED `ui1080-z1`, `-reopen`, `-z0`, `-pin`, `-unpin` | VERIFIED `ui720-` same names | Now |
| 3. Hover ring | VERIFIED `cy41080-NW_hover` | VERIFIED `cy4720-SW_hover` | Now |
| 3 / **B1.** Hint in the hand: eight headings, hovering and pinned, in the second half, Year 4 and an untaught walk | VERIFIED `chalf1080-`, `cy41080-`, `cplain1080-` with each heading's `_hover` and `_pin` | VERIFIED `chalf720-`, `cy4720-`, `cplain720-` same names | Now |
| 3 / **B1.** Hint in full screen: same headings and walks, pinned and unpinned, clear of "Esc Lower" | VERIFIED same walks, `_fullpin` and `_full` | VERIFIED same walks, `_fullpin` and `_full` | Now |
| 3 / **B1.** Exactly one hint, also with first-use help showing and after changing page | VERIFIED `ui1080-help`, `-helpfull`, `-back`, `pagesb1080-map` | VERIFIED `ui720-help`, `-helpfull`, `-back`, `pagesb720-map` | Now |
| **3. Fail Condition:** tight opening, hint missing or cluttered, or zoom broken | VERIFIED not met | VERIFIED not met | Now |
| 4. Tallest card, checklist open and O-collapsed, inspection card open | VERIFIED `tall1080-warncard`, `-warncardo`, `-warncardom`, `-warncardm`, Sheet 04 | VERIFIED `tall720-` same names, Sheet 04 | Now |
| **4. Fail Condition:** checklist clips, overlaps or leaves the screen | VERIFIED not met | VERIFIED not met | Now |
| **N1.** Click, then E: the click alone does not complete the step, E does and keeps the card open | VERIFIED `n1a1080-click`, `-e1` | VERIFIED `n1a720-click`, `-e1` | Now |
| **N1.** E again closes. E alone still works | VERIFIED `n1a1080-e2`, `n1b1080-alone`, `-aloneclose` | VERIFIED `n1a720-e2`, `n1b720-alone`, `-aloneclose` | Now |
| **N1.** E on another tree opens and closes it without completing the step | VERIFIED `n1b1080-other`, `-otherclose`, `-otherclickE` | VERIFIED `n1b720-` same names | Now |
| **N1.** Tree Info with the tablet raised: E or a click on the trunk completes the step | VERIFIED `n1d1080-treeE`, `n1f1080-trunk`; see N4 | VERIFIED `n1d720-treeE`, `n1f720-trunk`; see N4 | Now |
| **N2.** Hidden HUD hides the world marker and keeps the compass target | VERIFIED `n1a1080-mk2` | VERIFIED `n1a720-mk2`, against `-mk1`, `-mk3` | Now |
| **N2.** The restored test would fail if the marker stopped hiding | VERIFIED by reading. It does not depend on size | VERIFIED by reading | Now |
| "Rack 1 / DRAFT" box unchanged against base | VERIFIED no change in the diff, Sheet 02 | VERIFIED no change in the diff, Sheet 02 | Now |
| Scenario 1 tutorial wording unchanged against base | VERIFIED `RackCoach.cs` has no diff | VERIFIED same file | Now |
| Proof sheets show the repaired player | VERIFIED, four sheets viewed | VERIFIED, four sheets viewed | Now |
| Player.log exceptions | VERIFIED 0 in normal play | VERIFIED 0 in normal play; see the walk record | Now |

## The three repairs

**B1.** The hint now has its own line under the bearing in the hand, and sits beside "Esc Lower" in full screen. I checked 192 views: eight headings, four states, three kinds of walk and two sizes. Every one showed one readable hint with clear space around it. In an untaught full-screen walk the hint is part of the bottom toolbar ("Click a tree · Drag to pan · Scroll to zoom"), and the left column leaves its copy out.

The new test `MapFooterFitsEveryBearingAndControl` compares measured text, not only that the label exists. All four of its cases failed on the rejected code, for the right reasons: text cut at 135 of 139 units in the hand, and no hint in full screen. I read that in the saved record `logs/repair-red2.xml` and did not rerun it.

**N1.** The change is limited to the first inspection step and the tree that step asks for. In every other case E behaves as before.

**N2.** The test reads the marker's real on/off state in all three HUD modes. `RackStand.ShowDestination` is the only thing that turns it off, so removing the hidden-HUD rule leaves it on and the test fails. I did not run a broken copy, because this review could not open the Editor.

## Findings

None is blocking.

### N4. Note: the tablet's Tree Info tab does not count as the first inspection

In the first lesson, press Tab and then click the "Tree Info" tab. R1-99's record shows, but the step still asks for E (`n1c720-tree`, `-after`, same at 1080p). Pressing E or clicking the trunk with the tablet raised does count. The player is not stuck, and the repair did not change this. File: `RackNotebook.cs`, the page tabs only switch page.

### N5. Note: in Year 4 the clicked card says "E Close", but E raises the tablet

Clear R1-57, click R1-62, press E. The tablet opens on Tree Info for R1-62 instead of the card closing (`year720-click`, `year720-eclose`). Esc closes the card. The E key itself is unchanged from base, but on base this click opened no card. The label came with the item 1 change, not with this repair, and the first review did not mention it. No mark is affected. Files: `RackWalkHud.cs:587` (label), `RackStand.cs:1158` (E closes a card only in the first lesson). A small follow-up could change the label or let E close the card.

### N6. Note: a server refusal is still not shown in play

The delayed confirmation is now covered at both sizes. A refused clear rests on the EditMode case only.

## Walk record

39 walks: 38 with the repaired player and one with the BEFORE player for N5. All returned to the host and exited 0.

- One log contains the word "exception": `delay720`. I held the server's reply for 5 seconds, longer than the game's own 1.5 second limit. The game stopped with "A change could not be confirmed", as designed. I repeated the check with a 1.3 second hold, without exceptions. I do not count the first attempt as evidence.
- `delay1080` and both `delayb` walks took the "unconfirmed" picture a few frames too early, before the click was drawn. The `delayc` walks replace them. Their pictures show R1-62 selected with "Checking with the Stand Map…" still on screen.
- `n1e` clicked beside the trunk. `n1f` replaces it. `year720` and `year1080` pressed E and raised the tablet, so `yearb` replaces them except for N5.

## Scope and limits

- The review branch equals the reviewed commit apart from the review files.
- All 14 commits from base carry `Executed-By` and the author "CCF Agent". No name or absolute home path was added.
- All changed files are under `Assets/ForestPrototype/Bridge`, `Assets/ForestPrototype/Editor` or this handoff folder.
- All 262 indexed proof captures match their recorded hashes, and every AFTER capture names the repaired build.
- I read the saved test records (1084 and 8 passed) and did not rerun them. I did not check compiler warnings or frame times.
- Walks started in Rack 1, on one Linux machine, at two 16:9 sizes.

INTEGRATION DECISION: APPROVED
