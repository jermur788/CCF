# Independent review: Scenario 1 playtest fixes in the 3D walk

- **Reviewed commit:** `84086194b14ff07eb0138691e3c4738f712b5042` (last code commit `57b282b6a`; everything after it is documentation)
- **Branch:** `feat/unity-3d-s1-tutorial-reshuffle-20261225`, compared with base `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1`
- **Scope:** all of the branch, with most effort on the ten newest commits
- **Date:** 2026-12-26. Read only: nothing under review was changed, and the checkout was clean at the end.

## Result

No blocking findings. Seven notes. The main one is N1: the cancel-and-reopen race is reduced but not closed, and the rest of the fix belongs outside this branch.

## What I ran

- The Linux player built from `57b282b6a` (`~/Videos/CCF-Builds/S1PlaytestFixes-20261226/CCF-S1-20261226-L82-57b282b-Linux-x64`), with real keyboard and mouse input, against the real 2D host from `integration/2d-sim` `837a67863`.
- **20 player launches and 73 screenshots**, at 1280×720 and 1920×1080.
- Every player that I did not stop myself exited with code 0. I stopped three on purpose in the reopen test. There were no native crashes. The only exception in the logs is in run `r9a`, where I injected a server failure.
- I read the builder's saved EditMode results and did not rerun the suite. The full run shows 738 of 738 passed. The deliberate-breakage run shows 16 of 33 failing, with all eleven reversions caught, so those tests do fail when the behaviour breaks.

## The nine requirements

| # | Requirement | Result | What I saw |
|---|---|---|---|
| 1 | Cancel and reopen | PASS within Unity's part; see N1 | With the new walk registered 4 s and 7 s after the first player launched, the old player quit in 1.88 s and 1.03 s and did not touch the new walk. At 0.3, 1 and 2 s it took over the new walk instead. Closing the window during loading or on foot released the rack in about 1 s. |
| 2 | Welcome card | PASS | It is readable at both sizes. Other keys, and clicks off the button, do nothing. Esc or the button starts the walk. It does not appear when marks already exist. |
| 3 | White ring at R1-122 | PASS | White arcs show at Tree 122, with the green candidate dashes. |
| 4 | Spacing wording and look-up cue | PASS | The text is right and fits, and the same wording is used in Act 1 and Act 3. |
| 5 | Tablet and minimap | PASS | The lower prompt stays until T is pressed. The fixed minimap is gone. The north and heading arrows were right facing north, north-east and east. |
| 6 | E switches the inspector | PASS | Tree 99 then Tree 93 switches at once. E on the same tree, or on empty sky, closes it. |
| 7 | Rack 2 observation mode | PASS | After the executed Work Plan, every marking key and click made zero changes. The forked Habitat Tree 13, a stump and the canopy gap were visible. With only Rack 1 felled, normal marking still worked. |
| 8 | Tree audit: R1-36, R1-19, R1-25 | PASS, from the builder's before and after pictures | R1-36 now has a dark spruce crown and its fork still shows. R1-19 and R1-25 have clean lower stems. I did not photograph these three myself. |
| 9 | Q ghost-felled preview | PASS | It hides only trees marked Fell, keeps the ring, and restores them. It never changed the draft. It works with the Inspector, Tab, Lens, and the Minimal and Hidden HUD. Clearing a hidden tree brings it back. |

**Other checks**

- **Fence:** no file outside the allowed paths, and no scene, prefab, material or protected stand file changed. `git diff --check` is clean.
- **Privacy:** no private paths, tokens or names in the diff or commit messages.
- **Scenario 2:** free marking, inspection, preview and tablet still work in a mixed-species rack.

## Findings

### N1. Reopening within the first 2 to 3 seconds still lets the old player take the new walk
**NOTE, medium.** `Assets/ForestPrototype/Bridge/RackSession.cs:283` and `:308`; the full fix is outside the fence.

- **Reproduce:** launch player A, cancel its walk, then register walk B 0.3, 1 or 2 s after A launched (`tools/reopen.py`, runs `ro1`). A has not made its first read, so it treats B as its own, then locks and walks it.
- **Effect:** this is the old player on the new walk. I saw no lost or changed marks. With the real launcher, by reading its code, a second request while A runs is answered Busy and its registration is cancelled, so the player may have to try again.
- **Why not blocking:** the player is never told its own walk ID at launch, so Unity alone cannot tell the two apart. The handoff says the race is not fixed end to end, but not how easily this window is hit. It should add that.
- **Follow-up:** pass the walk ID at launch and check it inside the server's lock.

### N2. One failed read just after locking leaves the rack locked for up to 60 seconds
**NOTE, low.** `RackSession.cs:690` and `:739`.

- **Reproduce:** return a single HTTP 500 to the read that follows the lock (run `r9a`). The player shows a notice and quits, but the rack stays locked until Cancel on the page or the 60 s expiry.
- Before this branch the rack was unlocked in this case. The handoff states the change.

### N3. Lease renewal waits behind the walk check
**NOTE, low.** `RackSession.cs:308` onwards.

- The walk check runs before the renewal in the same `try`, so no renewal is sent while that check keeps failing. If only that route failed for 60 s, the lease would lapse.
- The 60 s case is from reading the code. In run `r9b`, about 14 s of slow reads sent no renewals, and the walk then recovered and released normally.

### N4. A replaced or expired walk closes with no message
**NOTE, low.** `Assets/ForestPrototype/Bridge/StandaloneSessionMenu.Bridge.cs:179`.

- **Reproduce:** cancel the walk on the page while the player is open. The window closes with no notice. By reading, sprays not yet sent are dropped without a word.
- This is reasonable when the player cancelled it. An expired walk deserves one line of explanation.

### N5. The inspector offers a spray that is already done
**NOTE, trivial.** `Assets/ForestPrototype/Bridge/RackWalkHud.cs:479`.

- **Reproduce:** inspect a tree already marked Fell with the orange can in hand. It still says to left-click to spray.

### N6. Observation mode covers every guided Rack 2 visit in year zero once anything there is felled
**NOTE, trivial.** `RackSession.cs:437`.

- Any further marking there must be done on the map. The handoff documents this.

### N7. Approved plans that have not been carried out have no Q preview
**NOTE, trivial.** `Assets/ForestPrototype/Bridge/RackStand.cs:44`.

- Those walks are read only, and the preview is offered only while marking.

## Not tested

- A launch from the real browser page and desktop launcher
- Windows
- A live walk in a later year
- Frame times

APPROVED
