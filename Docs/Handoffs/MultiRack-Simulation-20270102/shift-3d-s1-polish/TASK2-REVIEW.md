# Task 2 review · Field Tablet and Tree Inspector (after repair 1)
Fresh independent review · claudeAgent/claude-opus-5-6/medium
Tip `95c1e9b50bf7c5fc4d28a1b3245afc54fd4643c0` · code `d470b84567436f07edb00dc32522a7c5326d0949` · base `30aedc9d0ad2fade63b5a9ff9e413e14d20dfa7c`
Player `CCF-S1-20270102-L022-d470b84`, its CCF.x86_64 hash matches the build record. "Before" player `L01-ab2f807`.
R = `~/ccf-scratch/shift-3d-polish-20270102/review-task2`. All live runs used a real Stand Map server and real X11 keys and mouse, at 1280×720 and 1920×1080 unless stated.

| Requirement or fail condition | Result | Evidence (under R) |
|---|---|---|
| Tablet no longer rough or chunky (B-1): one rounded outline, slim even bezel, no bumpers, ribs or slab | VERIFIED real path | shots/1080-pages.png, 1080-grip.png, 720-before.png, 720-after.png |
| Opens at 1× on the whole stand: first open, reopen, after walking, after Rack 1 → 2 → 1 | VERIFIED real path | logs/main-*.log, logs/rack-*.log, shots/rack-*/field/ |
| Map, Tree Info and Work Plan clean in hand and expanded; map also zoomed to 2.44× | VERIFIED real path | shots/after-*/field/02, 04–10 |
| Grip: thumb on the bezel, no gap, no fingers over the glass; rising, walking, looking from 63° up to 85° down | VERIFIED real path | shots/1080-grip.png, 1080-look.png, 1080-walk.png, rise-all.png |
| Lowering: hand and tablet leave together at once (no lowering animation, as before) | VERIFIED real path at 720p. At 1080p the log confirms it lowered, but my recording stopped just before the drop | shots/lower.png, logs/main-1080.log |
| Pointer accuracy: 7 points, 1 px inside the glass corners and edges | VERIFIED real path, error 1 px or less | logs/main-720.log, main-1080.log |
| Stray divider after Esc Lower gone (B-2) | VERIFIED real path | shots/720-full.png, after-*/field/02, 07 |
| Inspector tiles: muted uppercase headers, bold brighter values | VERIFIED real path | shots/i1.png, i2.png, insp-1080/field/ |
| Inspector clear of the canister at 720p, at least 61 px | VERIFIED real path, 73 px on all 6 trees | logs/insp-720.log, inspd-720.log |
| Same gap at 1080p | VERIFIED real path, 109 px on all 4 trees | logs/insp-1080.log |
| Nothing harder to read | VERIFIED real path at 720p by paired 3× crops | shots/720-text.png, 720-before.png, 720-after.png |
| Opening not slower | VERIFIED real path in part, see below | shots/*/field/Player.log |
| Two-line paired trait value; Assessment tile | NOT VERIFIED live. Layout test only | neither appeared on any tree I inspected |
| Shader change affects nothing else | NOT VERIFIED live. By search, only TabletScreen.mat uses it, and only the tablet prefab uses that | repository search of Assets |
| New tests fail when the thing they check is broken | VERIFIED, own Unity runs | logs/m1, m2, m3, clean |
| Compile, 27 PlayMode, 579 affected and 1,285 full EditMode on the code commit | Raw XML inspected, not repeated: all passed, 0 skipped; warning list identical to the 272 baseline | builder logs t2r1, t2r1-affected |
| Only `Assets/**` and the handoff folder changed | VERIFIED, 9 files, no scene, prefab, package or settings file | git diff --name-only |

## Details
- Inspected trees: Sitka 65, 96, 75, 55 and, in a mixed woodland at 720p, beech 86 and oak 85. The longest real values seen were "Co-dominant" and "Coarse branching". Both fit on one line.
- Break checks, using overlays only the test process could see: thicker bezel, moved grip, one-rack opening and taller tiles gave 6 failures (the gap fell to 44 px against 61). Value font set to Medium gave 2 failures. Value colour set to the header colour gave 2 failures. Clean code then passed 14/14.
- Opening time, sum of five frames in ms, my single run each. 720p before: first 614, repeats 401 and 402. 720p after: first 434, repeats 406 and 404. 1080p after: first 597, repeats 568 and 572. I did not run the 1080p "before" player. The builder's five-run medians show no slowdown at either size. One run each cannot settle a difference of a few ms.
- Reopening after zooming keeps the zoom if the player stays in the same rack and in view. That is the existing refit rule, unchanged here.
- Player-facing text read in my screenshots: no "CCF-S1", no "walking the rack". No wording changed in the diff.
- Player.log exceptions: 0 in all 8 completed runs. All exited cleanly.

## Findings
No blocking findings.
- N-1 (Note). A thin strip of visible forest beside the slim case still belongs to the tablet. Dragging to look did nothing 24 px right of the glass at 720p and 36 px at 1080p, while the drawn case ends at about 13 and 21 px. It worked from 30 and 42 px. `RackTabletBody.Contains` still uses the old, wider case size. To reproduce: raise the tablet, press just outside its right edge and drag. Harmless, and easily avoided by starting slightly further out.
- N-2 (Note). The upper inspector tiles (DBH, HEIGHT, CROWN RADIUS) keep the older bolder headers, and the lower row's text starts about 2 px further left. Only visible on close inspection.
- N-3 (Note). No automated test draws the case outline. The new test checks its dimensions only, so a shader fault would be caught only by looking at the player.

## Not tested
Windows, other window sizes, graphics cards other than this PC's, and the expanded Tree Info and Work Plan pages against the "before" player at 1080p. My first inspector attempt stopped on a missing Python module before starting a player, and was rerun in full.

APPROVED
