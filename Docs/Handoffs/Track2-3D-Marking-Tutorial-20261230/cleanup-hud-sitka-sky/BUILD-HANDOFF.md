# Scenario 1 walk cleanup

Local feature based on `0be6c583ca373561117a63ebd1c3cd86e9c97108`. Linux x64 and both final test records use `3f13421e7ec17d81a4cfc66d350cd6acbed09afb`. The handoff is a separate documentation commit. Independent review, publication and integration are outside this builder’s role.

## Comparison sources

- Reference source `2aebe7a085e80e7a7886cb313a3a17cec7c9df15`. The existing player at `e0ea9711550f91b902a619e9d327d594996676a9` supplied the reference images for trees and sky. The art, form picker, importer, branch generator, daylight and overcast shader are identical at those two revisions. The intervening RackStand edits concern comparison rings and tutorial state. That player already has the newer HUD, so the guide reference is the source at 2aebe7a0.
- Before player `3d7074e60ac351faa3b6f3da79cce665a3cf5c71`. The only change through BASE is a handoff document.
- Scratch evidence lives at `~/ccf-scratch/cleanup-hud-sitka-sky-20261230/`. The player is `build/CCF-Linux-x64/CCF.x86_64`. Keep the whole directory together.

## Tutorial and objectives

Restored the reference right-hand card, diagram, key prompts, explanation and feathered checklist with ticks and strike-throughs. Removed the full-width top band, its horizontal progress labels and the wide detail window. A small rack and draft readout remains at the left. The centre is clear for the waypoint. The quick E portrait, isolated Crop Lens comparison, Tab → waypoint → F route and current-coverage completion test remain. Revisit text comes from the existing RackFieldVisit copy, including Year 4 crowns, post-thinning, Stage 3 ground checks and the closing walk.

The reference only supplied checks during the second half and swapped the card for a short list. To show both pieces together, the list sits directly below the same tutorial card. O toggles that separate list and retains the choice when a tick advances the lesson. The longer second-half explanations remain in the card when the compact list is closed. The opening lesson uses existing words and RackFirstReport values for a Crop Tree, one rival, a Habitat Tree and two further Crop Trees. No new tutorial prose or illustrations. A visit with no checks keeps its card and omits the O hint.

## Sitka models and dead branches

- Reversed the model changes in 571a48b32. The extra ID roll substituted three silhouettes and the update also replaced meshes behind unchanged resource paths. Restored the original CropInterior, CropInteriorB, Forked and CoarseWolf FBX bytes. Class A interior B again uses the clear interior trunk. Wolf from the walk still gets CoarseWolf. Existing metadata and GUIDs are unchanged.
- The mature bark material files themselves had no diff. The ordinary trunk uses SitkaB11Bark, the coarse trunk uses SitkaDefectBark and the distant row shader copies the original woodland Bark texture and colour. These are distinct reference materials. The coarse prefab’s changed slot from 44090a99a was foliage. Restoring the prefab also restores SitkaDefectFoliage. The visible comparison tests the combined mesh, form and needle reversal. It does not isolate a single UV or lighting cause for the original tonal difference.
- Removed the alternate ID selection, special moss positions, swept-limb bending and unused coarse-needle lookup. Left the GentleSweep, HeavySide and HighFork FBXs, their Sitka-prefixed prefabs and the SitkaCoarseFoliage material on disk. They can still be packaged as resources. The walk no longer selects them. No assets deleted or new art added.
- The surround already used the original SitkaEdge, SitkaOpen and SitkaInterior far meshes, in three display-only rows. Kept their layout, the muted YoungSitkaFoliage tint, the deadwood importer, geometry, pruning and Vulkan twig filtering. The isolated tree views use the same disposable heavy thinning on all three players via ordinary plan approval and execution. This gives a sightline to low limbs. It is not a thinning recommendation.

Lowest bark exits in metres, measured from the uncut stand. The BASE column comes from the same survey fixture in the previous player qualification.

| Group | Trees | BASE mean | Restored minimum | Mean | Maximum |
|---|---:|---:|---:|---:|---:|
| Ordinary | 219 | 2.4808 | 2.4271 | 2.4818 | 2.5338 |
| CoarseWolf | 8 | 2.4699 | 2.4341 | 2.4699 | 2.4925 |
| Forked | 3 | 2.4024 | 2.3978 | 2.4024 | 2.4098 |
| ForkedB | 3 | 2.3979 | 2.3952 | 2.3979 | 2.4006 |
| Pole | 13 | 2.4695 | 2.4288 | 2.4695 | 2.5012 |
| All | 246 | 2.4779 | 2.3952 | 2.4788 | 2.5338 |

All 5,927 live limbs entered and emerged from the bark. Including the additional fits, 6,708 collars measured 5.313–18.902 mm at the root and 5.056–17.770 mm where they emerged. Tree 124 starts at 2.4611 m.

The survey checks every collar centre inside the fitted trunk triangles, follows the rings until they emerge and measures diameter at the intersection. Height is the lowest such exit per tree above its pivot. The optional snapshot was checked against both fresh rack responses, including form, quality, height, diameter and crown radius. The additional 24 synthetic fits exercise two sizes per model or former variant selection. No live-tree fit adjustment was needed.

## Sky and floor

The bright shader used a cloud range of 0.42–1.34 and BASE used 0.235–0.405. A 42% linear blend gives 0.3127–0.7977. The corresponding tint and horizon haze use the same fraction. The screen response after colour processing is nonlinear. No exposure, ambient, sun, haze density, floor mapping, engine grid, camera or antialiasing change.

| Pixels | Player | Mean | P95 | P99 | Near clip | Lift |
|---|---|---:|---:|---:|---:|---:|
| 1280×720 | Reference | 201.42 | 215 | 218 | 0% | |
| 1280×720 | BASE | 152.33 | 158 | 160 | 0% | |
| 1280×720 | Restored | 179.12 | 190 | 193 | 0% | 54.56% |
| 1920×1080 | Reference | 201.82 | 215 | 218 | 0% | |
| 1920×1080 | BASE | 152.39 | 158 | 160 | 0% | |
| 1920×1080 | Restored | 179.28 | 190 | 193 | 0% | 54.40% |

The midpoint targets were 176.88 and 177.11. Keeping only pixels identified as sky in all three images gives lifts of 53.91% and 53.92% over 20,255 and 45,643 common pixels.

Screen luminance here means 8-bit Rec. 709 weighted RGB. The previous pass’s sky mask uses values ≥140 in (200, 0)–(1120, 285) at 720p, scaled by 1.5 at 1080p. Near clipping means ≥245. The masks approximate visible sky through differing crowns. The opening is at (10, 20) facing 45.67° and looking down 9.08°. The sky is from the same point facing north and looking up 58°. Timing uses the median of logged frame intervals in settled eight-second holds.

| View | Bright | Shade | Ratio | Opening ms | Looking up ms |
|---|---:|---:|---:|---:|---:|
| 720p BASE | 104.023 | 32.415 | 3.209 | 76.94 | 73.04 |
| 720p restored | 104.162 | 32.488 | 3.206 | 79.75 | 78.99 |
| 1080p BASE | 103.746 | 32.275 | 3.214 | 108.37 | 112.34 |
| 1080p restored | 103.996 | 32.355 | 3.214 | 111.13 | 122.39 |

Maximum absolute floor change 0.246% and ratio change 0.089% or less. Increases in median frame time were 3.64% and 8.15% at 720p, 2.54% and 8.95% at 1080p, using 58–102 frames per hold.

Bright and shaded samples are the east and downward views, rectangles (525, 361)–(565, 373) and (838, 260)–(914, 328) at 720p, scaled at 1080p. The corresponding light values near (18.75, 21.25) and (11.25, 21.25) are 0.44587022 and 0.00160468. Grid values are separate from screen brightness.

| Pixels | BASE RMS | Restored RMS | BASE jumps | Restored jumps |
|---|---:|---:|---:|---:|
| 1280×720 | 3.660 | 1.754 | 0.527% | 0.102% |
| 1920×1080 | 3.723 | 1.840 | 0.545% | 0.102% |

Restoring tree 124 from HeavySide to CropInterior also changes the position of upper twigs inside that box. The decrease cannot be attributed to filtering alone. A supplementary check on the lower shared branch in (670, 272)–(780, 334) with `python3 lower.py before after` measured 0.636 → 0.693 RMS at 720p and 0.903 → 1.008 at 1080p. Jumps rose from 0.001% to 0.002% and 0.004% to 0.012%, respectively. I saw continuous fine limbs in the native crops.

The 13-frame tilt follows tree 124 from 39.96° to 45.72° above level, with 0.48° per input. The previous pass’s flicker script follows projected rays through the 75° vertical field of view, sampling luminance bilinearly in (670, 185)–(781, 303) at 720p and scaling the box at 1080p. The numbers are root mean square frame differences after motion correction and the percentage exceeding 25 levels. This is a local contrast-sensitive measure, with variable capture intervals.

## Checks and reproducing the evidence

Unity 6000.6.0f1 on Linux and Vulkan. BASE passed 1,060 of 1,060 EditMode and 8 of 8 PlayMode tests. The built commit passed 1,063 of 1,063 and 8 of 8. No skips. Three compiler responses returned zero errors and an identical set of 272 normalized warnings. The final player passed the Linux build and privacy checks. As on BASE, the wider art-pack checksum differed but all required files matched.

- On the unchanged implementation, the replacement tests failed for R1-99 selecting HeavySide, both HUD scales having a full-width band and the old sky range. See `logs/red.xml`. The first diagnostic survey still attempted to attach wood to six synthetic instances of the retired models. Those cases now reject the old names and fit the same previously affected IDs at both sizes.
- An earlier full run exposed seven hand and tablet failures after the new revisit test left a 3D tablet on the shared Editor camera. It now renders on foot and checks raised wording directly. The resulting 109-case isolation run passed, including hand, guide, tablet and deadwood fixtures.

### What each test change protects

| Fixture | Changes and reason |
|---|---|
| RackGuidePanelTests | The card always holds the current action. Check the same ticks with the list shown and hidden, retain O across steps and tablet changes, fold only the explanation, and suppress O on visits without checks. Verify the revisit sentence, exit, inspection feedback, expanded inspection and unguided walk in the new arrangement. |
| RackTabletFitTests | Add independent bounds for the guide, checklist and compass at both scales. Replace the band and detail pointer targets with the visible card. Keep warning text out of the checklist bounds. |
| RackWalkPlayTests | Check the inspector, card and tools together in the player layout where the full-width band used to be. |
| RackFirstWalkTests | Look for the guide on the rack boundary and Year 4 visits, including the missing-objective fallback. Keep the remaining suggestions and undo test under its checklist name. |
| RackCompetitorTests | Check the visible guide alongside a selected group while keeping the exclusion of extra panels and ranks. |
| RackUndergrowthTests | R1-99 should use CropInterior again. Check leaf settings against the restored foliage slots. |
| RackModelTests | Check the actual Class A lower bole using all trunk points and retain Class B model identity. |
| RackDeadBranchesTests | For 74, 4, 112, 104 and 75 use the original quality-based silhouettes across marks. Check all mature trunk materials. Reject the three retired names, fit the formerly affected IDs twice and check all 246 live forms. Tighten the lowest allowed exit from 2.2 to 2.39 m and both minimum diameters from 4 to 5 mm. Keep the pine fingerprint. |
| RackStandTests | Require original far meshes and the original source bark texture and colour on the existing three-row surround. |
| RackDaylightTests | Replace the dark ceiling with a bounded blend and retain the borrowed panorama, haze, floor, antialiasing and restoration checks. |

The initial test edit also changed an unrelated minimum of five distinct meshes to four. The final diff review caught this. The five-mesh assertion is restored verbatim. I repeated both suites, the compiler comparison, build, and all new-player walks for the corrected commit.

### Repeating the checks

- To repeat from a clean warm project at the built commit, use the scratch directory’s `bash verify repeat` after provisioning a local Unity licence in the isolated configuration. The script runs EditMode `^Rack.*Tests\.` and PlayMode `^Rack(Walk|Branches)PlayTests\.` with Vulkan, Linux Standalone, the prior qualification profile (AutoCompetitors off) and `CCF_SITKA_SURVEY` pointing to `forms.json`. It restores the incidental OakBarkMossy rewrite. The initial BASE suites used the same filters and profile without the optional survey.
- For a live check, open the first walk, press Enter, toggle O twice and inspect tree 99 with E. Mark it with C and left-click. Check the first tick and rival rings. In the second half press Tab, choose tree 50 in the dashed half, lower the tablet, follow the compass, then press F. Mark tree 53 with H and left-click. Habitat should tick with remaining work still shown. The separate mark checks use H, left-click and right-click on ordinary 74 and coarse 75, then open the tablet. Post-thinning uses the executed plan with 99 retained and 93 removed.
- Recheck stored evidence from scratch with `python3 metrics.py built-edit`, `python3 common.py`, `python3 flicker.py before after` and `python3 audit.py`. The sheet pairs in `proof/` use suffixes `-720p.png` and `-1080p.png`. Read BASE on the left and the new build on the right, with an additional reference column for Sitka. `raw/` holds native captures and `extra/` holds pans, mixed woodland, marks, tablet, post-thinning and floor evidence. `poses.json` indexes native frames and hashes. No camera or lighting overrides.

### Proof index and limits

| Subject | 1920×1080 | 1280×720 |
|---|---|---|
| Guide and checklist | `01-hud-tutorial-and-objectives-before-vs-after-1080p.png` | `01-hud-tutorial-and-objectives-before-vs-after-720p.png` |
| Sitka and deadwood | `02-sitka-crowns-bark-deadbranches-before-vs-after-1080p.png` | `02-sitka-crowns-bark-deadbranches-before-vs-after-720p.png` |
| Sky, twigs and ground | `03-sky-halfway-and-twigs-before-vs-after-1080p.png` | `03-sky-halfway-and-twigs-before-vs-after-720p.png` |

- I inspected all six sheets, the supporting views and the pan frames. The 224 indexed captures passed resolution, PNG and hash checks. The main sheets have identical yaw and pitch across players, with at most 0.1 mm position drift. Walking to trees by input produces small variations in the extra evidence, up to 0.513 m and 7.44° for the tree 99 inspection. The pan index uses the input increments from the logged anchor.
- The last two rows of sheet 01 use the fixed opening position. Press Enter, choose H while facing 68, then left-click. The Habitat Tree line ticks and strikes through without losing the current tutorial. The server recorded the marks and removals on 74 and 75 at each resolution. The Stand Map, waypoint to 50, F and subsequent mark on 53 are in the tablet and half-walk evidence.
- All 44 completed runs returned control to the private host and exited cleanly, with zero Player.log exceptions across 16 BASE, four reference and 24 new runs. Two earlier interrupted player launches also logged zero exceptions. Their records in `logs/interrupted` are excluded from the comparison. The repeated runs completed. Parsed regeneration cells matched BASE exactly in all eight paired walk types at both sizes.
- Walks use disposable Scenario 1 replica stands with registered objectives. The mixed woodland control uses a separate demo stand. The year-zero post-thinning view is free observation. The `extra/year4` sheets show the guided post-thinning visit. The `after-follow`, `after-gap` and `after-closing` frames in `proof/extra/` show the Year 4 follow-up and Year 8 ground check and closing visits. These are individually prepared visits. Full campaign progression, save and reload, other machines and other resolutions were outside these checks. Timing samples describe one Linux system during short holds. Independent visual sign-off remains pending.

## Player digests

- Executable SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`
- Sorted recursive checksum digest `654dbbe60a902b081d155b2375cc8a0e3c876b39bcbe1b5b86045d827b458e8a`, from `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum` inside the player directory.

## Repair 1

This section supersedes the original two-material decision and the original build and proof records above. Repair starts at `052b07cc6395d27eefd081fd47499e8f3cff1b52`. Its player was built at `3f13421e7ec17d81a4cfc66d350cd6acbed09afb` and is preserved under `build-r0/CCF-Linux-x64`. The repaired Linux x64 build uses `cd89615757728fc0e9b00b50db69bb08f61f4be4`. The subsequent handoff change is documentation only.

### Why the reference alone failed B1

The original reference itself pairs dark, plated bark with lighter, lichen-flecked neighbours. The first review correctly identified a packet failure. The coordinator prioritised the explicit bark consistency requirement and kept the existing wolf silhouette as a lesson cue.

- `RackStand` sends living mature Sitkas to `RackSitkaForms`. The engine’s Wolf selects `SitkaCoarseWolf.prefab`. Its trunk and the separate `SitkaLowFork.prefab` trunk were the only two prefab references to SitkaDefectBark. Both now reference SitkaB11Bark in slot zero. Each prefab diff is one material reference. No mesh, crown, foliage, material file, GUID definition or texture changed. SitkaDefectBark remains on disk.
- CropInterior, CropInteriorB, CropReleased, Forked, ForkedB, BrokenTop, Habitat and the legacy Wolf already use B11. Class A interior B resolves to CropInterior. Neither LowFork nor the three retired variants is selected by the current walk. The stand has no alternate trunk LOD that can restore the old bark. Young trees use `RackYoungForms`, snags use separate dead models and the old woodland fallback is for other species. `SitkaFoliage` does not replace B11. The inspection card and Tree Info load static textures through `RackNotebook.PortraitFor`. The Stand Map draws symbols.
- `RackSurround.cs` previously copied Woodland Bark into a scenery shader for the far meshes of SitkaEdge, SitkaInterior and SitkaOpen. Each of the three rows now assigns the actual CropInterior B11 trunk material to each copied Trunk. The two instanced crown surfaces still use the single-pass scenery shader. This keeps the original meshes and placement, at the cost of using the stand shader on distant trunks. Other uses of those woodland prefabs remain untouched.
- `RackPaintMarks.cs` formerly selected the geometry filter by the old material name. CoarseWolf and LowFork carry loose pieces in a single trunk submesh. The filter now recognises this layout under B11, excluding stubs or placing paint below the fork. Ordinary B11 trunks keep separate wood slots. Paint lift, shape, colour and input are unchanged.
- `WalkOverlays.uss` changes the compact O hint from 18 to 16 px. No text changes.

### Regression checks

The test-only runs on 052b07cc6 failed on LowFork and Edge Trunk (`logs/repair-red.xml`) and, with the stand loop first, CoarseWolf (`logs/repair-red-wolf.xml`). `RackDeadBranchesTests.AllMatureStandSitkasShareB11Bark` replaces the two-material expectation with asset identity across forms, qualities and inactive trunk children. `RackStandTests.SurroundStaysBeyondTheBankAndOutOfTheStand` checks the same material on every perimeter trunk, retaining the crown shader, placement, mesh, collider and shadow checks. `RackUndergrowthTests` now uses the real paint selection rule in its low-fork and wolf geometry tests instead of forcing the branch that strips loose pieces.

Unity 6000.6.0f1 on Linux and Vulkan passed 1,063/1,063 EditMode and 8/8 PlayMode tests with the original filters and settings above, no skips. All three compiler responses exited zero with the same 272 normalised warnings as BASE. The incidental OakBarkMossy rewrite was restored. The Linux build passed, with the same wider pack checksum note as before. See `logs/repair-edit.xml`, `logs/repair-play.xml`, their adjacent commit files and `logs/build3.out`.

Every one of the 246 live survey records matched the first build, including form and lowest exit. Across 5,927 live limbs plus the additional cases, 6,708/6,708 collars were inside the bark and emerged. Lowest per tree ranged from 2.3952 to 2.5338 m, mean 2.4788 m. The eight wolves averaged 2.4699 m. Diameters were 5.313–18.902 mm at the collar and 5.056–17.770 mm at emergence. The earlier group table still applies.

### Measured bark

The left side of sheet 04 is the initial build, labelled r0 in the files. Sheet 02 keeps the BASE player and earlier reference for context. Walk input alone placed the camera at the review angle of −45.05° with pitch −0.04°, within 1.4 cm at 720p and 1.6 cm at 1080p of the reviewer’s position. The before frames for that angle come directly from the reviewer’s r0 captures. The 74/75 comparison uses the exact same position and angles from sheet 02 on both builds. The paint comparison has ≤5.1 cm and 0.36° of walking variation.

| Resolution | Tree 93 before → after | Neighbours before → after | Tree 75 before → after | Tree 74 before → after |
|---|---:|---|---:|---:|
| 720p | 63.54 → 73.08 | 95 at 81.43 → 81.17 and 99 at 80.14 → 80.07 | 62.53 → 83.06 | 81.84 → 81.88 |
| 1080p | 62.94 → 68.35 | 103 at 87.13 → 86.90 and 99 at 77.60 → 77.49 | 62.42 → 82.63 | 81.16 → 81.18 |

Rec. 709 pixel means, 0–255. For 93 and its neighbours the shared native rectangles (left, top, right, bottom) were (388,60,505,610), (270,60,306,410), (846,60,892,410) at 720p and (355,90,625,915), (817,135,843,615), (1276,90,1355,615) at 1080p. Tree 95 is hidden at 1080p. For 75 and 74 the strip follows the projected trunk axis over rows 465–634 at 720p, scaled ×1.5 at 1080p, using the middle half of the projected diameter. The uncut stand view at 34.03° has 68 obscuring most of 75, so the unobstructed pair is measured in the thinned view at 34°. Scripts are `repair1/whole.py` and `repair1/measure.py` under scratch.

The plated texture is gone. Tree 75 is now within 1.5% and 1.8% of 74. Tree 93 in the reviewer’s close-up still reads 9.4% and 16.8% below the mean of the two comparison stems. This misses the approximate 5% target in that pose. The material identity check alone cannot establish equal screen brightness. I retained the existing per-tree variation, shadows, fog and texture filtering. There is no tree-specific brightness override.

Sheet 04 adds two matched-distance checks so the nearest tree is not compared only with distant ones. The middle half of each stem was projected as above. At about 3.5 m from both trunks, 93 and 95 went from 64.91 / 85.10 to 82.35 / 84.99 at 720p and from 64.76 / 83.57 to 81.46 / 83.57 at 1080p (rows 205–404 scaled from 720p). This puts 93 within 3.1% and 2.5% of 95. At about 1.4 m, 93 and 99 went from 57.38 / 72.03 to 64.88 / 71.99 and from 56.77 / 69.81 to 63.35 / 69.89 (rows 70–449 scaled from 720p). That is still 9.9% and 9.4% darker. These views cannot isolate the contribution of the different trunk shapes, UV layouts, surface orientations or crown shade.

LowFork is outside the live selector. The disposable Editor check `repair1/RepairPaintProof.cs` rendered LowFork and CoarseWolf separately with the walk paint template, in an isolated test setup. Both cases passed. I inspected the twelve settled views in `proof/extra/editor-*.png`. The white triangles, blue bands and orange slashes sit on the bole below the fork. Stubs naturally obscure portions of the paint. I saw no detached patches or visible depth conflict at the two angles. The very first Editor render showed a black LowFork Habitat mark. The other angle and the repeat after two warm-up renders showed white. The cause of the first frame was not established. These are diagnostic renders, separate from the live player evidence. Continuous motion on LowFork was not tested. The temporary script and metadata were removed.

### Performance and lighting

Eight-second settled holds on fresh BASE (`basebench-normal`) and repair (`after-normal`) runs in the same views, median milliseconds per frame.

| Resolution | Opening BASE → repair | Sky BASE → repair | Sky lift | Bright / shaded floor | Ratio |
|---|---:|---:|---:|---:|---:|
| 720p | 78.796 → 80.293 | 74.244 → 79.265 | 54.56% | 104.177 / 32.500 | 3.205 |
| 1080p | 109.650 → 109.957 | 112.879 → 121.467 | 54.41% | 103.959 / 32.356 | 3.213 |

The largest increase was 7.61% against the fresh BASE and 8.53% against the earlier BASE timings above. At both resolutions the sky measured P95 190 and P99 193, with no samples at or above 245. The new means were 179.12 and 179.29. The maximum absolute floor change was 0.26% and the maximum ratio change was 0.112%.

The 13-frame tilt measured RMS 1.776 and 1.827 at 720p and 1080p, with 0.106% and 0.102% above the jump threshold. The supplementary lower twig measured 0.698 and 1.013, with 0.002% and 0.012% above threshold. As before, the main crop includes changed geometry.

### Player evidence

- All 28 repaired-player walks at the two resolutions returned to the private host with zero Player.log exceptions and zero skipped-paint warnings. The server confirmed ordinary 74 and wolf 75 each gained and lost Habitat status without changing form. I checked the paint and cleared frames, the tablet, O off/on, the live checklist tick, inspection and Crop Tree mark on 99, the second-half waypoint on 50, F and the mark on 53. Post-thinning, mixed woodland and the separate guided visits also ran again. Parsed light cells matched BASE in all eight paired walk types at both sizes.
- I inspected all eight main sheets and the raw and supporting images, using contact sheets for the sets of individual frames. The original filenames 01–03 remain. Sheet 02 reads BASE, reference, repair. `04-repair1-coarse-bark-before-vs-after-720p.png` and `04-repair1-coarse-bark-before-vs-after-1080p.png` compare r0 to the repaired player. The 256 player image records in `proof/poses.json` include hashes and build identities. All AFTER records are from cd8961575. The approach to 93 on sheet 02 differs from BASE by at most 3.1 cm and from the reference by at most 10 cm with matching yaw and pitch. The other fixed poses match within 0.1 mm. Extra walking views vary with player input. Some reference approaches missed the position and one additional reference launch was interrupted. These were excluded. The retained reference runs finished normally.
- Recheck from scratch with `python3 auditrepair.py`, `python3 metrics.py repair-edit`, `python3 repair1/checktiming.py`, `python3 repair1/whole.py` and `python3 repair1/measure.py`. The two suite filters and manual walk steps above still apply. For the close-up, walk to 99 after Enter, face 45° west of north at eye level and compare 93 with the stems beyond. Compare also from (5.13, 26.65) facing north. The first shows the remaining brightness spread, the second shows the shared lichen pattern and similar tone. Independent sign-off is pending.

### Repaired player digests

- `CCF.x86_64` SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`.
- Sorted recursive checksum digest `3ca68c204dc91a89efb9606f458600390eda11122414df8afe2e99b19e1fe034` using the command in the original player section. The executable is the same Unity launcher. The folder digest covers the changed assets and assemblies.
