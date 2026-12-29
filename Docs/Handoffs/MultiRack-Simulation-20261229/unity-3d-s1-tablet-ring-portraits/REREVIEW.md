# Re-review after repair: L129 Scenario 1 tablet, ring and portraits

- Commit reviewed: `dbdd7922fab61375b4e72f3ef8db95a95af35025` (docs only on top of tested code `1b8f9c73179cdf678ae6eb566229a0738244b08f`)
- Base: `33a28cdc1f65ef9f8a24d58d74f41844631f8224`. First reviewed tip: `41b74e5a141f4decbdb23aa7805a4c3bd04e6ce0`
- Player used: `CCF-S1-20261229-L129-1b8f9c7-Linux-x64`

B-1 is fixed. All five items are met on this build.

## Requirements

Proof images are in `~/ccf-scratch/3d-s1-fixes-proof-20261229/`. I opened every one listed here.

| Item | Result | Screenshot and what I saw |
|---|---|---|
| 1. Field Tablet map | VERIFIED (with screenshot) | `1-map-tab.png`, `1-map-fullscreen.png`, compared with `1-2d-stand-map.png`. Trees are textured overhead crowns, not flat dots. C and H signs are crisp. The mark rings, dashed active rack edge and Crop Lens rings are clear. |
| 2. Root ring | VERIFIED (with screenshot) | `2-root-ring-1.5m.png`: full gold ring around the base of unmarked R1-99, shown as 1 m away, with all mark counts at 0. `5-lens-prompt.png`: the gold ring is gone once R1-99 is marked. |
| 3. Look and inspect with tablet up | VERIFIED (with screenshot) | `3-before.png`, `3-after-look.png`, `3-after-click.png`: the view turns from north-east to between north-west and north, then Tree Info changes from tree 68 to tree 99. The tablet stays up and all mark counts stay at 0. The repair walk also left- and right-clicked a trunk within reach with the tablet up, and its log records no marks. |
| 4. Tree Info portraits | VERIFIED (with screenshot) | `4-R1-122.png`, `4-R1-119.png`, `4-side-by-side.png`: R1-122 has a broad crown on a thick stem. R1-119 has a narrow crown on a slim straight stem. Both use the botanical art that the first review matched to the 2D version. |
| 5. Guide, wheel and wording | VERIFIED (with screenshot) | `5-lens-prompt.png`, `5-lens-on.png`: the prompt says "Crop Lens is on", and following it opens the rival list with the lens still on. `5-scroll-before-swipe.png`, `5-scroll-after-swipe.png`: one swipe moves Habitat to Crop, and the controls show "Scroll Cycle cans". `5-marking-wording.png`: "Marking records your choice". My own `full-before.png` and `full-after.png` repeat the swipe. |

## B-1 result: fixed

I drove the L129 player myself on X11, in a small window (about 13 frames a second) and at 1920 x 1080 (about 8 frames a second).

| Input | Result |
|---|---|
| 27 ordinary swipes, from Habitat and Fell, both directions, 0.2 to 1.2 s long | All 27 moved exactly one can. None skipped Crop. |
| 8 single notches, both directions | All moved exactly one can |
| Three notches 450 or 550 ms apart, both directions | Three cans every time |
| Three notches 400 ms apart, both directions | Three cans every time |
| Three notches 360 ms apart | Three cans one way, two the other |
| Three notches 200 or 300 ms apart | One can |
| Swipe, about half a second's pause, then one notch | Two cans, as expected. No lock-up. |
| One notch, then one the other way 150 ms later | Went back at once |
| Continuous 3 s scroll | Two cans: one at the start and one after the 1.6 s hold |

The time rules are reasonable. On X11 a swipe and a quick wheel spin look the same to the game, so any rule that protects Crop must merge fast notches. Nothing is queued, and the keys C, H and X still pick a can directly.

## Findings

No blocking findings.

Notes:

- N-1: mouse notches closer together than about 0.35 s count as one. At low frame rates the safe spacing is nearer 0.45 s. A player who flicks two quick notches will move one can, not two. The owner should know this when playing.
- N-2: a long slowing tail can move a second can. I made 12 swipes with an artificial inertia tail, and 3 moved two cans because the last steps were more than 0.35 s apart. All 3 started from Habitat and went Fell, then Crop. In principle the same thing could pass over Crop. I do not count this as blocking because I found nothing that would send such a tail to this player. The libinput documentation leaves inertia to the application, and a text search of the installed compositor, libinput and Xwayland found no sign of it. In a simulation of 800 hand-like swipes, almost none had a gap that long.
- N-3: a very slow swipe (40 units over 1.5 s, one step about every 0.4 s) moved two cans and passed over Crop. It cannot be told apart from separate notches.
- N-1 and N-2 in the first review still stand as optional polish.

## What I ran

- Read the full repair difference. It changes only `RackHudState.cs`, `RackFirstWalkTests.cs` and the handoff. No forbidden files changed between the base and the tip.
- Four valid Scenario 1 walks in the built player, each on a private display with its own 2D host. All exited normally with 0 exceptions in `Player.log`. An earlier walk had the pause menu open by my mistake, so I discarded its results.
- A small simulation of the wheel rule at 7, 15, 30 and 60 frames a second. It agreed with the player.
- Checked the existing logs without rerunning them: EditMode 276/276, PlayMode 5/5, compile 0 errors and the same 272 warning lines as base. The recorded commits match `1b8f9c731`. The repair walk's `Player.log` has 0 exceptions.
- Checked the recorded result of running the new wheel tests on the old code: 6 of 8 cases fail there, and all 8 pass on the repair. The tests do detect B-1.

Working files are in `~/ccf-scratch/3d-s1-fixes-20261229-rereview/`.

## Not tested

- A physical touchpad or mouse. All input was generated by software.
- The player above about 13 frames a second. Faster rates were only simulated.
- Items 1 to 4 again in my own walks. Their code is unchanged since the first review passed them, so I checked the new images only.
- Windows, other graphics cards, Scenario 2, hillsides and full suites.

INTEGRATION DECISION: APPROVED
