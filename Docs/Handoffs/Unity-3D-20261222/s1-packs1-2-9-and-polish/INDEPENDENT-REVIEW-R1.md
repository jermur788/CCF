# Independent re-review of Scenario One Packs 1, 2 and 9

Reviewed `61cd39a280e4ef98dbb8a49d097f72b98a77dd41` against base `a9c7f219af8f4ecf5a92b84e4247f716f4f1bf9c`. I focused on the repair since `80ef8c888`, the rewritten counterpart of `920ce9ad7`. This verdict covers the task branch only.

## Prior findings

- **B1 closed.** The 48 × 44 m fixtures with 0, 1 and 6 trees each produced 590 plants in NUnit and the player. The test independently requires a limit of 844 and a count strictly between 400 and 633. In mutation groups 4 and 5, filling all slots or leaving just one free produced 844 and 843 respectively in all three cases and failed. Repeat layout and mixture assertions remain. The constructed Year 20 gap retained 115 plants, 462 pieces and identical kind counts from before repair. The transform-sensitive digest changed and now agrees at both resolutions (`0F5C3542`). Removing kind from the digest still fails the fixed-position swap test.
- **B2 closed.** I matched the height interpolation to the grid diagonal in `WoodlandFloor.AddGrid`. The test checks the fitted bottom edges at eight samples per edge over 121 rotated placements per case, requires 14–18 mm at both extremes and separately checks interior clearance against daylight. The XML reports 17.00–17.00 mm across seven young or pole cases and four snag cases. Without levelling, the deepest samples range from 22.1 to 62.2 mm. Removing levelling, forcing 25 or 10 mm, shrinking the support radius and breaking shared-corner handling all failed in the supplied mutations.
- **B3 closed.** The shelter roughness image and metadata are absent. I found no remaining prototype text reference to its GUID. Both shelter materials retain smoothness 0.09 and metallic 0. I independently followed prefab and material GUIDs from pack resources to all 17 models and 45 images. All hashes occur in provenance and the total is 84,242,778 bytes. The earlier probe using the same dependency query identified the exact orphan in its old location.
- **N1 closed.** I compared all ten pairs of commit trees. Four differed only in one provenance line. I found no workshop address in the rewritten patches or messages. Both final trees resolve to `f85ac3025b75574928149efd146b7b9425d4decb`, so evidence for `d76972ba1` applies. The L05 managed assembly hash matches the evidence index.
- **N2 closed.** The handoff now distinguishes a locally blocked click from a proposal refused after the mist starts. Persistent paint still depends on acceptance.

## Regression checks

The floor takes the maximum corner height across overlapping feet, then raises adjacent corners halfway toward the highest neighbouring patch. Adjacent easing skips worn strips. Direct footprint cells have priority, so this is not a guarantee that every rut vertex stays unchanged. Rack inference and path colliders are unchanged. The walk still uses a flat box at zero height. The visual adjustment adds no collision step. The stem root carries its picking geometry with it. Rings, bank, stumps, scatter and planted shelters sample the adjusted relief.

I inspected native-size R1 captures of the tall snag at both resolutions, the short snag, young spruce and beech bases and the Year 20 rack. I saw continuous tracks and no obvious straight terrace, open seam, floating foot or detached nearby stump or litter. These are sampled views. The player log's covered value is a target constant. The geometry tests supply the depth measurements.

## Nonblocking notes

- **Asset test scope.** In `RackModelTests.cs` line 318 every resource is a dependency root. As a counterexample, placing an otherwise unreferenced texture directly under a pack's Resources folder would include it in the recursive dependency set as its own root. An unloaded prefab would likewise count its dependencies. This is a source-level observation. The extra test catches the original orphan under Textures. No such loose model or image exists under Resources in this delivery. Explicitly listing the runtime entry prefabs and materials would strengthen future coverage.
- **Import evidence.** I counted 272 distinct complete project compiler warnings in each import. The two block-free errors occur inside Unity shared-memory eviction during import. The import completed, tests passed and the player built and ran. I found no evidence of a failed asset import or player fault from these messages. The cause remains unverified.
- **Thin targets.** The supplied 720p young walk's last sweep picked 9011 behind the intended 9012. The 1080p run and my independent 720p run both picked 9012. The sweep can miss the thin foreground trunk. I found no reproducible collider offset.

## Verification and limits

I ran the L05 Linux player using the young scene with a constructed bridge on a locked private display at 1280 × 720. Evidence is in `review-r1/runs/spot`. All four attempted marks reached the intended IDs, including Crop on the 3.1 m beech, where I saw the blue band. The walk reported 30 level feet, layout `ECEF0743` matching both supplied runs, exit 0, one release and zero exceptions. I verified shutdown and lock release.

I checked the base-to-tip file fence and whitespace, the 150-pass NUnit XML, the two final mutation logs (20 plus 10 catches) and the 12 R1 run summaries (each exit 0, one release, zero exceptions). I did not repeat the Editor import, build, NUnit, mutations, full walks or profiling. The repair has one matched timing pass per player. The two-run comparison in the handoff predates the repair, so final-build timing variability remains unmeasured. I did not exercise live Management, a real Year 20 replay, Windows or integration.

No blocking findings remain in the repair.

APPROVED
