# Task 2 independent review: can wording, Field Tablet first open, Return to Stand Map highlight

Base `8f6d7c7039b81c9d4a709701405d33ec5a6a9df7`, code `49da34d5931c3f52d45d96c5ed5baeb1736405c8`, tip `ecdcdf81183d8d2536d8daadd90819b568ce73fa` (the tip adds only the handoff).
Player L02-49da34d, folder SHA-256 recomputed: `bb66cee5…af965`, matches. Compared with L01-e492ac8 and the player the owner used (Unified3D-Cards-20270101).
Own runs: real player, combined Stand Map server, real X11 keys and mouse, 1280x720 and 1920x1080. Evidence root `~/ccf-scratch/shift-3d-20270102/review-task2/` (`evidence/`, `logs/`, sheets `m1`–`m8.jpg`).

| Requirement or fail condition | Result | Evidence |
|---|---|---|
| No `H + left-click` or equivalent in 3D objectives, cards, checks, help | VERIFIED for second-half card and list, first-walk Habitat and first Crop cards, Stage 2 card. Remaining cards: source search finds none, NOT VERIFIED on screen | `new-*-half/`, `new-*-hl-1/`, `new-*-follow/`, `new-720-cans/` |
| New can sentences are true | VERIFIED. C, X, H alone mark nothing; the click then marks Crop, Fell, Habitat. Same key again stows | `logs/new720-a-cans.txt` |
| Text when the can is already held | VERIFIED. "Your can is ready. Left-click…"; with blue held it still names H for white | `new-720-half/held`, `blue-held` |
| Stage 2 "Choose blue (C) or white (H). Left-click to change a mark" | VERIFIED. R1-99 went Crop, Habitat, Crop | `logs/new720-change2.txt` |
| Lens wording | VERIFIED. F cycles Off, Crop, Habitat (two presses from Off gave Habitat Lens) | `new-720-s3-wheel/`, `new-720-s3-rack1/` |
| First open shows the full rack and the player, Stage 1, 2, second half and 3 | VERIFIED both sizes, 1.000x, both racks visible | `first-open`, `tablet*` PNGs; `VIEWS` lines |
| Stage 3 from the real `agent-stage3` checkpoint, with and without a groundPin, either rack, each lens | VERIFIED 1.000x in every case | `new-720-s3-{plain,pin,wheel,rack1,tree}`, `new-1080-s3-{plain,rack1}` |
| Wheel before Tab; wheel still spinning through Tab | VERIFIED 1.000x on opening. See note 2 | `new-720-s3-{wheel,spin}`, `new-720-free-*` |
| Crossing racks with the tablet open, not zoomed | VERIFIED. Stays 1.000x, player visible | `new-720-s3-cross/` |
| Reopen keeps zoom and pan | VERIFIED 1.563x, same centre. See note 1 | `new-*-s3-plain/reopen` |
| Expand keeps the view; pan stops at the stand edge; zoom out returns to 1x | VERIFIED | `logs/new720a.txt`, `logs/new1080-b-half2.txt` |
| Collapse button keeps the view | VERIFIED at 1.000x only, 720. Collapsing while zoomed in: NOT VERIFIED | `new-720-zoomcross/Player.log` |
| Player marker easy to see | VERIFIED. Dark disc, gold edge and view cone; partly overlaps marks beside it | `m2`, `m4`, `m6` |
| Highlight absent before any objective asks | VERIFIED. First walk before its last mark, and second half | `pause-before-ask`, `new-*-half/pause` |
| Highlight on the first ask | VERIFIED live: spraying the last tree changed the card and the next pause was highlighted | `pause-first-ask` |
| Survives Resume, and closing without using it | VERIFIED | `pause-again`, `restart-not-used` |
| Stops after use, including after a restart with the same preferences | VERIFIED. Used by keyboard, then restarted | `restart-used` |
| Keyboard focus visible; not colour alone | VERIFIED. Third Tab reaches it; dark fill, thick gold border, arrow, bold | `new-*-hl-2/focus` |
| Reduced motion | No such setting found in the source; the highlight is static | code reading |
| No overlap or clipping at either size | VERIFIED on the cards, tablet and pause menus captured | `m2`, `m4`–`m7` |
| Tests fail when each fix is removed | VERIFIED. Overlay breakage: EditMode 7 failures covering all three fixes, PlayMode tablet test 1 failure; clean rerun 201/201 | `logs/mutE`, `mutP`, `clean` |
| Builder suites on the code SHA | Raw XML inspected: 1235/1235, 672/672, 21/21; warnings identical to baseline | `../logs/t2full`, `../logs/t2b` |
| Files inside permission, identity, privacy | VERIFIED. Only Assets and this handoff folder; agent identity; no host paths | `git diff`, `git log` |
| 0 exceptions | VERIFIED in all my completed candidate sessions | `logs/` |

## The owner's "zoomed tight around the player's feet"

Cause: **UNCONFIRMED**. Neither previous player opened tighter than 1.12x on its own, including from the real checkpoint. With the cursor freed over the map area and the wheel still turning, they reached 1.40x. The corner minimap also shows both racks in code.
Requirement (first open always shows the full rack and the player): **VERIFIED** in every case above.

## Findings

No blocking findings.

1. Note, medium, a change from the previous player. Zoom in on Rack 1 (about 3x), walk into Rack 2, reopen the tablet. It still shows the old part of Rack 1 while the footer says "Rack 2", and the player arrow is off the map. L01 re-framed on crossing. This follows the accepted rule to keep the player's zoom, needs a deliberate zoom first, and zooming out recovers it. It is the closest thing I found to the owner's complaint, so I recommend a small follow-up: when the player's position is outside the kept view on reopening, centre on the player or reset to 1x. Evidence `m8.jpg`, `logs/new720-b-zoomcross.txt`, `logs/old720-a-zoomcross.txt`.
2. Note, low. If the cursor was freed with V over the map area and the wheel keeps turning after the tablet is up, the map zooms (1.25x seen, rack edges slightly cropped). The first frame is 1.000x, and this is the normal map scroll control.
3. Note, low. While the tablet is up on the finished first walk, the card says "lower the tablet before marking" although nothing is left to mark. That text was there before this task.

## Not tested

Windows; the tablet with more than two racks; the highlight after a mouse click on the button (I used the keyboard); the F10 exit; cards listed above as not seen on screen.
One 1080p highlight run was discarded because two players at once made drawing lag; it was repeated alone and passed.

APPROVED
