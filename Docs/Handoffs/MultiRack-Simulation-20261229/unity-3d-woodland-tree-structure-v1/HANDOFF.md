# Woodland tree structure V1 · Linux field check

The player was built at `9ad1aa24603a248adc487a77938868375c6a2ff0`. The evidence commit adds the handoff and contact sheets. The common base is `27e3d05329381df2c77c56fdcd8644fda3700413` on `feat/unity-3d-playtest-fixes4-20261228`. The branch for review is `feat/unity-3d-woodland-tree-structure-v1-20261229`. Build work used OpenAI GPT-6.3 Astra in persistent mode at standard speed. The project context was `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`. Integration remains a separate decision.

## Inspect the player

Use `~/ccf-builds/TreeStructureV1-20261229/CCF-S1-20261229-L125-9ad1aa2-Linux-x64/CCF.x86_64` with the matching local Stand Map bridge. Launching the executable on its own does not put you in a live rack. These checks use disposable woodlands.

1. Open a Scenario 1 replica and walk into rack 1. Look along the shaded stems and then up. The longer, branching tips are concentrated under the green sprays. At eye level the bark and gaps should remain visible. Close and reopen the same rack to compare the same stems.
2. Within four metres of a trunk, aim at the bark, choose **C**, **H** or **X** and left-click. Use a different unmarked tree for each can. Check the Crop, Habitat and Fell marks from eye level. Use **E** on the Crop tree to inspect it. Walk under the whorls. Only the original trunk should block movement or take a mark.
3. In a separate replica mark MA-A-0073 and MA-A-0074 as Crop trees. Look at them from the rack centre, return to the Stand Map and execute a pruning lift on MA-A-0073 only. Save, reload and return. Facing along the rack the left stem should be clean and the right should retain its branches. A pending lift or a Crop mark alone should leave them in place.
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

The branch shapes, their density and the first-lift reward are visual calibration. They set no growth, light, pruning or habitat rule. `RackBranchMesh` builds tapered, bent limbs, short breaks and laterals once for each shared shape. `RackDeadBranches` selects a deterministic shape and pose from the tree ID. It scales reach with diameter and crown proportions, and fits vertical spread between paint and foliage. The cache holds at most 40 meshes across spruce and pine. All shapes reuse the instanced, nonmetallic `SitkaB11Deadwood` material with 0.15 smoothness (0.85 roughness). No additional quality tier, update loop, prefab, package or input binding was introduced.

The current rack snapshot omits completed lifts. The walk accepts explicit `pruned`, `isPruned` and positive `pruningLifts` values. For stands with executed work it also reads the existing stand view once, alongside the scenery load, with a 1.5 s timeout. It checks the session, source and plan revision before accepting completed lifts, including those in the buffer. A failed, late or mismatched optional view leaves only explicit snapshot flags available. Crop status and proposed work never count as pruning. A completed lift clears retained lower deadwood as a visible yes/no reward. It does not simulate the exact height of each saw cut or remove live branches. The B11 baked stubs end below 10.09 model metres. The damaged leader starts above 14.93 m. A negative fit on the dedicated deadwood material slot signals the four shader passes to collapse the lower islands below 12 model metres, leaving the high leader intact.

## Floor polish

At 03:25:13 GMT the tree-only build `171ad56067da400b1fa594c7f3db785cdaf46ac8` had passed 930 EditMode and 7 PlayMode cases, both capture sizes and the first matched timing run. The floor work started after that check. `logs/tree-receipt.json` preserves it.

The broad hummock beside the Scenario 1 trunk previously shaded its steep shoulder as solid moss all the way to the ground. Rack mounds now share the litter material's maps and use a floor grid storing height, local relief and distance to the rack. From 5 to 59 mm above the soil the shade and moss coverage transition from the litter to the pile. This is a material change only. It keeps the geometry, collision and lighting rules. The bilinear lookup approximates the triangle between grid points. The grid takes about 114 KiB for 40 × 40 m and drops its CPU copy after upload.

The same oak and beech atlas now supplies four shared folded arrangements per species (5, 9, 10 and 12 leaves). A single seeded draw chooses the group and rotation within a full turn. Instance scale spans 0.61–1.40. The average stays at nine leaves. The trade-off is six additional small meshes and separate draws for the visible groups. The placement stream for twigs and shoots stays in sequence. Both new material selection and extra leaf groups are confined to the rack path.

The warmed scatter probe measured 0 managed bytes for 32 still draws and 32 visibility refreshes before and after. All eight groups appeared, with 44–59 placements each in the test patch. The recorded layouts repeated at both resolutions. Scatter hashes changed only in mixed stands. Tree forms, stumps, slopes, regeneration and undergrowth records matched in all ten scenarios.

## Reproduce the checks

Use Unity 6000.6.0f1 with URP 17.6.0 and the pinned art files in an isolated checkout. Set `UNITY` to the Editor executable and `RESULTS` to a private output directory. Run these commands one at a time from the project root and read each XML report after Unity exits. The targeted PlayMode run uses a graphics device for mesh readback and fitting the three pigments. Full suites also run without graphics.

```bash
"$UNITY" -batchmode -nographics -projectPath "$PWD" -runTests -testPlatform EditMode -testResults "$RESULTS/edit.xml" -logFile "$RESULTS/edit.log"
"$UNITY" -batchmode -nographics -projectPath "$PWD" -runTests -testPlatform PlayMode -testResults "$RESULTS/play.xml" -logFile "$RESULTS/play.log"
"$UNITY" -batchmode -force-vulkan -projectPath "$PWD" -runTests -testPlatform EditMode -testFilter 'RackDeadBranchesTests|TheWalkOnlyDresses|EveryTrunkStandsPlumbWithItsWholeBaseInTheGround|RackRootMossTests|RackFloorLayerTests' -testResults "$RESULTS/detail.xml" -logFile "$RESULTS/detail.log"
"$UNITY" -batchmode -force-vulkan -projectPath "$PWD" -runTests -testPlatform PlayMode -testFilter RackBranchesPlayTests -testResults "$RESULTS/paint.xml" -logFile "$RESULTS/paint.log"
```

| Check | Base | Final |
| --- | ---: | ---: |
| Full EditMode | 909 / 909 | 934 / 934 |
| Full PlayMode | 5 / 5 | 7 / 7 |
| Compiler errors and shader errors | 0 | 0 |
| Existing C# warning sites | 272 | 272 |
| Packaged files verified | 187 | 187 |
| Completed comparison walks | 60 | 60 |
| Player exceptions or runtime errors | 0 | 0 |

All existing test names passed. The added cases cover attachment, replay, clearance, material sharing, species, pruning, lifecycle, ray hits, painting and floor variation. The full runs had no skips. Vulkan also passed 53 focused EditMode cases and both focused PlayMode cases, including all three real bark pigments. These are subsets of the totals. All 72 raycasts hit only the bark collider. A disposable mesh probe checked 16,392 attachment points on fitted bark with no misses. The probes and their Unity metadata were removed before building.

The three compiler response files replayed against both sources produced the same warnings. One copy of the build output joined two existing messages on one line. The intact duplicate entries and separate replay agree. Four existing URP depth-of-field and Panini warnings occurred per launch on both builds. The art pack's overall checksum differed from the manifest, while the build tool verified every required input. The output manifest SHA-256 is `ae7460daee63e38107b370a19a9f0e1186855ef86e7fdfe95da5b2b33c13f05f`.

The first tree pass exposed three grounding assertions when an airborne mesh was grouped with the lower stem. The mesh now belongs to the crown. Those original assertions pass unchanged. An interrupted early test and a discontinued capture were repeated. The comparison counts cover completed paired runs only.

All walks released the Stand Map session once. At both resolutions the player inspected a stem and applied Crop, Habitat and Fell on separate trunks, then walked forward. A separate pair verified MA-A-0073 with one executed lift and MA-A-0074 with none after save and reload. The two felling runs produced snapshots with 49 and 58 stumps. There were no changes to forestry simulation, the light model, save format, packages, scenes, prefabs or the HUD, Field Tablet, Waypoint, Minimap and Tutorial UI scripts. RackStand edits are confined to planting. RackSession adds a read of completed work.

## Matched captures

The Linux Vulkan player used the GTX 980M with the existing `CCF_LOG_WALK_FRAMES=1` diagnostic. Each build ran the same ten 1920 × 1080 camera poses in five walks, four times per measurement mode. The first two rounds reversed the order of whole runs. The other two paired the builds within each stand, reversing which build ran first. All four rounds are included. Each pose settled for 2.5 seconds before about 5.1 seconds of Unity unscaled frame times and three process-specific `nvidia-smi` VRAM readings. No slow frames were filtered from those windows.

| 1080p measurement | Base | Final | Change |
| --- | ---: | ---: | ---: |
| Presented · median ms | 60.16 | 60.65 | +0.49 |
| Presented · p95 ms | 68.25 | 68.37 | +0.12 |
| Presented · median MiB | 1,463 | 1,465 | +2 |
| Without display copy · median ms | 15.50 | 16.28 | +0.78 |
| Without display copy · p95 ms | 24.16 | 25.20 | +1.04 |
| Without display copy · median MiB | 1,465 | 1,465 | 0 |

The presented measurement used 3,522 base and 3,518 final frames. The median of the ten per-view median changes was +0.27 ms. The run without the display copy used 13,333 base and 12,963 final frames. The median of the ten per-view median changes was +0.51 ms.

Presented time includes the nested Xephyr display copy. The second pass used the existing local Vulkan diagnostic layer to omit that copy while drawing the same frames. It estimates rendering cost. Neither measurement predicts the exact frame time on a physical display. GPU clocks and temperature varied with the run order. Startup, the Q preview and navigation are outside the stationary sample windows. The raw per-pose clocks, memory and timings are in `logs/final-presented.csv` and `logs/final-render.csv`.

<details>
<summary>Ten poses, pooled within each view</summary>

| Mode and view | Base ms | Final ms | Δ ms | Base MiB | Final MiB | Δ MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Presented · `gap` | 59.92 | 61.57 | +1.65 | 1,463 | 1,465 | +2 |
| Presented · `join` | 58.22 | 58.58 | +0.37 | 1,412 | 1,414 | +2 |
| Presented · `mixed` | 66.56 | 66.98 | +0.42 | 1,580 | 1,584 | +4 |
| Presented · `moss` | 62.12 | 61.61 | -0.51 | 1,412 | 1,414 | +2 |
| Presented · `oak-litter` | 60.89 | 60.87 | -0.02 | 1,568 | 1,572 | +4 |
| Presented · `rack` | 56.84 | 57.00 | +0.17 | 1,412 | 1,414 | +2 |
| Presented · `shade` | 57.99 | 57.36 | -0.63 | 1,412 | 1,414 | +2 |
| Presented · `shelter` | 66.29 | 66.89 | +0.60 | 1,580 | 1,584 | +4 |
| Presented · `slope` | 57.77 | 55.79 | -1.98 | 1,582 | 1,584 | +2 |
| Presented · `sun` | 59.45 | 61.69 | +2.24 | 1,463 | 1,465 | +2 |
| Without display copy · `gap` | 17.26 | 17.94 | +0.68 | 1,465 | 1,465 | 0 |
| Without display copy · `join` | 14.91 | 14.96 | +0.05 | 1,414 | 1,414 | 0 |
| Without display copy · `mixed` | 22.61 | 24.07 | +1.46 | 1,580 | 1,584 | +4 |
| Without display copy · `moss` | 18.24 | 18.65 | +0.41 | 1,414 | 1,416 | +2 |
| Without display copy · `oak-litter` | 16.86 | 17.78 | +0.92 | 1,569 | 1,572 | +3 |
| Without display copy · `rack` | 12.70 | 12.81 | +0.11 | 1,414 | 1,414 | 0 |
| Without display copy · `shade` | 13.68 | 13.65 | -0.03 | 1,414 | 1,414 | 0 |
| Without display copy · `shelter` | 24.17 | 25.08 | +0.90 | 1,580 | 1,584 | +4 |
| Without display copy · `slope` | 11.97 | 12.14 | +0.17 | 1,582 | 1,584 | +2 |
| Without display copy · `sun` | 16.44 | 17.04 | +0.60 | 1,465 | 1,465 | 0 |

</details>

The local evidence root is `~/ccf-scratch/unity-3d-tree-structure-v1-20261229/`. The `shots/` folders hold the original PNGs, `sheets/` holds native side-by-side pairs and the compact indexes, and `logs/` holds the Unity XML, build verification, individual Player.log files, timings, poses and stand hashes. The committed indexes use reduced copies of the game captures. No reference photographs were included.

Open the [1080p index](comparison-1920x1080.jpg) or [720p index](comparison-1280x720.jpg). Each index selects from 50 matched views at its resolution. For native pixels, use `sheets/1920x1080-` or `sheets/1280x720-` followed by `racks.png`, `crown.png`, `paint.png`, `pruning.png`, `mixed.png`, `hillside.png`, `floor.png` or `detail.png`. The `lift.png` and `lift-detail.png` sheets compare the same trees within the final build before and after pruning. Each native tile was compared pixel-for-pixel with its original capture. The thinnest distant tips can alias against the sky, especially at 720p.

For the comparison logs, use `logs/{base,final}/{1920,1280}/shots/<scenario>/Player.log`. Timed runs use `1920/bench-{2,3,4,5}/` and `1920/bench-render-{2,3,4,5}/` with each scenario's Player.log and run.json. The checks are collected in `logs/final-receipt.json`, `logs/final-gates.txt`, `logs/final-compiler.txt`, `logs/final-floor-timed.txt` and `logs/sheet-checks.txt`.
