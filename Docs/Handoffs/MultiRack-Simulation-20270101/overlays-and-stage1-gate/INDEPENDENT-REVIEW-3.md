# Independent review 3: final repair round

Commit reviewed: `25982b668b4cf239ef361bc12fd28f2989af2270`. Base: `722b4b6d8bcf630f8aa4c5ca51ba3594d81ba505`. Previously reviewed: `21d062ae8df81e62ae76a3a009e507f9c359a3be`. Date: 2027-01-01.

B3 is fixed. I reproduced both routes as failing on the previous revision and passing on this one. I found no blocking fault and no new harm beyond three small notes.

Screenshot names are in the external folder `overlays-and-gate-20270101-evidence`. Mine are under `review-3/`. "Clear" is the share of 72 points on the ring's outline that no control or label covers. I worked the page with real clicks and keys.

## Requirements

| Requirement | Result | Evidence |
|---|---|---|
| B3 (a) fails on `21d062ae8`, 1280x720 | VERIFIED, 33% clear | `p/old-1280x720-a-step4.png` |
| B3 (a) fixed: Stage 1 Step 2, F twice, mark R1-99, add first rival, Step 4 opens | VERIFIED, R1-122 100% clear | `p/1280x720-a-step4.png` |
| B3 (b) fails on `21d062ae8`, 1280x720 | VERIFIED, 17% clear | `p/old-1280x720-bhabitat-marked.png` |
| B3 (b) fixed: Builder Rack 1, F twice, mark R1-75 and R1-96 | VERIFIED, R1-122 100% clear | `p/1280x720-bhabitat-marked.png` |
| Undo, and marking again | VERIFIED | `p/new-1280x720-a.log`, `p/new-1280x720-bhabitat.log` |
| Rack switch and back, then marking in Rack 2 | VERIFIED, lowest 92% | `p/new-1280x720-bhabitat.log` |
| Resize to 1024x600, 1100x700, 1440x900, 1920x1080 and back | VERIFIED, lowest 92% | `p/new-1280x720-a.log`, `p/new-1280x720-bhabitat.log` |
| Side panel closed and opened | VERIFIED, lowest 92% | same logs |
| Load a save with the switch on | VERIFIED | `p/1280x720-a-load.png`, `p/1280x720-bhabitat-loaded.png` |
| Page reload | VERIFIED, switches start off as before | `p/1280x720-a-reload.png` |
| Execute, then Years 4, 8 and 12 | VERIFIED | `p/1280x720-bhabitat-year-4.png`, `-year-8.png`, `-year-12.png` |
| Alert shown and hidden | VERIFIED | `p/1280x720-bhabitat-alerts-toggled-4.png`, `-8.png`, `-12.png` |
| The same Builder route with Crop | VERIFIED, 100% throughout | `p/1280x720-bcrop-marked.png`, `-loaded.png`, `-year-12.png` |
| All of the above at 1920x1080 | VERIFIED, 100% throughout | `p/1920x1080-a-step4.png`, `p/1920x1080-bhabitat-marked.png`, `p/1920x1080-bcrop-marked.png` |
| Scenario 2, last Habitat suggestion in each of three racks, then Years 4 and 8, 1280x720 | VERIFIED, lowest 92% | `p/1280x720-s2all-hab-last-MA-A.png`, `-MA-B.png`, `-MA-C.png` |
| Stage 1 gate file unchanged | VERIFIED | the whole `tutorial` folder has the same Git tree in both revisions |
| Stage 1 gate smoke test | VERIFIED | `driver/*-gate-blocked.png`, `driver/*-gate-opened.png`, `driver/*-paused-before-load.png` |

Nothing is MISSING.

## New harm probes

| Probe | Result |
|---|---|
| Idle page, 3 seconds | No checks and no redraws |
| Pan, orbit drag, keyboard pan | One check, after the movement ends. The ring is clear afterwards |
| Wheel zoom, 6 notches | Six checks. Frames stay at 17 ms. The labels step down or up with the ring and do not flicker back and forth |
| 12 quick Crop mark changes | 2.87 s, against 2.82 s before. One check each |
| Advance to Year 4, and to Year 8 | 1.04 s and 0.75 s, against 1.08 s and 0.74 s before |
| Three cycles in one skip | One check. The ring is clear at Year 12 |
| Page and console errors | None |
| Labels | Back in their usual place whenever they are not needed. Never off the map, and never over the side panel, lesson card or other controls in any run, apart from touching the open Overlays panel at 1280x720 |
| Using Overlays with a covered ring | It stays open for the ground choices, background picker, opacity keys and a mouse drag on the opacity slider |
| Focus after Overlays closes itself | Goes to the Overlays button when focus was in the panel |
| Does a kept switch leak after Load? | No. A new Builder woodland, Scenario 2, starting or resuming a stage, and restarting Scenario 1 all begin with both switches off. A Load with the switch off leaves it off |
| Lesson behaviour after Load | The same card returns |

## Blocking findings

None.

## Notes

- **N13. Zooming in can push the ring under the top bar.** In Builder Rack 1 at 1280x720 with only R1-122 left, roll the wheel in six notches over the map. The ring moves up under "Walk This Rack in 3D" and is 44% clear. The same happens on `21d062ae8`. The player moved the camera, and zooming out brings the ring back. The README says the camera stays under player control, which is a sound choice. `p/1280x720-perf-zoomed-in.png`
- **N14. Overlays can close after a zoom or a window resize.** At 1280x720, with only R1-122 left and Overlays open over it, one wheel notch on the map or a change of window size closes the panel. It reopens with one click and no setting is lost. This did not happen at 1920x1080.
- **N15. A panel the player opens over the ring stays there.** Opening Overlays does not close it again, even if it covers the only ring. That is needed for the panel to be usable.
- **N9 is fixed.** The labels now return to their place by themselves.
- N2, N4, N5, N6, N8, N10 and N11 still stand as notes. Moved labels can still cover part of a Fell badge or a marked Habitat ring. N7 and N12 are with the owner.

## Checks run

| Check | Result |
|---|---|
| Release build | 0 warnings, 0 errors |
| Module graph | Pass, 63 modules |
| New unit tests with the pacing, reshuffle and stages suites | 62 passed, 0 failed |
| New browser driver, 14 modes at both sizes | 28 of 28 passed |
| New driver run on the `21d062ae8` product | `lesson-habitat` and `builder-habitat` both fail, recording 36% and 18%, so the driver does catch B3 |

**Fences.** Every edit from the base is in the three permitted folders. No lesson wording changed. `origin/main` is at `bdeb6a324acaf4129c10fb0846faac8b64974360`. The frozen DLL hash matches. All 13 commits carry the trailer. I found no names, handles or host paths.

**Comparison images.** I viewed the four new ones at full size:

| Image | Result |
|---|---|
| `1280x720-lesson-habitat-left-on-before-after.png` | Supports its label |
| `1280x720-lesson-habitat-left-on-detail-before-after.png` | Supports its label. The dashed ring is plain to see after, and hidden before |
| `1280x720-builder-habitat-left-on-before-after.png` | Supports its label |
| `1280x720-builder-habitat-left-on-detail-before-after.png` | Supports its label. The ring is clear after, and part of a marked Habitat ring is covered |

By file time, none of the other 33 was refreshed after review 2, so I did not view them again.

## Unverified

- Unity, a real 3D walk, the native desktop window and a physical display.
- Saves made by older releases.
- Builder woodlands other than the replica.
- Crop suggestions used down to the last one. Many remained in every Crop run.
- Crop in Scenario 2, and Scenario 2 at 1920x1080, in this round.

APPROVED
