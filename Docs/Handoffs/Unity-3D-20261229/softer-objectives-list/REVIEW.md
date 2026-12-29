# Review: softer objectives list (3A)

Commit reviewed: `7dd983339f7d84e09d54814d93a3accc507a4240` (base `f9342b96719eff2865161465b8cbaf681ac965bd`).
Player: `CCF-S1-20261229-S3-7dd9833`. Its build identity names this commit, and all 187 files match the package manifest.
I played 9 walks on private hosts at true 1920x1080 and 1280x720. All returned normally with 0 exceptions.

## Requirements

| # | Result | Evidence (`shots/` unless noted) |
|---|---|---|
| 1 Card first, O switches, resets | Pass | `a720-start`, `a720-list`. The list survives sprays, tablet, HUD modes, pause, and Rack 2 and back (`cross1080-back`). A second walk on the same host opens on the card (`a720-again-start2`). Each walk is a new player process. Step reset is covered by a unit test. |
| 2 Same live data, undo unticks | Pass | `spray1080-pair` 1/1, then right-click clear 0/1, re-mark, U 0/1. Habitat ticks and unticks (`last720-all`, `last720-unhab`). Host marks agreed each time. No rule, save or bridge contract file changed. |
| 3 No checklist: unchanged | Pass | `firsta720-nolist`, `-nolist-o`, `-nolist-guide`: no hint, O does nothing. The Rack 2 card behaves the same. Unit tests cover 2 and 5 lines. |
| 4 Tablet, full screen, inspection | Pass | `tablet1080-help`, `tablet1080-tab-list`, `warn720-map`, `warn720-map-o` (O ignored), `warn720-restored`, `a720-info` (hidden), `a720-pause` (back after close). |
| 5 Warnings, M, way back | Pass | `warn720-w1`; the warning also stays over Tree Info (`warn720-w2`). M opens the full card and explanation (`cross1080-back-m`). Way back: top bar, bottom keys in Minimal, a line under the list in Hidden (`spray1080-hid`). |
| 6 HUD modes, no blocking | Pass | `spray1080-min`, `spray1080-hid`, `tablet1080-tab-hid`. With the cursor freed, a click where the card used to be resumes looking at both sizes (`tablet1080-cursor-click`). |
| 7 Contrast, legibility, cost | Pass | My own measure: lowest 7.2:1 (720p, sun glare), 9.4:1 to 17:1 in the other sampled views. No clipping seen. The zero-allocation test passes; recorded medians are the same for card and list (130.4 / 130.2 ms, 97.5 / 97.5 ms). |

## Code
- The cached guide cannot go stale: `SecondHalf()` makes a new report object when rivals, candidates, marks or intent change, and the guide compares that object and the section.
- O is read only while the walk is live, so pause ignores it (`tablet720-pause-o`). There is no text entry in the walk. O works with the rival list, gap preview, tablet help and right-drag look.
- On the first raised frame the panel still has its left-side layout. The new half-width test ignores that instead of squeezing the tablet.

## Test records
Final EditMode 1000/1000, PlayMode 5/5, build 0 errors; commit records match. The mutation run really fails 7 of 17. It proves the default view and Crop Tree label, not every behaviour.

## Looks
Quiet and readable, and close to 3A. Over dark trees the shade almost vanishes. Against direct sun it reads as three dark pills, heavier than the mockup, but that is what keeps it legible.

## Findings
Blocking: none.

Notes:
1. In sun glare the shade looks like pills. Repeat: list on, face 130 degrees, look up 32 degrees (`cross1080-glare`).
2. With the tablet up, a warning wider than the tasks moves the task lines left until it clears, about 115 px at 720p. Repeat: click a tree outside the dashed outline (`warn720-w1` against `warn720-restored`).
3. Done lines are only slightly dimmer than open ones. The tick and strike do most of the work.
4. A guide with more than 5 checks would silently lose the extra lines in both views. None exists today.
5. No automated test covers the O key wiring, the Rack 2 crossing or the rebuilt guide after a section change. I checked the first two by playing and the third by reading.

HANDOFF.md: the claims I checked are true.

## Not tested
- Windows, and real mouse and keyboard hardware (input was synthetic).
- I did not rerun the test suites, compile checks or mutations; I checked their records.
- A long label or very long warning at 720p in the player. Task rows do not wrap; messages do, at 398 px.
- Compass beside the list in my own frames. I relied on the builder's `glare-open` frame and the layout bounds.
- A stage change inside one running walk; unit test only.
- My own frame timing; I recomputed the builder's.

## Process
My first 720p script had wrong key presses, so its rival-spray, pause and Rack 2 frames are invalid. Those checks were repeated in the later short walks; only its valid frames are cited.
Everything I started is closed, the lock is free, and the worktree is clean at the same commit.

## Best frames
- `~/ccf-scratch/3d-softer-list-20261229-review/shots/spray1080-pair.png`
- `~/ccf-scratch/3d-softer-list-20261229-review/shots/cross1080-glare.png`
- `~/ccf-scratch/3d-softer-list-20261229-review/shots/tablet1080-tab-list.png`

APPROVED
