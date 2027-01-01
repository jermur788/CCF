# Task 1 · Independent review

Reviewed commit `24ddddc5f1c3f775c533b84115b637d0476b2710`, player code `80f8d5aad5cf7ca8ea2c7ec6a4ab48e043fac784`, base `d61c437015c6819e2d7281bc0a86e5a8ecb19396`. New player `CCF-S1-20261231-L02-80f8d5a`, baseline player `CCF-S1-20261231-L01-4d94961`. The new player's folder checksum matches the handoff.

I played both players on a private virtual display at 1280×720 and 1920×1080. Pictures are in `~/ccf-scratch/overnight-3d-20261231-evidence/task1-review/shots/` (called `shots/` below). `old-` is the baseline and `new-` is the reviewed player.

## Result by requirement

| Item | Result | Evidence |
|---|---|---|
| 1. Partly cloudy Irish sky | VERIFIED | `shots/sky.jpg` (1080, baseline left), `shots/sky720.jpg` (baseline above) |
| 2. Saved Mouse Sensitivity slider | VERIFIED | `shots/new-pref-keys-720-k2.png`, `shots/new-rate1080-high.png`; baseline-left pair in the builder's `proof/02-sensitivity-720.jpg` and `-1080.jpg` |
| 3. Single clean loading transition | VERIFIED inside the Unity window | `shots/PROOF-loading-720.jpg`, `shots/PROOF-loading-1080.jpg` (baseline left), `shots/l-side.jpg` (browser reference, bottom left) |
| 4a. Tablet bezel and frame | VERIFIED | `shots/bezel.png` (old, new at 720, then old, new at 1080) |
| 4b. Map clipping on the new build, both sizes | VERIFIED | `shots/e-new.jpg` (720), `shots/e1080-new.jpg` (1080) |
| 4c. Original dashed spill reproduced on the baseline | **UNCONFIRMED / STOP** | `shots/e-old.jpg`, `shots/e1080-old.jpg`, `shots/size-old.jpg`, `shots/dpi.jpg`, `shots/dpi1080.jpg` |
| 5. Stage 2 and Stage 3 completion ticks | VERIFIED | `shots/t.jpg`, `shots/t1080.jpg` (Year 4), `shots/gr.jpg`, `shots/g2.jpg` (Year 8); baseline-left pairs in the builder's `proof/05-stage2-*.jpg` and `05-stage3-*.jpg` |

**4c needs the owner.** I could not make the baseline show the reported spill, so nobody can yet say that the fault the owner saw has been found and fixed. The new build does keep the outline inside the map in every view I tried. A screenshot, or the window size, computer and steps from when it happened, would settle it.

## What I saw

**1. Sky.** The flat grey is gone. Pale blue openings sit between soft off-white clouds, with no glare when looking up, east, south or level. The change is confined to the sky shader. Daylight, fog, exposure and floor-light code are untouched, and the ground looks the same in paired views. I nudged the view by one mouse pixel at a time below the canopy at 720 and compared 16 frames at each of two headings. Strongly changing pixels went from 1.34% to 1.13% and from 1.80% to 1.66%, so twig shimmer is slightly calmer, not worse.

**2. Sensitivity.** A 100-pixel mouse move turned the view 3° at 25%, 12° at 100% and 24° at 200%. Preview mode followed the setting. The view did not turn while paused or with the cursor free. Text in place of the number, 5000, and a wholly corrupt settings file all gave the normal 12°. Setting the slider with the arrow keys saved 197% and turned 23.64°. The setting survived a restart at 1080. The builder's logs show the same three rates in both lenses and both tablet drags. I read those logs and the code but did not repeat those modes.

**3. Loading.** I recorded every changed window frame from process start to two seconds after the first walk frame. The baseline had two faults:

- Its title picture was paler than the browser's, by 7 to 10 brightness levels out of 255.
- It faded over the bright forest for about 0.6 seconds, which made the milky mix.

On the new build the picture is within 0.4 levels of the browser's. The title stays solid and then cuts to the forest. No recorded new frame at either size shows the wash. The browser still has a quote and different status text.

**4. Tablet and clipping.** I tried these on both builds, mostly with the second-half outline showing:

- the first layout frame, raising, lowering and raising again
- expand and restore
- zoom steps 0, 1, 3, 5, 7 and 10, each at all four pan limits
- the tree drawer sliding open, walking with the tablet up, and lens changes
- crossing into Rack 2 with the tablet up, and a display setting of 192 DPI (720 only)
- live window changes to 1024×640, 1366×768, 1600×1000, 1280×1024, 1900×700, 900×1000 and back (720 run only)

A pixel count over the bottom bar found no gold outline in any settled frame: 157 and 121 tablet frames checked on the baseline, and 162 and 118 on the new build, at 720 and 1080. The few non-zero counts were the expanded page or the tablet still rising, and I checked examples by eye.

From the code, all four map layers are children of one clipped box, and the bar and drawer sit outside it. The baseline already had that clip in its style sheet. The new build sets it directly and also trims each dash before drawing it. Other marks, such as rings and lines, rely on the box alone, which held in every view.

**5. Ticks.** In Year 4, stump, crown and rival ticked separately. Undo removed the rival tick and marking again restored it. A tree that is not a rival was refused and did not tick. A non-rival already marked to fell before the walk did not tick either. Clearing the Crop Tree removed the rival tick and reset the crown check. On re-entry the saved rival stayed ticked and the visit checks restarted. In Year 8, going to the shade first, or standing at the bright patch without looking down, ticked nothing. Waiting at the bright patch did not tick the shade. The shade ticked at both sizes once the player was nearer to it than to the bright patch (note 1). No tutorial sentence changed.

## Can the tests fail?

I broke nine behaviours on purpose, ran only the affected tests, then restored everything. `git diff` is empty.

| Broken on purpose | Caught? |
|---|---|
| Out-of-range saved sensitivity accepted | Yes |
| Dash end not trimmed | Yes, two tests |
| Shade ticks while still at the bright patch | Yes |
| Daylight exposure changed | Yes |
| Map clip removed (PlayMode) | Yes |
| Rival tick on for any recorded mark state | Yes |
| Crown tick kept after the Crop Tree changes | Yes |
| Year 4 key label too long for the card | Yes, both sizes |
| Rival tick accepts any tree marked to fell | **No**, see note 2 |

## Findings

No blocking findings.

Notes, all optional:

1. **The shade tick can feel late.** In this stand the two markers are only 2.5 m apart, and the tick needs the player to be nearer the shade one. At 1080 I stood 1.33 m from it with the second gold ring in the middle of the screen, and nothing ticked (`shots/g3.jpg`, right). At 1.14 m it ticked (left). To repeat: start the Year 8 walk, check the bright patch, then look down at the second ring from just short of halfway. Anyone who keeps walking towards the ring gets the tick, so this does not break the requirement. Ticking when the player looks at the second ring would feel better.
2. **Test gap.** `FollowUpTicksReadConfirmedMarksAfterUndoClearAndReentry` still passes if the rival tick accepts any felled tree, because the marking rules refuse its non-rival example first. The player behaves correctly in both cases I tried. To close the gap, start the test with a non-rival already marked to fell, or clear the Crop Tree while its rival stays marked.
3. **Loading cut has no automated test.** The frame recordings are the only guard against the fade returning. The link from the slider to the walking camera is likewise checked only by play.
4. **One unfinished screen frame.** The first forest frame briefly shows "Marks unavailable · Rack not fully loaded" and an empty box. The baseline does the same. It may be a little more noticeable now that the fade is gone.
5. **Key label wording.** The Year 4 card says "O Card" or "O List". Year 8 says "O Close objectives" or "O Objectives".

## Limits and scope

Only `Assets/**` and the permitted handoff folder changed. No package, project-setting or `.meta` file changed. I found no personal names, host paths or "corridor" wording in the added text or commit messages, and all eight commits carry `Executed-By`. Every player run I made ended normally with zero exceptions.

## Not tested

- The real desktop switch from the browser window to the Unity window
- A physical mouse or trackpad, the laptop, Windows, or another graphics card
- Racks beyond Rack 1 and Rack 2, and 192 DPI at 1080
- The complete EditMode and PlayMode suites and the clean compile, which I accepted from the builder's logs as instructed

APPROVED
