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
