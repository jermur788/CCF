# Walk fixes for the Year 4 visit

Base `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`. Built code `64c4aeb2ce647269ec6ad6cddd727c2cebcf81f5`. The later handoff commit changes documentation only. Linux x64, Unity 6000.6.0f1, Vulkan. No planting branch, tutorial copy edits, changes to the rack and draft box or changes to the engine. Local branch only. Publication, independent review and integration remain with the coordinator.

Evidence lives under `~/ccf-scratch/s2-click-compass-tablet-20261230/`. The old Linux player was built at `cd89615757728fc0e9b00b50db69bb08f61f4be4`. Its diff to BASE contains only the cleanup handoff. The new player is `build/CCF-Linux-x64/CCF.x86_64`. Keep that folder intact.

## 1. Trunk clicks and comparisons

The crosshair hit the right trunk. The rings reported a different selection. With Crop Lens on, dismissing one group allowed the next group in the facing cone to win immediately. An empty hand did not open a record. With paint equipped the unrelated comparison could stay open through both successful and refused marks. During a clear the Crop Lens and comparison still used confirmed blue paint, although the click logic already knew the requested mark. The 0.18 s delay only debounces looking across other blue trunks. There are no low branch pick colliders on these mature Sitkas. The second, longer ray is for comparing a distant Crop Tree. Neither ray changed the proposal ID in the reproduction.

### Exact reproduction

1. The scratch `year` run starts a private Scenario 1 replica with R1-57, 61, 68, 71, 99 and 108 retained as Crop Trees, 122 as Habitat Tree, and 54 and 93 marked to fell. Approve, execute, advance four years and register the Rack 1 follow-up. This fixture puts multiple marked trees in the same view.
2. F for Crop Lens, walk to about (6.9, 16.4) metres, and look down 12° at R1-57. Left-click empty-handed to compare, then right-click to clear. Wait for confirmation. Turn left to R1-62, about 2.8 m away. Check the tree number beside the bottom controls. Left-click without a can, then press H and left-click.
3. On both old runs, clearing 57 brought up 61's group. Aiming at 62 showed 71's rings. Clicking 62 switched the rings to 99 with no inspection. H marked 62 on the server but left 99's rings. With 61 explicitly selected, spraying 62 left 61's unrelated rings too. The ring numbers come from the player’s CCF_FIELD trace. The gold compass target is a separate tutorial destination.
4. On the new runs, 57's group cleared. The aimed and inspected ID was 62 on the empty-hand click. Its card opened and H changed 62 to a Habitat Tree. No unrelated group appeared in any of the four frames. Repeating H with 61 explicitly selected also dismissed 61. The refused blue and orange attempts kept 62 under the crosshair with no unrelated rings.

The 720p relay delayed the clear response by 1.25 s. In both builds the next left button went down 381 ms after the right button. Before confirmation the old build reported 57's group, aim 62 and no inspection. The new one reported no group, aim 62 and inspection 62. See the event and field lines in `logs/bquickdelay720.txt` and `logs/aquickdelay720.txt`. A further H click beyond reach left 55 untouched. A distant click compared 61 and approaching it allowed H to repaint it. In a separate visit, comparing 61 and using X on its ranked rival 55 kept 61's group through mark and clear. The server recorded 55 as pending fell, then unmarked, and accepted H on 61.

RackStand now checks both the confirmed and intended marks for comparisons. A direct unmarked trunk suppresses automatic facing previews. Both a can and an empty hand dismiss unrelated comparisons. An empty hand opens the existing inspection without counting as the lesson’s E input. RackLensFocus keeps a dismissed facing preview from promoting a neighbour until the walker turns away or aims at another Crop Tree. A ranked rival keeps the group being compared. Paint still requires a direct hit within 4 m. A direct blue trunk can still be compared out to 25 m. On a later visit H or X can replace blue in reach.

The same issue can occur without an unmark, on successive empty-hand clicks among several groups, after an explicit comparison, on a non-rival spray, or while a clear is waiting for confirmation. The Year 4 rules remain in force. In this stand 62 accepts H. Blue on 62 is refused because it is not suggested in a gap. Orange on 62 is refused after 57 is cleared because 62 is no longer an earlier Crop Tree's ranked rival. R1-50 accepts blue. The existing mark rules and spray controls still apply.

## 2. Compass

The old bar and every tick depended on a destination. RackWalkHud now uses the camera heading even when there is no cue. Only the name, metres and gold indicator need a destination. Fixed side slots and a short fade-in keep the scale centred when the target changes. A pin takes precedence over the lesson in all on-foot HUD modes. Hiding the other HUD elements still hides the world marker. A cleared pin can reveal a remaining tutorial destination.

The tablet projects (x, z) as (x, −z) in panel coordinates. The Stand Map source at `76406e9ec`, view25d/surround.js and geometry.js, likewise puts east on +X and north on +Z in stand metres. The compass uses atan2(x,z) and the shortest signed angular difference. North centres at 0°, east 90°, south 180° and west 270°. The no-pin and pinned turns at each size measured 360.000° to three decimals, each in 60 steps of 6°. The saved views include 354°, 0°, 6°, east, south, west and the return to 354°. North crossed the centre continuously and the side slots stayed in place. The first 1080p driver run only covered 348° in each pass. I allowed more time for each input and checked actual yaw at every step. The 1080p turn evidence uses this complete repeat (`atarget1080`). The 720p turn evidence uses `amap720`.

## 3. Field Tablet

The previous hand-held map fitted the height of the dashed half, so the top half of the rack and some crowns at the sides fell outside the plot. The rack-only view also magnified the short side. RackTablet now fits both dimensions of the occupied rack at 90% of the limiting scale, within the existing ×1 to ×8 limits. The whole stand remains available. The dashed half still controls lesson guidance. A manual zoom or pan survives lowering and reopening during the same walk. Changing racks reframes. Full-screen without a manual adjustment uses the full extent.

“Scroll to zoom” is the only new on-screen wording, beside the bearing. The old hover was four white corners outlined in dark ink. At R1-50 two of the corners fell outside the visible map. The dashed rectangle was the section boundary. The Stand Map’s inspected-tree highlight uses white corners (view25d/geometry.js). In the live tablet capture the dark underlay added edges across several crowns, so the tablet now reserves those corners for a picked tree and uses a thin white ring on hover. At 720p and 1080p the opening went from ×2.489 and ×2.491 to ×1.120 and ×1.121 respectively. On the second-half map R1-50 was under the pointer in the hover pair, confirmed by clicking without moving. It pinned automatically. The walk to that pin reached R1-50 and F switched Crop Lens on. The Year 4 drawer also pinned 50 manually. Delete cleared it. With the pointer over the map, one wheel step reached ×1.400 and ×1.401. Lowering and reopening retained these values, one reverse step returned to the starting zoom, and continued scrolling reached ×8 and ×1. The first 720p wheel attempt after reopening was outside the map and correctly left the zoom unchanged. The wheel proof uses the repeats with the pointer back over the map.

## 4. Tutorial and objectives

The top-right stack had a fixed maximum card height but no bottom boundary shared with the checklist. The stack now ends 15 panel units above the controls. The checklist and wording keep their height and the diagram gives up space first. All current measured cards fit without scrolling. O toggles the separate checklist. In the second half, closing it exposes the longer checks in the card. M opens the explanation. The Year 4 follow-up has no checklist or O action.

The EditMode layout check rendered 26 guide variants in each of four O and M combinations per resolution, 104 layouts per size. It uses the 1600 × 900 UI reference with the matching compact flag and pixel scale. A separate 340-unit illustration stress case failed on BASE at both sizes and passed here. The ordinary text already fit on BASE in this matrix. The new bottom reservation is preventive.

| Screen | Tallest card with separate list | Tallest card with O closed | Smallest gap above controls, list open | Year 4 maximum |
|---|---:|---:|---:|---:|
| 1280 × 720 | 503 | 607 | 62 | 429 |
| 1920 × 1080 | 491 | 619 | 131 | 395 |

Values are panel units, scaled by 0.8 or 1.2 respectively. The tallest expanded case is the alternate HabitatInspect (tied with OwnCrop at 720p). The longest O-closed case is the second half after orientation, with Crop Lens off and M open. The lowest expanded row occurs with correction feedback. The alternate example and warning cases in the matrix include synthetic combinations. The sheets use actual play. The Year 4 and post-thinning guides expose no checks, so O is inert there. Recalculate from the final layout trace with `python3 layoutstats.py final-edit` in scratch.

## Verification

A test-only run at `46989e71860f8f49fe44697c48b045779dc32dbf` failed all 18 focused cases against BASE. I corrected the test page's inherited tablet styles and added oversized diagram pressure. I repeated the test-only check against byte-identical BASE runtime files (`logs/guardred.patch`, `logs/guardred.xml`). All 18 failed again. The same 18 cases passed on the candidate (`logs/green.xml`). The pre-fix tests call the previous compass choice and opening helpers. The final assertions use their replacement APIs.

| Fixture | New or changed checks |
|---|---|
| RackFirstWalkTests | DirectTrunkAfterClear covers Year 4 and Stage 1 direct hits, empty hand and cans, delayed acceptance and refusal, unrelated comparisons and keeping a ranked rival group. DirectTrunkDismissalDoesNotJumpToTheNextFacingGroup reproduces the competing previews. OneCompassForThePinAndTheLessonInEveryHudMode replaces the hidden-compass expectation with lesson and pin precedence in each HUD mode. |
| RackGuidePanelTests | The shared State helper takes a heading so tests can turn independently of a pin. No existing test removed. |
| RackTabletFitTests | EveryWalkCardLeavesRoomForObjectives measures the rendered guide, checks, controls and compass, including O and M, plus oversized artwork. CompassTracksTheWalkBeforeDuringAndAfterAPin checks layout and cardinals across 359° and 1°. TabletOpensWithTheWholeRackAndZoomHint checks framing, hint, wheel step and limits. Each runs at both scales. |
| RackHudTests | TheOpeningFrameKeepsTheEntireRackAtBothEndsAndInLandscape replaces the incompatible tight crop around the player. Checks both ends and both orientations. |
| RackTabletTests | UprightMapShowsTheWholeWorkingRackWithContext replaces filling the height with half a rack. Both racks keep their full extent and equal scale in both axes. |

The BASE and final runs used the isolated AutoCompetitors=0 profile and the filters `^Rack.*Tests\.` (EditMode) and `^Rack(Walk|Branches)PlayTests\.` (PlayMode). Fresh player runs use the normal default preferences. An intermediate build of the code passed EditMode but two PlayMode cases invoked End by reflection with no arguments. An optional parameter still changed its signature. I restored the original method, moved preview suppression ahead of it, left both PlayMode tests unchanged and repeated both suites. The earlier XML is retained under `logs/intermediate/`.

BASE passed 1,063 of 1,063 EditMode and 8 of 8 PlayMode tests. The built code passed 1,078 of 1,078 EditMode and 8 of 8 PlayMode tests, with zero skipped. Each of the three compiler runs exited zero, with zero errors and the same set of 272 existing warnings as BASE. The Linux art check reported the known wider pack checksum mismatch. All required files matched.

To repeat in the same warm project on the built code commit, run `bash verify repeat` from scratch with the same local Hub licence available. It serialises both suites under the machine lock and restores the incidental OakBarkMossy rewrite. The XML files and adjacent commit records are in `logs/`. The copied compiler script uses the Editor's three compiler response files and normalises source locations. The test scripts use the current local branch and expect a clean project.

### Walk results

The final player completed 18 private walks with zero exceptions in the player logs. The 18 completed old-player walks also had zero exceptions. All 36 returned to the host, exited zero and closed their private servers. The walk and host logs are in `play/runs/`. Use `python3 audit.py` for exit counts. One **separate pre-fix timeout diagnostic** deliberately held responses for five seconds and hit one `TaskCanceledException`. That incomplete old-player run is retained in `logs/diagnostic/bdelay720/`. It is excluded from walkthrough and timing results.

At both sizes Stage 1 advanced from inspection to a tick for R1-99, then returned to the crop step on clear. O hid and restored the checklist. The Habitat Tree, correction, own Crop Tree, second-half and Year 4 cards all cleared the controls in the captures. No current card required cursor access to read its last line. The four sections above give the Year 4, compass, tablet and layout results.

### Matched views

Median frame time in milliseconds from the player's frame trace. Lower is faster. At each resolution and on each build the opening walk paused twice for 10 seconds at (10, 20). Both captures faced 45.67° with 9.08° of downward pitch, then north with 58° of upward pitch. I discarded six settling frames and the last sample at each pause. Repeat the calculation with `python3 compare.py`.

| View | Old | Built | Change | Frames old / built |
|---|---:|---:|---:|---:|
| 720p opening | 79.85 | 80.88 | +1.29% | 118 / 117 |
| 720p sky | 79.37 | 80.18 | +1.02% | 119 / 118 |
| 1080p opening | 111.29 | 110.76 | −0.47% | 83 / 83 |
| 1080p sky | 123.03 | 122.45 | −0.47% | 74 / 75 |

All four changes are within 10%. These are single paired samples per view on this Vulkan setup. The high absolute frame times limit what the turn captures establish about perceived smoothness on other machines.

## How to repeat the walk

Run the new executable through the scratch launcher against the copied Scenario 1 server. The launcher supplies a private walk ticket and passes a fresh random loopback port to each run. Each script starts and closes one display, server and player. Keep one job running at a time. Capture names are evidence keys, so use a separate scratch output directory or new run names for repeats.

- At the start of Stage 1 check the unpinned bar. Press Enter for R1-99. Toggle O twice. Approach R1-99, inspect with E, then C and left-click. Check the first tick. Right-click and check the mark clears.
- For the tall cards, use C on R1-99, spray its rival R1-93 with X, and toggle O on the R1-122 instruction. Try X on R1-122, check the feedback and four checks, then clear, use H and look at the next card. For Year 4 press M on arrival. Use the reproduction above for selection.
- Start the second half and turn a full circle. Tab and Enter open the map and dismiss the help. Select R1-50 in the dashed half, press Escape, turn around again and use Delete. Check both north crossings. Reopen with Tab, scroll, lower and reopen, then scroll both ways to the stops. On a fresh second-half visit pick R1-50, walk to it and press F. Cycle F back to Off, then press O and M for the long card. Press O again.

## Proof

Use `-720p.png` and `-1080p.png` for each of the four names below in `proof/`. I reviewed all eight sheets and the native captures in contact sheets. The 60 screenshot panels match their raw RGB pixels exactly. Labels are outside the captures. The proof set includes 206 raw and 28 turn frames. Run `python3 checkproof.py`, `python3 checkextra.py` and `python3 checklayout.py` in scratch to check the captured state, hashes and pixels. Raw PNGs are in `proof/raw/`, turn samples in `proof/extra/`, and identities, camera poses, selection, marks and frame hashes in `proof/frames.json`.

- `01-stage2-unmark-and-click-aimed-tree` follows the four actions above, before on the left and after on the right.
- `02-permanent-compass-no-waypoint-vs-waypoint` shows no target and a target in the same opening, then a cleared and active tablet pin.
- `03-tablet-default-zoom-before-vs-after` shows the opening and hover views.
- `04-tall-tutorial-and-objectives-clearance` shows the habitat lesson, the wrong-mark feedback, the second half with O open and with O closed and M open, and the Year 4 explanation. R1-36 appeared when the usual habitat example was unavailable.

## Build identity

- CCF.x86_64 SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`
- Sorted recursive checksum digest `2113dd73d0ef8d3102f0a701d44c4ff4ba4080e2acf705875125dd66bd878ea6`

Recheck with `bash sum` from scratch. This hashes each regular file under the player in bytewise path order and hashes the resulting checksum list. The executable is the Unity launcher. The folder digest also covers the game content and assemblies.

## Limits

The evidence covers private replicas of Scenario 1, scripted mouse and keyboard input, one Linux player and two 16:9 sizes. The Stand Map axis and highlight comparison used its source. I did not drive an end-to-end session in the external Stand Map UI. The test matrix exercises simulated clear refusal. The live delay check exercised acceptance. The layout reserve relies on the current text and illustrations at the verified scales. Longer future prose, different aspect ratios and localisation need fresh checks. No independent review, planting combination, push or merge was performed.

## Repair round 1

This section supersedes the earlier candidate results above. Rejected handoff `29741b99bf8add26dd104def9b45e4b779dfef71`, review `c848a9f3c910cce4708430ede832490f73b23c97`, built code `cae07a76ee4ae80a21da070e4973f508ff771f54`. The next commit updates this file only. All evidence paths below start at `~/ccf-scratch/s2-click-compass-tablet-20261230/`. The rejected sheets remain in `proof-rejected/`. The original player supplied the before views. Every after view in `proof/` comes from the repair build.

### What changed

- **B1.** In both `shots/reject720-nw.png` and `shots/reject1080-nw.png` the NW 315° bearing runs into the zoom hint. The bearing could shrink below its text width. The hand-held map now puts the hint below the bearing within the same 66-unit footer. The zoom controls, plot and drawer retain their space. In full screen the same hint moves beside the lower command in the left column when the toolbar does not already show it. No words were added. Sheet 03 shows NW, full screen and native footer pixels for all eight directions at each size.
- **N1.** In each rejected run, `clickfirst` opened R1-99, `eonce` closed it at FirstInspect, and `etwice` advanced to FirstCrop. The E toggle now checks whether the lesson is still asking to inspect this exact tree. A click alone leaves FirstInspect active. E keeps the record open and advances to FirstCrop. Another E closes it. A different tree and later steps keep their previous toggle. Compare `proof/raw/rtall720-{clickfirst,eonce,etwice}.png` with `proof/raw/rfirst720-inspect.png` for E alone. Repeat with 1080.
- **N2.** `HiddenHudTurnsOffTheWorldMarkerButKeepsTheCompassTarget` observes the actual Waypoint mesh renderer through FieldFrame, MinimalSight, Hidden and back to FieldFrame. It stays off only in Hidden, while the compass retains R1-99. This is restored coverage. The marker logic did not change.

### Test evidence

With the runtime at the rejected handoff and only `logs/repair-red2.patch` applied, the new click and four map cases failed and the marker case passed. See `logs/repair-red2.xml`. The first measured hand-held failure was already at N 000° with only 135 units for text needing 140. Full screen had no visible hint in the teaching view. The focused repeat passed all 11 cases. The full suites below ran separately on the built commit.

`MapFooterFitsEveryBearingAndControl` uses UI Toolkit layout at the player texture scales. It measures all 360 readings to select the widest for each compass direction. It then checks label dimensions, containment and pairwise separation for both racks, rack and wider views, dashed half on and off, hover and pinned drawer, first-use help and dismissed help, hand-held and full-screen maps at both resolutions. There are 256 layouts per case, 1,024 total. Hover draws on the plot and first-use help draws on the HUD outside the map texture. The live captures check those separate layers.

Unity 6000.6.0f1 with Vulkan and the same isolated AutoCompetitors=0 profile passed 1,084/1,084 EditMode and 8/8 PlayMode, zero skipped. Run `bash verify repeat1` from scratch with the same warm project on the code commit and the local Hub licence. Filters are `^Rack.*Tests\.` and `^Rack(Walk|Branches)PlayTests\.`. The XML and commit records are in `logs/repair1-{edit,play}.*`. The three compiler invocations returned 0 with no errors and 272 existing warnings, identical after location normalisation to `logs/base.norm`. The second compiler pass before the build agreed. The harness restored the incidental OakBarkMossy rewrite. The build used isolated scratch copies of ProjectSettings, Assets/Settings and Packages at their usual paths for the duration of the command. The known wider art pack checksum mismatch persisted. All six required files matched.

The Linux x64 build is `build/CCF-Linux-x64/CCF.x86_64`. Its adjacent `build-identity.json` names the built code above. Run `bash sum` to recheck both values.

- Launcher SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`
- Sorted recursive checksum digest `e7afa40782309c0b43bcc437aca1b5dd92712e48684f332eefef25a36d24e599`

### Matched views on the repaired player

The same ten-second pauses and settling exclusions as above, paired with the original recorded before values. All four median changes are within 10%. Recalculate with `python3 repair-compare.py`.

| View | Before ms | Repair ms | Change | Frames before / repair |
|---|---:|---:|---:|---:|
| 720p opening | 79.85 | 80.53 | +0.86% | 118 / 117 |
| 720p sky | 79.37 | 79.88 | +0.65% | 119 / 118 |
| 1080p opening | 111.29 | 110.24 | −0.94% | 83 / 84 |
| 1080p sky | 123.03 | 121.73 | −1.06% | 74 / 75 |

### Walk evidence and limits

All 18 completed repair walks returned to the private host and exited 0 with zero exceptions in Player.log. Two incomplete attempts are retained separately in `play/runs/startup-rtall720/` (X11 window disappeared during discovery) and `play/runs/interrupted-ryear1080/` (process terminated before the clear, cause unknown). Neither logged an exception or contributed a proof frame. The scratch driver now tolerates disappearing windows during discovery. Both walks were repeated in full.

At each resolution use the four proof names above with the matching size suffix. I reviewed all eight sheets, the full capture set in contact sheets and the native heading crops. `proof/frames.json` indexes 234 raw and 28 turn images, 88 before and 174 repair captures. The 64 complete panels and 16 native footer crops match their source pixels. The repair evidence uses the `r` prefix. Run `python3 repair-audit.py`, `python3 repair-checkproof.py`, `python3 repair-checkextra.py` and `python3 repair-checklayout.py` from scratch. See `logs/repair-verified.txt` for the results.

- Sheet 01 shows R1-57 cleared and R1-62 aimed at, inspected and marked for habitat with no unrelated group. The replay also covered explicit comparison, refused blue and orange attempts, and successful blue on R1-50. The 720p delayed clear still had R1-62 inspected before confirmation. The rival replay kept R1-61 while marking and clearing R1-55.
- Sheet 02 shows the compass without a waypoint, with the lesson, with the R1-50 pin and after Delete. Each of the four turns measured 360.000° in 60 steps. The turn runs finish on foot. Only the raised tablet emits pin traces, so the automated clear check uses the separate `rtarget` runs that reopen it after Delete.
- Sheet 03 shows the opening, hover and NW views. To repeat, raise the map with Tab at each 45° interval, then hover and click R1-50, press B to expand, B to return, Escape to lower and Delete to clear. Scroll over the reopened map and cycle Tab twice. At 720p and 1080p the opening zoom was ×1.120 and ×1.121. One step reached ×1.400 and ×1.401 and reopening kept these values. The reverse step and both stops worked. See `rmap` for first-use help and `rwhy` for manual pinning without the dashed half.
- Sheet 04 shows the separate checklist, the correction and the long O-closed explanation. The alternate habitat case is also in the `ralt` expanded, collapsed and restored frames. All 104 guide layouts per size repeated with the same minimum open gaps above controls, 62 and 131 panel units respectively.

The matrix covers both racks. Live walks started in Rack 1 and used the two specified 16:9 sizes on this Linux machine. These runs do not establish results on other hardware or aspect ratios. No tutorial wording or top-left box changed. No separate Stand Map session, independent repair review, push, merge or integration was performed.
