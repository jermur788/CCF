# Independent review, Round 3

Sitka Spruce Pass 6 and Sessile Oak Pass 4, including the Option (a) open-grown crown scaling repair. Executed by `codex_3/gpt-6.2-sol/high`.

| Ref | Verified commit |
| --- | --- |
| Feature under review | `978d330a30b01460b38d447244da8c29c95ad95c` |
| Feature parent | `8f5102670bf388813cbfa9e003e5104b7c857d02` |
| Integration base | `35b967416fe14af67156080b1656db720947715b` |
| Main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Round 2 review | `920c4378b05e18badea47a2de560e7b4bc98a9be` |

All four origin tips and the feature parent matched after fetch. The review merge retains the Round 1 and Round 2 history and the exact feature commit. The tree difference from the feature is this review document.

## Finding dispositions

1. **Open-grown oak picking resolved in the widened crown.** The widened ellipsoid `open-oak-crown:pick-proxy` is absent from the source and scene pick list. The open oak's rendered opaque `M_OakBranch` crown batch joins that list. Its lookup, instance count and bounds are updated together when `setHidden` rewrites the batch. The independent probe hid the first of two open oaks, verified the other reindexed to instance 0 and still picked correctly, then restored both.

   The probe used the first raw mesh intersection and instance lookup, matching both click and hover in `adapter.js`. All **76/76** downward rays from the 0.10 m grid that hit opaque crown wood outside the engine radius plus 0.15 m picked `OA-Y25-G3` on that same rendered batch. The exact ray from `(0.3, 30, -17)` picked the oak at `y = 7.2207 m`. Hover used the **2.4702 m** display radius and the asset record retained the **0.73 m** engine radius. Woodland oak, beech, Sitka and procedural birch each picked through their existing proxy paths. Scots pine U04 passed all **13** assertions.

   All **3/3** Round 2 beech-through-gap rays missed every rendered oak triangle, hit rendered beech wood and selected the neighbouring beech. The results below use the Round 2 beech ID and the oak at world `(1.5, 16)`.

   | Ray | Origin | Direction before normalisation | Beech world X/Z | First pick Y |
   | --- | --- | --- | --- | --- |
   | Vertical | `(3, 32.4, -14.1)` | `(0, -1, 0)` | `(3, 14.1)` | `4.9349 m` |
   | Oblique | `(-7.854451, 29.786128, -20.877226)` | `(0.4, -1, 0.2)` | `(3.1, 15.4)` | `3.5577 m` |
   | Opposite-side oblique | `(3.1, 31.1347885566, -6.9795634330)` | `(0, -1, -0.3)` | `(3.1, 15.6)` | `3.7557 m` |

   The ordinary engine-radius crown proxy remains part of picking. A separate 225-ray sample around the trunk returned the same **18** engine-proxy picks through gaps on both the original feature `fa1eacc86051765603e3dc646a733188ed8d81f8` and the Round 3 candidate. The gap result above applies to the reported widened-crown defect and its three reproducers.

2. **U06 default-heap failure remains resolved.** Linux Node 22.22.1 completed **27** readiness assertions across **11** isolated child processes and the **4** parent provenance guards. The complete Linux offline slice ran with the default heap.

3. **Module-graph default-heap limit remains reproducible on Linux.** The same scanner blob appears on the integration base and candidate. Its character-by-character string construction in `build/2d-gate/module-graph.mjs:97` reaches the V8 heap limit on the candidate's **72,331,852-byte** `geometry.js`. The integration base's **50,022,436-byte** file passed on Linux Node 22.22.1 at its default heap. The candidate exited 134 with JavaScript heap exhaustion on Linux Node 22.22.1 and 26.13.1 at their default heaps. Windows Node 26.13.1 at its default heap and Linux Node 22.22.1 with `--max-old-space-size=4096` passed the same graph validation. This is a non-blocking caveat for this packet because both required graph runs passed and the default-heap offline slice passed. The owner packet's Section 4 excludes `build/2d-gate/module-graph.mjs`. Reducing the scanner's allocation belongs in the follow-up with that file in scope.

## Verification

| Check | Independently observed result |
| --- | --- |
| Release build of `src/Ui/SitkaP1.Ui.csproj` | PASS, .NET SDK 8.0.134, 0 warnings, 0 errors. Build artifacts directed to a scratch directory. |
| Module graph | PASS on Windows default heap and Linux Node 22.22.1 with 4 GiB old space. Each run reported 46 modules, all reachable, 0 cycles and 1 module script tag. Both Linux default-heap candidate runs exhausted V8's heap. |
| `pack-trees.py --check`, workshop inputs | PASS, 13/13. Rebuilt Sitka and oak from the workshop exports and carried beech. |
| `pack-trees.py --check`, carry | PASS, 13/13. Both modes reproduced the 44,381,999-byte TREES block. |
| Byte-identity checker, integration base versus worktree | PASS, 19/19. Includes 8 non-TREES blocks, 18 asset blobs, 5 vendor blobs, surround and turntable, and carried beech models, materials, textures and provenance. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence-dir>` | PASS, 30/30 suites, 0 failures on Linux Node 22.22.1 with `NODE_OPTIONS=--no-warnings` and the default heap. U04 reported 13 assertions, U06 27, U18 28, U27 19, U28 24, U29 29 and U30 17. |
| `test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 35 reported assertions. |
| `test-tree-manifest.mjs` | PASS, 22 reported assertions. |
| File fence and `git diff --check` | PASS, 19 changed paths in feature range, 0 out of fence. Two handoff paths, five production paths and twelve test paths. Zero whitespace errors. |
| Privacy scan | Zero personal names and host paths found in the candidate changes or this review. |
| Workshop hashes | 4/4 Sitka and 11/11 oak export-manifest entries passed. Recursive before/after hashes matched for all 431 files, 185 Sitka and 246 oak. |
| Pinned `.p0ref` | All three copied files match the source. DLL SHA-256 matched before and after at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |

Live Edge, WebGL rendering, overdraw and frame time remain unverified. The packet excluded `js-reconstruct.mjs`, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, the full `2d-gate.sh`, Unity and live browser driving. Verification started no server or browser and made no requests to the protected ports.

INTEGRATION DECISION: APPROVE
