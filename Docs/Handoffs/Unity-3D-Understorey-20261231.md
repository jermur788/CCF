# Woodland understorey in the rack walk · 31 December 2026

**Builder handoff for visual review.** Local branch `feat/unity-3d-understorey-pack-import-20261231`, base and context `6d148b4fa04f0e1db1146a2c110424b8d9441f20`. The tested and built code is `4d94961e32d1792696435d46b524a81d1872c7e1`. Only this note follows it. Publication, independent review and laptop qualification remain with the coordinator. No installation or merge. The owner decides whether to accept the look.

## Changes and limits

The three prefabs are RackUndergrowth, Bluebell and Sorrel. All retain their GUIDs. Eight original FBXs and six PNGs from `3d-woodland-floor-understorey-20261231` plus import metadata and two new materials live under Art/RackUndergrowth. The 14 files match the source byte for byte. All 167 entries passed in the workshop manifest with SHA-256 `b4d1e75c7bffbd9580d60b6181d51bbd08ba8223d5b28f3db3feb94f067998f7`. The workshop's `reports/PROVENANCE-AND-LICENCES.md` records original models, generated textures and CC0 source material. Old sources remain. The net asset and code increase is 18,569,615 bytes.

| Rack kind | Source suffix | Triangles | Observed scale | Upright height (m) |
| --- | --- | ---: | ---: | ---: |
| BrackenRise | `bracken_clump_b` | 792 | 0.543–1.051 | 0.413–0.800 |
| BrackenSpread | `bracken_patch_a` | 1188 | 0.541–0.842 | 0.514–0.800 |
| FernVase | `fern_rosette_a` | 618 | 0.844–1.231 | 0.452–0.659 |
| FernFan | `fern_rosette_b` | 692 | 0.722–1.210 | 0.428–0.718 |
| BrambleArch | `bramble_patch_a` | 1242 | 0.540–1.009 | 0.412–0.770 |
| BrambleEdge | `bramble_edge_b` | 828 | 0.549–1.222 | 0.316–0.704 |
| Bluebell | `bluebells_drift_a` | 900 | 0.800–1.140 | 0.251–0.358 |
| Sorrel | `woodland_flowers_b` | 744 | 0.810–1.140 | 0.141–0.198 |

Scales come from player placement logs rounded to 0.001 (0.01 for flowers). Heights use those scales times the Unity mesh heights before tilt and distance fading. BrambleEdge is new. RackUndergrowthSites uses uniform scale, limited by 0.7999 m divided by each height, with a tighter bound for leaning leaves. Roots exclude trailing tips. Reject a pivot buried 8 cm or more and keep leaned tips clear of wheels. RackFloorCues charges each fitted clump π × (0.8 × reach)² against reported area. This is a visual approximation. Space for seedlings, tracks and trunks still takes priority. In the thick gap the bracken estimate rose from 231 to 300 m² and bramble from 229 to 272 m² against 419 m² each requested.

RackUndergrowth and RackMixedFlora use single-part plants. Fronds serves bracken and fern, Hedgerow serves bramble and flowers. Ring cover reuses the visible low clumps. Both materials use white tint, small brightness variation, imported normals and tangents, double faces, instancing, sRGB base with coverage-preserving mips at 0.50, linear OpenGL normals and linear roughness. The six low clumps now shrink over 21–30 m. Their shadow range stays 11 m. No changes to the shared shader, other plant models, simulation, saves, Stand Map, scenes, packages or settings.

**Shader finding.** An isolated Unity Vulkan render probe disproved the assumed zero UV4. On all eight meshes, missing colour read white and TEXCOORD3 matched UV0. Both materials returned zero for `_PruneCut`, so the only branch that uses this input stays disabled. See `proof/uv.txt`. The temporary probe was removed.

## Verification

- First added tests in `b83c4bb30`, then fixed the numeric types and interior cells of the test input in `9497f35bd`. Before art or feature changes, `logs/redwire/editmode-*/results.xml` records five failures. There were two mesh parts, no edge bramble, a 0.914 m clump, a 0.204 m foot where 0.511 m was needed and 76.8% of target bracken cover. Imported art in `1dd91d20c`, fitted it in `a22896994` and added the eight-mesh hill check in `4d94961e3`.
- Unity 6000.6.0f1 on Linux, `CCF.RackWalk.AutoCompetitors` set to 0. Run all EditMode and PlayMode tests in Test Runner. Final results in `logs/qualified` were 1,164 and 17 passed respectively, zero failures or skips. All 1,158 and 17 prior names survived. All 272 compiler warnings matched the baseline. The hill test checks actual transformed roots and highest vertices at 52 candidate points per model.
- Updated six old tests in RackUndergrowthTests, RackModelTests and RackRegenerationTests. `SceneryIsMatteInstancedAndHasNothingToAimAt` uses each height limit and effective textured roughness. `EveryImportedModelAndTextureIsUsed` requires exactly the two retired flower models to be unused. `AContradictoryCellDoesNotTakeItsOnlyNeighbourWithIt` centres both brambles because a wide one can miss this small fixture. `TheFixtureKeepsTheSamePlantsAndStylesWithOrWithoutFloorLight` pins 77C568F5 in place of 2F3A8790 for the changed indices, placement and tint. `BrambleAndBrackenStandOnlyWhereTheEngineHasThem` checks both bramble forms for positive cover. `DecorationNeverContradictsTheReport` checks both for exclusion.
- The private display and shared lock were used for launches. An early supervisor termination released the lock while an Editor was still alive, briefly overlapping a baseline walk. Discarded interrupted work, stopped the orphan and repeated the affected captures and complete suites under managed jobs. Restored the known stump material rewrite after byte comparison. The build reported an unrelated external B07 pack checksum difference with required inputs present.

## Player evidence

External evidence root `understorey-import-20261231`. Linux x64 build `build/CCF-S1-20261231-L01-4d94961-Linux-x64` has 187 files, 2,036,706,875 bytes, up 27,737,714 over supplied L04-af6f448. Sorted folder SHA-256 is `ba2c2c2581b624932073bf8d616b00d86dfeb802efb5f18dcfd342f09c93dbe1`. The executable SHA-256 is `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`.

See `proof/a.jpg` through `proof/g.jpg` at both sizes, original PNGs in `shots`, and camera inputs, snapshots and logs in `play/runs`. Distances are horizontal to the labelled sites. Walking input produces small pose differences. A and F include live cover and a separate compatibility case. A local relay omitted the optional regeneration field for that case only, since complete cover reports suppress decorative ferns.

Start with B for the stiff upright leaves on edge bramble, and E for readability. In the year-five gap, approach tree 99 from the south to about 3.5 m, aim, press C and left-click. Check the blue paint and comparison rings, then return to Stand Map with F10. C shows a displaced flower patch and both flowers by a log. The mixed stand has 23 bluebell and 44 sorrel sites, previously 30 and 46. D includes a 33.95° slope. G shows the largely bare Sitka interior.

All 44 evidence walks returned to Stand Map without exceptions. Repeated layouts matched per stand and build. All logged live bracken and bramble centres had positive cover of the correct kind. No floating roots, wheel overlap, broken leaf edges, colour faults, aim obstruction or extra ring or paint loss were apparent. The gap looks brighter and denser. The walk-away samples thin toward 30 m without an obvious abrupt cutoff. Overlap and stepwise sampling limit the shimmer check. Paired cameras differ by up to 0.40 m at fixed sites and 0.56 m on the walk-away. See `proof/check.txt` and `proof/pairs.txt`.

## Desktop performance

Fedora, i5-8500, Intel UHD 630, Vulkan. Each pair reads before → after. Two alternating pairs per fixed view, six seconds each, pooled after warm-up. P95 marks the slowest 5% threshold. Counts are stand and buffer placements before culling. The four fern and flower kinds in this pack were absent in these three stands. The frame medians count direct Vulkan draw commands and estimate submitted triangles from vertex or index counts times instances divided by three, across passes including shadows. They exclude indirect calls and assume triangle lists.

| View | Frames | Median ms | P95 ms | M triangles | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gap 1080p | 99 → 98 | 106.65 → 107.60 | 107.87 → 108.25 | 11.39 → 9.91 | 784 → 749 |
| Ordinary 1080p | 107 → 108 | 99.02 → 98.60 | 100.30 → 99.38 | 6.97 → 6.65 | 767 → 741 |
| Closed 1080p | 86 → 85 | 120.82 → 121.60 | 122.63 → 124.00 | 8.55 → 8.33 | 816 → 793 |
| Gap 720p | 150 → 151 | 72.87 → 72.78 | 73.08 → 73.78 | 11.39 → 9.91 | 783 → 748 |
| Ordinary 720p | 157 → 157 | 70.43 → 70.14 | 70.66 → 70.93 | 6.97 → 6.65 | 767 → 741 |
| Closed 720p | 110 → 112 | 95.52 → 95.80 | 97.38 → 96.87 | 8.55 → 8.33 | 816 → 793 |

| Stand | BrackenRise | BrackenSpread | BrambleArch | BrambleEdge |
| --- | ---: | ---: | ---: | ---: |
| Gap | 209 → 290 | 169 → 214 | 235 → 80 | 0 → 144 |
| Ordinary | 47 → 85 | 41 → 39 | 68 → 18 | 0 → 33 |
| Closed | 31 → 59 | 27 → 27 | 50 → 14 | 0 → 26 |

The largest median increase here was 0.95 ms, under 1% in that view. No further distance cuts were warranted on this PC. Extract `proof/benchmark.tar.gz` and follow `BENCH.md` to repeat with `bash bench`, then `python3 speed.py`. Use the two player folders, Stand Map `22b7c2639ded816f79a1f3ac1d910fe828f5a6b5`, .NET 8.0.133 and the pinned core. The 1.0 ms criterion belongs to the laptop. Windows and the GTX 980M remain untested.
