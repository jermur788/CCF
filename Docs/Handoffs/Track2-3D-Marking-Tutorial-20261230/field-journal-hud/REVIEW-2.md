# Second independent review: Field journal line in the 3D walk

**Reviewed commit** `6d148b4fa04f0e1db1146a2c110424b8d9441f20` on `feat/unity-3d-field-journal-hud-20261231`. **Base** `3d33e15cd304e8cc8dadc8433dd0eded0563c9cb`. **Previous review** of `824a95b02fa5d832eeb47fd9cb486964dd199c9b`, in `REVIEW.md`. **Player** `CCF-S1-20261231-L04-af6f448-Linux-x64`, built from `af6f4487e56e5d1457198ee4b6e5da015ecc32f1`.

**Verdict: APPROVED.** B1 to B4 are repaired. I found nothing blocking, and three small notes.

Evidence is in the external scratch folder `unity-3d-field-journal-hud-20261231-review2/` (`shots/`, `logs/`, `play/runs/`). No product code was changed.

## The four blocking findings

| Finding | Result in the player, 1280x720 and 1920x1080 |
| --- | --- |
| B1, look-only reason lost in a partly loaded rack | Fixed. In Rack 2 of the wide stand, "Work Plan already approved" stays at the right and "Marks unavailable · Rack not fully loaded" has its own place beside the rack. Same in Minimal Sight and Hidden. Shots `wideH-cross`, `-minimal`, `-minmap`, `-mintab`, `-hidden` |
| B2, messages covered in Minimal Sight | Fixed. The reason and keys stay at the right edge, clear of the inspector, minimap, tablet and compass. Shots `lookH-mininspect`, `-minimap`, `-mintab`, `-hidinspect`, `-hidmap` |
| B3, rack name lost in Minimal Sight and Hidden | Fixed. "Rack 1" or "Rack 2" stays at the left in both modes. Same shots |
| B4, visible faults passing the tests | Fixed. All 13 faults that needed a test are now caught, using my own expressions from the first review |

## Old box against new line

I read the visibility rules and text of the old box in the base `RackWalkHud.Render`, and compared each combination with `RackTopLine.Render`. The builder's table is right. Nothing the old box told the player is missing, apart from the changes the owner chose: this walk's marks in place of all marks in the rack, and an empty slot on a clean walk.

- Q with marking unavailable cannot be shown: `RackStand.cs:1300` ends the preview before the frame is drawn. The reason therefore cannot be hidden behind Q.
- Look-only walks now also show the loading warning in a partly loaded rack. The old box did not. It is true and useful, and nothing is said twice.
- Marking with Q in a partly loaded rack had no player evidence. I ran it in all three HUD modes at both sizes: rack, warning and Q are all visible (`wideqH-cross`, `-minimal`, `-hidden`), and the warning returns to the right when Q is off (`-off`).
- Teaching in a partly loaded rack was checked by reading the code and by the panel tests only.

## Player checks

Sixteen walks, eight per size. Every one ended normally, was handed back to the Stand Map, and logged 0 exceptions.

| Walk | Both sizes |
| --- | --- |
| Approved plan, partly loaded rack, three HUD modes | Correct |
| Marking and Q in a partly loaded rack, three HUD modes | Correct |
| Look only with inspector, minimap and tablet | Correct |
| Scenario 1 marking walk: Crop, Fell, Q, Habitat | 0/0/0, 1/0/1, 1/1/1. The Stand Map gained the same three marks. Earlier Habitat Trees stay 0 |
| Mixed, Money on, marked Habitat and Fell, crossed racks | 43/32/25% and 2.99 m³/ha become 36/33/31% and 0 m³/ha. Marks stay 0/1/1. Cash €9,491.00 and 39.8 h stay. All agree with the Stand Map data |
| Same stand, can out, camera raised after crossing | Correct |
| Planting: open, two quick clicks, undo | One draft, then none. Message kept. No tree marks |
| Year 4 follow-up | Starts with 1 Habitat Tree. A new one gives 1 and 1. Undo gives 1 and 0 |

I saw no overlap with the compass, guide, checklist heading, inspector, minimap or tablet, and no box, bar or lower edge.

I also laid out the longest case on a scaled panel: Year 135, €1,128,450.00, 12/10/134 marks, the long look-only reason and a partly loaded rack, in every HUD mode. Nothing overlapped, and Q stayed on two lines.

**Contrast.** Lowest values, using the builder's backing estimate on my own frames:

| | 1280x720 | 1920x1080 | Target |
| --- | --- | --- | --- |
| Text in the repaired states (14 frames each) | 6.50:1 | 6.47:1 | 4.5:1 |
| Text with marks showing (8 each) | 5.42:1 | 6.52:1 | 4.5:1 |
| Mark symbols (8 each) | 3.76:1 | 3.87:1 | 3:1 |
| Open sky with marks or Q (3 each) | text 6.32, symbols 4.48 | text 6.32, symbols 4.47 | |

My separate measure on the lettering itself gave at least 6.48:1 on 92 frames.

## Tests

I reran both suites on the reviewed commit: **1,158 EditMode and 17 PlayMode passed**, none failed or skipped. Compared by name with the first review, nothing was lost and nine EditMode cases were added. My list matches the builder's. I read every changed expectation. The only altered one is the Q text, which now includes the counts. The rest are additions.

**Faults.** I ran 29 single faults: the 13 from the first review and 16 new ones on the changed code. 25 were caught, including all 13. All controls passed. The faults existed only in private copies; the worktree source hashes were unchanged afterwards. Afterwards I recompiled the clean source and checked that no fault was left in the compiled game. Patch: `logs/rev2-faults.patch`.

My first fault run was invalid: a leftover compile server had compiled the original files. I discarded it, stopped the server, and confirmed that every fault was compiled in before counting results.

## Notes (not blocking)

- **N4.** `RackTopLine.cs:158`: nothing tests that Q leaves out the counts when progress is unknown. Removing the `s.HasProgress` guard would show three invented zeroes and still pass. The code is right today, and the current server always sends progress on a marking walk.
- **N5.** `RackTopLine.cs:103`: no test says that the rack name stays at the left in Minimal Sight and Hidden, or that the message text is right-aligned (`WalkOverlays.uss:467`). Either could move sideways unnoticed. In the player both are in the right place. The tests do check that the name shows, that the slot is at the right edge and that nothing overlaps.
- **N6.** With Q on, the counts are plain words without "Draft marks" or symbols. If the only Fell mark was made before this walk, the player sees an outlined gap beside "0 Fell". This follows from the owner's choice to count only this walk's marks.

The fourth surviving fault, `memoPartial`, needs no test: whether a rack is partly loaded changes only together with other compared values.

N1 to N3 from the first review still stand and were left alone as agreed.

## Scope and identity

- The repair changed two production files, `RackTopLine.cs` and one rule in `WalkOverlays.uss`. Everything else is tests and the handoff. The ordinary Field Frame layout, figures, shade and sprig were not touched.
- Production files are identical between the player's commit and the reviewed commit. The player's folder digest matches the handoff: `04b89fa287ef20d2bc3cd0aad71a1259ce11b6f097ea5bb39ee7d86d2e40644a`.
- Against the base, only the listed bridge, style, test and handoff files changed. No package, scene, prefab, setting, save or simulation change. No personal names, emails, home paths or "corridor".

## Limits

Linux only, two 16:9 sizes, one graphics chip. Not tested by me: Windows, other aspect ratios, frame time (I read the builder's figures but did not remeasure), a slow or failed optional reply in the player, a woodland changing mid-walk in the player, and the compiler warning count. The tallest guide card, waypoint and full-screen tablet were not repeated in the player this time. The shade strength and bolder sprig are for the owner to judge.

APPROVED
