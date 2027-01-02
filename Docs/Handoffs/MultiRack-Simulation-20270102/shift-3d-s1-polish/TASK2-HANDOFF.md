# Task 2 · Field Tablet and Tree Inspector · repair 1
Builder · codex/gpt-6.3-astra/high · local qualification for review
Branch `feat/unity-3d-tablet-and-inspector-polish-20270102`
Task base `30aedc9d0ad2fade63b5a9ff9e413e14d20dfa7c` · repair base `7ad4a7c01f875cb0fb1b884cff1a3011625fd589`
Code `d470b84567436f07edb00dc32522a7c5326d0949` · S = `~/ccf-scratch/shift-3d-polish-20270102`

## Changes under Assets/ForestPrototype
- B-1. Bridge/RackTabletBody.cs replaces the bumper mesh on the held instance with a second copy of the existing glass quad. The grip moves 4 mm left. The glass retains its 5:8 aspect, pixel alignment, hit plane and texture size.
- Art/HeroTools/Shaders/HeldScreen.shader traces rounded front and rear edges on that quad, blends the silhouette over the forest and shades the graphite bevel. The bezel is 5.2 mm and apparent depth 4.5 mm. This technique relies on the existing camera-facing hold. The side is projected, with no freestanding back mesh. Original shader work and project assets only.
- B-2. Bridge/RackWalkHud.cs and Bridge/Resources/WalkOverlays.uss hide the divider after Esc Lower when neither Got it nor Clear pin follows.
- Bridge/RackTablet.cs records page coordinates on clicks under the existing opt-in frame log. Editor/RackHandTests.cs checks the grip, case dimensions and separation from the glass.
- Retained from Task 2. Bridge/RackInk.cs aligns rack dashes. RackTablet.cs softens edges and shortens the viewing cone. WalkOverlays.uss refines the controls and uses muted Medium headers and larger Bold values including Assessment. Editor/RackTabletFitTests.cs checks opening extent, type, text fit and clearance.
- No player-facing strings added, changed or removed. No key, refit, zoom, rack label, objective list, save, scene, prefab, package or camera changes.

## Gates on the code commit
- Unity 6000.6.0f1 Linux. Compile 0 errors. S/logs/t2r1.norm matches all 272 baseline warnings. The Editor repeated warnings with no new messages.
- Affected EditMode 579/579 (t2r1-affected), full PlayMode 27/27 and full EditMode 1,285/1,285 (t2r1). No skips.
- S/build/CCF-S1-20270102-L022-d470b84-Linux-x64/ succeeded with 0 errors and 209 warnings, the same count as L02. The whole art pack checksum differs from its manifest. Required files all matched. See S/logs/build22.out and digests22.txt.
- Real Stage 3 Stand Map server and X11 input on fresh Scenario 1 replica walks at 1280×720 and 1920×1080. The host prepared three marks through draft proposals. No player data injection.
- All 12 completed L022 players exited cleanly with zero exceptions. One interrupted 1080p timing attempt stopped before five frames, also with zero exceptions. Its log is in S/work2/repair/interrupted and the entire attempt was repeated. See S/work2/repair/audit.txt.

## Player observations
- Tab opened at 1× showing both racks. Esc and Tab repeated twice at 1×. B expanded and four wheel steps zoomed to 2.441×. Expanded and zoomed map crops above the bar matched L02 pixel for pixel at both sizes. See S/work2/repair/page-check.txt.
- At both sizes, four clicks 22 page units inside the corners landed within 1.5 screen pixels per axis. Work Plan, Map and + responded. The bottom left is a readout. Tree Info, −, Rack 1, Wider view and Expand also worked. See S/work2/r1Grip{720,1080}.log.
- Reviewed the native and enlarged corners and grip. No separate bumpers, ribs, steps, blue slab, visible hand gap or fingers through the map. Tab raised hand and case together. W moved the player and dragging outside looked up and down. Esc still hides both immediately. No separate lower animation or independent hand sway exists in this hold.
- Enter dismissed help and left no trailing divider. Frames in S/work2/r1Grip-{720,1080}/field/ include rise, walk, look-up, look-down, lower, no-help and reopen.
- Left-click inspected Tree 68, then aim followed 65 and 75. X raised the can. Stowed versus orange frames gave 72–74 px clearance at 720p and 109 px at 1080p. The wrapped-name test reserves 61 px at 720p.
- The server returns one defect per tree. A two-line paired defect is covered by Unity layout tests only.

## Opening times and evidence
- Five consecutive frame intervals from opening CCF_MAP_VIEW, including the walk. Medians in milliseconds of five first opens and ten reopens per size and player, ordered L01 → L02 → L022.
- 720p first 420.51 → 417.69 → 414.07, repeat 403.88 → 406.57 → 401.76.
- 1080p first 587.63 → 583.60 → 578.83, repeat 573.26 → 572.90 → 570.22.
- No median regression. Every completed opening had a valid layout one frame later. All completed samples retained, including a 470.58 ms first open at 720p. S/work2/repair/r1-times.txt and r1-cost.txt.
- To repeat with S set and the current player link, use `bash "$S/work2/runs" repeat 720 1080`. Expect 1× then 2.441× and bold values above the can.
- S/task2 contains 01-tablet-full, 02-tablet-zoom, 03-tablet-in-hand, 04-inspector-short, 05-inspector-long, 06-inspector-subdominant and 07-tablet-body-closeup. Each has -1280x720 or -1920x1080 and -before.png, -after.png, -comparison.png.
- Sets 01–06 compare L01 with L022. Set 07 isolates the repair from L02 to L022 with native crops and 2× detail insets. Raw player shots in S/work2/{beforeA,afterA,r1A}-{720,1080}/field/.
- Local only. Publication, independent review and integration remain with the coordinator.
