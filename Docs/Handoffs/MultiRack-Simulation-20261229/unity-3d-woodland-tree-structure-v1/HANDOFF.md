# Woodland tree structure V1 · Linux field check

The player at `3c46e6207295aca3179c5a20bb4c9297b7fec650` uses the recorded pruning height. The earlier player at `9ad1aa24603a248adc487a77938868375c6a2ff0` hid every generated dead branch after any lift. Its evidence commit was `9cdcd02f77d12eaa9ab1f446d54afc934c6cd2dd`. The common base is `27e3d05329381df2c77c56fdcd8644fda3700413` on `feat/unity-3d-playtest-fixes4-20261228`. The branch for review is `feat/unity-3d-woodland-tree-structure-v1-20261229`. Build work used OpenAI GPT-6.3 Astra in persistent mode at standard speed. Integration remains a separate decision.

[Pruning comparison at 1080p](lifts-1920x1080.jpg) · [Pruning comparison at 720p](lifts-1280x720.jpg) · [Whole stand at 1080p](comparison-1920x1080.jpg) · [Whole stand at 720p](comparison-1280x720.jpg)

## Inspect the player

Use `~/ccf-builds/TreeStructureV1-20261229/CCF-S1-20261229-L126-3c46e62-Linux-x64/CCF.x86_64` with the matching local Stand Map bridge. Launching the executable on its own does not put you in a live rack. These checks use disposable woodlands.

1. Open a Scenario 1 replica and walk into rack 1. Look along the shaded stems and then up. The longer, branching tips are concentrated under the green sprays. At eye level the bark and gaps should remain visible. Close and reopen the same rack to compare the same stems.
2. Within four metres of a trunk, aim at the bark, choose **C**, **H** or **X** and left-click. Use a different unmarked tree for each can. Check the Crop, Habitat and Fell marks from eye level. Use **E** on the Crop tree to inspect it. Walk under the whorls. Only the original trunk should block movement or take a mark.
3. In a separate Scenario 1 replica mark MA-A-0073 and MA-A-0074 as Crop trees. From the rack centre, face the two trees. Plan a lift on the left tree only. Check it before execution. Execute on the Stand Map, save, reload and return. Look for a single low stub gone on the left and the upper branches still attached. Repeat in years 5 and 10. Only the left tree should lose more branches with each completed lift.
4. Execute a fell on the Stand Map and return to the rack. Check the stump, the space above it and the neighbouring trees. Compare the original rack and a new walk ten years later.
5. In Scenario 2, compare the Scots pine slope, the mixed beech and Sitka pocket, and the oak rack. Pine pegs should be high and short. Beech and oak should have no conifer whorls. Inspect the joins on the uphill and downhill sides.

## What the rack plants

`RackStand.Plant` still chooses the display, fits it and registers its original aim surface. `WoodlandSpruce.Fit` sizes X and Z from crown radius and Y from height. The spruce shader then fits bark to the diameter at 1.3 m. Root slope affects only the bottom 0.8 m. The existing Habitat paint centre is 1.5 m, and Crop and Fell paint can reach 2.14 m. New wood clears 2.3 m including sagging tips.

| Display path | Observed geometry and treatment |
| --- | --- |
| `RackSitkaForms` | Straight interior A and B have their first green sprays near 42% and 41% of height. Class A can substitute A for B. Released trees start near 35%. The actual fitted foliage bounds set the ceiling. Forked forms stop before the split. Broken tops keep their high damaged leader. Habitat forms keep their cavities. Engine Wolf uses the low coarse form. |
| `RackYoungForms` | Saplings and poles keep their low green crowns. No whorl is added without a clear stretch of stem. |
| `RackMixedForms` | Interior, edge and open Scots pine can receive one or two short stubs just below green. The swept Habitat form keeps its authored shape. |
| `RackBroadleafForms` | Sessile oak and beech retain their crop, swept, forked, wolf and habitat forms. Their authored limbs, aiming profiles and root fitting are unchanged. |
| Dead and cut trees | Snags use separate displays. A pending fell is still a living tree. An executed cut is a stump in the next snapshot. Retained wood is a child of the living display and has no independent lifetime or collider. |

The standalone prototype and reference displays through `ForestTreeSpawner`, `ForestTree` and `PlantationTreeVisual` retain their own models and sizing. Existing prefabs and their GUIDs were left in place.

The branch shapes and their density are visual calibration. They set no growth, light, pruning or habitat rule. `RackBranchMesh` builds tapered, bent limbs, short breaks and laterals once for each shared shape. `RackDeadBranches` selects a deterministic shape and pose from the tree ID. It scales reach with diameter and crown proportions, and fits vertical spread between paint and foliage. The cache holds at most 40 meshes across spruce and pine. All shapes reuse the instanced, nonmetallic `SitkaB11Deadwood` material with 0.15 smoothness (0.85 roughness). No additional quality tier, update loop, prefab, package or input binding was introduced.

## How the lift is drawn

The walk reads `crownBaseHeightM` from the last executed lift. A positive `pruningLifts` count or a true `pruned` or `isPruned` flag confirms completed work. Crop paint and the next proposed target have no effect. If a valid height is missing, the walk leaves the branches in place. The current snapshot lacks lift history, so a walk with executed work reads the existing stand view once during planting. The session, source and plan revision must match. A failed or late read after 1.5 seconds leaves only explicit snapshot data available.

The fourth UV channel on each dead branch records its stem attachment height and whether it can be cut. Each generated twig and snapped end inherits the main branch's attachment. `RackDeadwoodImporter` tags existing stubs on the eight Sitka B11 trunks at import. It joins split caps by position, estimates the collar from the inner ring and matches separate laterals to a nearby parent limb. The high broken leader stays untagged. Unity refreshed 551 cached model imports once when the importer was introduced. The same 276 existing level-of-detail naming warnings appeared on both imports. It writes no source models, prefabs or import settings.

The instanced shader compares those heights with the cut in local mesh coordinates in the colour, depth, normals and shadow passes. Pruning itself never stretches or redistributes the surviving limbs. A twig attached above the cut may droop below it. The stand still supplies tree height, DBH and crown radius, so geometry can change as a tree grows. The live foliage and simulation are untouched.

| Stand year | Height of MA-A-0073 | Completed lift | Removed | Remaining | Lowest surviving attachment |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 14.54 m | 2.5 m | 1 | 37 | 2.64 m |
| 5 | 16.93 m | 5 m | 14 | 23 | 5.18 m |
| 10 | 18.95 m | 6.5 m | 10 | 21 | 6.54 m |

These are game values from the three reloaded stands. Counts include the authored stubs and generated limbs on the same display at each year's dimensions. The first lift is subtle. Its only cut is a short stub at 1.88 m. The existing clearance above the paint puts every generated limb on this tree above 2.5 m.

## Floor polish

At 03:25:13 GMT the tree-only build `171ad56067da400b1fa594c7f3db785cdaf46ac8` had passed 930 EditMode and 7 PlayMode cases, both capture sizes and the first matched timing run. The floor work started after that check. `~/ccf-scratch/unity-3d-tree-structure-v1-20261229/logs/tree-receipt.json` preserves it.

The broad hummock beside the Scenario 1 trunk previously shaded its steep shoulder as solid moss all the way to the ground. Rack mounds now share the litter material's maps and use a floor grid storing height, local relief and distance to the rack. From 5 to 59 mm above the soil the shade and moss coverage transition from the litter to the pile. This is a material change only. It keeps the geometry, collision and lighting rules. The bilinear lookup approximates the triangle between grid points. The grid takes about 114 KiB for 40 × 40 m and drops its CPU copy after upload.

The same oak and beech atlas now supplies four shared folded arrangements per species (5, 9, 10 and 12 leaves). A single seeded draw chooses the group and rotation within a full turn. Instance scale spans 0.61–1.40. The average stays at nine leaves. The trade-off is six additional small meshes and separate draws for the visible groups. The placement stream for twigs and shoots stays in sequence. Both new material selection and extra leaf groups are confined to the rack path.

The original warmed scatter probe measured 0 managed bytes for 32 still draws and 32 visibility refreshes before and after. All eight groups appeared, with 44–59 placements each in the test patch. The recorded layouts repeated at both resolutions. Scatter hashes changed only in mixed stands. Tree forms, stumps, slopes, regeneration and undergrowth records matched in all ten scenarios.

## Reproduce the checks

Use Unity 6000.6.0f1 with URP 17.6.0 and the pinned art files in an isolated checkout. Set `UNITY` to the Editor executable and `RESULTS` to a private output directory. Run these commands one at a time from the project root and read each XML report after Unity exits. The targeted PlayMode run uses a graphics device for mesh readback and fitting the three pigments. Full suites also run without graphics.

```bash
"$UNITY" -batchmode -nographics -projectPath "$PWD" -runTests -testPlatform EditMode -testResults "$RESULTS/edit.xml" -logFile "$RESULTS/edit.log"
"$UNITY" -batchmode -nographics -projectPath "$PWD" -runTests -testPlatform PlayMode -testResults "$RESULTS/play.xml" -logFile "$RESULTS/play.log"
"$UNITY" -batchmode -nographics -projectPath "$PWD" -runTests -testPlatform EditMode -testFilter 'RackDeadBranchesTests|TheWalkOnlyDresses|EveryTrunkStandsPlumbWithItsWholeBaseInTheGround|RackRootMossTests' -testResults "$RESULTS/detail.xml" -logFile "$RESULTS/detail.log"
"$UNITY" -batchmode -force-vulkan -projectPath "$PWD" -runTests -testPlatform PlayMode -testFilter RackBranchesPlayTests -testResults "$RESULTS/paint.xml" -logFile "$RESULTS/paint.log"
```

| Check | Base | Earlier V1 | With recorded lifts |
| --- | ---: | ---: | ---: |
| Full EditMode | 909 / 909 | 934 / 934 | 954 / 954 |
| Full PlayMode | 5 / 5 | 7 / 7 | 8 / 8 |
| C# and shader errors | 0 | 0 | 0 |
| Existing C# warnings | 272 | 272 | 272 |
| Verified player files | 187 | 187 | 187 |
| Player exceptions | 0 | 0 | 0 |

The recorded lift replaces the earlier yes/no assumptions in the pruning tests. All other tests are retained. The focused EditMode run passed 65 of 65 cases. The isolated Vulkan run also passed all three branch PlayMode cases, including real Crop, Habitat and Fell fitting. The same three compiler response files produced identical warning sets for the earlier V1 and this revision. The art pack carried the earlier whole-pack checksum warning. All six required files matched their pinned checksums. The verified build manifest is `13786f70de784f12578aea2a7bc1db0e91c70f42f494a4afed7484bc4e4619bb`.

A disposable Vulkan check rendered the deadwood separately and compared it with an independently filtered triangle list. Five cases passed with zero mismatched pixels. They covered all three recorded lifts, a 4.35 m cut on the alternate interior form and the broken-top form. At 640 × 1280 the first stub occupied 17 pixels, below the probe's initial 30-pixel visibility check. Repeating at 1280 × 2560 gave 59 changed pixels. The threshold stayed at 30 and the rerun also checked counts. The probe and its metadata were removed before the full suites and export.

51 completed walks in the corrected Linux player each released the Stand Map once. At both resolutions the player inspected a stem and applied Crop, Habitat and Fell on separate trunks, then walked forward. The felling snapshots contain 49 and 58 stumps. No forestry simulation, light model, save format, package, scene, prefab, HUD, Field Tablet, Waypoint, Minimap or Tutorial UI file changed.

## Matched captures

| 1920 × 1080, GTX 980M | Sampled frames | Median frame | Change | Median player VRAM | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original base → corrected V1 | 1,766 → 1,723 | 60.10 → 61.52 ms | +1.42 ms | 1,463 → 1,465 MiB | +2 MiB |
| Earlier V1 → corrected V1, pruned trees | 1,074 → 1,076 | 59.84 → 59.55 ms | -0.29 ms | 1,417 → 1,417 MiB | +0 MiB |

The earlier and corrected players both logged existing warnings for stripped URP depth-of-field and Panini effects. Both also reported the isolated display’s DPI notice. The first comparison uses the original base samples from passes 4 and 5 and new passes through the same ten camera positions in five stands. The second runs both players on the same hidden display at six poses across three completed lifts, twice in opposite order. Both include the nested display copy. Frame time includes every frame in the stationary sample windows. VRAM is the player process allocation sampled three times per pose. These measurements depend on display overhead, temperature and GPU clocks.

The evidence root is `~/ccf-scratch/unity-3d-tree-structure-v1-20261229/lift-fix/`. Under `sheets/`, each resolution has the original base and corrected field views, the earlier and corrected players after each lift in `1920x1080-correction.png` and `1280x720-correction.png`, and the within-player sequences ending in `-lifts-branch.png`, `-lifts-pair.png`, `-lifts-low.png` and `-lifts-high.png`. The 1080p pending sheet checks each planned lift. The original PNG tiles were checked pixel for pixel. Distant fine tips can alias, especially at 720p.

Use `logs/gate-lifts.json`, `logs/lift-pairs.json`, `logs/counts.json`, `logs/final-presented.csv` and `logs/lift-presented.csv` to check the totals. Each walk has its own `Player.log` and `run.json` under `logs/{base,old,final}/{1920,1280}/<run>/<scenario>/`. The XML for the full suites is in `logs/final-edit.xml` and `logs/final-play.xml`. The disposable check is in `logs/RackLiftProbe.log` and its source is in `tools/RackLiftProbe.cs`.
