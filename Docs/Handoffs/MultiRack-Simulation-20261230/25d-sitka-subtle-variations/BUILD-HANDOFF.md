# Sitka variations in the 2.5D Stand Map

Local feature branch `feat/multi-2d-25d-sitka-subtle-variations-20261230` from `c050579bf9b446ddfc38ce383b46c3a33ee2f142`. Ready for independent review. No push, merge, Unity run, Core change, route, package or save change.

## What appears

The engine still chooses the physical form. For ordinary trees the view rolls `sitkaFormVariation(treeId + '/subtle') % 100`. Both interior forms use Heavy Side below 16 because Scenario 1 has no released trees. Rolls 16–47 give High Fork for CropInterior and Gentle Sweep for CropInteriorB. The rest keep the straight form. CropReleased uses Heavy Side below 50.

| Scenario 1 living Sitkas | Engine count | Drawn |
|---|---:|---|
| CropInterior | 101 | 44 straight, 40 C, 17 B |
| CropInteriorB | 131 | 62 straight, 40 A, 29 B |
| Wolf | 8 | 8 coarse |
| Forked / ForkedB | 3 / 3 | 3 approved low forks, 3 derived forks |
| CropReleased / BrokenTop / Habitat | 0 | Separate derived models available |

All 246 living Sitkas had a form. `MarteloscopeRules.AssessWithCropSelection` adds every living tree, `MultiApi.View.cs` uses that assessment for full and compact projections, and `main.js` forwards the field. The designation-based fallback remains for legacy frames without a form. Changing marks, selection, year or order does not enter the roll. A changed engine form can still change the model.

The shared trunk and crown matrix uses height and crown radius. A vertex adjustment fits DBH at 1.3 m (drawn diameters were 98.6–102.8% of target in the eleven test fixtures). As in the original forms, the crown base comes from the model. The recorded crown base feeds picking proxies. Independently moving the green crown would separate the wood and needles. The two Sitka needle materials both support reduced opacity. If the Sitka pack fails, the old Pass 7 trees appear and the console logs an error, as on base. Diagnostics and retry remain available. There is no player-facing warning.

## Wood and materials

The read-only workshop manifest is pinned in `assets/sitka_subtle.py`. Seven approved exports keep their stubs. CropReleased, ForkedB, BrokenTop and Habitat are derived here and were **not individually shown on the approved sheets**. Their old separate pegs were confined to trunk slot 1. The packer skips those triangles, keeps the crowns, fracture and fungus shelves, and fits workshop limbs to the retained bark. No source masters are included.

The packer bakes one 2- or 4-whorl variant from the 32-mesh set into each suitable trunk. It seats each limb at a bark section, following A's bow and one leg of ForkedB. Wolf and Forked lack the workshop's clear axial span and keep only their approved stubs. The baked sets repeat per shape and add no draw batch. They clear 2.3 m and end at least 7 cm below the needles in the tested fits. The original built-in trunk stubs stay as authored and reach about 22 mm on some shapes. The 4–19 mm target applies to the added sets.

The original radial adjustment opened tiny gaps at twig joints. Straight stems now scale the deadwood as a unit. On GentleSweep and ForkedB the DBH correction fades out from 2.8 to 4 model metres, before the off-axis limbs. The test joins packed triangles by shared coordinates and checks intersecting wood back to the stem. It measures the open base ring as twice the mean distance to its centre, in drawn millimetres. Side twigs are excluded from the diameter range. The last three forms absent at start use replays of all 246 real sizes. These measurements describe the rendered geometry.

| Shape | Added set mm | Built-in mm |
|---|---:|---:|
| CropInterior | 7.19–15.64 | 6.06–21.84 |
| CropInteriorB | 8.17–16.59 | 7.60–21.00 |
| Gentle Sweep | 7.24–15.23 | 6.76–18.94 |
| Heavy Side | 7.08–15.35 | 6.76–18.14 |
| High Fork | 7.81–15.69 | 6.62–18.24 |
| Wolf | — | 11.69–22.25 |
| Forked | — | 8.88–16.89 |
| ForkedB | 8.49–11.79 | — |
| CropReleased | 7.01–16.18 | — |
| BrokenTop | 7.72–17.41 | — |
| Habitat | 7.21–16.71 | — |

The pack grew by 3,551,091 bytes, from 5,715,274 to 9,266,365. Coarse uses its own UVs and 2,024,395 bytes of maps, including Rind and Rind_N at 512² and Spruce at 1024². The other ten shapes share the original four 1k maps once. Bark is the project's CC0 Pine Bark adaptation. Foliage and coarse textures are project procedural work. Live bark remains darker than the approved line-up, though closer than on base. The colour repair leaves bark and ordinary needles unchanged.

## Coarse crown colour repair

The workshop uses half the ordinary needle lighting for its coarse texture. The Stand Map now applies linear RGB multipliers of `[0.825, 0.91, 0.975]` to `sitkaforms-spruce` and keeps `[1.65, 1.82, 1.95]` on ordinary needles. In the eight fresh captures the coarse trees retain visible sprays and branches in the line-up and close-up, and the turquoise glow is gone in both stands.

The browser compares mean screen luma at seven pairs of coarse and ordinary crown interiors in the fixed Scenario 1 overview. Each patch is 16 × 36 pixels at 720p and 24 × 54 at 1080p. Approved render 03 is near 1.00. The test allows 0.88–1.12 for differences in texture filtering and lighting. The sample locations differ slightly from the independent review.

| Coarse / ordinary | Reviewed `1599d4951` | Repair |
|---|---:|---:|
| 1920 × 1080 | 1.330 (fail) | 1.034 (pass) |
| 1280 × 720 | 1.412 (fail) | 1.093 (pass) |

## What was checked

- Release build with pinned SDK 8.0.133 on PATH (the requested home executable was absent), 0 warnings and 0 errors. Module graph passed all 63 modules. Sitka pack regeneration, provenance and binary indexes passed. Workshop SHA-256 checks passed for all 55 entries before and after. Both reference DLLs retained SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- The repair passed all 15 targeted Node files, including all four Sitka tests, realistic trees, manifest, assets, stem joints and readiness. Replaying all 984 fits found zero loose pieces. All 14 pack hashes match the reviewed build. The table below was rechecked against base.
- Before the colour repair, Node passed 48 of 49 files. These cover all 45 `view25d-*/test-*.mjs` scripts, opening, preload, sward and the pack table (75 of 75 rows, 19 steps each). The sole failure was `test-mg-units.mjs` SP-U14, a source check on quick marks in unchanged `main.js`. Base and feature both passed 126/127. The readiness check now expects the three extra Sitka maps and passes 33/33 on both revisions with their respective totals.
- Sitka selection 16 checks including 283 historical vectors, forms 16, fallback 7, thin wood 11 shapes and 984 fits with zero loose deadwood pieces. Realistic trees 29, manifest 22, asset geometry 44, workshop payload 35, broadleaf 26, Scots pine assets 36, Pass 7 Sitka 27 and opening 47 all passed. With Sitka omitted from the scene fingerprint fixture, both builds returned identical preview (`72c454d4ffca6200d8fb20fe3bf8d6227a64c796ff172fcc1e90a0b9011821e3`) and plain (`6b31a23e20f3fc9116ede4c641cc154137ada8dc1a2b890271c1424fe63b167e`) hashes.
- Headless Chromium passed 19/19 checks per size after the repair. Only the new brightness check failed on the reviewed build at both sizes. Trunk and crown hit tests covered every shape, including points on A's bowed trunk and C's second leader. Hover, selection, Crop and Habitat rings, Fell ring and tint, unmark and re-mark, and year 0 to 1 worked. Crop and Habitat use coloured rings, with no separate crown tint in the base design. **Stand Inspection is hidden on both builds** by `STAND_INSPECTION_ENABLED`. The real adapter opened and closed the inspection layer on the chosen tree. The player-facing control remains unavailable.
- At both sizes, eight switches between year 1 and the eleven-tree test stand returned to the same geometry / texture / program counts and tracked WebGL buffer plus texture bytes each time. Year 1 gave 80 / 89 / 28 and 286,974,577 bytes. The test stand gave 81 / 92 / 28 and 286,843,269 bytes. These are allocation estimates, excluding driver overhead. Five rebuilds before and after advancing were also stable. Teardown left zero geometries and textures. No console, WebGL, CSP or request errors.
- Inspected all eight PNGs in `screenshots/`. Pair 01 puts workshop render 02 beside the live renderer with five spaced trees at reference sizes. The Stand Map looks slightly down against real ground and hedges. Pair 02 uses two closer views of those trees. Live crops retain native pixels. Pairs 03 and 04 are full captures of Scenario 1 and Working Mixed Forest (115 Scots pines, 291 Sitkas, 91 beeches and 87 sessile oaks). Each size was captured separately. No detached crown, stem gap, inverted shading or solid needle cards were apparent. The diameter bounds cover the reported sizes, with no guarantee for arbitrary custom dimensions.

## Frame time

These measurements predate the colour repair. The only rendering change was a material colour constant, so the timing comparison was not repeated.

`ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`. Scenario 1, same cameras, one browser at a time, alternating base and feature three times at each size. Pooled median milliseconds per frame, 15 warmup and 90 timed frames per visit after a 6.5 s wait for background uploads. Estimated texture allocation rose from 249 to 257 MiB.

| Viewport | Opening base | Opening feature | Field near base | Field near feature |
|---|---:|---:|---:|---:|
| 1920 × 1080 | 13.0 | 12.5 | 6.4 | 6.0 |
| 1280 × 720 | 13.9 | 11.0 | 5.9 | 5.6 |

An earlier 60-frame sample used a 1.2 s wait and caught different stages of loading. Opening medians went from 13.7 to 13.2 ms at 1080p and from 11.1 to 12.6 ms at 720p (+13.5%). The first runs at 720p had 163.7 versus 203.7 MiB of loaded textures. No regression over 10% persisted after warmup. Timing varied across runs, so these results do not establish a speedup.

## Recheck

From `Tools/MultiRackSitkaP1Lab`, with the pinned reference, read-only workshop, Linux Node and `PLAYWRIGHT` pointing to the existing Playwright entry module, choose a short empty scratch directory for `TMPDIR`.

```sh
export NODE_OPTIONS=--no-warnings MSBUILDDISABLENODEREUSE=1 CCF_ANGLE=gl
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -nodeReuse:false -p:UseSharedCompilation=false
node build/2d-gate/module-graph.mjs
assets=src/Ui/multi/map/view25d/assets
python3 -I -B "$assets/pack-sitka-forms.py" --check
python3 -I -B "$assets/binary_packs.py"
for test in tests/view25d-*/test-*.mjs tests/perf-2d-cold-load-20261226/view25d-{opening,packs-table}.test.mjs tests/polish-sweep-20261220/view25d-preload.test.mjs tests/wave3-25d-visuals-20261230/sward.test.mjs
do
  node "$test"
done
suite=tests/view25d-sitka-variations
for width in 1280 1920
do
  out="$TMPDIR/proof-$width"
  timeout 180s node "$suite/drive-sitka-forms-browser.mjs" "$out" --width "$width" --screenshots "$out"
done
node "$suite/test-thin-branches.mjs" "$out/sizes.json"
```

For timings use a disposable copy of the Wave 3 driver, omit its process polling, wait 6500 ms after opening and run under `timeout 180s` with `--scene s1 --mode bench --rounds 3 --frames 90`, both Release DLLs in base then feature order via `--build`, and each `--size` separately. No Unity or full simulation gates were run.

## Packed files

Every unchanged row has the same SHA-256 on both builds. All ten other generated geometry blocks and the grass renderer also match.

| Pack | Bytes | SHA-256 |
|---|---:|---|
| asset | 2,475,304 | `1475c4b8e0bdb8395897808e13d8e16c6b8b498f151d468c421f8d0799ff82b1` |
| beech | 8,582,306 | `98b422b66d6fcaaa4edecc95331299ddd8e89e8b67461dbecd56f9f6c22c57f8` |
| beechforms | 4,417,132 | `4cb19ba4fc911b8b400d4df5096a3927c1f9e976d287ee425cdf8b7a2c2abd33` |
| deadwood | 3,092,799 | `3732477c2a0c7d3e2e10915cd505ef85e9dd36c9d56f7b2bde59a12307dd0129` |
| ground | 2,814,589 | `7c989fd48d36d0373f2151a61fca7254f228cfc778484c47d2e1013becb1bd21` |
| hedgebank | 3,721,844 | `d8a0b7a33d22ab1bd64a1ee29fd4b05bd50cd7e661019f5689b3fedce4f2d942` |
| hedgerow | 4,869,827 | `10d18524570e504e6dbf732e42851603a569c363ebde3f0b49c91df6467105c8` |
| oakforms | 4,998,241 | `1940316dc8859d289df02f5a54f289e56e19160bb633aeabd1902929e804bec1` |
| pathroad | 5,535,290 | `5aee2bd85882a66755edef242409d9b6ccab0ab63db6a5d57a441e8e1e0ccacb` |
| pine | 3,279,801 | `bdebf3a78ae85210027894c87c5e162c1cbd4907628ea2e99b0735bace600db4` |
| regen | 2,564,472 | `3f136675a695fa97a09ac18ef45fcf93ac75ed6714802d0da8495517d513f3a6` |
| sessile-oak | 15,543,621 | `7a42061ce181c3407cfac628f54e8ae0fbefe361869b15650fa001a0e21de204` |
| sitka-spruce | 19,378,413 | `d83df7a4e047af81e6d6fc856e1c9f0925f471c14bed9ed5fef400de174d6f7d` |
| sitkaforms (base) | 5,715,274 | `ef7632b183505e8969e95b296c87d1dba333de71b1d87ff0868d2566bde33dd3` |
| sitkaforms (feature) | 9,266,365 | `7db30e027cf4bfc5141110d7c3fbb64806954831d89ffb34d8c0d5bb43d878c5` |

## Replaced Sitka inputs

These FBX sources were previously packed into the single Sitka binary. No standalone asset was deleted. The four shared maps and the separate Pass 7 fallback remain byte-identical.

| Previous model | Source bytes | Source SHA-256 |
|---|---:|---|
| sitka-crop-interior.fbx | 589,484 | `68942b59719a7ffec9dc857356c358816674eea047fea710c545d559fb5d645d` |
| sitka-crop-released.fbx | 576,988 | `a43e3ca3dcb57d7520741f7a398bee8c969120c5ea65f482ba9a7b2cdcdd4aee` |
| sitka-forked.fbx | 621,468 | `d16d7dedccbedd51d4a17c8d6f3289d41f0d6053215f1f4e846b189929371556` |
| sitka-wolf.fbx | 562,252 | `9f96fbd6d97cbdd7b0269d658e72d086f264e47ef3c0a85c1a0ac43464ab7f73` |
| sitka-broken-top.fbx | 568,796 | `0185cb95eb84a14e22374e58d01569c51db928b90e3390cf9fbd61962f9fc407` |
| sitka-crop-interior-b.fbx | 685,900 | `863230ccf73a9e539fbb13018e308eebec8490cc2115272cd2f3d6d56b3bf879` |
| sitka-forked-b.fbx | 624,156 | `38c67b458b6f4518f25bc89c3f7ed99e1043d416e781ed9f998e26fc7e5a27e1` |
| sitka-habitat.fbx | 686,300 | `5e41b0e4d7aecbe17c247986181334f7d45aab737c831aa776d470021d16f8e8` |
