# Independent review: Stand Map overlays and Stage 1 marking

Commit reviewed: `6f8a55792f5f4c31466f9e4e43cbcd2564a2919f`. Base: `722b4b6d8bcf630f8aa4c5ca51ba3594d81ba505`. Date: 2027-01-01.

The Step 10 ring bug and the Undo-to-zero bug are fixed. Two blocking problems remain: Habitat rings are still hidden at 1280x720 in some views, and a player who made every required mark while the lesson was paused is now locked out of Stage 2.

Screenshot names below are in the external folder `overlays-and-gate-20270101-evidence`. Names starting `review/` are mine.

## Requirements

| Requirement | Result | Evidence |
|---|---|---|
| Step 10, Crop rings by Overlays and by F | VERIFIED | `1280x720-step10-crop-overlays-before-after.png`, `1280x720-step10-crop-f-before-after.png` and the 1920x1080 pair |
| Step 10, Habitat rings by Overlays and by F | VERIFIED | `1280x720-step10-habitat-overlays-before-after.png`, `1280x720-step10-habitat-f-before-after.png` and the 1920x1080 pair |
| Stage 1 opening steps, Crop rings by both routes | VERIFIED | `review/probe/head/1280x720-walk.log` |
| Stage 1 Step 4, Habitat ring by both routes, 1920x1080 | VERIFIED | `review/probe/head/1920x1080-s1-habitat-ov-habitat.png`, `1920x1080-s1-habitat-f-habitat.png` |
| Stage 1 Step 4, Habitat ring by both routes, 1280x720 | MISSING (B1) | `review/probe/head/1280x720-s1-habitat-ov-habitat.png`, `1280x720-s1-habitat-f-habitat.png` |
| Stage 1 Step 2, Habitat rings by Overlays, 1280x720 | MISSING (B1) | `review/probe/head/1280x720-early.log` |
| Every step of Stages 2, 3 and 4, both switches, both routes | VERIFIED at 1280x720 | `review/probe/head/1280x720-sweep.log`, and the stage 2, 3 and 4 images in `review/rerun/` |
| Woodland Builder, Crop rings by both routes | VERIFIED | `1280x720-builder-crop-overlays-before-after.png`, `1280x720-builder-crop-f-before-after.png` and the 1920x1080 pair |
| Woodland Builder, Habitat rings by F | VERIFIED | `1280x720-builder-habitat-f-before-after.png` and the 1920x1080 image |
| Woodland Builder Rack 1, Habitat rings by Overlays, 1920x1080 | VERIFIED | `1920x1080-builder-habitat-overlays-before-after.png` |
| Woodland Builder Rack 1, Habitat rings by Overlays, 1280x720 | MISSING (B1) | `1280x720-builder-habitat-overlays-before-after.png` shows no usable ring on either side |
| Finish button, Continue, Undo to zero and an empty save cannot pass the marking steps | VERIFIED | `1280x720-gate-blocked-before-after.png`, `1280x720-gate-opened-before-after.png`, `review/rerun/1280x720-empty.png` |
| Stage list, time skip and unrelated removals cannot pass, in one session | VERIFIED | `review/rerun/1280x720-skip.png`, `review/rerun/1280x720-early-cut.png` |
| The same, after a save and load | MISSING (N1) | `review/probe/head/1280x720-loadbypass.log` |
| Genuine progress is not locked out | MISSING (B2) | `review/probe/head/1280x720-paused-stage2.png`, `1280x720-paused-stage1.png` |
| Saved progress is not lost | VERIFIED | `review/probe/head/1280x720-late.log`, `1280x720-reload.log` |

## Blocking findings

### B1. Habitat rings are still hidden at 1280x720

Woodland Builder:
1. Use a 1280x720 window. Create the Scenario 1 Replica.
2. Stay on Rack 1. Open Overlays and turn on Show Habitat Candidates.
3. Three rings are drawn. Overlays stays open and covers R1-96 fully and most of R1-75. The status labels at the top right cover R1-122. The clear parts of the three rings are 0%, 23% and 17%.

Scenario 1, Stage 1, Step 4 ("Keep a tree for wildlife"):
1. Use a 1280x720 window. Mark R1-99 and add one rival.
2. Turn on Show Habitat Candidates in Overlays, or press F twice.
3. Only R1-122 gets a ring, by design. The "Habitat Candidates" and "Reference R1-122" labels cover it, leaving 33% clear. The card tells the player to look for this dashed green ring. Closing Overlays does not help.

Step 2 by Overlays measures the same as Builder Rack 1. The base commit gives identical figures, so this is the owner's reported problem left unfixed here, not a new fault.

Cause: `candidatesCoveredBy` in `map/view25d/adapter.js` asks `elementFromPoint` what is over each ring centre. The status labels ignore the pointer, so that call looks straight through them. R1-122 counts as clear and Overlays is not closed.

The new driver uses the same test, which is why it passes ("1 centre uncovered") while the player sees no usable ring. It also never measures Steps 2 to 9. A repair needs to count the status labels as cover, deal with Step 4 when only the labels are in the way, and make the driver check the visible ring at the early steps.

### B2. A player who made every required mark while paused is locked out of Stage 2

1. Start Stage 1 and keep one Crop Tree. At Step 3 choose Pause this lesson.
2. Add a rival for that tree from the Tree panel. Mark R1-122 as Habitat. Keep two more Crop Trees. Add one tree to fell in Rack 2.
3. Approve and Execute. Skip to Year 4.
4. Open Learn. The Stage 2 button is disabled and reads "Stage 1 · First Thinning".
5. Resume Stage 1. It asks again for a rival at Step 3, though the rival has already been felled.

On the base commit Stage 2 starts, and resuming Stage 1 completes it. Here the player must mark and fell one more Rack 1 tree to get through. I confirmed that route works, so it is not a dead end, but it forces a real extra removal. Saving and loading the same woodland also clears it, which shows the state was acceptable.

Cause: `missingRackMark` needs a stored rival and Crop Tree pair. `updateRack1ReleaseLinks` only records pairs while the lesson is running and only for orders still waiting, so a rival ordered and felled during a pause is never paired.

## Notes (not reasons for another round)

- **N1. Save and load gets round the gate.** Pause at Step 2, fell one unrelated tree in each rack, execute, skip to Year 4, save, then load. Stage 2 opens with no Crop or Habitat marks. Before the load it is correctly blocked. This comes from the deliberate allowance for older saves (`previousCut`), and tightening it could lock those saves out. The owner should know it exists. Settle it with B2, because at present the player with no marks can pass and the player with all of them cannot.
- **N2.** The disabled Stage 2 button and the spoken notice show only "Stage 1 · First Thinning". It is an existing title in a new place, with no wording edit, but it does not say what to do.
- **N3.** After loading a Year 0 save with pending work, the Step 3 card flashes for about 0.1 seconds before the right card returns. If the rival read fails, Step 3 stays until a retry succeeds. It recovered by itself in my test.
- **N4.** At Step 9 or 10, if the map is panned so Rack 1 sits under the side panel, the rings are off view. Turning a switch on does not move the map. That behaviour is unchanged.
- **N5.** At the closed half, rings now show beneath the label "Opens after your 3D walk". Tab still visits only marked Crop Trees, no finish button appears, and marking a tree there does not advance the lesson.
- **N6.** The solution's Release build writes the page server to a Debug folder. Drivers fall back to it, but the Scenario 2 driver does not.

## Checks run

| Check | Result |
|---|---|
| Release build, SDK 8.0.133 | 0 warnings, 0 errors |
| Module graph | Pass, 63 modules |
| New unit tests plus the pacing, reshuffle, stages and candidate suites | 92 passed, 0 failed |
| New unit tests copied onto the base code | 3 of 3 fail, as they should |
| New browser driver, 7 modes at both sizes | 14 of 14 passed, subject to B1 |
| Different trees, different order, extra marks, late swaps, approved and executed plans, Rack 2, Years 4 and 8 | No genuine loss. Dropping to two Crop Trees shows the missing step and the old place returns once fixed |
| Save and load: pending, approved, Rack 1 cut, both cut, Year 4 | Correct card each time |
| Completed Stage 1, then Crop Trees unmarked in Stage 3, then reload | Not thrown back |
| Reload at Step 10 | Place kept, rings work |
| Extend open in Woodland Builder, F pressed | Rings drawn, Extend stays open |
| Lowest-ranked of the five offered rivals, then save and load | Place kept |
| Cost of the gate check | 338 calls took about 12 ms in total. Not a concern |
| Merge with the 2D integration branch at `1a52ffbe` | Clean |

**Rings sweep.** For the steps between the first and last of Stages 2 to 4, I set the active step directly in the page rather than playing each step. The woodland and marks were real.

**Changed existing tests.** They are legitimate. The fixtures now carry the marks a real player would have. The cases for finishing a half with 0 or 1 Crop Trees were removed because the new rule forbids them, and a test that the finish button is withheld replaces them. The walk driver now expects rings at the closed half, as required.

**map-first-lenses-ui.** No regression is hidden. I ran it on both commits side by side and both stopped at the same point, waiting for "Pause this lesson" in the Lessons List. The earlier difference did not repeat, which points to start-up timing. Neither commit gets past the driver's start-up, so it gives no evidence about lenses.

**Fences.** Only the three permitted folders changed. No lesson file changed and no tutorial wording was edited. One non-tutorial notice, "Leave Extend to show candidate rings.", was removed because it no longer applies. Protected branches are at the stated commits and the frozen DLL hash matches. Every commit has its trailer. No names, handles or host paths were found.

**The 22 images.** I viewed all of them. Twenty-one support their claim. `1280x720-builder-habitat-overlays-before-after.png` does not: both sides look the same and neither shows a usable ring. The Builder pairs otherwise show no before and after difference, because those views already worked.

## Unverified

- Scenario 2 in the browser. Its driver could not start because of N6. From the code, the gate applies only to Stage 1 on the Scenario 1 woodland. The Scenario 2 unit test passes.
- A real 3D walk, Unity, the native desktop window and a physical display.
- Saves made by older releases. I used saves made by this commit only.
- Stages 2 to 4 between first and last steps at 1920x1080, and custom Builder woodlands other than the replica.

NEEDS CHANGES
