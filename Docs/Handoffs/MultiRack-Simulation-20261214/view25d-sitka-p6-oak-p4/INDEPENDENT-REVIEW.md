# Independent review of Sitka Spruce Pass 6 and Sessile Oak Pass 4

- Feature `fa1eacc86051765603e3dc646a733188ed8d81f8`
- Integration base `35b967416fe14af67156080b1656db720947715b`
- Main `bdeb6a324acaf4129c10fb0846faac8b64974360`

All three origin refs matched after fetch. The feature diff reports 18 files, 9,610 insertions and 3,821 deletions with rename detection. The file fence passed for all 19 paths when the old and new names of the renamed test were counted separately. The review commit contains this document only.

## Blocking findings

1. **The displayed open-grown oak can intercept the view while the picker returns ground.** The option (a) scale at `geometry.js:7155` widens the drawn crown, but the pick proxy at `geometry.js:7125` keeps the engine radius. Only pine among the supplied living trees contributes rendered bark to the pick list. In a one-tree rack fixture with tree `OA-Y25-G3` at world `(1.5, 16)`, `H = 10.79 m`, `B = 4.10 m`, DBH `10.9 cm` and `R = 0.73 m`, the drawn crown radius before the existing axis variation is `2.4702 m`. A downward ray from scene `(0.3, 30, -17)` intersects opaque crown wood at `y = 7.2207 m`, returns zero tree hits and returns one ground hit. The same ray on the base returns zero branch hits, zero tree hits and one ground hit. On a 0.10 m grid outside the engine radius plus 0.15 m, all 76 rays that hit opaque crown wood missed the tree pick proxy. The oak test at `test-oak-pass4.mjs:411` picks down through the trunk axis and therefore passes. Carry the open oak's drawn extent into its pick geometry and display bounds where used for hover placement. Keep the exposed-rack boundary rule and simulation dimensions driven by the engine.
2. **The native Linux offline runner now exhausts the default Node 22 heap in U06.** The required `SKIP_DRIVE=1` run with `NODE_OPTIONS=--no-warnings` finished 29 passed and 1 failed. `test-scots-pine-adapter-readiness.mjs` exited 134 from V8 heap exhaustion on Node 22.20.0. Running the exact feature test alone on Node 22.22.1 reproduced the failure near the 2 GiB limit. The pinned base passed all 27 U06 assertions under the same Node 22.20.0 defaults. The feature's module grew from 50,022,436 to 72,330,239 bytes, and the test loads a distinct copy per case to isolate its caches. The test passed all 27 assertions under Windows Node 26.13.1. The Linux runner with a 4 GiB old-space limit passed all 30 suites, including all 27 U06 assertions. This is a regression in the default verification command. Isolating the readiness cases in fresh processes would retain their cache isolation and assertions under the original heap settings.

## Asset and display audit

| Species and form | Trunk / crown triangles | Reference H / DBH / B / R (m) |
| --- | ---: | --- |
| Sitka spruce interior | 7,208 / 20,674 = 27,882 | 22.0 / 0.39222668855121967 / 8.454825424585316 / 3.333264023972867 |
| Sitka spruce edge | 6,652 / 23,664 = 30,316 | 22.0 / 0.4502943915347926 / 1.7883357260658452 / 4.236278300884675 |
| Sitka spruce open | 7,592 / 28,868 = 36,460 | 20.0 / 0.5854623345719586 / 0.3072122310785335 / 4.98229095428533 |
| Sessile oak woodland | 1,206 / 16,794 = 18,000 | 20.0 / 0.40 / 8.0 / 3.2 |
| Sessile oak open | 882 / 21,117 = 21,999 | 16.0 / 0.68 / 3.0 / 6.0 |

- The five workshop masters match the registered manifest references. Each living form draws tier 0 across zooms with separate `Trunk` and `Crown` nodes. Sitka retains outward `+X` rotation on its edge form, and oak packs the two masters. Four maps are embedded once per species across its forms. Sitka uses 2K foliage and 1K bark PNGs. Oak uses a 2K leaf colour PNG and normal JPEG plus 1K bark JPEGs. The 12K candidates and metallic-roughness maps are excluded from the payload.
- The oak `COLOR_0` test reads decoded colour values and checks independent darkening and variation thresholds, runtime geometry attributes and material flags for both stand forms and the woodland hedgerow. The assertion would fail for a white or constant-colour replacement or a disabled material flag. A separate raw GLB comparison checked all 81,816 woodland and 102,273 open RGB components against the payload and the Three.js stand attributes. The maximum absolute errors were about 0.00000656 and 0.00000668 respectively, within the uint16 quantisation tolerance. The GLB crown vertex ranges also match the registered oak vertical references.
- Option (a) changes display transforms only. Trunk scaling uses H and DBH, and the crown is anchored to B..H along the existing tree axis. Its radial floor limits vertical stretch to 1.25 relative to the reference and the geometric mean of the radial axes. Both year-25 fixtures and narrow mature examples widen, and native or wide mature inputs retain their reference scaling. Four extra scene fixtures covered near-zero or zero radius and zero or negative input crown depth. Existing input normalisation yielded positive finite scales in all four. Woodland oak, Sitka, beech and Scots pine retain the original transform path. The adjoining-racks rule still uses engine radius and hedgerow oak uses the woodland master.
- The byte audit confirmed 8 non-`TREES` blocks, 18 asset blobs, 5 vendor blobs, `surround.js` and `turntable.js` were identical to the base. Beech had 4 models, 2 materials, 4 textures and 8 provenance records with digest `b8ede77f14947e0147e3a63bb7406b3c76341e12819f09add29a56d86bd3bc35`. The guards for shared materials, cold-mount deadwood, `1`–`5` badges and tier diagnostics passed. The stand retains foliage alpha cutoffs of 0.45 for Sitka, beech and pine and 0.50 for oak. The hedgerow oak material also uses 0.50.
- The committed candidate files, feature commit message, routing ledger and build handoff had zero host-path or personal-name matches on scan and inspection. The added text uses `rack` and `extraction rack`. Five older compound corridor references occur in inherited lines. A few carried code comments still refer to older art passes even though the runtime diagnostics report the current passes.

## Independent verification

| Command or check | Observed result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS with SDK 8.0.133, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 46 modules, acyclic, all reachable, 1 module script tag |
| `pack-trees.py --workshop <sitka-workshop> --oak-workshop <oak-workshop> --check` | PASS, 13/13 checks |
| `pack-trees.py --check` | PASS, 13/13 checks |
| `check-sitka-p6-oak-p4-byte-identity.py <base> --worktree` | PASS, 19/19 checks |
| `test-realistic-trees.mjs` | PASS, 28 reported assertions |
| `test-beech-pass4-r6.mjs` | PASS, 29 reported assertions |
| `test-sitka-pass6.mjs` | PASS, 19 reported assertions |
| `test-oak-pass4.mjs` | PASS, 22 reported assertions |
| `test-scene-material-reuse.mjs` | PASS, 17 reported assertions |
| `test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 35 reported assertions |
| `test-tree-manifest.mjs` | PASS, 22 reported assertions |
| `SKIP_DRIVE=1 run-view25d-slice-linux.sh <evidence-dir>` | 29 passed, 1 failed (U06) under Node 22.20.0 with `NODE_OPTIONS=--no-warnings`. The rerun with a 4 GiB old-space limit passed all 30 suites. |
| `git diff --check` on feature range and worktree | PASS |
| Workshop `exports/SHA256SUMS.txt` and recursive before/after inventory | Sitka 4/4 manifest entries and oak 11/11. All 431 workshop files byte-identical across the verification runs (185 Sitka, 246 oak) |
| Carried `.p0ref` | The copied directory remained byte-identical across verification. DLL SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after |

Live Edge and WebGL rendering, overdraw and frame time remain unverified. Per the review packet, `js-reconstruct.mjs`, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, the full `2d-gate.sh`, Unity and the reference generator were skipped. The review opened no server or browser and did not touch the protected ports.

INTEGRATION DECISION: NEEDS CHANGES
