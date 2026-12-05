# Independent sign-off review, round 6

Task `multi-2d-view25d-paths-road-v1`. Reviewer `codex/gpt-6.2-sol/medium`. Reviewed feature delta `a22c81ca9b729772e2666d989fdd44cb7466c024..3d49fd86e1b90dc9b887f9dbbc8aac66ba927459` against F-R4-2 in [round 5](INDEPENDENT-REVIEW-R5.md). Tested on clean review merge `5b37a0bfe7eb05a54ec6d07ecec75a2e446eed40`, whose parents are round-five review `0a2b348f0b17cab8137ad7a1110484870c762cd6` and the feature tip above. Feature base `41453697c243e443cf00b69b54991f318b7f47d8`.

## 1. Stem contact and seam closure — pass

I reran the round-five fixture with Three's mesh raycaster directly against the final indexed relief and hidden engine meshes. A and B span 20 × 40 m, B's engine plane is 30 mm higher than A's, and ten B stems at (22.5, 2 + 4k) block the road. I loaded `a22c81ca` through a Node module hook to reproduce the original errors on the identical frame. For the seam I matched opposing incidence-one edges and compared interpolated heights at both ends of each overlap, then exchanged the inputs. U09 also checked outline coverage.

The centre errors below are for the added A stems. The reported maximum is over all A stems. The rim column gives the maximum final absolute error measured by U09 over its scene samples.

| Added A stem position(s) | Old centre error, m | Final centre error, m | A reported max, m | Seam strip→skin / skin→strip, m | Raw pin conflicts | A separation lines | Final rim, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| (19.96, 19.8879), 2.1 mm guard clearance | 2.954e-8 | 1.150e-7 | 2.098e-7 | 2.384e-7 / 2.384e-7 | 0 | 1 | 0.000359 |
| (19.96, 19.8880), 2.0 mm guard clearance | 5.770e-3 | 1.242e-7 | 2.098e-7 | 2.384e-7 / 2.384e-7 | 2 | 0 | 8.316 |
| (19.96, 19.8881), 1.9 mm guard clearance | 5.771e-3 | 2.128e-7 | 2.098e-7 | 2.384e-7 / 2.384e-7 | 2 | 0 | 8.317 |
| (19.96, 19.8950), 5 mm physical clearance from the strip | 5.821e-3 | 4.120e-7 | 3.172e-7 | 0 / 0 | 2 | 0 | 8.438 |
| (19.69, 19.85), conformed fan | 3.203e-4 | 3.617e-7 | 2.670e-7 | 0 / 0 | 0 | 1 | 0.425 |
| (19.72, 19.87), conformed fan | 4.090e-4 | 1.146e-7 | 2.098e-7 | 0 / 0 | 0 | 1 | 0.524 |
| (19.96, 19.65), (19.68, 19.88), (18.85, 19.80) | ≤1.769e-7 | ≤2.463e-7 | 2.098e-7 | 2.384e-7 / 2.384e-7 | 0 | 2 | 0.0717 |
| (19.999, 19.8879) | 2.954e-8 | 1.711e-7 | 2.098e-7 | 2.384e-7 / 2.384e-7 | 0 | 1 | 0.000359 |

Every row gave 90 shared intervals, module 0 blocked, module 1 whole at 336 triangles, and zero stems over the diagnostic's 1e-6 m threshold. The independent Rack A diagnostic comparison differed by at most 1.240e-7 m. The original (19.96, 19.65) single-stem fixture measured 2.463e-7 m at the stem and 0 m at the seam in both directions. An in-memory pre/post position snapshot independently found exactly two pinned grid vertices whose stored heights changed in each nonzero-conflict scene, one per skin at (20, 20). They moved down by 7.381–7.450 mm and 37.381–37.449 mm respectively. The other guard-table scenes had zero such writes.

I constructed eight additional support-vertex cases on a 0.5 m grid with 50 mm relief and no pins. An interior centre, a shared cell-edge centre and a quad-diagonal centre each added one vertex and two triangles (128 → 130). Both sides of the shared edges used the new index, with all four incident edges shared by two triangles. An existing grid centre reused its index (128 → 128). A conformed fan interior added one vertex and two triangles (94 → 96). Two centres in one triangle, two on opposite sides of a single cell diagonal and two on the same shared cell edge each added two vertices and four triangles (128 → 132). Across all eight cases, the worst engine-height error was 9.537e-8 m, and the height query matched the raycasts at the tested centres. Projected area, winding and boundary edge counts were identical. No degenerate or nonmanifold triangles occurred in those eight fixtures. U09 additionally checked skips for a hole and an out-of-bounds stem.

## 2. Trunk rim — accept as a visual residual

Across 25 independent scene builds, all 2,968 sampled rim rays agreed with the diagnostic sample count, and area maxima matched the diagnostic within 1.678e-7 m. The largest measured deviation was 8.438 mm below engine height on the strip-facing diagonal sample of the 20 cm DBH trunk. Outside the three guard cases the largest sampled deviation was 0.525 mm. The tolerance for the stem centre is met independently of these rim measurements.

The north-facing physical rim sits 5.0–12.0 mm from the strip edge in the three guard cases (7.84–7.96 mm vertical deviation at those samples). In this fixture, the moved outline vertex at (20, 20) also sits 40 mm laterally from that north-facing sample, so the residual is an interpolation across the skin triangle. The maximum measured deviation is at the nominal trunk footprint and the centre remains in contact. The 8.44 mm deviation is about 11% of the 77 mm one-sided relief amplitude and about 1.4–1.9 times the path/road asset's 4.5–5.9 mm surface offset. I judge it visually immaterial for this layer at stand-view scale. A close view of the trunk perimeter and local shading remains unverified.

## 3. Diagnostic timing — pass

I used Node `registerHooks` to replace the deferred job queue with immediate callbacks in memory, leaving pin separation and support insertion in place. U09 exited 1 on the 2.0 mm guard row. Its centre error was 1.24e-7 m, seam error 2.38e-7 m in both directions, and strip count 336. The final rim had an 8.32 mm deviation and the early diagnostic missed it by 5.87 mm. In a second run I removed only the guard loop's rim-equality clause in memory. The standalone timing assertion failed with exit 1 and reported final rim errors of 8.32, 8.32 and 8.44 mm and the same maximum 5.87 mm discrepancy. The production assertion passed with a maximum 9.52e-8 m discrepancy across those three scenes. This mutation exercises the shared diagnostic/scatter scheduling path. The assertion directly checks the rim diagnostic, and the independent final-mesh rays below check scatter placement.

## 4. Prior scenes, render-layer behaviour and build cost — pass

| Scene | Worst seam in either direction, m | Shared intervals | Strip triangles |
| --- | ---: | ---: | ---: |
| Transverse A/C/B, either rack ID order, flat or 30 mm step | 0 | 173 | 673 |
| Third rack at strip end, including C +20 mm | 0 | 165 | 672 |
| Third rack with additional stem by the junction | 2.384e-7 | 165 | 672 |
| Ten blocked road modules | 0 | 160 | 672 |
| z=8–12 gap, flat or stepped | 0 | 44 | 90 |
| Whole module beside blocked module, flat or stepped | 0 | 90 | 336 |
| B extends 10 m past A, flat / stepped | 9.313e-10 / 2.384e-7 | 165 | 672 |
| Full-width cut | 0 | 168 | 598 |
| Half-width cut at module join | 0 | 182 | 662 |

Strip-to-strip joins were 0 m wherever present. In the 25 builds, I raycast all 374 measured stem centres and 7,246 scatter origins. Worst centre error was 4.120e-7 m, worst centre diagnostic difference 1.669e-7 m, and worst scatter error 3.665e-7 m with zero missed scatter origins. Each scene had two corridor material batches and five scatter batches. The relief, strip, corridor and scatter meshes were excluded from production pick lists, received shadows and cast none. All 149 tracked skin/strip/corridor geometries disposed exactly once. U08/U09 also exercised ready, pending, failed and ready-with-zero-output states, and disposal of shared resources. I found no regression in these checks.

On the same 697-stem synthetic frame, with four warmups and eleven timed build/dispose samples per revision in separate Node processes, median was 88.04 ms at `a22c81ca` and 111.82 ms at `3d49fd86` (+23.77 ms, +27.0%). The two skin triangle counts went from 5,908 / 5,908 to 6,608 / 6,602 with 350 / 347 added supports and both reported centre maxima at 0 m. This agrees with the builder's relative slowdown (128 → 161 ms, +25.8%). I accept the one-build cost for this review. Browser rebuild latency and frame performance were outside the measurements.

## Commands and results

- In `Tools/MultiRackSitkaP1Lab`, `/usr/bin/dotnet --version` returned 8.0.133 and `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)` passed. `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` exited 0 with 0 warnings and 0 errors (2.56 s).
- `node build/2d-gate/module-graph.mjs` exited 0 with 33 reachable modules, acyclic, and one module script.
- Under Node v26.14.0, `for f in tests/view25d-slice/test-*.mjs; do node "$f" || exit; done` passed 9/9. Log orientation passed eight finite bearings, five non-finite defaults and the slope check. U08 passed 29, U09 passed 136, Scots pine adapter readiness passed 23, Scots pine assets 30, mocked driver guard 10, Scots pine picking 13, Scots pine readiness 17, and species geometry 31.
- `MG_UNITS_VERBOSE=1 node tests/view25d-management-graphics/test-mg-units.mjs` exited 1 with 2/119 failures. The same command on a `git archive 41453697 Tools/MultiRackSitkaP1Lab` snapshot exited 1 with the same 2/118 failures (GR-U01 ground-block ending/provenance and asset crowns above H, worst 1.7 m). GR-U12 passed 15 stem raycasts at 0 m and the hidden-ground pick. GR-U13 passed nine modules, 6,336 road triangles, full strip takeover and five scatter batches. GR-U13b passed the 336-triangle fallback with 0 of 10 road modules eligible.
- `python3 -I -B src/Ui/multi/map/view25d/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` exited 0. Generated block and provenance checks passed. PATHS-ROAD block was 7,403,945 bytes at SHA-256 `a2acfe1d40fe4b52f19f047bc635698c92c822b29deed12b90a8c3529a4e10f1`.
- At the worktree root, `git diff --name-status 41453697..3d49fd86` and its comparison against `41453697..a22c81ca` showed the same 18 feature paths, all allowed with the prior one-file GR-U13/GR-U13b test extension. Each module registration adds one line. `git diff --name-only a22c81ca..3d49fd86` contains three paths, the handwritten geometry, U09 and the builder record. The clean merge adds five prior review reports over the feature tip. `git diff --check 41453697 HEAD`, `git diff --check a22c81ca..3d49fd86` and `git diff --check` passed.
- From the complete `BEGIN GENERATED ASSET PAYLOAD` marker line to EOF, `cmp` of the `git show 41453697:<geometry.js path>` and `git show HEAD:<geometry.js path>` tails exited 0. Both tails are 12,861,637 bytes at SHA-256 `695ffe0c2e9b76f278490006ecfe44aac8b77856aa0b8ba1f85002104eda8ed7`.
- For independent geometry measurements I ran the round-five ray probe extended with eight azimuth samples per stem and a separate support-mesh topology probe (`node ray.mjs <review-worktree>`, `node support.mjs <review-worktree>`). I used `node --import hook.mjs` to load the prior committed source for the comparisons and to run the two timing mutations against U09. The pin-write snapshot and performance benchmark also ran with scratch Node scripts outside the checkout. This report is the only tracked review edit.

## Residual risks

The rim deviations, shading near thin support triangles and the measured dense-build cost remain bounded risks for the visual layer. Unity, browser, Edge, Core, Save and tutorial suites were outside the requested run. The previously documented oblique-road bounding-box approximation, skin-to-skin plane step away from the seam and outstanding D-5a/D-5b ratification remain as recorded.

INTEGRATION DECISION: APPROVE
