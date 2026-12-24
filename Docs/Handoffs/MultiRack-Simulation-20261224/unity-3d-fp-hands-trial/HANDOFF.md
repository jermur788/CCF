# First-person hands in the 3D rack walk

Local Linux trial for owner review. The right index finger reaches the spray trigger and the left thumb rests on the bezel. **Framing is the main limitation.** In expanded landscape the left edge cuts off most of the hand. In widescreen portrait the control strip covers part of the grip. The compact 4:3 portrait shows the wrist best.

| Review | Release player pictures |
|---|---|
| Can in the gap at 1280×720 | [Without hand](without-hand.jpg) · [With hand](blue-gap.jpg) · [Near the trunk, HUD hidden](can-by-trunk.jpg) |
| Marking and shade | [Spraying tree 68](spray.jpg) · [Closed canopy at 1920×1080](closed-canopy.jpg) |
| Tablet | [Compact upright at 1024×768](upright.jpg) · [Tilted towards the player at 1920×1080](angled.jpg) · [Expanded straight under canopy](straight.jpg) |

## Scope and source

- Trial branch `feat/unity-3d-fp-hands-trial-20261224`, base `10ae0c8b976ab8e5b48a18ea639defab9c8bc95f`, project context `bdeb6a324acaf4129c10fb0846faac8b64974360`. Imported assets in `2330d7f3a`. Tested code and assets at `4a74b62d9a73ebb7ff3070b611d8fc7c473da0a7`. The implementation worker used Codex GPT-6.3 Astra under the assigned Unity packet, with local Editor, build and display access. The earlier independent approval covered the source assets. Game integration and owner acceptance remain separate.
- Source package `fp-hand-v3-20261224`, manifest SHA-256 `1bcd36d3629184ed9c7f6013eeef4497b842ec5ce8bbb3b35e3ce3512bee82df`. The two static FBXs and eight selected PNGs matched the manifest. The package report and independent review trace the base to Blender Studio [Human Base Meshes v1.4.1](https://www.blender.org/download/demo-files/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/), object `GEO-body_male_realistic`. Bundle SHA-256 `811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515`. Project work supplied the grips, mirrored left hand, detail, fabric and maps. No source archive or rig included.
- Each grip has 19,590 triangles across two material slots. Unity generated the prefabs, materials and metadata. The imports follow the existing models and maps, including baked axis conversion, unit file scale, 2048² BC7, 12 mip levels, trilinear filtering and anisotropy 8. Only albedo is sRGB. Normal maps keep green unchanged. The metallic map retains smoothness in alpha. The grayscale AO uses the standard channel mapping. Both materials use `CCF/Held Tool`, queue 2501, with the supplied colours and default shader strengths. No skin adjustment.
- Each optional hand follows its tool as the next sibling on the existing camera anchor. Their roots are at zero with identity rotation and unit scale. The grip mesh carries the same single 180° Y turn as the tool mesh. The can switches its own renderer only. No collisions, shadow casting, skinning, finger animation or new control logic. Placement, lighting, shaders, screen picking, scenes, packages and project settings are unchanged.

## Verification

- Unity 6000.6.0f1 EditMode passed **447/447** with no skips. The four new tests exercise mesh orientation, parenting, shader and maps, shadow and collider settings, colour switching, hiding, both tablet sizes and missing hands. A disposable extra Y turn on the spray grip failed the orientation check at 180° against a 0.1° tolerance. The other three passed. The extra turn was removed before the full run.
- Linux x64 Mono release L50 built. The existing L30 release at `7d62e1f699b5c012c96caa681b0d7c7c0336a528` has the same Assets, Packages and ProjectSettings as the trial base. All 187 manifest entries checked in each player. Both build logs have the same 272 distinct project C# warning locations and codes. Both players log the existing stripped depth-of-field and Panini shader notices.
- Native key and mouse events on a private Xephyr display used the release players and the captured `starter_gap-0` host reply with a loopback test bridge. At 720p the bridge accepted one blue Crop Tree proposal for `MA-A-0068`. The hand rose with the can, followed the kick, stayed unchanged through white and orange, then hid with the tool. The nozzle, mist, mark and reticle stayed clear. The thumb covers some can lettering. The automatic switch to orange starts before the last blue mist clears.
- Clicks at (123,201), (320,211), (125,439), (309,429) in the 1280×720 expanded portrait map selected trees 82, 79, 34, 35 respectively with and without hands. The camera stops were about 6 mm apart. A first automation attempt moved off the map before the game read the release. The comparison held the pointer still for 0.4 seconds after release.
- Reviewed the gap and canopy at 1280×720, 1920×1080 and 1024×768, with guide open and folded, straight, both tilts and upright, compact and expanded. The glass stayed clear. No obvious hard cuff seam, detached grip, trunk clipping or distracting shimmer in the sampled frames. Skin looks muted in shade. The can hand reads more clearly than the tablet hand. The tablet grip changes apparent size with the case.
- For review note N1, **300×225 was the smallest 4:3 window accepted** by this Linux player. The next smaller 4:3 request, 296×222, opened at 1024×222. Both the window manager and tablet log confirmed the sizes. At 300×225, both lighting positions, both guide states and the raise sequence kept the cut end out of view. The UI text is difficult to read at that size. The extreme fallback aspect also clips the guide and hides much of the can behind the HUD. The forced guide position from the source review was never needed in play.
- All 40 completed launches (16 visual checks and 24 benchmark launches) exited cleanly and released the test bridge once each. Zero exceptions across the logs. One additional 1080p capture process stopped with exit 143 before completion. Its partial pictures are excluded from the result. A fresh run completed the full 1080p sequence.

## Frame cost in the gap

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
- Net tracked implementation growth is 16,167,362 bytes before compression, including 16,161,532 bytes under HeroTools. New Git objects for the two implementation commits occupied 15,970,741 bytes locally before repacking. Linux player files total 1,671,384,296 bytes before and 1,717,029,789 after, an increase of **45,645,493 bytes (43.53 MiB)**. Both totals include the same categories of build metadata. Eight compressed review pictures add 1,555,933 bytes to the documentation.

## Recheck

1. In Unity Test Runner run the complete EditMode suite, including `RackHandTests`. For the orientation control on a disposable copy, give the instantiated spray hand root a second 180° Y rotation. Expect only the spray orientation case to fail, then restore the normal root.
2. Open Scenario 1 rack 1 in marking mode. Use M to fold the guide. Move with WASD, turn with the mouse, use C, H and X for blue, white and orange, then repeat the active key to stow. Aim at an unmarked trunk in reach and left-click. Check the paint leaves the nozzle, the hand stays attached and the mark is visible. Walk up to the bark and turn with R cycling the HUD.
3. Raise with T. Cycle G through the four holds, use B in each, toggle M and click trees near all four map corners. The thumb should stay on the bezel, the tree selection should match the pointer, and lowering with T should hide the tablet grip. Check 1280×720, 1920×1080, 1024×768 and 300×225 at 75° vertical FOV.

Raw logs, full PNGs, private scripts, player packages and recorded replies are in the external verification folder `Unity3D-FpHand-20261224`. See `logs/final-full.xml`, `logs/reversed.xml`, `logs/warnings.diff`, `logs/bench-all.out`, `logs/audit.out`, `runs/hand-*/bench.json` and the picture folders `view720`, `view1080b`, `view43`, `pick-base`, `pick-final`, `tiny-300x225` and `min-walk`.

Windows, touch hardware, live 2D host persistence, unrelated gameplay and other graphics hardware were untested. Sampled frames cannot rule out every transient shimmer or clipping case. No push, merge, PR or publication.
