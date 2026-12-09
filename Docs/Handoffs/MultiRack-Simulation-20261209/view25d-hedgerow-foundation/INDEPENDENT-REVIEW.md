# Independent review of Hedgerow Foundation in the 2.5D surround

| Item | Reviewed value |
|---|---|
| Task | `multi-2d-hedgerow-foundation-v1` |
| Reviewer | GPT-6.2 Sol, high reasoning effort, via T3 Code / Codex |
| Feature | `origin/feat/multi-2d-hedgerow-foundation-v1` at `c167d938277fa53306f76a7fb29baeb52195ba77` |
| Base and integration target | `origin/integration/2d-sim` at `707fbd1a1a52e3c2a5056c147fdf5d801bd692d2` |
| Protected main | `origin/main` at `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Candidate project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Review branch | `review/multi-2d-hedgerow-foundation-v1`, created from the exact feature commit |

INTEGRATION DECISION: NEEDS CHANGES

## Findings

1. **MAJOR — The existing east–west rack entrance loses one of its two end-caps.** The planner reserves room for both end-caps and records both ends as `cap`. The final clearance filter silently drops a cap and its adjacent `full_a` when their plan envelopes reach the vertical leg of the L-shaped access road. The surviving bank has a flat `full_b` cutoff on that side. Reproduced with U20's MA-1 fixture, which has plots spanning `(0,0)–(40,20)` and `(0,20)–(40,40)` and the rack axis from `(0,20)` to `(40,20)`. The road runs through `(-7,-7.5) → (-7,20) → (0,20)`. Run 0 declares two caps and produces only the end cap at approximately `(-4.857,22.800)`. The rejected start cap's conservative envelope comes within 1.528 m of the centre line of the 4 m road. The guard keeps the road clear in this case. Refit the terminal modules and cap to the road corridor and verify the emitted caps on U20's east–west fixture. U26 only supplies north–south entrance fixtures. [surround.js:1311](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1311) · [surround.js:1414](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1414) · [surround.js:1519](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1519) · [test-hedge-entrance.mjs:31](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedge-entrance.mjs#L31) · [test-hedgerow-foundation.mjs:137](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L137)

2. **MAJOR — The render cutoff exposes flat ends on otherwise continuous lane and field banks.** Rendering drops individual modules by centre distance after the planner has finished every run. On the U26 two-rack fixture, 21 retained non-cap, non-filler ends meet an omitted neighbour at the exact planned joint. For example, lane run 2 retains a `field_low` centred 168.160 m from the stand whose exposed end is near `(-167.425,-35.833)`. The mist blends the bank colour toward the horizon and leaves it opaque. U26 checks joins before rendering and verifies cull counts separately, so it passes with these exposed ends. Apply the cutoff when defining the runs to draw and cap the new terminations. Verify joins and caps on the rendered subset. [geometry.js:2884](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2884) · [geometry.js:3593](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L3593) · [test-hedgerow-foundation.mjs:204](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L204) · [test-hedgerow-foundation.mjs:259](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L259)

3. **MINOR — Coincident plan joints can have stepped bank profiles on the drawn terrain.** The fit lowers each module independently. On U26's two-rack slope `10 + 0.15x + 0.05z`, two straight `field_low` LOD1 modules in lane run 3 meet at `(3.064,-11.000)` in plan. Their transformed local ground origins at the joint are 10.129 m and 10.360 m high, a 0.231 m step using the same mesh and symmetric join profile. This is separate from the kit's documented cross-LOD sliver. Both skirts remain below ground. U26's join check uses plan coordinates, which cannot detect this discontinuity. Check continuity in scene coordinates on the sloped fixture. [geometry.js:3620](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L3620) · [test-hedgerow-foundation.mjs:212](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L212) · [test-hedgerow-foundation.mjs:277](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L277)

## Requirement checks

| Requirement | Independent result |
|---|---|
| Locked kit ingestion | PASS. The packer reproduces the block and provenance. The decoded payload contains geometry from all 15 interactive LOD GLBs and one copy of each of the three runtime textures. I parsed the 15 source GLB JSON chunks, counted indexed triangles by node and checked each handoff row's filename, byte count and SHA-256. All eight existing blocks compare byte-for-byte with the base. |
| Material and grounding | Source and Node checks pass for two shared Lambert materials, opaque bank, per-vertex colours, alpha cutoff 0.45 and alpha-to-coverage. Vendored Three.js r180 enables `SAMPLE_ALPHA_TO_COVERAGE` and preserves shader output alpha for this material. The adapter requests MSAA on the WebGL2 context. The authored origin and 10 cm skirt are preserved through packing and placement. All actual skirt vertices in the extra flat and sloped probes were below their drawn terrain. See finding 3 for shared-edge heights. |
| Placement, LOD and lifecycle | PARTIAL. The fixtures verify deterministic flips, full A/B and gappy use away from the low south edge, and low/gappy modules on the lane and field runs. U26 places every tested perimeter standard on its bank centre line. Across three fixture layouts, the prior tree, hedge and road records serialize identically on base and feature. The instanced transform probe found positive determinants. U26 passed ready/failure cases, stand switch, remount and exactly-once disposal. Findings 1 and 2 fail the required termination behaviour. |
| Compatibility | Targeted checks passed for Sitka Pass 3, picking/readiness, competitor badges, camera controls and the surround. `multi.html` has one module script and zero inline `style=` attributes. No forestry calculations appeared in the feature diff. Work Plan application code is byte-identical to base and the known Work Plan source assertions fail identically on both revisions. I did not repeat an interactive Work Plan or selection playthrough. |
| Fence and provenance | PASS. All ten feature paths are permitted. `paths-road.js`, `turntable.js`, protected project and Core files, and route/project/module-graph files are unchanged. The adapter's 53-line diff is limited to construction, readiness, lifecycle and diagnostics wiring. The feature commit and additions use neutral attribution and contain no owner personal name or machine-absolute provenance paths. Pre-existing README command examples outside the added section predate this change. |

## Handoff interpretations

- **Move the bank to the trees.** Reasonable. This preserves existing tree positions and crown clearance. The tested perimeter standards intersect the bank centre line, including on the east–west fixture.
- **Keep the south perimeter low.** Reasonable. The prior layout already keeps the camera-facing south boundary low. U26 verifies `field_low` along the straight south sides and tall variants elsewhere.
- **Use static stand-relative LOD.** Reasonable for the existing orthographic, stand-centred presentation. The tested tiers are LOD0 through 10 m, LOD1 through 40 m and LOD2 beyond that up to the cutoff. Camera zoom and pan keep those bucket assignments fixed.
- **Cull beyond 170 m.** A reasonable performance budget, with a defect in the implementation. The mist still leaves the hedge discernible, and the per-module cutoff breaks continuous runs. See finding 2.
- **Omit the foliage normal map.** Reasonable with the existing foliage convention and the locked engine requirements for alpha coverage and vertex colour. The bank normal and the foliage albedo/alpha atlas are present.

The two-rack Node draw reproduces 759 instances, 31 batches and 639,110 bank triangles per frame. The build handoff's GPU capture reports approximately +676,000 triangles and +31 draw calls versus its base run. Its median frame-time comparison is builder evidence. I did not independently benchmark frame time or run a real-browser capture.

## Commands and results

The commands below use the lab directory for .NET, Node and the packer. All Node commands used `NODE_OPTIONS=--no-warnings`. I used .NET SDK 8.0.133 and Node v26.15.0. Logs and probes are under `<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-Review-20261209/`.

| Command or check | Result |
|---|---|
| `git fetch origin`, `git rev-parse`, `git ls-remote --heads origin` and `git switch --no-track -c review/multi-2d-hedgerow-foundation-v1 origin/feat/multi-2d-hedgerow-foundation-v1` | Clean starting checkout. Feature HEAD and its sole parent matched the supplied SHAs. Remote feature, integration and main matched the pins. |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, 0 warnings and 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, one module script. |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgebank.py --workshop <workshop> --check` | PASS. HEDGEBANK is 4,161,028 bytes, SHA-256 `02188226990a842a1777272ecb08c7790224c237b2a1ded7cb4f2562ee43fce8`. |
| `git show` on both geometry revisions, Python byte and SHA-256 comparison of generated blocks, and `git diff --exit-code` on `paths-road.js`, `turntable.js` and `multi.html` | PASS. All eight existing payload blocks and all three files are identical. |
| `node tests/view25d-slice/test-hedgerow-foundation.mjs` | PASS, 109 assertions. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | PASS, 26 of 26. |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` and `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS on both feature and base, 44 and 34 assertions. |
| `node tests/view25d-assets/test-asset-geometry.mjs` | Exit 1 on both revisions. Same render-path classification assertion at line 237. |
| `node tests/view25d-assets/test-asset-log-orientation.mjs` | Exit 1 on both revisions. Same null model `reference` error at line 37. |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | Exit 1 on both revisions. Same 4 of 119 failures, covering GR-U01 block order, asset crown height, SP-U14 and UC-U10. |
| `git archive 707fbd1a Tools/MultiRackSitkaP1Lab` to external scratch | Supplied the exact base files for the comparison tests. Logs from the two asset failures differ only by checkout paths. The management graphics failure log matches byte-for-byte. |
| Inline `node --input-type=module` probes | Checked the vendored shaders and material flags, compared base tree/hedge/road records, tested straight, L-shaped and irregular entrances, counted joints exposed by the cutoff, measured transformed bank joints and checked skirt contact. See `entrance-repro.log`, `layout-probe.log`, `tree-records.log` and `ground-probe.log`. |
| Workshop report and manifest inspection, `sha256sum -c exports/SHA256SUMS.txt`, Python GLB table audit, and `cmp` of before/after workshop hash inventories | PASS. All 458 workshop file hashes matched before/after. The workshop was read directly without staging or writes. |
| `git diff --check 707fbd1a c167d938`, changed path review, `sha256sum .p0ref/SitkaLab.Core.dll` and protected listener check with `ss` | PASS. Copied and used the ignored reference DLL at SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, verified before and after the checks. Ports 33767, 43649 and 46593 were free at both checks and unused by the review. |

Skipped by packet scope: full `2d-gate.sh`, broad screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity and `build-p0-core-ref.sh`. The optional independent browser capture was also skipped. Dashboard and coordination verification remain with the assigned integration owner after this review-only handoff.
