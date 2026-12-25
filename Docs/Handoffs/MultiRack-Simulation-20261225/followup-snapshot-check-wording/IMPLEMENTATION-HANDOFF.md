# Follow-up: Review Snapshot check and draft card wording

- Branch: `fix/multi-2d-snapshot-check-draft-wording-20261225`, from `ce5f07f12cc1b1b7d0a6d27655201b4628574b86`
- Tested code commit: `02931b25521a39e528215a72c03e5f642235058f`. The commit after it adds only this folder.
- Not pushed, not merged, not independently reviewed.

## In short

1. **The automatic check for the Review Snapshot now asks "can the heading be read?"** Before, the tutorial's gold frame could stand
   in for a heading nobody could see. This changes tests only.
2. **The "Review your Rack 1 draft" card no longer sounds like the new "Compare with proposed" button.** It now says: "Look through
   the trees you marked to keep in Rack 1 and the rivals you marked to fell." Under "Show me how", "proposals to fell" is now "trees
   to fell". See [the card](draft-card-1280x720.webp).

## How the check works now

The old check hid the whole heading, frame included, and counted changed pixels. The new one changes only the paint of the letters,
so the box, frame, outline, shadow and background are the same in every picture.

1. It finds where the letters belong, by drawing them in white and then in black with fades, blurs and masks taken off. The pixels
   that differ are the letters.
2. It looks at the page as the player has it, with and without the letters.
3. At least 80% of the letter pixels must stand out from the background with a contrast of 3 to 1 or more, and no more than a quarter
   of the letters' strength may spill outside their edges.

The Recovery line on the chart is judged the same way, by its stroke, and the chart's labels as text. In the runs traced while
building it, readable text scored 100% and every listed fault 0%. The code is in `tests/shared/on-screen.mjs`.

## The control list

All are in `drive-pacing.mjs`, with the tutorial's real gold frame in place, and the driver checks that the frame is there. "Old check"
is the same driver with the base version's judging code.

| Fault | Old check, 1280x720 | Old check, 1920x1080 | New check, both sizes |
|---|---|---|---|
| a. Heading in the panel colour | **wrongly passes** | refused | refused |
| b. Heading transparent | **wrongly passes** | refused | refused |
| c. Pane blurred by 8px | **wrongly passes** | **wrongly passes** | refused |
| d. The existing four | refused | refused | refused |
| e. Chart line in the panel colour | **wrongly passes** | **wrongly passes** | refused |
| e. Chart line transparent | **wrongly passes** | **wrongly passes** | refused |

**The old check did not fail on a and b at 1920x1080.** The brief expected it to. Probably the frame's pixels fall just outside the
picture at that size; I did not look into it further.

- Faults a to d must also fail the separate check that the card points at the heading. Faults e must leave that one passing.
- After each fault is removed, the real Snapshot must count again at the first look.
- The nine faults run in every pacing route that reaches the review, except the runs that are broken on purpose.
- The `empty` route also looks at the real Snapshot 10 times in a row with the frame and 10 without, on opening and again on
  reopening. Each look is one try with no retry: 40 of 40 at both sizes.

## Results

Node 22, Playwright 1.66.1, Chromium with GL, 180-second limit per run, at most two at once. Passed / failed:

| Run | 1280x720 | 1920x1080 |
|---|---|---|
| pacing few | 63 / 0 | 63 / 0 |
| pacing many | 61 / 0 | 61 / 0 |
| pacing empty | 66 / 0 | 66 / 0 |
| pacing nothing | 49 / 0 | 49 / 0 |
| pacing panel | 38 / 0 | 38 / 0 |
| pacing dropped | 51 / 0 | 51 / 0 |
| pacing few, off the screen (must fail) | 41 / 4 | 41 / 4 |
| pacing few, transparent (must fail) | 41 / 4 | 41 / 4 |
| pacing empty, off the screen (must fail) | 39 / 3 | 39 / 3 |
| pacing empty, transparent (must fail) | 39 / 3 | 39 / 3 |
| extend-compare guided | 20 / 0 | 20 / 0 |
| extend-compare free | 32 / 0 | 32 / 0 |
| extend-compare unticked | 26 / 0 | 26 / 0 |
| final-behaviour | 56 / 0 | 56 / 0 |
| flow-a | 2 / 0 | 2 / 0 |
| Old check, pacing empty (for comparison) | 61 / 5 | 63 / 3 |

- Every failure in the "must fail" runs is a Snapshot check. No unexpected console or page errors.
- Not asked for, but they use the same check, so run once at 1280x720: pacing old 35 / 0, nearby 49 / 0, later 62 / 0;
  extend-compare changes 17 / 0 (provokes its own 409), many 15 / 0, nomap 4 / 0.
- Release UI build: 0 warnings, 0 errors. Module graph: PASS, 55 modules.
- Unit files that touch the tutorial, 26 of them: 161 tests, 160 passed, 0 failed, 1 skipped (it compares supplied artwork originals).
- Two problems on the way. The first `final-behaviour` run at 1280x720 hit the 180-second limit because its launcher helper
  (`tests/s1-save-continuity/LauncherHost`) was not built; after building it, it passed. The first `few` and `many` runs failed one
  check, explained next.

**Did another check rely on decoration?** One did besides the heading: "points at the History button". At 1280x720 that button shows
only a clock icon, with no letters. That check now judges the icon's lines. All other uses judge real text and passed unchanged.

## What the check still cannot detect

- **Mild damage.** In a small test page a 1px blur still passed and 1.5px was refused; 50% opacity passed and 40% was refused.
- **Part of the text covered by something that ignores the mouse.** Only the uncovered part is judged. Fully covered is refused.
- **Text that is sharp but wrong:** upside down, mirrored, letters on top of each other, or the wrong words.
- **One bad line in a large card.** A card or table is judged as a whole, so up to 20% of its letter pixels may be unreadable.
- **Other chart parts.** The dots and grid lines are not judged.
- One healthy rack chart is enough; the check does not ask for both racks.

## Other wording that could be mistaken for the new button (not changed)

- **`Compare Rack 2`**, the Continue button on this same card. It does read confusingly: the card sends the player to the Work Plan,
  where "Compare with proposed" is, and this button compares nothing. It only moves on to the Rack 2 Habitat Tree card. "Go to Rack 2"
  would be clearer.
- **The Stage 1 introduction**: "mark the next group in Rack 1 and compare Rack 2". Milder, but the same idea.

The other uses of "compare" in the tutorial are about readings, charts, tree heights or years, and are clear.

## Not run

Core.Tests, Phase1Save.Tests, selftest.sh, the full 2D gate and Unity, as the brief says. Windows was not tested.
