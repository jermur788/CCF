# Combined planting and compass walk

Local implementation and verification on `feat/unity-3d-walk-planting-compass-combined-20261231`. Builder `codex/gpt-6.3-astra/high`, packet-only task. No publication or shared branch integration. Re-review confirmed B1. The B2 test repair below awaits independent verification and owner play.

## Source

- Common ancestor `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`, project context `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`.
- First parent `735bfc30a4f8d3be1dfb6ea1c1da32377f51c379` brings trunk selection, compass, checklist and tablet framing. Second parent `ef881acbf29fc4df2b9671cbbc70738a1d126af5` brings free-walk draft planting, removal and feedback.
- Merge `59975152c488e2636be5f72673e72e0f80f2be6b`. The only conflict was the end of `RackStand.UpdateHud`. Pass both `session.CanPlant` and `planting?.Chip` to the view so an eligible walk can show the tool and the current reading. Retain the cue on the compass. Pass a default cue to the world renderer when the HUD is hidden so the ring disappears and the pin survives.
- Merge guards `c30a7431819d784e38f7b108f56ae4b7cb0b3f08`. Separate temporary reversions each failed one of the two new EditMode tests. Dropping the arguments failed `FreeWalkOffersPlantingAlongsideTheCompass`. Removing the hidden check failed `HiddenHudHidesTheWorldRingWithoutLosingThePin`. The opposite guard passed each time. Both changes were restored. See `logs/red-plant`, `logs/red-pin` and the corresponding patches in `logs`.
- Inspection prompt `9ac05737dc650a58debbda81b1792120b2948ed6`. The on-foot card now names Esc in Year 4 and other tablet visits. In the first lesson, clicking the starter opens the record before the required inspection. The first E advances the lesson, then the same card changes from Esc to E. Aiming at another trunk offers Esc. Key actions are unchanged. The footer already offers Esc to close. The tablet's Tree Info and the separate standalone inspector have their own controls. An existing first-walk HUD fixture now passes the explicit close-key state and still requires E. No expectation was removed.
- Map fix `3934a29ff00200db96dddc5c513eae57d385e13e`. Neither map input included the planting positions. The walk now supplies planted saplings and confirmed orders separately from selectable crowns. A green sprout marks a sapling, with a dashed gold ring for a plan. The map uses the same pan and zoom transform as the trees. A new order snapshot invalidates the drawing on confirmation, refresh or removal. No ghost, shelter or new trunk target is added to the tablet. EditMode checks both position sets and the unchanged trunk count. PlayMode checks replacement of the plan list on Undo.

## Files

Paths below are relative to `Assets/ForestPrototype`. The three automatic merges were inspected. `RackWalkHud.cs` switches from cans to the planting chip, `Bridge/Resources/WalkOverlays.uss` adds its styling and `Editor/RackTabletFitTests.cs` retains both sets of layout checks.

- Combined runtime under `Bridge/` includes `RackCue.cs`, `RackGround.cs`, `RackHudState.cs`, `RackLensFocus.cs`, `RackMapInk.cs`, `RackNotebook.cs`, `RackPlanting.cs` and its metadata, `RackSaplings.cs`, `RackSession.cs`, `RackStand.cs`, `RackTablet.cs`, `RackWalkHud.cs`, `Resources/WalkOverlays.uss` and `StandaloneSessionMenu.Bridge.cs`. The planting parent also supplies `UI/StandaloneSessionMenu.Walk.cs`.
- Combined tests under `Editor/` include `RackFirstWalkTests.cs`, `RackGuidePanelTests.cs`, `RackHudTests.cs`, `RackPlantingTests.cs` and its metadata, `RackSessionTests.cs`, `RackStandTests.cs`, `RackTabletFitTests.cs` and `RackTabletTests.cs`, plus `Tests/PlayMode/RackWalkPlayTests.cs`. The three handoffs from the two parents are retained.
- Work after the merge affects only `RackHudState.cs`, `RackPlanting.cs`, `RackStand.cs`, `RackTablet.cs`, `RackWalkHud.cs`, `RackFirstWalkTests.cs`, `RackStandTests.cs`, `RackHudTests.cs`, `RackTabletTests.cs`, `RackWalkPlayTests.cs` and this handoff. No change to the Rack/DRAFT box, scenes, prefabs, packages, project settings, simulation rules or save format.

## Gates

Evidence root S is `~/ccf-scratch/unity-3d-combined-planting-compass-20261231/`. All Unity 6000.6.0f1 and Linux player runs used the shared machine lock. The private server was built in scratch with .NET 8 from `22b7c2639ded816f79a1f3ac1d910fe828f5a6b5`. Its first scratch build missed two linked sources. Restoring the repository directory layout and those same-commit sources gave zero errors and zero warnings. No server checkout changes.

The Unity C# compiler returned zero errors and 272 distinct warnings across the runtime, Editor and PlayMode assemblies. Normalized lines in `logs/qualified.norm` match both input files byte for byte. Unity Editor logs can repeat compiler diagnostics and include unrelated engine warnings. The focused run passed 8/8.

The input XMLs are the compass `logs/repair1-{edit,play}.xml` and planting `logs/final/{editmode,playmode}-*/results.xml` in their original evidence roots. Their code commits differ from the supplied tips only by their handoffs. The first combined run at `3934a29ff00200db96dddc5c513eae57d385e13e` passed 1,137 EditMode and 14 PlayMode cases, but failed the input-name comparison. Three historical tests from the planting branch had been replaced and renamed on the compass branch. The code used for the player, `946d444c5ca8c1a31137fb9c4fb22e98ae18961a`, keeps the newer tests and restores these three names with the following expectations.

| Historical test | Why its expectation changed |
| --- | --- |
| `RackFirstWalkTests.OneCompassForThePinAndTheLessonAndNoneWithHudHidden` | Hidden suppresses the physical ring. The permanent compass stays visible and falls back from the pin to the lesson when cleared. |
| `RackHudTests.TheOpeningFrameFillsTheMapWithTheRackAroundThePlayer` | A width-filling view clipped both ends. Fit the full long axis, keep the player in view and check their position maps back to the same coordinates. |
| `RackTabletTests.UprightMapFillsTheActiveHalf` | A half fills the map after an explicit zoom and pan. The initial frame must show both halves. Check the original projected height, proportions and centre after zoom. |

| Result XML | EditMode passed | PlayMode passed |
| --- | ---: | ---: |
| Compass input | 1,084 | 8 |
| Planting input | 1,111 | 14 |
| Union by full test name including parameters | 1,135 | 14 |
| Combined unfiltered run at the player commit | 1,140 | 14 |
| Full run after B1 at the test-only commit | 1,141 | 15 |
| Full run after B2 at the test-only commit | 1,141 | 15 |

Zero failed, skipped or missing. At the player commit, five additional EditMode cases cover the two merge guards, the two close-key states and the map position lists. PlayMode gained assertions in the existing quick Undo test. Run `python3 compare-tests.py qualified` in S for the name and result check. Raw XML lives under `logs/qualified/{editmode,playmode}-*/results.xml`. Each suite recorded the player commit before launch. The runner invoked Unity with `-batchmode -runTests -testPlatform EditMode` and then `PlayMode`, targeting StandaloneLinux64 with Vulkan. The tests caused the known transient main-texture rewrite in the stump material. The original bytes were restored before building. See `logs/editmode-stump.diff`.

## Player

Free space before building was 31.59 GB decimal. The project builder ran from the clean code commit with scratch copies of the settings and package directories mounted over the originals. The art pack's whole-content checksum differs from the manifest, as on the inputs. The required art files matched. All three Linux build reports recorded 209 warnings and zero errors. Their sets of distinct C# warning lines were identical. The player build report counts warnings separately from the multi-assembly compiler check.

- Linux x64 executable under S at `build/CCF-S1-20261231-L01-946d444-Linux-x64/CCF.x86_64`. Keep that folder intact. Its identity file names the full code commit. The builder checked 187 files.
- Executable SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`.
- Complete folder digest `456f6552469a6d188b547268aeef3c8f24e798f6c6cab58668fefb25e161645c`. From the player directory use `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`. The launcher hash alone is shared across builds.
- Package manifest SHA-256 `9b00fcf8617d7c1a9ca47358401e8437bc1a2f29719633accccb05a2a576ea28`.

## Matched frame times

Linux Vulkan players ran separately on the same virtual display setup and the same private server version. The compass reference under `~/ccf-scratch/s2-click-compass-tablet-20261230/build/` identifies code `cae07a76ee4ae80a21da070e4973f508ff771f54`. Each visit opened the same Scenario 1 replica at (10, 20), faced 45.67° with 9.08° downward pitch, then turned north and looked 58° up. Each ten-second pause excludes the first six and last sample. The per-frame input is in `play/runs/{reference,combined}{720,1080}/timing.jsonl`.

| Size and pose | Compass median ms | Combined median ms | Change | Frames before / after |
| --- | ---: | ---: | ---: | ---: |
| 1280×720 opening | 79.561 | 80.411 | +1.07% | 119 / 117 |
| 1280×720 sky | 79.263 | 79.483 | +0.28% | 119 / 119 |
| 1920×1080 opening | 110.820 | 111.515 | +0.63% | 83 / 82 |
| 1920×1080 sky | 122.157 | 122.722 | +0.46% | 75 / 74 |

No median rose by more than 2%. These are single paired windows. The absolute frame times are slow on this setup. They do not predict performance on another machine or measure planting or tablet drawing in isolation.

## Walk checks and screenshot index

The scripts drove the actual players through keyboard, mouse and wheel events on private Xwayland displays. Each walk had a new server and disposable data. Snapshot, input, proposal, frame and post-return records are under `play/runs/`. The free-walk relay recorded server replies without changing them. For the Stand Map checks I read its `api/multi/view` response after the walk returned. The raw images are in `shots/`. Substitute 720 or 1080 for H in these file stems and add `.png`. The two frame sizes are 1280×720 and 1920×1080.

- `freeH-free-{open,double,early,undone,removed,shade,pair,adult}`. Use the thinned, two-rack, 40 m square woodland with seed 20261. Press P, face 22° and look down 39°. Two presses 401 ms apart produced one oak order and one dashed ring. U removed that same order. At 720p the early frame already lacked the addition notice. At 1080p the first sample still showed both the order and its addition notice. The next sample showed removal and the blue preview at both sizes. Switching to beech and clicking two clear positions produced P2W0002 and P2W0003. A third spot by R1-74 was refused with `PlantTooCloseToAdult`. The Stand Map's pending list contained exactly the two beech orders, matching IDs, species, area and coordinates within 0.000001 m.
- `freeH-free-{trunk,objectives,info,back,whole,picked,set,zoom}`. With P still equipped, click R1-74. The ground-aim reminder replaced any trunk action and no request was sent. O had no checklist to toggle in free play. E opened the tablet on R1-74. Esc lowered it and preserved planting. Tab opened the whole rack. The two dashed sprout symbols stayed in position relative to the crowns after three wheel steps, from 1.120 to 2.188 at 720p and 1.121 to 2.189 at 1080p.
- `freeH-free-{pin,minimal,hidden,restored,turn,stowed,stowedturn,cleared,north,pause}`. Pin R1-74 at 2 m and use R to cycle the display. The physical ring and trunk diamond vanished only in Hidden, then returned. The compass retained the pin and turned while planting and after Esc stowed the tool. Delete cleared the pin and left the live bearings. A further Esc paused. The reading occupied the footer. The confirmation appeared above its left edge, clear of the compass. The guided checklist and planting tool are mutually exclusive in actual walks.
- `yearH-{compared,unmark,aim,click,closed,reopened,treeinfo,lowered,marked}`. On the Year 4 replica, use Crop Lens, compare R1-57, clear it and click R1-62. Both sizes opened the correct card with Esc Close and no unrelated comparison. Esc closed it. On reopening, E raised Tree Info. After lowering, H and a click marked R1-62. The returned Stand Map listed R1-62 under Habitat and no longer listed R1-57 under Crop.
- `firstH-{noplant,starter,eclose,closed,rival,habitat,mistake,collapsed,expanded}`. Return starts the lesson. P leaves the tutorial intact. Click R1-99, press E to inspect, then E to close. The key on the card changed from Esc to E on the same trunk. Mark R1-99 with C and R1-93 with X. An intentional incorrect Fell mark on R1-122 showed correction feedback with the checklist open and closed.
- `tallH-{expanded,collapsed,restored}`. With R1-99 and R1-122 marked Crop and R1-93 marked Fell, the alternate habitat example was R1-36. At both sizes the tall card and four checklist rows cleared the compass and footer. O collapsed and restored the list.
- `referenceH-{opening,sky}` and `combinedH-{opening,sky}` show the timing poses.
- `bothH-both-{sapling,whole,zoom,extra,beforeundo,afterundo,mapundo,card,marked}`. Start with the same thinned seed, one executed oak PJ0001 and one draft oak P2W0002. Tab shows the full rack. Four wheel steps separate the sapling, plan and player at zoom 2.735 at 720p and 2.737 at 1080p. Add P2W0003 with P and a click. Check the tablet, lower it, undo with U and reopen at the same zoom. Only the extra dashed sprout disappears. Stow the tool with Esc, click R1-74, then use H and a click. The returned Stand Map data contained the original planted oak, exactly one draft oak P2W0002 at (9.7, 21) and R1-74 as Habitat in the same visit.

I inspected the captured frames using the grouped contact sheets, selected originals and enlarged details under `proof/{card,compass,map,notice,orders,pin}H.png`. Run `python3 evidence.py` in S to repeat the checks against the saved inputs, states, proposals, returned data and frame samples. See `logs/receipts.txt`.

## Limits and cleanup

- Twelve combined walks and two reference walks returned normally with exit code zero. An earlier 1080p Year 4 driving shell terminated with status 143 before the first click. The cause is unknown. Its evidence is in `interrupted/year1080/`. A repeat with the same player completed. All 15 Player.log files contained zero exceptions.
- A planting beside the player can be obscured by the player arrow at whole-rack scale. Zooming in separated the symbols at both sizes. No displacement of map positions was introduced.
- Stand Map verification covered the returned server data. The separate 2D browser rendering, a full tutorial completion, save and reload, other hardware, other sizes and other platforms were outside these player checks.
- The player, test hosts and private displays were stopped. The shared lock was free and about 29.6 GB decimal remained, above the 18 GB floor. The build, screenshots and logs remain local under S.

## Review repair B1

Independent review `8835883e13b790417ec0b5e980145d41644639cf` found that three intentional breaks passed the original suites. The repair at `811ac2006326298b39620020a500fe666071565e` adds tests only. Notes N1 to N5 remain open. The same Unity version, Vulkan setup, shared lock and saved `CCF.RackWalk.AutoCompetitors=0` preference were used.

- In `Editor/RackFirstWalkTests.cs`, `InspectionOffersEscWhileAimingAtAnotherTrunk` opens the starter card, checks E, supplies a different raycast result with the original card still open, then reads Esc from the rendered button. It verifies that E would inspect the other tree.
- In `Tests/PlayMode/RackWalkPlayTests.cs`, `OpenTabletDrawsThePlannedSproutAndErasesItOnUndo` holds the rack, aim and tablet fixed. It changes only the plan list, counts the marks layer's actual paint callbacks and reads a 24×24 pixel sample from the tablet texture at the centre of an empty rack. It requires the green sprout to be absent, present, then absent again. This test needs graphics. The existing quick Undo case separately exercises server reply handling.

Each isolated break failed its focused test. The original source was restored byte for byte between runs. Patches and result XML are under S in `logs/b1-{aim,key,loop}.patch` and `logs/b1-red-{aim,key,loop}/`.

| Temporary break | Failing test | Failure from XML |
| --- | --- | --- |
| Drop the aimed-trunk condition in RackStand | InspectionOffersEscWhileAimingAtAnotherTrunk | E would inspect the other trunk. Expected Esc, got E. |
| Omit the planting lists from the RackTablet redraw key | OpenTabletDrawsThePlannedSproutAndErasesItOnUndo | Adding a plan must repaint the open map. Expected greater than 2, got 2. |
| Remove only the planned-point drawing loop | OpenTabletDrawsThePlannedSproutAndErasesItOnUndo | The planned sprout must be drawn at the order position. Expected true, got false. |

The separate C# compile returned zero errors and the same 272 normalized warning lines as the player commit. Compare `logs/b1-final.norm` with `logs/qualified.norm`. The two sets are byte-identical.

The full runs passed 1,141/1,141 EditMode and 15/15 PlayMode, with zero skipped or failed. The XML under `logs/b1-final/{editmode,playmode}-*/results.xml` retained every full test name from the original combined suites and both input branches. Each suite gained one test. See `logs/b1-superset.txt` and `logs/b1-final-names.txt`. Recheck from S with `python3 b1-names.py` and `python3 compare-tests.py b1-final`. The transient stump material diff matched the prior EditMode run exactly and was restored.

The diff from the player commit confirms the scope. Run this from the repository root.

```sh
git diff --name-status 946d444c5ca8c1a31137fb9c4fb22e98ae18961a 811ac2006326298b39620020a500fe666071565e
```

```text
M  Assets/ForestPrototype/Editor/RackFirstWalkTests.cs
M  Assets/ForestPrototype/Tests/PlayMode/RackWalkPlayTests.cs
A  Docs/Handoffs/Track2-3D-Marking-Tutorial-20261230/combined-planting-compass/BUILD-HANDOFF.md
```

No runtime file or test hook changed. The original Linux player still applies. Its executable and whole-folder checksums were recomputed and matched the values above (`logs/b1-player.digest`). No rebuild or repeat player walk was needed.

## Review repair B2

Re-review `9177df63a1e3101b081eb5adbeedcba321ecf42f` confirmed B1 and found missing checks for planted sprouts and position. At `2a25033e310d8d63680644d49ab013ef05edef92` the same test cases now cover B2, N6 and N7. N1–N5 remain as recorded. N8 still applies. The inspection fixture supplies the sighted trunk by reflection because its free cursor skips the raycast.

### Reading the tablet

`RackWalkPlayTests.OpenTabletDrawsThePlannedSproutAndErasesItOnUndo` reads the real Vulkan tablet texture. For a 20 × 40 m rack it samples planted (6, 13) and planned (13, 30) before and after a 1.25× zoom. It also checks a second point of each kind, each main point's east–west and north–south reflections, an out-of-rack point and the edge of the zoomed viewport. The expected positions use the current scale and independent north-up coordinates. The test holds the map steady for each order change and counts repaints on the marks layer. Undo must leave the planted point alone.

The sample is now 72 × 72 pixels to cover the ring at the highest tablet density. Colour ranges identify green leaves and stem over a dark disc. Occupied angular sectors distinguish separate gold arcs from a solid ring. The test does not require an exact colour, dash count or antialiasing pattern.

### Coverage of the runtime diff

`git diff -U0 59975152c488e2636be5f72673e72e0f80f2be6b 946d444c5ca8c1a31137fb9c4fb22e98ae18961a -- Assets/ForestPrototype/Bridge` gives 43 added lines, including replacement lines, braces, comments and spacing. Below, **Map** is the PlayMode case above. **Aim** is `RackFirstWalkTests.InspectionOffersEscWhileAimingAtAnotherTrunk`. **Keys** is `RackFirstWalkTests.InspectionButtonNamesTheKeyThatClosesTheCard`. **Snapshot** is `RackStandTests.TabletReceivesPlantedAndPlannedPositionsWithoutAddingTrunkTargets`. The table identifies the observable change each test checks. The independent mutations actually run in this round are listed separately below.

| Bridge file and added lines | Change a test would detect |
| --- | --- |
| RackHudState.cs 295, 343, 348 | Keys and Aim detect a discarded or inverted close flag. `FreeWalkOffersPlantingAlongsideTheCompass` checks the existing tool arguments. |
| RackHudState.cs 297, 344, 346–347 | Snapshot checks both inputs independently. Map starts with null inputs, so a missing empty-list fallback would throw during drawing. |
| RackPlanting.cs 3, 29, 32–33 | Removing LINQ, the property or method breaks compilation. Snapshot checks order coordinates with unequal X and Z. `QuickUndoReplacesTheAddedNoticeOnTheNextHudFrame` checks the replacement list. |
| RackPlanting.cs 200, 235 | Snapshot catches a missed initial refresh. `QuickUndoReplacesTheAddedNoticeOnTheNextHudFrame` checks confirmation and removal. |
| RackStand.cs 78, 185, 1416 | Snapshot detects lost or swapped coordinates, missing lists and a changed selectable crown count. |
| RackStand.cs 1135, 1140 | `ClickThenInspectCountsOnlyTheFirstEAndKeepsTheRecordOpen` checks the required inspection, toggling and a different tree. |
| RackStand.cs 1413 | The new comma continues the argument list. `FreeWalkOffersPlantingAlongsideTheCompass` now equips the tool and checks its reading reaches the HUD. Aim checks the sighted and inspected IDs. |
| RackStand.cs 1414–1415 | The Keys test covers the lesson wait, ground aim and Year 4. Aim covers the same trunk after inspection and a different trunk before the card follows. |
| RackTablet.cs 336–337 | The comma extends the redraw key. Map changes each list alone and checks the paint count, including Undo. |
| RackTablet.cs 737–739, 745 | The helper and braces are needed to compile. Map checks the projected position and its two reflections at both scales. |
| RackTablet.cs 740 | Map checks exclusion outside the rack and outside the zoomed viewport. |
| RackTablet.cs 741–743 | Map checks the dark disc, both leaves and stem separately from the ring. |
| RackTablet.cs 744 | Map requires several gold arcs for a plan and none for a planted tree. |
| RackTablet.cs 746–747 | Map checks multiple planted and planned points together, their positions and which symbol survives Undo. |
| RackWalkHud.cs 48, 402–403 | The Keys test catches a stale Esc label when E becomes available. Aim catches a stale E label when aiming moves to a rival. |
| RackWalkHud.cs 598 | Keys and Aim read the button. Aim also invokes its callback. `TheKeybarNamesTheLensAndTheInspectorHasACloseButton` checks the Close caption. |
| RackPlanting.cs 30–31, RackStand.cs 1134, 1136, RackTablet.cs 736 | Comments or blank lines only. No behavioural test applies. |

### Isolated breaks

Each row names the patch under `logs/b2-<name>.patch` and the focused run under `logs/b2-red-<name>/`. Each run changed one thing. The harness compared the restored file with its saved bytes and checked the Bridge diff before continuing. Use `python3 b2-results.py` in S for the raw messages. Grouped changes share a failure message, with one XML per change.

| Patch and change | First failing assertion and observation |
| --- | --- |
| `own` drop the same-trunk alternative | Aim — E closes the inspected trunk after the first inspection. Expected E, received Esc. |
| `planted-key` omit planted list | Adding a planted sapling must repaint the open map. Paints stayed at 2. |
| `planned-key` omit orders | Adding a plan must repaint the open map. Paints stayed at 3. |
| `planted`, `planted-ns`, `planted-ew` remove loop or mirror one axis | Planted green sprout. Expected true, received false. |
| `planned`, `planned-ns`, `planned-ew` remove loop or mirror one axis | Planned green sprout. Expected true, received false. |
| `no-gold`, `solid` remove ring or make it continuous | Planned needs a dashed gold ring. Expected at least 3 separate arcs, detected 0. |
| `extra-gold` ring every sprout | Planted must have no gold ring. Expected false, received true. |
| `backing` remove disc | Planted needs a dark backing. Expected true, received false. |
| `leaves`, `stem` omit one green stroke | Planted needs both leaves and a stem. Expected true, received false. |
| `rack` skip rack containment | Outside the visible rack green sprout. Expected false, received true. |
| `clip` skip viewport containment | Beyond the zoomed map must have no gold ring. Expected false, received true. |
| `command` send CycleLens instead of CloseInspect | Clicking Close must dismiss the record. Inspecting stayed true. |
| `chip` omit the reading | The HUD must receive the tool reading. Received null. |

The two extra checks exercise existing arguments on lines carried forward by the repair. The button callback is invoked directly in the panel-free EditMode fixture. The tool is equipped with a zero-length aim to get a real reading without creating a preview. Both tests retain their earlier assertions.

Only the representative changes above were injected in this round. The table also identifies compile-time dependencies, assertions on existing behaviours and the prior rounds' checks. The tests do not count redundant cache recomputations or distinguish equivalent null guards. Exact shades, individual antialiased pixels and performance of the draw call are outside the assertions. The test samples a held tablet in a synthetic single rack on Linux with Vulkan. Full-screen and neighbouring rack behaviour remain covered by earlier player inspection only for these symbols.

### Final gates

Unity 6000.6.0f1 ran on Linux with Vulkan under the shared lock. The existing `CCF.RackWalk.AutoCompetitors=0` setting was preserved. Three independent focused PlayMode launches passed the map case at the test commit. It also passed in the full suite. The 19 failure messages are indexed in `logs/b2-proof.tsv`, with the repeated green XML under `logs/b2-stable-{1,2,3}/`.

The unfiltered result XML under `logs/b2-final/{editmode,playmode}-*/results.xml` records 1,141/1,141 EditMode and 15/15 PlayMode passed, zero failed or skipped. The full test names with multiplicities match B1 exactly and include the union of both input branches. Run `python3 b2-names.py` and `python3 compare-tests.py b2-final` from S to repeat the checks. The usual EditMode stump material diff matched the prior one and was restored. Compilation had zero errors and the same 272 warnings. `logs/b2-final.norm` and `logs/qualified.norm` match byte for byte.

Run `git diff --name-status 946d444c5ca8c1a31137fb9c4fb22e98ae18961a 2a25033e310d8d63680644d49ab013ef05edef92` from the repository root. The full output is below.

```text
M  Assets/ForestPrototype/Editor/RackFirstWalkTests.cs
M  Assets/ForestPrototype/Editor/RackStandTests.cs
M  Assets/ForestPrototype/Tests/PlayMode/RackWalkPlayTests.cs
A  Docs/Handoffs/Track2-3D-Marking-Tutorial-20261230/combined-planting-compass/BUILD-HANDOFF.md
```

All runtime files remain identical to the player commit. The executable and folder hashes in `logs/b2-player.digest` match the original build. B2 required no new build or player run.
