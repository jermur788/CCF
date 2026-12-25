# First-person hands in the 3D rack walk

Local Linux trial. The left hand stays on the tablet’s left edge when it turns. The right hand keeps the marking can’s original pose. The default upright tablet leaves the middle clear at 16:9. At 4:3 it still extends about 45 pixels past the middle of a 1024-pixel window.

| Release captures | Comparison |
|---|---|
| Walking with the enlarged upright tablet | [Previous 16:9](upright-before.jpg) · [Current 16:9](upright.jpg) · [Current 4:3](upright-43.jpg) |
| Enlarged straight after spraying | [Message visible](notice.jpg) · [Message cleared](straight.jpg) |
| Compact straight | [Current 16:9](compact.jpg) |
| Skin under canopy | [Original](skin-before.jpg) · [Warmer skin](closed-canopy.jpg) |

## Walking and notification fix

Release L56 at `a72b00d10134ede6cbd9670134e13f7c32c41971` follows the reviewed L55 polish at `b90997b32`. The fitted tablet span moves left before projection. Upright uses a left limit of 14.5% for the case midplane. Landscape limits the midpoint of the fitting span to 40.5%, close to the position allowed by a wide message. Neither change adds animation or persistent state. The minimum span now retains 88.8% of the pre-hand dock width to account for perspective. The guide gap, minimum width, compact aim limit, size ratio, hand poses and pointer calculations are unchanged.

### N1 · Upright sightline

Projected case bounds including the rubber bumpers, measured using the mesh at 75° vertical FOV. The guide open and folded give the same result. Glass dimensions are nominal page sizing in pixels.

| Window | L55 span | L56 span | Enlarged glass, both builds | L56 compact glass |
|---|---|---|---|---|
| 1280×720 | 21.0–55.3% | 13.2–47.7% | 310×495 | 281×449 |
| 1024×768 | 20.6–61.8% | 13.2–54.4% | 299×478 | 228×365 |

At 16:9 there are about 29 pixels between the case and centre. At 4:3 moving another 45 pixels left would crop the knuckles. The trial keeps the upright grip visible and preserves the glass size.

### N2 · Folded guide messages

At 1280×720 the folded pill starts near x=1140. Reporting a blue crop tree moves its left edge to x=867. In each hold, fold with M, select the enlarged hold with G and B, lower with T, spray, press T again, then wait eight seconds. The positions below give the projected glass centre in pixels before, during and after the notice. The tilted centre is the projection of the page centre, which differs slightly from the midpoint of the visible edges.

| Hold | L55 before → during → after | L56 before → during → after | Movement L55 → L56 |
|---|---|---|---|
| Straight | 687 → 467 → 687 | 496 → 466 → 496 | 219.9 → 30.2 px |
| Towards | 747 → 508 → 747 | 542 → 507 → 542 | 238.5 → 35.4 px |
| Away | 643 → 426 → 643 | 441 → 424 → 441 | 217.5 → 16.9 px |

Positions use the two measured guide edges and camera geometry. Reading the glass edges directly from the release pictures gave midpoint shifts of 30.5, 32 and 17.5 pixels respectively. The case stayed clear of the pill and the open guide. The glass still resizes, so a stationary pointer near a tree boundary can still change its target. The left edge crops more of the landscape palm and knuckles when folded. Preserving the glass width and limiting movement took priority.

### N3 · Bounds and verification

The original code failed all three new checks. Its right bumper reached 55.38%, straight-map motion was 219.93 pixels and expanded away at 4:3 gave 532.93 pixels against a 534.16-pixel minimum. Moving the case left by 0.2 m in a disposable fault run also failed all five visibility cases. After removing the fault, all 63 focused tests and **457/457 EditMode tests** passed. The previous HUD checks were unchanged.

The release log gives the following L56 glass sizes in pixels. The two tilts change the apparent width through perspective. Across the tested guide edges the projected span retained at least 88.2% of the pre-hand glass width. The 4:3 expanded away view with folded guide now meets the target.

| Window | Hold | Compact | Expanded folded | Expanded open | Expanded with spray notice |
|---|---|---|---|---|---|
| 1280×720 | Straight | 409×256 | 655×409 | 617×386 | 583×365 |
| 1280×720 | Towards | 367×229 | 639×399 | 600×375 | 562×351 |
| 1280×720 | Away | 468×293 | 643×402 | 643×402 | 617×385 |
| 1024×768 | Straight | 327×205 | 524×327 | 494×309 | Untested |
| 1024×768 | Towards | 299×187 | 514×321 | 483×302 | Untested |
| 1024×768 | Away | 379×237 | 548×343 | 520×325 | Untested |

- Linux x64 Mono L56 matched all 187 package entries and L55’s 272 project warning locations and codes. The player total remained 1,717,029,924 bytes. The eight review JPGs total 1,322,689 bytes.
- Walked with Tab and WASD, guide open and folded, in the enlarged upright hold. Reviewed both sizes of all four holds in the gap and under canopy at 1280×720 and 1024×768. The thumb and knuckles stayed visible upright. The sleeve end stayed outside the frame and the glass stayed clear. The earlier independent review found a visible sleeve end in a very tall 540×960 window and slight case clipping at artificially extreme guide positions. Those cases are outside this fix.
- At 1280×720, taps near the four corners picked 82, 79, 34 and 35 upright and 69, 64, 49 and 46 straight. Two earlier straight taps at crown boundaries selected neighbours 52 and 71 in separate walks. The final replay aimed farther inside the crowns. The glass hit test also passed for every hold and both sizes.
- The original reproduction needed longer than five seconds for the spray message to clear. One additional L55 launch crashed with signal 11 at the opening screen before entering the walk. The eight-second replay completed. No L56 launch crashed or logged an exception.
- Evidence is in `Unity3D-FpHand-20261224/fix`, including `logs/red.xml`, `logs/shift.xml`, `logs/focused.xml`, `logs/full.xml`, `logs/geometry.txt`, `logs/measure.txt` and `runs/{replay,notice,720,43,corners,centred}`. The following sections preserve the earlier trials. No frame timing was repeated for L56.

## Scope and source

- Trial branch `feat/unity-3d-fp-hands-trial-20261224`, base `10ae0c8b976ab8e5b48a18ea639defab9c8bc95f`, project context `bdeb6a324acaf4129c10fb0846faac8b64974360`. Imported assets in `2330d7f3a`. Initial code and assets at `4a74b62d9a73ebb7ff3070b611d8fc7c473da0a7`. The implementation worker used Codex GPT-6.3 Astra under the assigned Unity packet, with local Editor, build and display access. The earlier independent approval covered the source assets. Game integration and owner acceptance remain separate.
- Source package `fp-hand-v3-20261224`, manifest SHA-256 `1bcd36d3629184ed9c7f6013eeef4497b842ec5ce8bbb3b35e3ce3512bee82df`. The two static FBXs and eight selected PNGs matched the manifest. The package report and independent review trace the base to Blender Studio [Human Base Meshes v1.4.1](https://www.blender.org/download/demo-files/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/), object `GEO-body_male_realistic`. Bundle SHA-256 `811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515`. Project work supplied the grips, mirrored left hand, detail, fabric and maps. No source archive or rig included.
- Each grip has 19,590 triangles across two material slots. Unity generated the prefabs, materials and metadata. The imports follow the existing models and maps, including baked axis conversion, unit file scale, 2048² BC7, 12 mip levels, trilinear filtering and anisotropy 8. Only albedo is sRGB. Normal maps keep green unchanged. The metallic map retains smoothness in alpha. The grayscale AO uses the standard channel mapping. Both materials use `CCF/Held Tool`, queue 2501. The polish pass changes only the skin material values listed below.
- Each optional hand follows its tool as the next sibling on the existing camera anchor. The hand roots use unit scale with zero translation and identity rotation except in the upright hold. The grip mesh carries the same single 180° Y turn as the tool mesh. The can switches its own renderer only. No collisions, shadow casting, skinning, finger animation or new control logic. The can pose, lighting, shaders, screen picking, scenes, packages and project settings are unchanged.


## Earlier polish pass (L55)

Changes from `74d90dc39` to `349b90e88e07d332577964a04cb091bf92679070` cover tablet framing, upright grip, bumper clearance, focused tests and skin. The guide still takes priority. The compact dock ends at 47% of window width. The expanded landscape dock can now reach 95% with the guide folded. A single uniform scale fits the case. Its centre slides left if either face of the 18 mm thick bumper would cross the limit. The pointer still intersects the actual glass plane.

The upright case turns 90° about Z. On the same presentation call the optional hand counter-rotates 90° and moves by (−42.5, −42.5, +0.15) mm in case space. That matches the lower left corner, allowing for the change in side length and the rear shell. Landscape restores the identity pose. Only the hand root moves within the anchor.

- On the static hand against the reviewed case union, the deepest vertex was **0.4145 mm** at the middle fingertip behind the case. The deepest sampled face was **0.7767 mm** behind the case at the index finger and **0.7001 mm** on the front at the thumb base. Limits were 0.5 mm and 1.5 mm respectively. The check sampled 956,670 points across 446 candidate triangles with 64 subdivisions. Face sampling is an estimate. No deeper rear feature contact or sleeve intersection appeared.
- The front thumb tip cleared the short glass edge by 5.38 mm in a straight projection. At 75° vertical FOV, projecting foreground vertices onto the glass gave at least 9.3 mm of clearance in upright across both aspect ratios and guide edges sampled from 0.63 to 1. The end of the sleeve stayed below the window in this sweep.
- Compared two Unity-authored skin settings in Linux players L51 and L54, with the can in the same position in both lighting conditions. The first tint (1, 0.952, 0.915) still looked muted under canopy. The second (1, 0.905, 0.86) gave a warmer matte result without a strong orange cast. Selected the second with relief 1.35, smoothness 0.84 and occlusion strength 0.90. The workshop comparison renders have brighter, more even light. The forest still gives softer detail. The probes used a local build script copy recording the candidate material hash. The final release used the unchanged standard build script on a clean commit.

## Earlier release checks (L55)

Unity 6000.6.0f1 passed **450/450 EditMode tests**, with no skips. New coverage checks the first frame of turns in both directions, the projected front and rear bumper against the dock limit, and four glass points in every hold, size and guide state. The orientation and missing-hand tests also passed. Linux x64 Mono release L55 matched all 187 package entries and the same 272 distinct project warning locations and codes as L50. Files total 1,717,029,924 bytes, up 135 bytes from L50 and 45,645,628 from the original player without hands. The tracked implementation grew by another 4,992 bytes before compression. The earlier comparison pictures remain in the external verification folder.

The private display runs used native keyboard and mouse events against the same recorded rack and loopback bridge. All 16 completed launches in this pass exited normally with one bridge release each and zero exceptions. The five L55 visual walks yielded 202 pictures including 128 combinations of hold, size, guide, lighting and window. Each guide-open series lowered and raised the tablet between holds. A probe launcher ended early during the second colour build. That build was stopped and discarded before the successful retry. One focused test wrapper also ended after writing passing XML. The clean full run completed normally.

- Reviewed the gap and canopy at 1280×720, 1920×1080, 1024×768 and 300×225. The glass, guide and compact aim stayed clear. The fully raised case stayed inside the window. No exposed sleeve end, detached hand, obvious seam or trunk cutting into the hand in the sampled frames. The static thumb follows the case and stays out of the map. The can pose was unchanged.
- Upright and folded-guide expanded landscape show the thumb, knuckles and hand edge most clearly. The unchanged strip crosses the lower wrist in some holds. Compact straight and both compact tilts still crop the outer knuckles or palm at the left edge, especially angled away at 16:9. Opening the guide also crops the hand in expanded landscape. Making more room there would cost more glass width. At 300×225 the map text is difficult to read. The map briefly showed its previous zoom on turning upright in the sampled transition. The review also saw this in the pre-hand player. The grip was already on the correct side.
- At 1280×720, with the guide folded, clicks on the four outer crowns in the expanded upright map selected trees **82, 79, 34, 35** in both L50 and L55. Straight selected **69, 64, 49, 46** in both. The first L55 replay applied constant horizontal offsets and missed three targets. The folded guide still takes space, the straight map had scaled and the walks stopped 0.15 m apart. Retargeting the visible crowns gave the same eight picks. L55 coordinates in upper-left pixel space were (389,202), (582,206), (390,422), (578,421) upright and (489,245), (826,257), (478,391), (830,401) straight. The focused test independently checks the exact inverse projection.

### Earlier glass size

The player logs nominal width × height in pixels for sizing the rendered page, before perspective. Each cell gives L50 → L55. Compact measurements were the same with the guide open and folded.

| Window | Hold | Compact | Expanded folded | Expanded open |
|---|---|---|---|---|
| 1280×720 | Upright | 281×449 → 281×449 | 310×495 → 310×495 | 310×495 → 310×495 |
| 1280×720 | Straight | 461×288 → 408×255 | 723×452 → 652×408 | 695×435 → 615×385 |
| 1280×720 | Towards | 412×257 → 366×229 | 643×402 → 643×402 | 643×402 → 598×374 |
| 1280×720 | Away | 525×328 → 467×292 | 643×402 → 643×402 | 643×402 → 643×402 |
| 1024×768 | Upright | 254×406 → 228×365 | 299×478 → 299×478 | 299×478 → 299×478 |
| 1024×768 | Straight | 369×230 → 326×204 | 590×369 → 522×326 | 556×348 → 492×308 |
| 1024×768 | Towards | 334×209 → 298×186 | 575×359 → 539×337 | 538×336 → 482×301 |
| 1024×768 | Away | 424×265 → 378×236 | 618×386 → 520×325 | 588×368 → 518×324 |

The largest apparent discrepancy is 4:3 expanded away with the guide folded. The nominal width fell 15.9%. Projecting the corners of the actual glass plane at 75° gives about **607 → 533 px** across the picture, a loss of about 12.25%. This is just over the 12% target. The corresponding 720p compact away projection is about 471 → 415 px. The panel and pointer logic are unchanged.

### L50 and L55 timing comparison

Same stop and method as the original trial below. Alternating L50 and L55 on the private display at 1920×1080 with `CCF_NOPRESENT=1`, guide folded and expanded upright. Each cell is a five-second median in milliseconds. One warm-up pair is excluded.

| Build and view | Warm-up | Run 1 | Run 2 | Run 3 | Median |
|---|---:|---:|---:|---:|---:|
| L50 tablet | 14.515 | 17.394 | 17.622 | 17.515 | 17.515 |
| L55 tablet | 16.849 | 17.681 | 18.388 | 18.445 | 18.388 |
| L50 can | 13.577 | 15.883 | 15.894 | 16.441 | 15.894 |
| L55 can | 15.516 | 16.285 | 16.658 | 17.362 | 16.658 |

**The independent review estimates the polish cost at about 1% at most, roughly 0.2 ms.** The raw median rose by 0.873 ms (5.0%), mostly because the GPU throttled. Tablet clocks were 847, 835 and 847 MHz before and 835, 810 and 810 MHz after. In the review pair at a matched 797 MHz the tablet took 19.05 ms before and 19.18 ms after. Adjusting for clock rates across three review pairs gave changes of −0.8%, +1.4% and +1.0%. The raw table above records the original measurements.

Polish evidence is in the verification folder under `polish/`. See `logs/full.xml`, `logs/warnings.diff`, `logs/bench.out`, `geometry/contact.log`, `geometry/finalbound.log`, `geometry/width.log`, `scratch/colour.png` and the run folders `previous`, `corners`, `play720`, `play1080`, `play43`, `playmin`, `skinA` and `skinB`. The two disposable colour player packages were removed after comparison. The previous and polished releases remain available. The complete spraying and colour cycle below belongs to the first trial. The polish pass rechecked the blue can in both lighting conditions.

## Earlier verification before polish

- Before polish, Unity 6000.6.0f1 EditMode passed **447/447** with no skips. The four new tests exercise mesh orientation, parenting, shader and maps, shadow and collider settings, colour switching, hiding, both tablet sizes and missing hands. A disposable extra Y turn on the spray grip failed the orientation check at 180° against a 0.1° tolerance. The other three passed. The extra turn was removed before the full run.
- Linux x64 Mono release L50 built. The existing L30 release at `7d62e1f699b5c012c96caa681b0d7c7c0336a528` has the same Assets, Packages and ProjectSettings as the trial base. All 187 manifest entries checked in each player. Both build logs have the same 272 distinct project C# warning locations and codes. Both players log the existing stripped depth-of-field and Panini shader notices.
- Native key and mouse events on a private Xephyr display used the release players and the captured `starter_gap-0` host reply with a loopback test bridge. At 720p the bridge accepted one blue Crop Tree proposal for `MA-A-0068`. The hand rose with the can, followed the kick, stayed unchanged through white and orange, then hid with the tool. The nozzle, mist, mark and reticle stayed clear. The thumb covers some can lettering. The automatic switch to orange starts before the last blue mist clears.
- Clicks at (123,201), (320,211), (125,439), (309,429) in the 1280×720 expanded portrait map selected trees 82, 79, 34, 35 respectively with and without hands. The camera stops were about 6 mm apart. A first automation attempt moved off the map before the game read the release. The comparison held the pointer still for 0.4 seconds after release.
- Reviewed the gap and canopy at 1280×720, 1920×1080 and 1024×768, with guide open and folded, straight, both tilts and upright, compact and expanded. The glass stayed clear. No obvious hard cuff seam, detached grip, trunk clipping or distracting shimmer in the sampled frames. Skin looks muted in shade. The can hand reads more clearly than the tablet hand. The tablet grip changes apparent size with the case.
- For review note N1, **300×225 was the smallest 4:3 window accepted** by this Linux player. The next smaller 4:3 request, 296×222, opened at 1024×222. Both the window manager and tablet log confirmed the sizes. At 300×225, both lighting positions, both guide states and the raise sequence kept the cut end out of view. The UI text is difficult to read at that size. The extreme fallback aspect also clips the guide and hides much of the can behind the HUD. The forced guide position from the source review was never needed in play.
- All 40 completed launches (16 visual checks and 24 benchmark launches) exited cleanly and released the test bridge once each. Zero exceptions across the logs. One additional 1080p capture process stopped with exit 143 before completion. Its partial pictures are excluded from the result. A fresh run completed the full 1080p sequence.


## Earlier frame cost against the player without hands

The median increase was **0.822 ms for the can and 0.535 ms for the tablet at 720p**, and **0.868 ms and 0.694 ms at 1080p**. Those are increases of 6.9%, 4.1%, 5.2% and 3.9% respectively. All 20 matched comparisons were slower with hands. The two can ranges were separate at each resolution. The 720p tablet ranges overlap slightly and the 1080p tablet ranges nearly touch. The tablet cost is comparable to the spread of individual runs, so the consistent direction across pairs is more informative than the exact decimals.

Each number is the median interval between rendered frames in milliseconds during a five-second visit. The last column takes the median of rounds 2–6. Round 1 was set aside for warm-up at each size before starting.

| Window | Raised | Hands | Warm-up | R2 | R3 | R4 | R5 | R6 | Median |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1280×720 | Can | Without | 10.302 | 11.521 | 11.763 | 12.079 | 11.905 | 11.990 | 11.905 |
| 1280×720 | Can | With | 11.882 | 12.276 | 12.692 | 12.785 | 12.727 | 12.915 | 12.727 |
| 1280×720 | Tablet | Without | 10.986 | 12.719 | 12.967 | 12.898 | 12.991 | 13.052 | 12.967 |
| 1280×720 | Tablet | With | 12.844 | 13.011 | 13.502 | 13.595 | 13.483 | 13.687 | 13.502 |
| 1920×1080 | Can | Without | 16.321 | 16.626 | 16.680 | 16.312 | 16.596 | 16.250 | 16.596 |
| 1920×1080 | Can | With | 17.444 | 17.494 | 17.397 | 17.464 | 17.510 | 17.259 | 17.464 |
| 1920×1080 | Tablet | Without | 17.758 | 17.895 | 17.786 | 17.809 | 17.722 | 18.196 | 17.809 |
| 1920×1080 | Tablet | With | 18.544 | 18.503 | 18.502 | 18.264 | 18.561 | 19.010 | 18.503 |

- Linux, GTX 980M, Vulkan, private display, `CCF_NOPRESENT=1`. Each round launched both players separately in alternating order, swapping the first player each round. Each launch visited both holds before timing the blue can and then the expanded portrait tablet, guide folded. The camera walked to (10, 17.6) and looked at (10, 0.2, 8.5) on the same recorded rack. Maximum stop error was 0.098 m, maximum horizontal deviation from south 0.43°. GPU use was 99–100%, temperature 87 °C, clocks 797–898 MHz and machine load 0.72–3.19 during measured visits.
- The player stops writing `CCF_WALK_FRAME` when the tablet owns the pointer. The evidence copy of the bench-only Vulkan layer records a monotonic timestamp at each present for both tools. It skips only the display copy. No timing code was added to the player or shaders. The can medians differed from Unity's own frame log by at most 0.056 ms in 24 launches. These figures measure rendered throughput at one stop, excluding the slow nested display copy. They do not measure input latency, loading, movement or real desktop presentation.
- Net tracked implementation growth is 16,167,362 bytes before compression, including 16,161,532 bytes under HeroTools. New Git objects for the two implementation commits occupied 15,970,741 bytes locally before repacking. Linux player files total 1,671,384,296 bytes before and 1,717,029,789 after, an increase of **45,645,493 bytes (43.53 MiB)**. Both totals include the same categories of build metadata.

## Recheck

1. In Unity Test Runner run the complete EditMode suite, including `RackHandTests`. For the orientation control on a disposable copy, give the instantiated spray hand root a second 180° Y rotation. Expect only the spray orientation case to fail, then restore the normal root.
2. Open Scenario 1 rack 1 in marking mode. Use M to fold the guide. Move with WASD, turn with the mouse, use C, H and X for blue, white and orange, then repeat the active key to stow. Aim at an unmarked trunk in reach and left-click. Check the paint leaves the nozzle, the hand stays attached and the mark is visible. Walk up to the bark and turn with R cycling the HUD.
3. Raise with T. Cycle G through the four holds, use B in each, toggle M and click trees near all four map corners. The thumb should stay on the bezel, the tree selection should match the pointer, and lowering with T should hide the tablet grip. Check 1280×720, 1920×1080, 1024×768 and 300×225 at 75° vertical FOV.

Raw logs, full PNGs, private scripts, player packages and recorded replies are in the external verification folder `Unity3D-FpHand-20261224`. Initial trial evidence includes `logs/final-full.xml`, `logs/reversed.xml`, `logs/warnings.diff`, `logs/bench-all.out`, `logs/audit.out`, `runs/hand-*/bench.json` and the picture folders `view720`, `view1080b`, `view43`, `pick-base`, `pick-final`, `tiny-300x225` and `min-walk`.

Windows, touch hardware, live 2D host persistence, unrelated gameplay and other graphics hardware were untested. Sampled frames cannot rule out every transient shimmer or clipping case. No push, merge, PR or publication.
