# Task 1 | Ribbon stake in the 3D walk

Local branch `feat/unity-3d-wire-ribbon-stake-waymark-20270102` from `d886c432f6664f466b5c5c559a0553815bbd8fe5`.
Code and Linux x64 build at `3a70e8a7dbe7a2794c5f1bcebc7e60861e195373`. No push or merge.
Project-made Option 1 pack `c28bd9f56193afe6ac15c21350a784a6c12c96d1`, approved review `04b1e1311`.
All seven copied binaries matched exports/SHA256SUMS.txt. Project owner controls distribution.
Only SurveyStake.fbx and six PNGs plus Unity materials and metadata entered HeroTools/Resources/Waymark.

## Changes and checks

- RackStand instantiates the static, collider-free FBX on a valid ground pin. It remains scenery with the HUD hidden.
- RackWalkHud and RackHudState lost the projected teardrop and viewport feed. No dedicated USS rule existed.
- The compass and tablet still use the pin. The independent gold lesson and tree rings are unchanged.
- Unity measured ribbon X from −0.5764 to +0.0594 m. Fixed yaw faces the arrival point, with tails to the right.
- Post Y runs from −0.1000 to +1.1401 m at unit scale. A 75 mm conservative radius could expose the foot beyond 53.1°.
- RackSurveyStake lowers it from 52.6° using the steepest crossed floor triangle, keeping 2 mm buried. EditMode tested a 250% grade.
- Explicit URP Lit remaps use sRGB colour, +Y normals and a linear mask in metallic/smoothness and occlusion. Opaque, back faces culled, both renderers cast and receive shadows, no LOD group.
- Full-resolution GPU readback gave metallic 0, timber alpha 26–56/255 (roughness 0.780–0.898), ribbon 33–69/255 (0.729–0.871).
- The stake prefers the pin. If occupied it tries 12 positions 44 cm away, preferring clear tails, then clear timber, then clearance from planted stems. It checks again on plan changes.
- RackUndergrowth skips only visual frond clumps rooted within 80 cm of the pin. Recorded cover, young trees, litter, saves and aim are unchanged.

## Evidence

`S` is `~/ccf-scratch/shift-3d-pass3-20270102`. Player in `S/build/CCF-S1-20270102-L01-3a70e8a-Linux-x64`.
Unity 6000.6.0f1, URP 17.6.0. Compile passed, zero errors, 272 normalized compiler warnings identical to base.
Affected EditMode 880/880, PlayMode 30/30, full EditMode 1320/1320. Six new cases in RackSurveyStakeTests.
`bash "$S/work1/gates"` records the gate sequence. The export passed. The existing environment art pack differed as a whole, with all required files matching.
Real Stand Map server `44fa9a1eae41194c6d51c911dfb5d8975edff7b0`, isolated Year 8 checkpoint, walk API and real X11 keys and mouse.
Stage 3 beech spot (18.75, 21.25), first order (18.75, 11.25). Shade (5, 18) has a 15% local floor slope.
Use `bash "$S/work1/live" fresh 720 shade:5:18:ftg stage:18.75:21.25:fp` with a fresh label per run. Repeat at 1080.
At 8 m the centred compass points at the post. Walk up, press P and T, aim at its foot and click. The server accepted plant and shelter within 4 mm of the pin. The post moved right to X 19.19.
A previous order at the exact pin and a living sheltered beech after execution both kept the same clearance.
`S/task1` holds 01-before, 02-arrival, 03/04-near-shade/sun, 05/06-far-shade/sun, 07-tie, 08-slope, 09-planted, 10-prior-order and 11-living at both sizes.
Comparisons use the approved left panel and labelled live crops. Distances are horizontal metres. Raw frames, poses, logs and drivers are in `S/work1`.
The stake reads at 3.06–3.40 m and 11.86–12.32 m. At 13.10/13.25 m seven mouse headings retained both tails and tie. See strip1080.png and strip720.png in work1.
The band is faint at 720p. Timber looks paler than the sheet and blends into the brown rack in the distance. The walk uses softer daylight, with less shade contrast and no obvious plastic glint.
The white sight can overlap the foot and the translucent preview can overlap timber until confirmation. Trunks may occlude it. Continuous shimmer, all pin positions and a separate grazing-light setup were not exhaustively tested.

## Performance gate open at 720p

Stationary Stage 3 arrival at (18.75, 13.25) facing north, pitch 12.13°, same server setup, private displays and Unity unscaled frame log. See `S/work1/final-stats.txt`.
- 1280×720, five runs per build (3 × 72 + 2 × 200 frames each, alternating order). Base mean 106.30 ms, stake 107.25 ms. Median 106.25 vs 107.36 ms. The 0.96 ms mean increase misses the strict no-slowdown requirement.
- 1920×1080, 72 frames each. Base mean 140.08 ms, stake 137.47 ms. Median 139.64 vs 137.00 ms.
- Zero exceptions across 23 Player logs. One extra timing run ended by signal before sampling finished. Its partial data was excluded and the pair was rerun.
- No cause isolated. The approved geometry, depth and shadows are intact. No quality concessions or unrelated rendering changes were made to gain time.
- Review and integration remain pending. No claim of performance parity at 720p.
