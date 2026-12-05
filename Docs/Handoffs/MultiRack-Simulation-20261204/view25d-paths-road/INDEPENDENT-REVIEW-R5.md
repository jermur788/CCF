# Independent delta review, round 5

Task `multi-2d-view25d-paths-road-v1`, reviewed by `codex/gpt-6.2-sol/medium`. Feature delta `d7773760535685c3a53551bbb92fa002454cea4b..a22c81ca9b729772e2666d989fdd44cb7466c024`, tested on clean review merge `fd6987c178d2ffcd2004577878343d9425e4b2cf` with parents `80e1d464841d829723a9f6b412d8c24dc1963b1b` and `a22c81ca9b729772e2666d989fdd44cb7466c024`. Feature base `41453697c243e443cf00b69b54991f318b7f47d8`. Source line references below are relative to `Tools/MultiRackSitkaP1Lab`.

## Round 4 findings

1. **Fixed — reversed rack IDs.** Switching only `knownAreaIds` to `['B','A']` on the A/C/B transverse scene reproduced a **6.045 mm** cut seam and **670** strip triangles on `d7773760`. Repair 6 selects west=A and east=B from their rectangles and gives **0 m** over **173** skin/strip intervals in each direction, including **8** intervals along the 2 m cut face at z≈37.2. The normal and reversed order both have **673** triangles, with or without the 30 mm rack plane step.
2. **Original fixture fixed. Stem contact still fails at the guard band.** At (19.96, 19.65), the round 4 skin hit **6.387565346 m** against **6.391000094 m** on the hidden engine ground (3.435 mm). The final skin now hits **6.391000093 m**, a **7.385e-10 m** difference. Rack A's reported maximum across its five checked stems is **1.307e-7 m**, within **5.704e-8 m** of the maximum from the final-mesh rays. The corner moves **38.526 mm**, the seam is **0 m** across **90** intervals, and module 1 stays whole at **336** triangles with **0** recorded pin conflicts. The targeted guard-band variants below still break the same contact requirement.
3. **Fixed — third skin at the strip end.** Five 20 cm DBH trees at (2+4k, 42.7) in C block the transverse road. The round 4 end seam reproduced at **41.568 mm** at (19.21999, 40). Repair 6 gives **0 m** across C's **five** intervals over 2 m. The two whole strip modules total **672** triangles. With C's plane 20 mm above A's, the seam is still **0 m**, with eight C stem raycasts and a 20.000 mm junction adjustment. An additional 20 cm DBH C stem at (19.96, 40.112) put its base within **3.471e-8 m** of hidden ground. The seam in that scene stayed within **2.384e-7 m**, with 0 pin conflicts and 672 triangles.

### F-R4-2 remaining — Medium

Use A=(0–20, 0–40), B=(20–40, 0–40), A's plane `5 + 0.05x + 0.02z` and B's plane 30 mm higher. Seed A with stems at (4,6), (10,14), (14,26), (6,33), and B with stems at (26,6), (32,16), (28,26), (35,33). Block the road with ten 20 cm DBH B stems at (22.5, 2+4k). Put one 20 cm DBH A stem at each position below in separate builds, with the three-stem variant as shown. In every case module 0 is blocked, module 1 retains 336 triangles, and the skin/strip seam is at most 2.384e-7 m in both directions.

| A stem position(s) | Final contact error at added stem(s) | Rack A reported maximum | Pin conflicts |
| --- | ---: | ---: | ---: |
| x=19.96, z=19.8879 (2.1 mm outside pin reach) | 2.954e-8 m | 1.142e-7 m | 0 |
| x=19.96, z=19.8880 (2.0 mm outside pin reach) | **5.770 mm** | 5.770 mm | **2** |
| x=19.96, z=19.8881 (1.9 mm outside pin reach) | **5.771 mm** | 5.771 mm | **2** |
| x=19.96, z=19.8950 (5 mm physical clearance from the strip) | **5.821 mm** | 5.821 mm | **2** |
| (19.69, 19.85) | 0.320 mm | 0.320 mm | 0 |
| (19.72, 19.87) | 0.409 mm | 0.409 mm | 0 |
| (19.96, 19.65), (19.68, 19.88), (18.85, 19.80) together | ≤1.769e-7 m | 1.572e-7 m | 0 |
| (19.999, 19.8879) | 2.954e-8 m | 1.142e-7 m | 0 |

At z=19.8880 the trunk has 12 mm of physical clearance. The final skin hits **6.389989948 m** against **6.395760095 m** on hidden ground. The same fixture on round 4 has the same 5.770 mm error and reports only **5.667e-8 m**. The round 5 report now tracks the final skin, but the mesh still reproduces the contact defect that blocked round 4. The 0.320 and 0.409 mm variants improve on round 4's 0.445 and 0.525 mm, and show that zero recorded conflicts alone does not establish contact.

`src/Ui/multi/map/view25d/geometry.js:4022–4028` skips the split when the padded gap is at most 2 mm. The subsequent seam write moves pinned vertices anyway at `:5475–5495`. For the two smaller errors, an x separation alone still allows the re-triangulated fan at `:3111–3135` to interpolate the off-plane seam into the stem contact. Preserve an engine-height support vertex or patch at the actual stem centre when tessellating the final skin, including conformed fans and stems within the pad. Keep the strip edge and module indices when splitting the skin interior. A regression should assert the finished mesh raycast across the guard boundary as well as seam closure, 336 triangles and zero conflicts. This is the existing F-R4-2 defect on additional valid inputs.

## Other scene checks

The independent probe rebuilt 25 scenes from the fixture geometry and compared incidence-one indexed edges with opposing triangle interiors. It evaluated the two interpolated profiles at both ends of each overlapping interval, then swapped the input meshes. The two directions agreed for every scene. Strip-to-strip comparisons were 0 m wherever a strip join existed. U09 independently checked coverage of the expected outline, including zero unmatched length in the named scenes.

| Scene | Worst skin/strip seam in each direction | Shared intervals | Strip triangles |
| --- | ---: | ---: | ---: |
| Transverse A/C/B, flat or 30 mm step | 0 m | 173 | 673 |
| Transverse cut face alone | 0 m | 8 | Included above |
| Strip-to-strip transverse joins | 0 m | 14 unique over 6 m | Included above |
| Ten blocked road modules | 0 m | 160 | 672 |
| z=8–12 gap, flat or 30 mm step | 0 m | 44 | 90 |
| Whole module next to a blocked module, flat or 30 mm step | 0 m | 90 | 336 |
| B extends 10 m past A, flat | 9.313e-10 m | 165 | 672 |
| B extends 10 m past A, 30 mm step | 2.384e-7 m | 165 | 672 |
| Full-width transverse cut | 0 m | 168 | 598 |
| Half-width cut at the module join | 0 m | 182 | 662 |

I used Three's mesh ray implementation directly for diagnostic-only rays against the indexed skins and hidden engine grounds. Across the 25 builds it hit **374** stem centres and **7,246** scatter origins, with zero missed scatter origins and worst scatter error **4.284e-7 m**. All area stem maxima agreed with the diagnostic to within **1.669e-7 m**. Production pick lists excluded the relief, strip, path, road and scatter. Those meshes received shadows and cast none, and **149** tracked skin/strip/corridor geometries disposed exactly once. Each probe scene drew two corridor material batches and five scatter batches. The code finishes strip height writes and skin normals before gathering scatter and before draping the path/road layer. The slice gates also passed the ready/pending/failed and ready-with-zero-eligible-output cases, the mount disposal checks, the segment checker self-test with a 10 mm gap, split-seam shape and narrow-gap containment, and the conformed skin/patch checks.

## U09 mutation checks

I reran U09 with Node's `registerHooks` loading one in-memory source variant at a time. The review worktree and test files were untouched during these runs.

| In-memory change | U09 result |
| --- | --- |
| Restore ID-order orientation and round 4's side-filtered seam planner | Exit 1. The reversed-ID geometry assertion sees a **6.045 mm** seam and **670** triangles. ID-order metadata alone also fails the west/east assertion. |
| Remove pin separation lines | Exit 1. The original pin fixture sees **3.435 mm** contact error and **2** conflicts. Its final-mesh diagnostic remains within **9.37e-8 m** of the raycast. |
| Omit C from the participating seam skins | Exit 1. The third-rack end case sees **41.568 mm** with 672 triangles. |
| Remove separation and run diagnostics/scatter before the seam | Exit 1. The original pin fixture now also has a **3.435 mm** diagnostic discrepancy. The same combined assertion already rejects its contact error and conflicts. |
| Run diagnostics/scatter before the seam with separation intact | Exit 0, **126/126**. U09 alone does not distinguish the timing change. The independent z=19.8880 fixture distinguishes it: **5.667e-8 m** reported early versus **5.770 mm** on the final mesh. |

The tests independently detect the orientation, separation and third-skin regressions. The combined timing mutation is detectable, but it does not demonstrate standalone timing coverage for diagnostics or scatter.

## Commands and results

- In `Tools/MultiRackSitkaP1Lab`, `/usr/bin/dotnet --version` gave **8.0.133**, and `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)` passed. `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` exited **0**, with **0 warnings and 0 errors**.
- `node build/2d-gate/module-graph.mjs` passed with **33** reachable modules, acyclic, and **1** module script. Under Node **v26.14.0**, `for f in tests/view25d-slice/test-*.mjs; do node "$f" || exit; done` passed **9/9**. Log orientation passed 8 finite bearings, 5 non-finite defaults and the slope check. U08 passed **29**, U09 **126**, Scots pine adapter readiness **23**, Scots pine assets **30**, mocked driver guard **10**, Scots pine picking **13**, Scots pine readiness **17**, and species geometry **31**.
- `MG_UNITS_VERBOSE=1 node tests/view25d-management-graphics/test-mg-units.mjs` exited **1** with **2/119** failures. The same command in a temporary `git archive 41453697` snapshot exited **1** with the same **2/118** failures, GR-U01's end-of-file/provenance assertion and the crown-above-H assertion (worst **1.7 m**). GR-U12 passed **15** stem raycasts at **0 m**, including the hidden engine-ground pick. GR-U13 passed **9** road modules, **6,336** road triangles, full strip takeover and **5** scatter batches. GR-U13b passed the **336**-triangle fallback with all **10** road modules blocked.
- `python3 -I -B src/Ui/multi/map/view25d/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` exited **0**, with matching provenance and a **7,403,945** byte PATHS-ROAD block at SHA-256 `a2acfe1d40fe4b52f19f047bc635698c92c822b29deed12b90a8c3529a4e10f1`.
- At the worktree root, `git diff --name-status 41453697 a22c81ca` lists **18** feature paths. An allowlist check passed with the prior authorised GR-U13/GR-U13b test-file extension. Both module registrations add one line each. `git diff --name-status d7773760 a22c81ca` lists **3** paths (`geometry.js`, U09 and the builder handoff). The review merge adds only the **4** prior independent review reports over the feature tip. `git diff --check 41453697 HEAD`, `git diff --check d7773760 a22c81ca` and `git diff --check` passed. `cmp` from the full `BEGIN GENERATED ASSET PAYLOAD` marker line to EOF matched the feature base and review merge byte for byte (**12,861,637** bytes, SHA-256 `695ffe0c2e9b76f278490006ecfe44aac8b77856aa0b8ba1f85002104eda8ed7`).
- The independent mesh probe and mutation hooks ran in a temporary directory against the pinned review worktree. The round 4 comparisons loaded its committed `geometry.js` through the same hook. This report is the only tracked review edit in round 5.

## Residual risks

Screen-visible shading and z-fighting around the snap and new grid lines remain unverified. Unity, browser, Edge, Core, Save and tutorial suites were outside the review scope. The previous diagonal-road bounding-box approximation, skin-to-skin plane step away from the strip and pending D-5a/D-5b ratification remain as recorded in round 4.

INTEGRATION DECISION: NEEDS CHANGES
