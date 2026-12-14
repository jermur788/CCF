# Independent review, Round 2

Sitka Spruce Pass 6 and Sessile Oak Pass 4, including the Option (a) open-grown crown scaling repair.

| Ref | Verified commit |
| --- | --- |
| Feature under review | `8f5102670bf388813cbfa9e003e5104b7c857d02` |
| Feature parent | `fa1eacc86051765603e3dc646a733188ed8d81f8` |
| Integration base | `35b967416fe14af67156080b1656db720947715b` |
| Main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Round 1 review | `6426c6bbad312b2a39b0b4e8b09c56af4c4f51af` |

The four origin tips and the feature parent matched after fetch. The supplied checkout reported extensive pre-existing changes, so verification used a clean, sparse Linux checkout. The review branch tracks its existing remote branch and the review merge retains both the Round 1 history and the exact feature commit. The tree difference from the feature is this review document.

## Round 1 findings

1. **Open-grown oak picking is still blocking.** The original missed-wood case is fixed. An independent Three.js ray sweep picked `OA-Y25-G3` on all **76/76** rays that intersected opaque crown wood outside engine radius plus 0.15 m. The downward ray from scene `(0.3, 30, -17)` intersects opaque oak wood at `y = 7.2207 m` and now resolves to that oak. Its pick radius and asset record both report **2.4702 m**, and the asset record retains **0.73 m** in its engine dimensions. The render-side hover placement, contact shadows, and overlay occlusion use the widened display radius. Form selection still passes engine `crownRadiusM` to `oakGrowthFormAt`, which uses the existing 3 m minimum. `rackExposedEdges` still uses rack polygons and outward probes, and adjoining edge segments still stay woodland. There are no simulation-source changes. The woodland oak and open beech radius tests, Sitka picking checks, and Scots pine picking suite passed.

   The added `open-oak-crown:pick-proxy` at `geometry.js:7920` is a closed ellipsoid. Both selection and hover take the nearest raw mesh hit in `adapter.js:824` and `adapter.js:897`. In a flat 60 m rack, keep the oak at world `(1.5, 16)` with `H = 10.79 m`, `B = 4.10 m`, `DBH = 10.9 cm`, and `R = 0.73 m`. Place a living beech at `(3.1, 15.4)` with `H = 5 m`, `B = 2 m`, `DBH = 18 cm`, and `R = 0.55 m`. In scene coordinates, cast from `(-7.854451, 29.786128, -20.877226)` along normalised `(0.4, -1, 0.2)`. The ray misses **every rendered oak triangle**, including foliage cards, and intersects visible beech wood at `y = 3.1796 m`. The repaired picker returns the oak because its invisible ellipsoid intersects at `y = 9.8439 m`. The exact feature parent picks the beech at `y = 3.5577 m` on the same ray. The repaired build also picks the beech when only the new proxy is omitted from the intersection list. Two additional layouts reproduced the interception on a vertical ray and an oblique ray from the other side. Require the widened pick to resolve visible oak crown wood while preserving the nearest visible neighbour through gaps.
2. **U06 default Node 22 heap failure is resolved.** All **11** cache-isolated cases ran as serial child processes using the running Node executable and inherited `NODE_OPTIONS=--no-warnings`. A source comparison matched all **27** readiness assertion bodies to the parent after indentation normalisation. All 27 passed, and the four provenance guards for texture count, URI-length uniqueness, and collisions also ran and passed. Each child has its own import cache, and the parent checks each exit, the named receipt and the aggregate assertion count. The full offline Linux slice runner passed **30/30** with no heap override.

## Additional blocking finding

The unchanged module-graph checker at `build/2d-gate/module-graph.mjs:97` constructs large strings one character at a time. On native Linux Node **22.22.1** with `NODE_OPTIONS=--no-warnings`, it passes on the integration base and exhausts the default V8 heap on the repaired feature. Native Linux Node **26.13.1** also exhausts its default heap on the feature. Windows Node **26.13.1** completes on the same checked-out feature and reports **46 modules**, all reachable, acyclic, and **1 module script tag**. The Linux failure is separate from U06 and reproduces using the requested module-graph command. The source grows from **50,022,436 bytes** on the integration base to **72,332,695 bytes** on the feature. Restore the native Linux graph check under the default heap while retaining its validation coverage.

## Verification

| Check | Independently observed result |
| --- | --- |
| Release build of `src/Ui/SitkaP1.Ui.csproj` | PASS, .NET SDK 8.0.134, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | Windows PASS, 46 modules and 1 module script tag. Native Linux Node 22 and 26 default-heap FAIL on the feature. Linux Node 22 PASS on the integration base. |
| `pack-trees.py --check`, workshop inputs | PASS, 13/13 |
| `pack-trees.py --check`, carry | PASS, 13/13 |
| Byte-identity checker, integration base versus worktree | PASS, 19/19. Includes 8 non-TREES blocks, 18 asset blobs, 5 vendor blobs, unchanged surround and turntable, and carried beech models, materials, textures and provenance. |
| `test-realistic-trees.mjs` | PASS, 28 reported assertions |
| `test-beech-pass4-r6.mjs` | PASS, 29 reported assertions |
| `test-sitka-pass6.mjs` | PASS, 19 reported assertions |
| `test-oak-pass4.mjs` | PASS, 23 reported assertions |
| `test-scene-material-reuse.mjs` | PASS, 17 reported assertions |
| `test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 35 reported assertions |
| `test-tree-manifest.mjs` | PASS, 22 reported assertions |
| `test-scots-pine-adapter-readiness.mjs` | PASS, 27 reported assertions across 11 isolated cases, plus 4 provenance guards |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence-dir>` | PASS, 30 passed and 0 failed on native Linux Node 22.22.1 with `NODE_OPTIONS=--no-warnings` and the default heap |
| File fence and `git diff --check` | PASS, 19 changed paths in feature range. Two handoff paths, five view25d production paths, and twelve test paths. No whitespace errors in feature or review diff. |
| Privacy scan | Zero personal names or host paths found in the candidate diff or this report. |
| Workshop hashes | 4/4 Sitka and 11/11 oak export-manifest entries passed. Recursive before/after hashes matched for all 431 files, 185 Sitka and 246 oak. |
| Pinned `.p0ref` | All three copied files match the source. DLL SHA-256 matched before and after at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |

Live Edge, WebGL rendering, overdraw and frame time remain unverified. The packet excluded `js-reconstruct.mjs`, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, the full `2d-gate.sh`, Unity, and live browser driving. Verification started no server or browser and made no requests to the protected ports.

INTEGRATION DECISION: NEEDS CHANGES
