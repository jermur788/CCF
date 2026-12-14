# Independent review of sunny-day lighting, summer haze, Builder unlock and module graph

- Round 2 reviewer `codex/gpt-6.2-sol/high`, independent of the `antigravity/gemini-4-neon/high` implementation.
- Reviewed feature `cef1aad7fe4bacccf62353b7fdb202beadc8b23d`.
- Integration base `4bc0fddd88b6d1eff085f60077e44749754d6087`.
- `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- Project context `62e39ec621e38a84030c08b35a171e297056c9ed`.

## Round 1 finding and repair

Round 1 review `e2be0952acdc9ff22a8f7f5a296d6945f902a364` returned `NEEDS CHANGES` on feature `776e9104e67b6ce349992a2fbb87a35106036a46` despite passing all nine required gates. Under `[3.40, 3.85, 2.95]` and 2× focal tint, selected open-grown oak reached linear max-RGB p99 of `1.009` at 90° and `1.013` at 180°, exceeding the `1.0` clipping threshold. Repair 1 changes the oak foliage multiplier to `[2.55, 2.95, 2.25]`, pins it in the realistic-tree test, and updates the builder handoff and routing ledger. The four-file repair leaves the oak branch multiplier and focal selection factor intact.

## Independent r180 Lambert probe

The probe decoded the two shipped foliage meshes from `TREES` (`sessile-oak:mature:0` and `sessile-oak:open:0`), including positions, UVs, normals and `COLOR_0`. It used the shipped colour and normal atlases, repeat-wrapped base-level bilinear sampling with sRGB decoding before colour filtering, the `0.50` alpha cutout, double-sided tangent-space normals, and the sunny hemisphere, sun and fill at 100% brightness. It used the default 40° polar and 22° azimuth camera angles. It evaluated 36 equal-area subtriangle centroids per triangle and separately used a 36-point barycentric grid including triangle edges and vertices. These CPU samples carry equal weight and omit occlusion, mip selection and screen coverage.

| Yaw | Woodland 1× p99 | Woodland 2× p99 | Open-grown 1× p99 | Open-grown 2× p99 |
| ---: | ---: | ---: | ---: | ---: |
| 0° | 0.3599 | 0.7198 | 0.3679 | 0.7358 |
| 90° | 0.3601 | 0.7202 | 0.3793 | 0.7586 |
| 180° | 0.3615 | 0.7231 | 0.3778 | 0.7555 |
| 270° | 0.3541 | 0.7083 | 0.3672 | 0.7343 |

The centroid run matched the handoff's alpha-passing sample counts of 125,714 woodland and 159,780 open-grown per yaw. The vertex-inclusive run matched its 83,444 and 106,250 counts, respectively, and reached peak repaired p99 of `0.3793` / `0.7587` for woodland and `0.3971` / `0.7943` for open-grown at 1× / 2×. With the Round 1 multiplier, the same vertex-inclusive run reproduced open-grown focal p99 above 1.0 at 90° (`1.0366`) and 180° (`1.0214`).

All 32 repaired mesh, yaw, tint and sampler combinations satisfy `p99 < 1.0`. The independent peak values differ slightly from the builder's reported `0.3792` / `0.7584` centroid and `0.7927` vertex-inclusive focal values. Those figures describe the builder's probe. The centroid run measured `0–4` samples above `1.0` per mesh and yaw at 1× and `342–567` at 2×, matching the handoff's reported ranges. The measured margin closes the Round 1 finding. Player-visible clipping and species balance still require live rendering to assess.

## Scope and implementation audit

- The feature diff from `4bc0fddd` matches the 12-file fence. Direct comparisons against the base and Round 1 feature confirmed all eight generated blocks byte-identical, including `HEDGEBANK`. The `TREES` packer verified 44,381,999 bytes and SHA-256 `f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2`. The changed material and commit messages contain no personal names or host paths.
- The mounted light rig uses hemisphere, sun and fill intensities `1.35`, `3.15` and `0.42`. Realistic trees retain matte Lambert shading and vertex colours, and cloned oak and beech hedgerow materials pick up their source tints. Both haze paths, scene background and clear colour agree on `#e9eef0`. The offline layout and lifecycle checks cover the shorter reach, gateway and road clearance, and resource disposal.
- The shipped Builder flag remains false. The menu and Builder click path evaluate the current query. `?unlock=builder` and `?unlock=1` use the temporary override without writing browser storage. Normal Scenario 1 completion still uses its permanent unlock record.
- Both module scanners collect slices and masks and join once. Their output matched the base on 42 shipped non-vendor modules excluding `geometry.js` and seven well-formed examples. The default-heap graph covered the full module set, including `geometry.js`. The handoff correctly describes the EOF padding difference for trailing escapes and unterminated comments. Its phrase “all well-formed JS inputs” is broader than the scanners support. For example, `const pattern = /"/; // backslash \` is valid JavaScript, and both scanners' string-masking paths misread the regex quote as a string opener. The repaired scanner stops at EOF while the base emits an extra space. This inherited lexical limitation does not affect the shipped graph.

## Reproduced gates

All nine requested gates exited 0 on Linux. Commands ran from `Tools/MultiRackSitkaP1Lab`. The slice runner used an external evidence directory and `SKIP_DRIVE=1`.

| Gate | Independent result |
| --- | --- |
| Release UI build | .NET SDK 8.0.133, 0 warnings, 0 errors |
| `module-graph.mjs` | Node v26.15.0, default heap with `NODE_OPTIONS=--no-warnings`. 46 modules, acyclic, all reachable from `main.js`, one module script tag. Elapsed 4.17 s, peak RSS 452,440 KiB during concurrent gates. |
| `pack-trees.py --check` | 13/13 checks passed |
| Builder unlock parity | 21 passed, 0 failed |
| Demo 1 Builder | 47 passed, 0 failed |
| Hawthorn, oak and beech hedgerows | 35 assertions passed |
| Tree manifest | 22 assertions passed |
| Native Linux 2.5D slice | 30 passed, 0 failed. U01 31, U02 8 finite bearings + 5 non-finite defaults + sloped normal verified, U03 33, U04 13, U05 17, U06 27, U07 9, U08 35, U09 35, U10 27, U11 15, U12 9, U13 27, U14 136, U15 151, U16 41, U17 30, U18 29, U19 19, U20 26, U21 25, U22 18, U23 15, U24 48, U25 88, U26 205, U27 19, U28 24, U29 29, U30 17. |
| Diff check and pinned reference | Clean base-to-feature diff. The read-only `.p0ref/SitkaLab.Core.dll` matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |

The supplementary hedgerow deblob test passed 44 assertions. Logs and per-yaw probe results are in the external Verification entry `Multi2D-SunnyLightingIndependent-R2-20261214.Md1KLBp4`.

The review ran without opening a browser, WebGL or Unity, contacting protected ports, or rebuilding the pinned reference. It stops before merge. Dashboard publication remains unverified.

INTEGRATION DECISION: APPROVE
