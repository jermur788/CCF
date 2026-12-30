# Sitka forms, lower branches and return visits

Local builder handoff for independent review. Base `c94eb540d79d2494064ea3b848d0504e5d81e7b1`. Player and final checks use `2dccd831f189b91ae10d8bb89aa5b7f0699801e7` on `feat/unity-3d-sitka-subtle-and-y4-strip-20261230`. The handoff commit changes documentation only. No push or merge.

## What to look for

* In a Scenario 1 rack walk, compare the bend in 74, the uneven side of 73 and the second top of 61. The coarse tree at 75 still has low, wide live limbs. Aim at a trunk, press H, click, then right-click. Only the paint and UI should change. Repeat with a mark left on the tree, leave via Esc and re-enter the same stand.
* Look up from below the canopy. The lower dead branches should taper, droop, enter the stem and stay above the paint. A short tree or low fork without enough clearance has no added whorls. After a pruning lift, whole limbs disappear at their collar, including their tips.
* Return after executing a cut and again in Year 4. With O closed, read the current request, walk to the stump and look up towards the retained Crop Tree. O opens the full explanation and controls. Tab raises the Field Tablet. Esc lowers it or opens the return menu.

## 1. Tree selection and assets

The existing bridge validates the supplied form and retains the old missing-field fallback. Only mature walk models get the extra display choice. The Stand Map asset table and tablet summaries still use the original form vocabulary. No change to assessments, marks, saves, growth, operations, stumps, logs, other species, the fallback interior, or the simulation. The learner-facing Tree Info still describes the record. A different assessment from the server after a cut can change the next walk.

The reference is the Stand Map branch's `geometry.js` functions `visualHash`, `sitkaFormVariation` and `pickSitkaForm`. With the tree ID plus `/subtle`, rolls 0–15 on either interior give HeavySide. Rolls 16–47 give HighFork on A and GentleSweep on B, except for a recorded Straight bole. Released trees get HeavySide on 0–49. Other engine forms pass through. The old ClassA B-to-A remap is gone because B no longer has chunky stubs. The choice reads neither paint nor selection nor lens. Unknown supplied names still fail validation.

The opening private Scenario 1 replica supplied 246 Sitkas. The C# roll matched the independent JavaScript hash for every ID. Thirty otherwise swept trees stay straight. Thirteen additional trees keep their existing pole-stage model. These sets do not overlap. The extra straight-bole rule therefore creates 30 differences from the Stand Map choice, separate from the existing age-stage treatment.

| Engine form | Count | Actual walk models |
|---|---:|---|
| CropInterior | 101 | 41 CropInterior, 16 HeavySide, 36 HighFork, 8 poles |
| CropInteriorB | 131 | 90 CropInteriorB, 8 GentleSweep, 28 HeavySide, 5 poles |
| Wolf | 8 | 8 CoarseWolf |
| Forked | 3 | 3 low forks |
| ForkedB | 3 | 3 ForkedB |

In total the walk has 8 GentleSweep, 44 HeavySide, 36 HighFork, 131 straight interiors, 8 coarse, 6 low forks and 13 poles. CropReleased, Habitat, BrokenTop and legacy Wolf were exercised separately. The stable selection tests also switch both designation flags. The swept tree has its own measured bark profile for deadwood and a fitted mesh collider for picking. The import put the horizontal axes opposite the workshop profile. Cross-sections and the in-bark test determined the corrected signs. The swept crown's off-axis extremity reached 1.297 times its ground ring with the workshop mean-width radius. Using 3.75 model metres brings that to 1.132 and keeps mean reach at 0.734. This slightly narrows A. Its crown geometry is unchanged. The three forms reuse the base models' root moss directions.

### Asset ledger

Read-only workshop `Sitka-Subtle-Variations-20261230`, report and approved renders 01–03 inspected before import. Project-authored FBXs, procedural foliage and coarse maps, and the project's colour-adjusted CC0 Poly Haven Pine Bark. All seven texture files matched the repository byte for byte. No extra textures, packages, LFS, source masters or new LOD tier. Net asset growth is 2,477,735 bytes. Existing paths below are relative to `Assets/ForestPrototype/Art/`.

| Replaced in place | Workshop export | Only serialized consumer |
|---|---|---|
| SitkaVariationsB11/Models/sitka-crop-interior.fbx | Sitka_Crop_ThinDead | SitkaCropInterior.prefab |
| SitkaVariationsB11/Models/sitka-crop-interior-b.fbx | Sitka_CropB_ThinDead | SitkaCropInteriorB.prefab |
| SitkaVariationsB11/Models/sitka-forked.fbx | Sitka_Habitat_LowFork_ThinDead | SitkaForked.prefab |
| SitkaDefects/Models/Sitka_CoarseWolf.fbx | Sitka_Habitat_Coarse_ThinDead | SitkaCoarseWolf.prefab |

All four keep their existing .meta and mesh file IDs. A reverse GUID search of Assets found each model only in the listed prefab and no serialized users of those prefabs. Runtime name searches found the rack resource loader, the walk deadwood material lookup and tests. No protected reference stand was edited. The CoarseWolf prefab now points to a new SitkaCoarseFoliage material and paired .meta in SitkaDefects/Materials. This keeps the original shared map and leaves SitkaLowFork alone. No prefab replaced, no model or prefab removed or made redundant. Legacy Wolf and SitkaLowFork remain. Added `GentleSweep.fbx`, `HeavySide.fbx`, `HighFork.fbx` in the same B11 Models directory and their matching `Resources/SitkaB11/Sitka*.prefab` assets, each with a new paired .meta. The prefab templates reuse the existing URP materials and named Crown and Trunk mesh slots. The offline tool under Tools is unchanged and does not recreate these new prefabs.

## 2. Lower dead wood

The player generates 2, 4, 7 or 10 whorls with eight seeded variants. This C# adaptation of workshop `new_deadwood.py` uses the game’s seeded random sequence. It retains the existing shared-mesh cache, collar UV4, pruning shader and child lifetime. It avoids importing the additional 3.4 MiB branch FBX. Spacing, taper, short broken ends and diameter clamps are display calibration, not field measurements. The original Sitka generator is gone. Pine still uses its own short pegs. A baseline fingerprint over positions rounded to 0.01 mm and triangle indices for all eight pine variants was 474142498 and is asserted on the new implementation.

The importer excludes lower deadwood faces even on the approved trees because crown scaling could make them too thick. It also excludes the old slot-1 stubs on CropReleased, ForkedB, BrokenTop, Habitat and legacy Wolf. The shattered leader and bracket shelves remain. Coarse uses one bark slot. The connected ground pieces are the 1,448-triangle bole and eight 60-triangle buttresses. The other separate trunk tubes are excluded. Heavy live limbs belong to the unmodified Crown. Thus no scaled lower stubs remain to float or escape the pruning cut. On a low crown this can leave a clearer lower bole than the workshop render.

Lateral twigs start on the straight segment of the actual parent tube. The swept tree translates every vertex of a limb by the same fitted collar offset. Its per-instance copy is released with the fitted bark collider. Straight trees share meshes. A ray-crossing check uses the indexed trunk with the same fit as the shader. It checks each base centre and measures the main ring at the collar and where the centreline leaves the bark, including the placed object's vertical and horizontal scales. Tips and side twigs taper below 4 mm by design. No claim is made for every possible future snapshot.

The qualified survey fitted 270 trees (246 real sizes plus each of 12 forms at both 17 m / 24 cm / 2 m and 23 m / 37 cm / 3.8 m). All 7,318 main limb centres entered bark. Collar diameters were 5.450–18.902 mm and bark exits 5.072–18.176 mm. This uses twice each ring radius, interpolated at the exit with seven bisections. The independent automated collar test covers all 32 generated meshes. Side twigs are seated by construction on their parent's built centreline. There is no separate per-triangle contact audit of every side twig.

## 3. Slim Objectives strip

AfterThinning and FollowUp were substituting the return shortcut for the visit sentence. Gap, Shade and Closing also preferred secondary controls. The strip now shows the unchanged guide copy for those steps. The O and Esc hints sit under the title. With the tablet raised the key line says how to lower it. Warning and feedback labels remain separate and the full guide retains marking controls. No changes to the first-half or second-half lesson copy.

## Verification

Unity 6000.6.0f1 on Linux, Vulkan, one job at a time in the assigned warm checkout. The three compiler response files returned 0 errors, 272 warnings and no new normalized warnings. EditMode `^Rack.*Tests\.` passed 1,055/1,055. PlayMode `^Rack(Walk|Branches)PlayTests\.` passed 8/8 (five walk, three branch). The base passed 8/8 PlayMode. With fresh preferences the base passed 1,033/1,036 EditMode. Three RackStandTests assumed automatic competitor display off (ANewCropTreeReplacesThePreviousComparison, ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns and ItsRanksMayArriveLate). On the unchanged base all three passed when the private Editor preference `CCF.RackWalk.AutoCompetitors` was 0, as in the previous qualification. Full candidate runs used that setting. No changes to those tests or to the default. Fresh-preference full candidate result is unknown.

Recheck in that Editor with the above filters. For the extended survey set `CCF_SITKA_SURVEY` to scratch `forms.json`, produced by running scratch `node pick.mjs` on the opening bridge snapshot in `survey.json`. With no file, the committed 24 extra fits still run. The updated importer invalidates the Editor's cached model imports once. Its geometry edits filter only B11 and the coarse model. The Editor rewrite of OakBarkMossy.mat was restored. The build used the repository S1B Linux builder via its existing scratch wrapper. Its art-pack verification found the required files matched. The pack's whole-content hash differs on both base and candidate. The earlier players from this pass were removed. The shipping folder is `~/ccf-scratch/sitka-subtle-and-y4-strip-20261230/build/CCF-Linux-x64/`.

The first scratch server used an OS-selected ephemeral port. One launch hit the harness's reserved-port assertion after binding. It closed immediately without a player or API call. The failed port number was not printed. The list includes 44483 as well as the four protected ports, so I cannot establish which one was briefly bound. The existing Workbench was left untouched. All proof launches of the final code use a private copy of the UI host with a random loopback port between 50001 and 60998 chosen before binding. Its simulation DLL is byte-identical. No repository server or protected engine changes.

### Test updates

* RackUndergrowthTests updates the R1-99 example from CropInterior to HeavySide because its roll is 1. Its existing foliage checks also include the new coarse material. The first run with this material failed all three AShortWolfTreesPaintIsSeenFromEyeLevel cases. Adding its name to the lowest-leaf check restored short-tree paint clearance. Those assertions are unchanged. RackHudTests still verifies the authoritative input before the walk-specific choice.
* RackModelTests checks each interior directly after removing the ClassA override. It measures referenced triangle vertices, since the importer leaves unused vertices in the source buffer. The crown-ring suite now includes all new shapes.
* RackDeadBranchesTests replaces the eight obsolete embedded-limb counts with checks for absent lower stub faces and the remaining broken leader, plus the eight coarse buttresses. The high-cut test checks intact bark, crown, tree style and no whorls instead of expecting a cut property on an empty slot. The other tests cover diameter, actual attachment, form selection, pine and pruning.
* RackGuidePanelTests feeds real visit guides into the collapsed strip with and without a stump, before and after the look, inside and outside the rack, in mark and observe modes and with either tablet state.
* Negative controls used the base code. It drew old shapes, measured a 37.284 mm base in the first tested set and showed the wrong text on all four tested visit types. One initial HeavySide hash vector used the neighbour's hash. It was corrected from the independently evaluated JavaScript before qualification.

## Player evidence

`~/ccf-scratch/sitka-subtle-and-y4-strip-20261230/proof/` contains the following sheets at both 720p and 1080p. These suffixes name the source resolution. Side-by-side sheets are larger. Unmodified player-window pixels are in `raw/`. Sheets use native-size crops, plain labels and a scaled copy of approved workshop render 02. No simulated HUD, image retouching, lighting changes or camera overrides.

* `01-sitka-variations-side-by-side-{720p,1080p}.png` shows the workshop and live player. To see the silhouettes, the private server executed demonstration cuts in disposable replicas. The dense walk is also shown. These cuts are for visibility only and are not a thinning recommendation. They use actual server reassessment after felling. No surviving tree was moved, retyped or scaled for the captures. The labels A, B and C name the workshop shapes. The ID suffixes give the rack and tree. The top row comes from the 10 survivors in scratch `photo2.json` (236 removed). The lower frame is the normal opening view of all 246 in the snapshot. None of these are free-camera shots.

| Shape and ID | Source in raw, with resolution inserted | Approximate walk x,z in metres | Yaw, upward tilt |
|---|---|---|---|
| A, MA-B-0101 | detail-…-alt | 19, 30.7 | 69°, 19° |
| B, MA-A-0124 | detail-…-b | 10, 27.3 | 26°, 23° |
| C, MA-A-0114 | adjust-…-c | 12.9, 30.7 | −69°, 25° |
| Coarse, MA-A-0117 | detail-…-coarse | 10, 27.3 | −61°, 23° |
| Low fork, MA-B-0108 | side-…-forkeast | 14.7, 34.9 | 54°, 24° |

The five crops keep the full height. Perspective can tilt trunks away from the screen centre. Inspect the two separate tips on C and the low split on B-108. The coarse tree beside C is also visible at the left edge of C's panel. A second demonstration retained 17 trees (scratch `photo.json`, 229 removed) for the branch and colour checks.
* `02-sitka-thin-lower-dead-branches-closeup-{720p,1080p}.png` uses normal standing eye height and field of view. From the 17-survivor cut, walk to within about 1.6–2.1 m of MA-A-0111, 0124 and 0126 and tilt up 44°, 48° and 44° respectively. The reticle is left of the swept stem because it bends off the ground axis. The other two show their in-game ID. Each panel keeps the central half of the source frame, full height. See the first-walk captures and the paired tree 73 views for normal stand density.
* `03-year4-and-post-thinning-top-strip-{720p,1080p}.png` uses a marking follow-up (keep 99, protect 122, cut 101, advance four years) and a separate Year 4 observe-only post-thinning visit with a second cut on 96. Both show the first strip before pressing O. An exploratory year-zero Rack 1 observation resolved to Free and is excluded. The paired O-open and raised tablet sheets in `extra/` show the same walks. E opens Tree Info on 88 with the post-thinning strip still readable.
* `extra/` includes the same view of Sitka 73 and sessile oak 74 in the base and candidate. The oak uses the same mixed woodland seed and aim. In `extra/marking-and-relaunch-720p.png`, the target is always under the reticle. The row labels use the uncut snapshot. Native keyboard and mouse input selected H, painted, cleared and repainted A-74, A-73, A-61 and A-75. For each transition I checked the aimed ID, the server's Habitat flag and unchanged supplied visual form. Then I exited the player, relaunched against that same private server, verified all four marks and cleared each. No visible shape change. The camera is stationary for each paint/clear sequence. Re-approach after relaunch differs slightly. In the 560 × 198 upper patch above each mark, only 92–124 of 110,880 pixels changed by more than ten greyscale units within each pair (scratch `pixeldiff.py`). This checks the visible stem and background, not a fully unobstructed crown. No server restart or file round-trip in this test.

### Colour check

In the two raw forms-line captures, compare coarse MA-A-0122 with adjacent HeavySide MA-A-0124. These identities are specific to the 17 survivors, after reassessment. Using the same seven fixed 16 by 36 pixel patches per upper crown at 720p and proportional patches at 1080p, mean Rec. 709 screen luma changed from 87.86/64.98 and 89.23/65.23 to 70.28/65.03 and 71.97/65.23. The coarse-to-ordinary ratios fell from 1.35 and 1.37 to 1.08 and 1.10. Restricting the same patches to pixels greener than both red and blue gives 1.02 and 1.01, close to the approved render 03 target near 1. The open coarse crown admits more sky. It remains a cooler green in this lighting. I saw no bright turquoise glow. These are sample comparisons, not a colour guarantee across the stand.

Recheck with scratch `python3 luma.py`. The unfiltered calculation averages 0.2126 R + 0.7152 G + 0.0722 B from each screenshot. At 720p the coarse centres in pixels are (786,260), (779,276), (796,280), (779,300), (795,307), (779,323) and (802,332). Ordinary centres are (678,243), (672,261), (682,280), (670,292), (681,308), (664,320) and (682,335). The first player samples are in scratch calibration, outside the final proof.

### Frame times

Matching first-walk, uncut Scenario 1, same Vulkan host and resolution, same initial pose. Median logged frame milliseconds. Lower is faster.

| Window | Base 720p | New 720p | Base 1080p | New 1080p |
|---|---:|---:|---:|---:|
| Standing for six seconds | 78.1 | 78.0 | 109.6 | 106.7 |
| Walk forward, hold, tilt up to 26°, hold | 74.2 | 74.5 | 106.2 | 103.4 |

One short run per configuration, 48–77 frames per segment, no cold-start frames. No clear slowdown in this sample. Frame rate is low on this host and these small differences do not establish an improvement.

### Limits and extra checks

The high-contrast sky makes the finest twig ends look dotted at 720p and sometimes at 1080p. A 10-frame upward pan past tree 74 at 720p shows shimmer and some pixel dropout, most noticeable in distant tips. I saw no detached main limbs or thick lower pegs. See scratch `shots/motion-pan*.png`. I left render settings alone. The tests and survey provide dimensional evidence that screenshots alone cannot supply.

The extra 720p captures in raw show the long Gap instruction on two lines, Closing, the walk from stump to crown, and E on the retained tree. Wrong-rack guidance was checked in EditMode. Stand Map selection agreement was checked from data. No separate live Stand Map rendering comparison, long play session, pruning operation through the UI, multiplayer, or individual live species checks beyond the mixed oak view. The extra 1080p silhouette capture was interrupted by a termination signal. Its incomplete run had zero logged exceptions and was discarded from the evidence. A clean rerun supplied the final pictures.

I checked 29 completed player launches on the code revision, including the 720p pan, and six matched base launches. All logged zero exceptions. The identity file and the launch records identify the same code revision for the new player. There are 70 raw PNGs and 15 comparison sheets including extras. I opened the sheets and source views, inspected the narrow HUD at 720p and checked the raw copies byte for byte against the capture files. The no-stump run advanced an uncut replica to Year 4 and marked 99. A crop-only approval request had been rejected by the server before launch. The uncut run used the regular advance operation without a cut.

The evidence is local. Independent visual review, remote publication and integration are outstanding.
