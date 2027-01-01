# Independent review 2: repair round 1

Commit reviewed: `21d062ae8df81e62ae76a3a009e507f9c359a3be`. Base: `722b4b6d8bcf630f8aa4c5ca51ba3594d81ba505`. Previously reviewed: `6f8a55792f5f4c31466f9e4e43cbcd2564a2919f`. Date: 2027-01-01.

B2, N1 and N3 are fixed. B1 is fixed at the moment a switch is turned on. It is not fixed when a switch is already on and the suggestions change, so at 1280x720 the only Habitat ring can still be hidden by the status labels. That is one blocking finding.

Screenshot names are in the external folder `overlays-and-gate-20270101-evidence`. Mine are under `review-2/`.

## Requirements

| Requirement | Result | Evidence |
|---|---|---|
| B1, Builder Rack 1, Habitat turned on in Overlays, 1280x720 | VERIFIED | `1280x720-builder-habitat-overlays-before-after.png`, `1280x720-builder-habitat-overlays-detail.png` |
| B1, Stage 1 Step 2, Habitat turned on in Overlays, 1280x720 | VERIFIED | `1280x720-step2-habitat-overlays-before-after.png` |
| B1, Stage 1 Step 4, Habitat turned on in Overlays, 1280x720 | VERIFIED | `1280x720-step4-habitat-overlays-before-after.png`, `1280x720-step4-habitat-overlays-detail.png` |
| B1, Stage 1 Step 4, Habitat turned on by F, 1280x720 | VERIFIED | `1280x720-step4-habitat-f-before-after.png`, `1280x720-step4-habitat-f-detail.png` |
| The same views at 1920x1080 | VERIFIED | `1920x1080-step2-habitat-overlays-before-after.png`, both `1920x1080-step4-habitat` images, both `1920x1080-builder-habitat` images |
| Step 10, Crop and Habitat, both routes, both sizes | VERIFIED | the eight `step10-crop` and `step10-habitat` images |
| Opening step of Stages 2, 3 and 4, both switches, both routes, both sizes | VERIFIED | `review-2/driver/*-stage2-*.png`, `*-stage3-*.png`, `*-stage4-*.png` |
| Habitat already on when Stage 1 reaches Step 4, 1280x720 | MISSING (B3) | `review-2/p/1280x720-flow-step4-left-on.png` |
| Habitat left on in Builder Rack 1 while marking, 1280x720 | MISSING (B3) | `review-2/p/1280x720-labels-last-left-on.png` |
| B2, every mark made while paused, then Year 4 and Stage 2 | VERIFIED | `1280x720-paused-before-load-before-after.png` |
| N1, unrelated fells, save and load stays blocked | VERIFIED | `1280x720-loadbypass-after-load-before-after.png` |
| N3, no Step 3 flash after loading pending work | VERIFIED | `review-2/driver/1280x720-save.log`, only `walk-mark` appears |
| Undo to zero, empty save, stage list, time skip, early unrelated removals | VERIFIED | `1280x720-gate-blocked-before-after.png`, `review-2/driver/1280x720-empty.png`, `1280x720-skip.png`, `1280x720-early-cut.png` |
| Genuine players are not locked out | VERIFIED | `review-2/p/1280x720-swap.log`, `1280x720-late8.log`, `1280x720-rack1only.log` |
| A saved bookmark is not lost | VERIFIED | `review-2/p/1280x720-frozen.log`, `1280x720-swap.log` |

## Blocking finding

### B3. The Habitat ring is still hidden when the switch was already on

Stage 1, 1280x720:
1. Start Stage 1. At Step 2 press F twice. Habitat rings show.
2. Leave the switch on. Mark R1-99 as a Crop Tree, tick its first rival and add it.
3. Step 4 opens and says a dashed green ring on the map suggests a tree. Only R1-122 is drawn. The labels "Habitat Candidates" and "Reference R1-99" cover it. 33% of its outline is clear, and none of the ring can be made out in the screenshot.

Woodland Builder, 1280x720:
1. Create the Scenario 1 Replica and stay on Rack 1. Press F twice.
2. Mark R1-75 and R1-96 as Habitat Trees.
3. R1-122 is the one suggestion left. It sits under the same labels with 17% of its outline clear.

The requirement covers whenever a switch is on, not only the moment it is turned on. The Stage 1 figure matches the 33% that B1 was raised for. Running the Stage 1 steps on `6f8a55792` also gives 33%, so this is the part of B1 that was not repaired, not a new fault. At 1920x1080 both cases are fully clear.

The player can get the ring back by turning the switch off and on, or in Stage 1 by pressing Find R1-122. Nothing tells them to.

Cause: `candidateObstruction` runs only inside `toggleCandidateFilter` in `main.js`. Nothing runs it when the drawn suggestions change through a mark, a new lesson step or a rack switch.

The new driver cannot see this. It measures rings only straight after a toggle. Its Builder mode leaves the switch on while it marks all three trees, but checks only the final count of zero. The repair should run the check when the drawn suggestions change, and the driver should measure a ring after marks with the switch left on.

## Notes (not reasons for another round)

- **N7. The "both racks, before and after Year 4" allowance is too generous.** Pause at Step 2, fell one unrelated tree in each rack, execute, skip to Year 4, fell one more tree and execute. Stage 2 opens with no marks at all, and starting it records Stage 1 as complete for good. `6f8a55792` blocked this in the same session. It is documented, and it takes a second cut, so I have not treated it as blocking. The owner should decide. The executed Rack 1 cut standing in for the rival link is reasonable, because the trees to keep must still be marked.
- **N8. Stage 2 can pause while a Crop Tree is being swapped.** If Stage 2 was started with only Rack 1 thinned, or with an order still waiting, Stage 1 is not recorded as complete. Unmarking one Crop Tree then pauses Stage 2. After marking a tree again, the player has to start Stage 2 from Learn. It opened at the same step in my test.
- **N9. The moved labels stay moved.** They sit 71 pixels lower until the switch is turned off or toggled again. Zoom, resize and a rack switch do not reset them. They stayed on the map at 1280x720 and when resized to 1024x600, and did not touch the side panel, lesson card or other controls. They do cover map marks. At Step 4 they hide most of the "Fell" tag, and in the Builder they cover part of a marked Habitat ring.
- **N10. Overlays closing.** At 1280x720 it closes when Habitat is turned on in Rack 1, so a player changing several switches has to open it again. It stays open when a ring is clear beside it.
- **N11. The early return while rivals are unread.** With the read failing, the old card stays. Finish does not advance, Pause works and the bookmark is kept. Resuming a paused lesson during the failure shows no card at all. Everything recovered without a reload once the read worked.
- **N12.** The dashed Habitat ring is faint against the trees. That is the existing art choice and is for the owner.

## Questions asked of this review

- **Can starting a later stage complete Stage 1 without the marks?** I found only the N7 route. In the code, every later start meets the gate first.
- **Is the driver independent of the product helper?** Yes. It samples 72 points through the view's diagnostics and applies its own label test. On the `6f8a55792` product code, all five modes I ran failed: early, builder, paused, loadbypass and save. Its gap is B3.

## Checks run

| Check | Result |
|---|---|
| Release build | 0 warnings, 0 errors |
| Module graph | Pass, 63 modules |
| New unit tests with the pacing, reshuffle, stages and candidate suites | 92 passed, 0 failed |
| New browser driver, 10 modes at both sizes | 20 of 20 passed, subject to B3 |
| Different trees, execution in two parts, trees unmarked after execution then replaced at Year 4, Year 0 and Year 4 loads, reload | No loss. Stage 1 asks for what is missing, then completes |
| Marks made while paused, then Stage 3 started directly at Year 8 after a load | Starts, and Stage 1 is recorded as complete |
| Scenario 2 in the browser | Crop and Habitat rings visible, time skip works, no tutorial card or progress written |
| Builder replica | Rings as above. From the code, the gate does not apply to it |

**Fences.** Only the three permitted folders changed. No lesson file changed. `origin/main` is at `bdeb6a324acaf4129c10fb0846faac8b64974360` and the frozen DLL hash matches. All ten commits carry the trailer. No names, handles or host paths were found.

**The 33 comparison images.** I viewed all of them, grouped on contact sheets, and each supports its label. The Builder Crop pairs and most 1920x1080 pairs against `6f8a55792` show no difference, because those views already worked.

## Unverified

- A real 3D walk, Unity, the native desktop window and a physical display.
- Saves made by older releases.
- The later steps of Stages 2 to 4 in this round.
- Dragging the map after the labels have moved. I tested zoom, resize and rack switch.
- The existing Scenario 2 driver. It stops at the introduction pages before reaching Scenario 2, so I used a short probe of my own instead.
- Custom Builder woodlands other than the replica.

NEEDS CHANGES
