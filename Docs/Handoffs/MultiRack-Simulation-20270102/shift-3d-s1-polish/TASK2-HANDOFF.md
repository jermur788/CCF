# Task 2 · Field Tablet and Tree Inspector
Builder · codex/gpt-6.3-astra/high · local qualification for review
Branch `feat/unity-3d-tablet-and-inspector-polish-20270102`
Base `30aedc9d0ad2fade63b5a9ff9e413e14d20dfa7c` · Code `441957968222ace3616faf6568c358dc1c65430c`
S = `~/ccf-scratch/shift-3d-polish-20270102`

## Changes under Assets/ForestPrototype
- Bridge/RackTabletBody.cs slims the case mesh on the held instance. The glass sits on pixel boundaries and the page starts at its held resolution. Grip, prefab, pointer plane and 5:8 aspect remain intact.
- Bridge/RackInk.cs starts adjacent rack dashes at the same end. Bridge/RackTablet.cs lightens the edges and rounds and shortens the viewing cone to expose more canopy. The Option 3 overhead cache and map projection are unchanged.
- Bridge/Resources/WalkOverlays.uss refines the rim, tabs, map legend, buttons, hints and bottom bar. Lower inspector tiles including Assessment use muted Figtree Medium headers and brighter, larger Figtree Bold values.
- Editor/RackTabletFitTests.cs adds two layout cases for the opening scope and two for inspector type, text fit and clearance. The fit tests use the updated texture sizes.
- Player-facing strings added, changed or removed — none. No edits to keys, refit rules, zoom limits, rack names, objective list, saves, scenes, packages or shaders.

## Gates on the code commit
- Unity 6000.6.0f1 Linux. Compile 0 errors. S/logs/t2v1.norm matches all 272 normalized baseline warnings.
- Affected EditMode 376/376 (t2v1-affected), full PlayMode 27/27, full EditMode 1,284/1,284 (t2v1). No skips.
- Linux player `S/build/CCF-S1-20270102-L02-4419579-Linux-x64/` succeeded with 0 errors and 209 warnings, the same count as Task 1. The whole art pack checksum differs from the manifest. All required files matched. S/logs/build2.out and S/logs/digests2.txt.
- Real Stage 3 Stand Map server and X11 input on fresh Scenario 1 replica walks at 1280×720 and 1920×1080.
- Before player L01-ab2f807, after player L02-4419579. The host prepared three marks through draft proposals. No player data injection.
- Tab opened at 1× covering both racks. Esc and Tab repeated twice at 1×, B expanded, four wheel steps zoomed to 2.441×. Left-click inspected Tree 68, then aim followed 65 and 75. X raised the can at each tree.
- At both sizes mouse clicks operated +, −, Rack 1, Wider view, Tree Info, Work Plan, Map and Expand. See S/work2/clicks-{720,1080}/field/. All 23 Player.log files including the initial input probe showed zero exceptions (S/work2/audit.txt).
- Comparing orange-can and stowed frames gave 73, 73 and 74 px clearance at 720p on both builds. At 1080p the new player gave 108–109 px. The 720p wrapped-name test ends at y=309, leaving 61 px to the first orange pixel at y=370.
- The server returns one defect per tree. A two-line paired defect is covered by Unity EditMode and PlayMode layout tests only. No injected reference image is used as player evidence.

## Timing and evidence
- Five consecutive frame intervals starting with the opening CCF_MAP_VIEW, as in the Option 3 study. Includes the 3D walk. Medians of five first opens and ten reopens per size and player, milliseconds.
- 720p first 420.51 → 417.69, repeat 403.88 → 406.57. The repeat median rose 2.69 ms (0.67%). Ranges overlap at 400.08–405.63 and 403.01–412.90. A zero timing change is unconfirmed.
- 1080p first 587.63 → 583.60, repeat 573.26 → 572.90. The baseline had three first-open outliers across the two sizes. All samples were retained.
- First valid layout followed the opening by one frame throughout. At 720p the two-frame repeat cost above the preceding walk was 0.92 → 0.93 ms. This subtracts twice the median of the previous seven frames.
- S/work2/paired.txt and windows.txt hold the results. A–C ran before then after, D–E ran in alternating order. Raw logs and timings in S/work2/{before,after}{A,B,C,D,E}-{720,1080}/field/. The A runs supplied the images.
- To repeat with S set and the current player link, use `bash "$S/work2/runs" repeat 720 1080`. Expect 1× then 2.441×, with bold values visible above the can.
- S/task2 contains 01-tablet-full, 02-tablet-zoom, 03-tablet-in-hand, 04-inspector-short, 05-inspector-long, 06-inspector-subdominant. Each has -1280x720 or -1920x1080 and -before.png, -after.png, -comparison.png. Comparisons crop the held and inspector views at native size.
- Local only. Publication, independent review and integration remain with the coordinator.
