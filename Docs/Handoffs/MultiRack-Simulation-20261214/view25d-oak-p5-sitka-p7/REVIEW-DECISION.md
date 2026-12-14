# Independent Review Decision • Sessile Oak Pass 5 & Sitka Spruce Pass 7 (view25d)

Independent cross-family review (Gemini 4 Neon, medium) of `feat/multi-2d-oak-p5-sitka-p7-assets-20261214`. No product code edited.

## Refs reviewed

| Ref | Commit |
|---|---|
| Base (`origin/integration/2d-sim` at cut) | `3d5777d3fef1e70a89c59ba29d0dbd10b640d04d` |
| Feature HEAD (`feat/multi-2d-oak-p5-sitka-p7-assets-20261214`) | `86967843a013157f8f28ca42c688d7fe4e6aa0e5` |
| Feature code commit | `44087ecfe71e92de22ec48fc89141b5210ebad79` |
| `origin/main` (verified untouched) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| `.p0ref/SitkaLab.Core.dll` SHA-256 (verified untouched) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Checks reproduced

| Check | Result |
|---|---|
| Workshop `sha256sum -c SHA256SUMS.txt` (oak P5, Sitka P7) | PASS (oak 7/7, Sitka 8/8) |
| `pack-trees.py --check` (both workshops) | PASS (13/13; TREES 58,145,551 B, sha256 `8b3f09888fc30630...`; beech carry pin `df2ade1f...` intact) |
| `pack-trees.py --check` (carry-only) | PASS (13/13) |
| `pack-trees.py --oak-pass 4 --sitka-pass 6 --check` against base `3d5777d3` | PASS (13/13; reproduces locked TREES sha256 `a6199bae92172b5d...`) |
| Independent byte-identity vs base `3d5777d3` | PASS (7/7 non-TREES blocks `ASSET`, `GROUND`, `PINE`, `HEDGEROW`, `HEDGEBANK`, `DEADWOOD`, `REGEN` byte-identical; 12 deduplicated PNGs in TREES, 4 per species) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false -nodeReuse:false` | PASS (0 warnings, 0 errors) |
| `node build/2d-gate/module-graph.mjs` | PASS (46 modules, acyclic, 1 module script tag) |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS (35/35 assertions; 0 protrusions; woodland oak 4.995 m <= 6.87 m; `surround.js` untouched) |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | PASS (44/44 assertions) |
| `tests/view25d-tidy/test-tree-manifest.mjs` | PASS (22/22 assertions) |
| `tests/view25d-slice/test-oak-pass5.mjs` (U28) | PASS (25/25 assertions; cutoff 0.50, `OPEN_OAK_MAX_CROWN_STRETCH` 1.25, 113/113 crown-wood picks) |
| `tests/view25d-slice/test-sitka-pass7.mjs` (U27) | PASS (20/20 assertions; cutoff 0.45, 16 edge +X outward, cold-mount deadwood guard) |
| `tests/view25d-slice/test-oak-sitka-joints.mjs` (U31) | PASS (30/30 rings across 5 forms; max gap 0.000213 m vs 20.794 m unfitted) |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh` | PASS (31/31 suites, 0 failed) |
| File fence (`git diff --name-only`), whitespace (`git diff --check`), privacy grep | PASS (18 allowed paths only, `surround.js` untouched, clean diff, 0 privacy hits) |

## Technical assessment

- **Stem-joint morph fitting:** Algebra in `geometry.js` (`prepareStemJoint` + `stemMorph`) exactly matches `Crown` world-space ring coordinates under independent Trunk/Crown scaling, lean (`assetQuat`), and asymmetric horizontal crown variation, while keeping the `-0.05 m` buried foot fixed. All five oak P5 / Sitka P7 forms have `stemJointM >= crownBaseM` (oak interior 6.75 / 6.75 m, open 2.00 / 1.938 m; Sitka interior 8.3312 / 8.10 m, edge 2.7715 / 1.68 m, open 0.969 / 0.29 m), so target joint height stays strictly positive. `turntable.js` propagates `stemMorph` across solid, ghost, faded, and trunk-peek batches and includes the exact vendored Three.js GLSL3 morph chunks (`morphtarget_pars_vertex`, `morphinstance_vertex`, `begin_vertex`, `morphtarget_vertex`). `buildHedgerowTreesLayer` sets neutral `[0, 0, 0]` weights on uniformly scaled hedgerow oaks. `InstancedMesh.dispose()` frees `morphTexture` in all three layers.
- **Declared deviations:** Connected-stem DBH measurement at 1.3 m (using `Crown` for open Sitka where `stemJointM = 0.969 m`), one additional Sitka draw batch per displayed form (separate `Crown` branch wood), and packed-reference verification for the locked P4/P6 fallback are all sound and properly pinned.

## Findings

- **F-01 (minor)** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:11868-26071`: `geometry.js` grew from 70,259,439 to 86,095,773 bytes (+15.84 MB; TREES block is 58.15 MB), leaving only ~13.9 MB of headroom below GitHub's 100 MB single-file hard push limit (and well past the 50 MB warning threshold). Acceptable for this lane since splitting payloads was out of scope, but externalising generated tree payloads into separate served modules (following `paths-road.js`) should be prioritised before the next high-detail asset addition.
- **F-02 (nit)** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:4552-4565` & `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:1742-1770`: `prepareStemJoint` morphs positions without morphing normals (minor shading taper distortion possible on extreme aspect ratios), and `GHOST_ID_VERTEX` GLSL3 morph compilation is verified statically against vendored Three.js chunks rather than in a live WebGL2 driver. Confirm both during visual/browser review.

## Not verified (excluded by fast-check lane)

Browser drive, headless Chromium / WebGL2 GPU rendering, visual inspection, FPS/frame-time profiling (including the extra Sitka branch draw batch), `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity, and P0 rebuild.

## Verdict

Zero blockers and zero majors. All accepted requirements, byte-identity checks, hedgerow clearance, fallback pins, and file-fence constraints pass.

INTEGRATION DECISION: APPROVED
