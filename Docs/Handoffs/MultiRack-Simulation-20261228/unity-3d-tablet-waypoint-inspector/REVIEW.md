# Independent re-review · Upright tree card repair

Narrow review of `029e4640728520ec253b9f663d2e323d9e2fc8b6..94c8bd1a957b1d8b5e3579520c189b408089746a`. The code commit is `d35c669868b38422e66358e572b23aff30563044`; only documents follow it. The first review is in [REVIEW-1.md](REVIEW-1.md). Player under test: L117 on Linux, Intel UHD 630, Vulkan, private display, real mouse and keyboard input.

The blocking defect is fixed. I found no new blocking problem.

## Findings

### 1. RESOLVED (was blocking) · The tree card can be read in the upright grip

- **Player:** at 1920 × 1080 and 1280 × 720, both text lines now sit above Set Waypoint and ×, with nothing covered or cut off. The longest live card I opened was "R1-112 · European beech" and "24.9 cm DBH · Marked to fell".
- **Test:** I put the old style line back and ran the eight tablet-fit cases. Only the upright case failed: the text needed at least 247 units and had 142. With the fix restored, all eight passed.
- **Reach:** the one style line that changed applies only to the upright grip.

### 2. Note · The upright card is snug

The two lines and the button row nearly fill the card. Nothing is clipped, but a third line or larger text would need a taller card. No change needed now.

The other notes in the first review still stand. They were deliberately left alone.

## Checked in the player

| Check | 1280 × 720 | 1920 × 1080 |
|---|---|---|
| ID, species, DBH and mark readable in all four grips and full screen | Yes | Yes |
| Southern tree R1-6 visible above the card | Yes | Yes |
| Set Waypoint changes to "Waypoint set" and drops the pin | Yes | Yes |
| × closes the card (upright grip) | Yes, pin kept | Yes, no pin set |
| Clear pin | Del key, held and full screen | Mouse click, full screen |
| Zoom and pan with the card open, upright | Yes | Yes |
| Work Plan tab, upright | Yes | Yes |
| Return to Map from the pause menu, marks kept | Crop 72, Habitat 86, Fell 73 and 6 | Crop 72, Habitat 86, Fell 112 and 6 |
| Player exceptions | 0 | 0 |

At 1080p I also closed the card with × in full screen and opened the card of a tree in the second rack. The other three grips and full screen keep their earlier layout, with text on the left and buttons on the right.

## Build, records and files

- The player's identity file and its pause menu both name `d35c669`. All 187 packaged files match the manifest checksums.
- I inspected the recorded results at the code commit and did not repeat them: EditMode 905 of 905, PlayMode 4 of 4, Vulkan 27 of 27, no skips.
- Every file changed in `9684229f3..94c8bd1a9` is under `Assets/` or this handoff folder. I found no personal names, handles or absolute host paths in the text changes or in the readable text inside the pictures.

## What I ran

- Two walks on L117, one at each size. Both returned to the map, with **0 exceptions** in total.
- Two Unity runs of the eight tablet-fit cases, one with the old style line and one with the fix.
- The 2D host was a disposable build of `origin/integration/2d-sim` at `418ce94c8`, since removed. My rebuild of its older core library did not match the expected checksum, so I used an existing local copy that did.

## Not tested

- In the player: "Approved to fell", five-digit tree numbers and trees marked "Outside this walk". The fit test covers the first two.
- The tutorial walk, frame times, Windows, other graphics hardware and live window resizing.
- The full test suites and the compiler warning count, which I did not repeat or recount.

INTEGRATION DECISION: APPROVED
