# Independent review: L128 Scenario 1 tablet, ring and portraits

- Commit reviewed: `41b74e5a141f4decbdb23aa7805a4c3bd04e6ce0` (handoff only on top of tested code `33b89fa80e5cb8a07e8386f376a235516baffa3c`)
- Base: `33a28cdc1f65ef9f8a24d58d74f41844631f8224`
- Player used: `CCF-S1-20261229-L128-33b89fa-Linux-x64`, SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59` (matches the handoff)

Items 1 to 4 are met. Item 5 is not: the touchpad fix (5b) does not work with the way the Linux player receives touchpad scrolling. One short swipe still skips the Crop can.

## Requirements

Proof images are in `~/ccf-scratch/3d-s1-fixes-proof-20261229/`. My own are in `~/ccf-scratch/3d-s1-fixes-20261229-review/shots/` and start with `review1-`.

| Item | Result | Screenshot and what I saw |
|---|---|---|
| 1. Field Tablet map | VERIFIED (with screenshot) | `1-map-tab.png`, `1-map-fullscreen.png`, `1-map-whole.png`, `1-map-off.png`, compared with `1-2d-stand-map.png`. Every tree is a textured overhead crown with a light tip and shadow, in Tab and in B. C, H and fell signs are crisp, and the mark rings, dashed active rack edge and Crop Lens rings are visible. My `review1-1-tab.png`, `review1-1-tab-lens.png` and `review1-1-full.png` show the same. The flat-disc code is gone, and unknown species now get textured foliage. |
| 2. Root ring | VERIFIED (with screenshot) | `2-root-ring-1.5m.png`, `2-root-ring-down.png`, `2-root-ring-ahead.png`: full-strength gold floor ring and trunk collar on unmarked R1-99 at about 1.6 m. `2-after-mark.png`, `2-after-down.png`: both gone after marking. My `review1-2-ring.png` at 1.50 m and `review1-2-marked.png` agree. |
| 3. Look and inspect with tablet up | VERIFIED (with screenshot) | `3-before.png`, `3-after-look.png`, `3-after-click.png`: the view turns, then Tree Info changes from R1-68 to R1-99. In my walk a right-drag turned the view from 45.7 to -8.3 degrees and a left-click changed the record from R1-68 to R1-88 (`review1-3-before.png`, `review1-3-dragged.png`, `review1-3-click.png`). No marks were sent. |
| 4. Tree Info portraits | VERIFIED (with screenshot) | `4-side-by-side.png`, `4-R1-122.png`, `4-R1-119.png`: R1-122 has a broad crown on a thick stem (Class C, coarse branching). R1-119 has a narrow crown on a straight stem (Class A, subdominant). `4-marked.png` and `4-crop.png` show the Habitat and Crop art. The order of choice matches the 2D rule. My `review1-4-122.png` and `review1-4-119.png` agree. |
| 5. Guide, wheel and wording | MISSING | (a), (c) and (d) are met: `5-lens-prompt.png`, `5-lens-on.png`, `5-off.png`, `5-on-manual.png`, `5-marking-wording.png`. **(b) is not met.** No proof image covers it, and `review1-5-before-swipe.png` (Habitat) to `review1-5-after-swipe.png` (Fell) shows one swipe passing over Crop. |

## Findings

### B-1 (blocking): a touchpad swipe still skips the Crop can

Where: `RackCanWheel.Scroll` in `Assets/ForestPrototype/Bridge/RackHudState.cs`.

Cause: the code treats any scroll value of exactly 1 as a mouse notch and never waits after it. The quiet period applies only to fractions or values above 1. The owner's launcher starts the player with `SDL_VIDEODRIVER=x11 -force-x11`. In that mode a touchpad swipe reaches the player as a run of whole steps of 1, not as fractions. Each step therefore counts as a separate notch, as it did before the change. Only steps that land in the same frame are merged.

Reproduce: start a Scenario 1 walk with the L128 player on X11, hold the Habitat can and make one short two-finger swipe. I sent continuous scroll motion through the desktop compositor, which is the route touchpad motion takes. The can in hand was read from the player's own per-frame log:

| One swipe | Cans seen |
|---|---|
| 10 units in 0.1 s | Fell, Habitat (correct, one step) |
| 20 units in 0.2 s | Habitat, Crop, Fell (**Crop skipped**) |
| 30 units in 0.3 s | Fell, Habitat, Crop (two steps) |

My walk ran at about 6 frames a second, which merges many steps. A faster computer would merge fewer and should skip more.

The unit test `WheelCountsNotchesAndCapsEachTouchpadBurstIncludingItsTail` passes while this is broken. It feeds only fractions and large values as touchpad input, and it requires three whole steps 30 ms apart to move three cans. That is the faulty case.

Needed: apply the limit to whole steps too, for example by ignoring further steps until a short time has passed or the scrolling pauses. Separate, deliberate notches must still move one can each, both ways. Add a test with a rapid run of whole steps, and repeat the swipe in the built player.

### Notes (not blocking)

- N-1: the tablet foliage is a brighter green than the 2D Stand Map's grey-green. It is clearly the same kind of textured overhead crown.
- N-2: looking level at a tree 1.5 m away, most of the floor ring is below the screen. The trunk collar stays in view, and the ring shows fully when looking slightly down.

No other defects found. The change touches none of the forbidden files, and I found no personal names or absolute host paths in it.

## What I ran

- Read the whole difference from base to tip, and opened all 24 proof images.
- One Scenario 1 walk in the built player on a private display with its own 2D host. It covered single wheel notches both ways, wheel bursts, touchpad-style swipes, Tab, B, Crop Lens, right-drag, picking a neighbour, lowering the tablet mid-drag, losing focus mid-drag, the ring at 1.50 m, the first Crop mark, the rival list, and both portraits.
- Single notches moved exactly one can both ways. After the first Crop mark the prompt read "Crop Lens is on", and following it left the lens on.
- Lowering the tablet mid-drag sent no marks. The walk ended with only R1-99 marked. The player exited normally with 0 exceptions in `Player.log`.
- Checked the existing logs without rerunning them: EditMode 269/269, PlayMode 5/5, compile 0 errors with the same 272 warning lines as base. The recorded commits match the tested code.
- Read the new tests. Those for the ring, pin, trunk pick, lens prompt and portraits check the changed behaviour directly. The wheel test does not (B-1). I did not break the code on purpose to confirm this.

## Not tested

- A physical touchpad or a high-resolution mouse. The swipes were generated by software.
- Resumed walks, unknown species and pruned trees in the player. I read the code and tests only.
- Spraying and clearing clicks aimed at a tree within reach while the tablet is up. I read the code that blocks them.
- Scenario 2, hillsides, full suites, Windows and other graphics cards.

INTEGRATION DECISION: NEEDS CHANGES
