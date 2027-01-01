# Task 2 · Planting in a free rack walk

Branch `feat/unity-3d-planting-spade-wire-20261231` starts at Task 1 `24ddddc5f1c3f775c533b84115b637d0476b2710`. Code and player `4924b46e2332a15368a7e5fb1316c16b60b26475`. Feature work only. Independent review, integration and owner acceptance remain open.

## What changed

- In a free marking walk, press P and aim at ground within 4 m. Scroll between sessile oak and European beech. The blue tree is the existing preview. Only a confirmed server reply starts a planting action. In Esc → Settings, Short planting defaults to Off and persists on the device. Use Esc to stow first.
- Aim at the foot of a draft inside its ring and right-click to lift it out. Only an accepted removal of a planting from this visit plays Lift. U and Backspace keep undoing the latest confirmed change. The session can now remove an earlier planting by ID without dropping later paint from Undo. The existing exact replay after an ambiguous planting request now waits up to four seconds for a reply. The original 1.5 second first attempt, exit cancellation and server payload stay unchanged. There are no changes to biological rules, saves, simulation, tutorials, scenes, packages or project settings.
- Mid-stroke clicks and scroll do nothing. U interrupts and requests Undo. P, a paint key, opening the tablet, releasing the pointer, losing focus, walking away or turning more than 10° ends the presentation. Esc stows, then Esc pauses. Returning to the Stand Map closes the tool. A late reply still updates the draft while the player is in the walk. The animated tree takes the place of the accepted model during the stroke. Finishing or interrupting reveals the model. A failed or refused planting never creates a local order.
- RackSpade samples all tracks together from the imported Generic rig. The 59° idle calibration, 62.197° vertical view and 35 mm near plane use Socket_Eye. A temporary view follows the action at the chosen ground point during rendering only. The controller and aiming ray stay put. The two grips switch while lowered, with the sliding leg cycle hidden in Walk. The field material uses the existing URP held-tool lighting and a planting-only soil plane for the blade and plug. Braces, soil slit and the unselected hand seedling stay hidden.
- A draft now uses the species-specific young model at 1.18 m display height with a copper-tinted crown, a visible stem and the original dashed gold ring. It remains upright on the sampled terrain. A second textured pass uses the existing low-plant stencil so bracken cannot cover the whole tree. Trunks retain normal occlusion. The blue preview withdraws at a draft's base. The display scale is a readability choice. It does not represent growth or change the height of established trees.

## Files and provenance

All source paths are under `Assets/ForestPrototype/`.

- `Art/HeroTools/Resources/Planting` and metadata contain the FBX, Field material, BaseColor, Normal and UnityMask. `Art/HeroTools/Shaders/HeldTool.shader` adds the soil cutoff.
- `Bridge/` changes cover RackPlanting, RackSpade, RackSession, RackStand, RackSaplings, RackHudState, RackWalkHud, StandaloneSessionMenu.Bridge and Resources/RackDraftCover.shader. Tests are in `Editor/RackPlantingTests.cs`, `Editor/RackSpadeTests.cs` and `Tests/PlayMode/RackWalkPlayTests.cs`.
- Owner-supplied, visually approved 2026-12-30 pack `3d-planting-tools-and-arms-20261230`. Export checksums passed 17/17 and all four copied files match. The pack describes procedurally authored atlases. Approval covers this project use. No separate redistribution licence was found. No comparisons, GLBs or extra standalone props included. Repository file size increase before this note is 28,321,439 bytes.
- Base colour is sRGB, tangent normal is linear +Y, and the linear mask supplies metallic R, occlusion G and smoothness A. The first local build flagged 108 skeleton paths containing `Planting_Generic/Root/` as host paths. Omitting the Avatar alone left the hands still in a second experimental player. The final player builds its Generic Avatar and Animator on the local instance from the imported bones. The source rig and clips are unchanged. The privacy check is unchanged.

## New player-facing strings

- `Short planting   Off` and `Short planting   On`
- `Equip or stow spade. Scroll for species. Left-click to plant. Right-click a ring to lift out.`
- `Left  Plant    Right  Lift out    Scroll  Species    [U] Undo    [P] Stow`
- `Left  Plant   ·   Right  Lift out   ·   U  Undo   ·   P  Stow`

## Verification and proof

Use the matching Stand Map server build `22b7c2639`, a private display and the shared Unity playtest lock. Evidence is relative to `~/ccf-scratch/overnight-3d-20261231-evidence/task2/`. Run `bash "$E/validate" repeat1` in the clean feature checkout with E pointing to that directory, using a fresh run name on each rerun. `validate` invokes the compile, EditMode and PlayMode gates and compares names and warning lists with Task 1. Check the Unity XML totals and clearance records in `logs/verified/`. All runs use Unity 6000.6.0f1. Automatic competitor display is off.

### Player review steps

1. Launch a free marking walk from the Stand Map. Aim down at about 59° and press P. Inspect the right glove, spade and stocked pouch. Walk forward, stop, look level and then up. The walking grip changes with the spade lowered. Re-aim at a clear patch of ground.
2. Left-click once for oak. Click again and scroll during the dig. Expect one oak. Aim at its base and right-click. Expect a single Lift and removal. Repeat over bare ground and over a previous visit's ring. Neither should lift.
3. Press P, Esc, then Settings. Switch Short planting on. Return, press P, scroll to beech and left-click. Check the shorter reach and verify On again in a fresh player using the same preferences. Stow and back away to roughly 2, 5 and 10 m. Look for an upright stem, coloured leaves and a dashed gold ring in the ground cover.
4. Repeat while interrupting a stroke with Tab, a paint key, walking, looking away and Esc. Check that the confirmed draft remains and only one tool is shown. Try U and check removal. Leave during a confirmed stroke and inspect the draft on return. Try on a slope. Right-click while holding paint should retain the existing paint controls.

### Evidence map

- `shots/` holds raw player captures. `proof/` holds labelled Task 1 left and Task 2 right boards and player strips. Both requested sizes are 16:9. Suffixes are `-720.jpg` and `-1080.jpg`.
- `equip` and `pouch` show P and the planting kit. `dig`, `short` and `lift` show the actions. `spray` and `tablet` show the other tools. The Task 1 player had no animated stroke.
- `Idle`, `Walk`, `Full`, `Short` and `Lift` each contain six player samples, timed from the start of capture or input. Presentation can begin after input because of server confirmation.
- `beech-2m`, `beech-5m`, `beech-10m`, `oak-2m`, `oak-5m` and `oak-10m` compare drafts in a recent clearing and in older dense cover. Walking times, terrain and frame pacing make the distances approximate.
- Per-walk `play/runs/<name>/` contains Player.log, inputs, poses and server snapshots. `new` and `newclear` are the two final walks per size. `old` and `oldclear` are their Task 1 counterparts. Diagnostic captures from superseded builds are separate from the final comparisons.

### Build and test details

- Linux x64 package `~/ccf-builds/Overnight3D-20261231/task2/CCF-S1-20261231-L04-4924b46-Linux-x64/`. Build and package validation passed, including 187 reported files. As in Task 1, the external B07 pack's whole-content checksum differs. All required files matched. The four planting files were checked separately against the owner's exports.
- Folder SHA-256 `fe5e8ad0ca1530a98ce95c485b680f9e6e7f065343fed94dc7a06dae3aaafcb2`. From the package root, run `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`. See `logs/build4.out` and `logs/digests4.txt`.
- Earlier diagnostics are archived under `interim/`. The third export showed a caught TaskCanceledException when **both** simulated replies arrived after the old 1.5 second deadline. It returned to the map. Its PlayMode run also exposed four stale reflection calls in the common gesture test helper. The final implementation grants the planting replay four seconds and tests that delayed replay produces one confirmation and one Undo. The PlayMode helper now supplies the eye and lift arguments.
- Compiler check on all three assemblies gave zero errors. The 272 normalized C# warnings are byte-identical to Task 1 (`cmp logs/verified.norm ../task1/logs/verified.norm`). The batch Editor repeats warnings while importing and compiling. The raw count is 549.
- `extraSlow720` delayed every plant and remove response by 2.5 seconds, opened the tablet while planting and switched to paint during removal. Both exact retries had identical replies. Only one oak appeared, no interrupted action resumed, and the final draft was empty.
- `extraLost720` dropped the first accepted reply. The replay produced one oak. A further request at its base got Phase2DuplicateOrder. The first oak stayed until a single confirmed lift. The final draft was empty.
- 1,187 EditMode tests passed. No skips. The rig fixture checks motion, contact, clip names, lengths, loops, stock, material channels and the single selected hand seedling. It bakes the skinned mesh every half-frame at both requested sizes, cycling pitch through −85°, level and +85° and using one species per size. None of the 1,282 samples had a triangle bounding box touching the visible 35 mm near plane. The belt also has geometry outside the view behind the eye.
- Minimum forward distances for potentially visible kit geometry were Idle 231.28 mm, Walk 231.28 mm, Full 141.53 mm, Short 153.14 mm and Lift 142.10 mm. See `KIT_CLEARANCE` in the EditMode Editor log. These are sample bounds. They are not a guarantee about every possible resolution, intermediate pose or world obstruction.
- 18 PlayMode tests passed with no skips. All 1,171 EditMode and 18 PlayMode names from Task 1 remain, including multiplicity. See `logs/validation.txt`. After a shell interruption between gates, `resume-checks` ran EditMode, PlayMode and the name comparison on the same code SHA. A cancelled re-entry capture was also repeated from scratch. The gates restored the known Editor rewrite of OakBarkMossy.mat only after comparing its diff. The Linux builder removed its temporary script and build identity. The build used isolated copies of settings and packages.
- `extraHill720` placed, displayed and removed the oak on the steep mountain side preset. See `shots/extraHill720-ring.png`. The terrain sets the draft height, while the animated blade uses the kit's local soil plane. There is no foot or blade adaptation to the exact slope.
- `break720` opened a second process using the same settings. Short planting remained On. A repeat click and scroll during the first stroke left the species as oak. Tab interrupted the stroke, C interrupted Lift, Esc stowed and paused and U removed the subsequent planting. Right-click on bare ground did nothing. Leaving during the final stroke retained its order.
- `extraVisit720` exited at frame 28.74 of the 100-frame oak stroke. In `extraVisit720-reentry` the same order was visible. Right-click and U sent no proposal and played no Lift. The server still had the one oak.
- Both main walks returned with one beech after lifting the oak. Both dense-cover walks returned with one oak. Base-to-eye horizontal distances were 1.87–2.06, 4.77–5.16 and 9.80–10.02 m. See `proof/detail-720.jpg` and `proof/detail-1080.jpg` for native-pixel comparisons. The centre reticle covers part of the crown when looking straight at the tree.

### Final player results

The Task 1 baseline player came from `80f8d5aad5cf7ca8ea2c7ec6a4ab48e043fac784`. Both sizes were captured before making changes. Its authorised export directory was removed after capture for disk space. The raw images remain available.

All 13 completed final walks returned with zero Player.log exceptions. See `logs/issues.txt`, `logs/clips.txt`, `logs/evidence.txt`, `logs/drafts.txt` and `logs/stats.txt`. The two main walks recorded motion in all five clips, with a single species per stroke. Automatic competitor display stayed at 0. The final package hash was checked again after the walks. All temporary player, Editor, display and Stand Map processes were closed.

- `extraPaint720` switched from P to C on the slope. The Stand Map accepted CropTree and then ClearMark on right-click for the same tree. No mark remained.
- `offset720` and `offset1080` show both accepted species side by side, with the reticle between them. See `proof/both-720.jpg` and `proof/both-1080.jpg`. The labels give mean horizontal distance to the two stems. These are additional final-only views. The 40 proof boards and strips and all their raw captures were visually inspected.

### Spade equipped, stationary

Same Stand Map fixture and initial aim, six-second sampling window, private Vulkan display. Median frame times come from the player frame log and median draws from the Vulkan counter. See `logs/timings.txt`, `timing.jsonl` and `bench-draws`. The held-tool FOV changes the visible scene. These measurements include the scene and do not isolate the cost of the spade. No quality settings were lowered.

| Size | Task 1 ms | Task 2 ms | Task 1 draws | Task 2 draws |
| --- | ---: | ---: | ---: | ---: |
| 1280 × 720 | 83.76 | 74.71 | 759 | 724 |
| 1920 × 1080 | 113.77 | 104.56 | 759 | 724 |

### Limits and review

The field kit uses only the supplied oak and beech. The approved off-camera sleeve pinch remains. The lower-and-raise transition hides the change of grip. Looking upward naturally lowers the tool out of view. A rapid interruption returns immediately to the player's original view. The crown colour is an intentional draft cue. The size, tint and local soil cutoff are visual choices for owner review.

The two sizes cover one aspect ratio. Slopes, foliage and the reticle can obscure some fine detail. The rig tests cover movement and turning away during an action. The live walks cover moving with the spade, looking up, level and down, interrupted actions, errors and returning to the other tools. Right-click outside the spade still follows the prior input path. A sustained outage beyond both attempts still uses the existing unconfirmed-change exit path. No final prolonged outage, different OS, other aspect ratio, end-to-end tutorial playthrough or independent integration review was tested here.
