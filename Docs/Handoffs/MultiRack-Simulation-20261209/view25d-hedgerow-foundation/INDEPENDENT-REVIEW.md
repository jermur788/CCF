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

## Delta re-review of Repair 1 (bfef643f)

| Item | Reviewed value |
|---|---|
| Task and gate | `multi-2d-hedgerow-foundation-v1`, independent G2 acceptance and G3 verification of the repaired assertions |
| Reviewer | GPT-6.2 Sol, high reasoning effort, via T3 Code / Codex |
| Original feature and first review | `c167d938277fa53306f76a7fb29baeb52195ba77` and `11451525c4798e2acbf88ad7959142ca2ab7c293` |
| Repair 1 and review merge used for testing | `bfef643f81e41cd6924c29e69c6220244742ae0c` and `20a112c8264298c0f50641ebd6c8494cd9dcfa83`. The lab tree is byte-identical on those two commits. |
| Integration target, protected main and context | `707fbd1a1a52e3c2a5056c147fdf5d801bd692d2`, `bdeb6a324acaf4129c10fb0846faac8b64974360` and `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Publication branch | `review/multi-2d-hedgerow-foundation-v1`. I used a local tracking alias because the same local branch name was checked out in the earlier review's worktree. |

INTEGRATION DECISION: NEEDS CHANGES

### Original findings

| Finding | Status and independent reproduction |
|---|---|
| F1 — MA-1 entrance loses a cap and its neighbour | **RESOLVED.** The original emits one perimeter cap, drops two modules and leaves the surviving `full_b` open at about `(-3.278, 7.759)`. Repair 1 renders both caps, at `(-3.527, 10.306)` and `(-4.857, 22.800)`, with zero drops and both cap bases joined. The road remains `(-7,-7.5) → (-7,20) → (0,20)`. The closest complete module envelope is 2.199 m from the centre of the 4 m road. |
| F2 — The 170 m cutoff creates exposed ends | **NOT RESOLVED.** On the original two-rack fixture the rendered matrices show 21 ordinary module ends and one cap base with a missing planned neighbour. The repair draws all 769 planned modules, with zero missing neighbours from a render-time cull and 21 cap noses on the 170 m reach. A new layout-specific failure still leaves a rendered ordinary module with no cap or bank to join. See R1-1. |
| F3 — A 0.231 m centre-line step on the sloped fixture | **RESOLVED.** On the drawn terrain with base height `10 + 0.15x + 0.05z`, the original same-kit joint at `(3.06365,-11)` has end heights 10.128979 m and 10.359548 m. On Repair 1 the same joint's height difference is 0.000000224 m. The largest centre-line height difference across the two-rack draw was 0.000001772 m. The straight-joint foot differences in U26 reach 0.057 m across its three slope fixtures. |

### Repair 1 findings

1. **MAJOR — A reach-clipped run can leave a rendered bank with an exposed flat end.** Use two 40 × 32 m rectangular plots `[-80,-40] × [0,32]` and `[-40,0] × [0,32]` with the rack from `(-40,0)` to `(-40,32)` and the normal 4 m access road. The planner records the end of field run 36 as a junction with run 47. After extending the junction, run 47 is 2.457 m long and the planner skips it under the 3 m stub rule. Run 36 still draws its LOD2 `field_low` through the old junction point. Its terminal bank profile at world `(-249.448,-13.498)` reaches 0.447 m above the drawn sloped terrain, and the next bank centre line is 15.172 m away. On the original commit the corresponding two bank runs meet at `(-248.029,-15.432)` and both meeting modules are within the draw limit (169.832 m and 169.609 m). U26 currently exempts an endpoint from its exposed-end check based on the `junction` label alone. The acceptance check needs to establish that the junction target actually draws after trimming and skipping. [surround.js:1384](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1384) · [surround.js:1415](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1415) · [surround.js:1462](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1462) · [surround.js:1590](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1590) · [test-hedgerow-foundation.mjs:324](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L324)

2. **MINOR — The boundary-tree diagnostic omits trunks standing on banks inside drawing reach.** The denominator discards trees beyond 167.5 m even where an emitted bank reaches them. On the R1-1 fixture the field trunk at `(-199.09343,153.02456)` is 169.79455 m from the footprint and has zero lateral offset on an emitted bank. The reported 77/80 omits that trunk from both counts. The tree remains in the layout and the corresponding bank module draws. [surround.js:1603](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1603)

### Additional checks

- I checked 60 rectangular rack layouts with varied aspect ratios, rack positions and orientations, plus ten translated MA-1 footprints. Every repaired layout had both entrance caps and zero clearance drops. Exact rectangle-to-polyline tests on the 60 geometries found no road overlap. Five repaired cases used trim. The loop advances by 0.5 m per attempt and stops within 16 attempts, then still applies the final module clearance guard. Disabling only the side cut in an external test reduced MA-1's bank setback by 1.595 m and reduced its minimum road clearance from 2.199 m to 2.031 m. The shipped setback buys road clearance at the bend. The sampled MA-1 and straight-entrance standards still sit on the banks.
- I matched bank instances by their matrix origin and axis, then matched module ends geometrically. I checked the closed wrap, flipped modules, caps and paired-cap stubs. The two-rack fixture also has two single-cap stubs whose bases fall short of the declared junction vertex. Their bases are within 0.215 m and 0.421 m of a neighbouring bank centre line. The isolated ordinary end in R1-1 has no such overlap. I found no uncapped ordinary endpoint in the four original comparison layouts on Repair 1. The lowest skirt vertices sampled from the actual Bank meshes stayed at least 0.092 m below drawn ground in the repaired flat and sloped comparisons. Between U26's sample stations the denser two-rack slope probe found up to 0.022 m of lift at the nominal foot plane, within the 0.10 m skirt.
- Repeat plans serialized identically. The tree, hedge and road records matched across both revisions for the four comparison layouts. U26 exercised pending to ready, payload and texture failure, stand switch, double destroy and remount using the adapter's test renderer. Across six layer builds it verified that per-layer meshes are disposed once, shared resources survive rebuilds and shared resources are disposed once on unmount.
- External Node loader controls verified that U26 exits 1 when an MA-1 cap is removed, an ordinary draw instance is omitted, rendered joint IDs are split or a 0.231 m height step is injected. The first two controls fail the plan-seam and drawn-population assertions respectively. The latter two reach and fail the rendered-joint assertion. The production files and tests used for the passing gates had no instrumentation.

### Commands and results

Run from `Tools/MultiRackSitkaP1Lab` unless noted. Node v26.15.0 used `NODE_OPTIONS=--no-warnings`. Evidence, scripts and exact-commit archives are under `<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-DeltaReview-20261209/`.

| Command or check | Result |
|---|---|
| `git fetch origin`, `git ls-remote --heads origin`, `git merge --no-ff origin/feat/multi-2d-hedgerow-foundation-v1` from the exact first review, `git diff --exit-code bfef643f HEAD -- Tools/MultiRackSitkaP1Lab` | Clean checkout. The four target refs matched the specified pins at intake, and the review merge had the two expected parents. Lab diff empty at review merge. |
| `sha256sum .p0ref/SitkaLab.Core.dll` before and after the gates, `git check-ignore` | Copied the existing reference directory. DLL SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` matched both times. The reference is ignored. |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, SDK 8.0.133, 0 warnings and 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, one module script. |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgebank.py --workshop <workshop> --check` | PASS, source workshop accessed read-only. Reproduced 4,161,028 bytes and HEDGEBANK SHA-256 `02188226990a842a1777272ecb08c7790224c237b2a1ded7cb4f2562ee43fce8`. |
| `node tests/view25d-slice/test-hedgerow-foundation.mjs` | PASS, 144 assertions. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>/slice` | PASS, 26 of 26. |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` and `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 44 and 34 assertions. |
| `node tests/view25d-assets/test-asset-geometry.mjs`, `node tests/view25d-assets/test-asset-log-orientation.mjs`, `node tests/view25d-management-graphics/test-mg-units.mjs` on base and repair | Expected failures, exit 1 each. The two asset logs match after path normalization (render-path assertion at line 237 and null model reference at line 37). Management graphics logs match byte-for-byte, 4 of 119 failures. |
| `git archive` of the original and base lab trees, `node <evidence>/probe.mjs <lab> core\|sweep`, `node <evidence>/trace.mjs <lab> junction\|stub`, `node <evidence>/road-envelope.mjs <lab> [without-side-cut]`, `node <evidence>/control.mjs <lab> <mutation>` | The same probes reproduced the original failures on `c167d938` and measured the repaired results on `bfef643f`. The reach-clipped junction has a rendered geometry and a planner trace. Mutation results are recorded in `control-summary.log`. |
| `git diff --check c167d938 bfef643f`, `git diff --check`, Repair 1 path-fence audit and `ss` listener check | PASS. Four paths in scope: two view25d modules, U26 and the build handoff. Ports 33767, 43649 and 46593 were unused by the review. |

Full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity and `build-p0-core-ref.sh` were skipped as directed. I skipped browser capture and frame-time measurement. The geometry witnesses come from Three.js instance matrices and mesh vertices in Node. Dashboard and coordination closeout remain with the integration owner.

## Delta re-review 2 of Repair 2 (538f0b6e)

| Item | Reviewed value |
|---|---|
| Task and gates | `multi-2d-hedgerow-foundation-v1`, independent G2 acceptance and G3 measurement integrity |
| Reviewer | GPT-6.2 Sol, high reasoning effort, via T3 Code / Codex |
| Prior review and Repair 1 | `d2d473611e69464352eef4ec6d92fb85d134da18` and `bfef643f81e41cd6924c29e69c6220244742ae0c` |
| Repair 2 and tested review merge | `538f0b6e3a59949074e5a68ff91a514486213fad` and `be58e6d2572e29d4799c1f3a3749b713ae6e7474`. The two lab trees are byte-identical. |
| Integration target, protected main and context | `707fbd1a1a52e3c2a5056c147fdf5d801bd692d2`, `bdeb6a324acaf4129c10fb0846faac8b64974360` and `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Publication branch | `review/multi-2d-hedgerow-foundation-v1`. I used a local alias because the review branch name was checked out elsewhere. |

INTEGRATION DECISION: NEEDS CHANGES

### Repair 1 findings rechecked

| Finding | Independent result |
|---|---|
| R1-1 — Reach-clipped run aimed at a skipped stub | **RESOLVED for the reported skipped-stub failure.** On the two 40 × 32 m plots with rack x = −40, Repair 1 calls the end of field run 36 a junction. Run 47 is skipped and the actual LOD2 `field_low` at `(-249.44845,-13.49775)` has a flat profile 0.447 m above sloped ground, 15.172 m from the next bank centre line. Repair 2 emits an end-cap with its nose at that point. On flat and sloped terrain its base meets the adjacent drawn `gappy` within 0.000010 m. The draw contains all 756 planned modules on both revisions. The broader exposed-end requirement remains open under R2-1 and R2-2 below. |
| R1-2 — Boundary-tree diagnostic omits a trunk standing on a drawn bank near reach | **RESOLVED.** The field trunk at `(-199.09343,153.02456)` is 169.79455 m outside the footprint and sits within 0.000002 m laterally of a drawn run 23 end-cap centre line. The tree and bank instance exist on both revisions. The diagnostic changes from 77/80 to 78/81 and the worst reported offset stays at 0.234 m. |

### Findings

1. **R2-1 MAJOR — The junction check accepts exposed flat ends inside the shrub clearance envelope.** The 1.28 m `planHalfWidthM` bounds all kit parts, including foliage cards. Repair 2 uses this width to decide that an earth bank end is buried, and U26 accepts up to 1.33 m in its rendered-end check. On the R1-1 fixture, the LOD2 `field_low` end of run 12 at `(-161.69930,62.98706)` lands 1.126 m across run 25's drawn `field_low`. Its opaque Bank mesh reaches 0.975 m across at most. The source centre is 0.151 m beyond even that full-width bound, and the flat end profile at that centre reaches 0.450 m above sloped ground. No other Bank triangle covers it from above. The same geometry reproduces on the flat fixture and on Repair 1. U26 passes this fixture on Repair 2. Run 65 supplies a second witness on the same layout. The matrix sweep found 277 ordinary unmatched end centres and seven unpaired cap bases with no other above-ground Bank triangle covering the centre on Repair 2. That count measures the exposed centre of the profile. Bank shoulders or foliage can overlap at some of these points. Use an actual bank footprint for junction acceptance and check rendered termination against that footprint. [surround.js:1083](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1083) · [surround.js:1601](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1601) · [surround.js:1618](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1618) · [test-hedgerow-foundation.mjs:179](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L179) · [test-hedgerow-foundation.mjs:334](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L334)
2. **R2-2 MAJOR — The final clearance guard can open a gap in the middle of the perimeter bank.** Start with two plots `[0,53] × [0,15]` and `[0,53] × [15,41]`, rack `(0,15) → (53,15)`, rotate all points 150° in the x/z plane, then translate by `(251,145)`. On both repairs, the trim loop shortens the open perimeter from its ends. The final guard still rejects an interior `field_low` whose envelope comes within 0.993 m of the stand against a 1 m minimum. Its centre is `(230.49726,107.22083)`. The surviving neighbours leave a 3.185 m gap with two flat ends. The two road entrance caps draw and the surviving conservative bank samples remain at least 2.655 m from the road centre. I reproduced one interior perimeter drop on each of two further fixtures on both revisions, with matching rejected records. The guard preserves stand clearance in these cases. Bank placement needs to retain or re-terminate the runs on either side of an unplaceable chord. [surround.js:1437](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1437) · [surround.js:1579](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1579) · [surround.js:1642](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1642)

### Regression and measurement checks

- The drawn-geometry sweep compared 74 layouts on both revisions, including 60 rotated rectangular rack layouts, ten translated MA-1 layouts, the reported fixture, MA-1, two racks and a closed perimeter. Repeat plans and junction transitions were deterministic. Tree, hedge and road records matched across both revisions. Every planned instance drew, every layout with an entrance retained both caps, and clearance drops were zero in this sweep. The exact conservative rectangle-to-road test found zero overlaps on the 60 rotated layouts. Its closest road distance was 2.054 m for a 4 m road. The closest stand-clearance sample across the 74 was 1.002 m.
- An additional deterministic 320-layout planner sweep varied the position, rotation, size and rack split. The loop converted at least one junction in 117 layouts and stabilized after at most one re-lay scan followed by one checking scan. No re-laid run was skipped. Each end can change from junction to cap once and the loop has a hard eight-pass limit. The sweep did not exercise a chain of successive re-lays. It found three clearance drops, all reproduced on Repair 1 as described in R2-2.
- F1 remains resolved. MA-1 draws both perimeter caps at approximately `(-3.527,10.306)` and `(-4.857,22.800)`, with the closest conservative bank sample 2.199 m from the L-road centre. F3 remains resolved. On the two-rack slope `10 + 0.15x + 0.05z`, the original same-kit witness at `(3.06365,-11)` differs in height by 0.000000224 m. The largest shared joint height difference in that draw is 0.000001772 m. F2 remains open under the actual rendered-termination criterion.
- The shipped U26 passed pending-to-ready, payload and texture failure, stand switch, remount and exactly-once disposal. An external loader running current U26 against Repair 1's planner exited 1 on the new junction assertion in the R1-1 fixture. Bypassing only that earlier assertion in the external control then failed the rendered-end assertion on the same fixture. Suppressing only the far-trunk add-back returns the fixture to 77/80 and all 178 assertions still pass. The independent trunk probe covers that diagnostic gap.

### Commands and results

Run from `Tools/MultiRackSitkaP1Lab` unless noted. Node v26.15.0 used `NODE_OPTIONS=--no-warnings`. Logs, probe scripts and exact-commit archives are under `<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-DeltaReview2-20261209/`.

| Command or check | Result |
|---|---|
| `git fetch origin`, `git ls-remote --heads origin`, review checkout and `git merge --no-ff origin/feat/multi-2d-hedgerow-foundation-v1` | Intake refs matched all four pins. The merge has the exact prior review and Repair 2 as parents. `git diff --exit-code 538f0b6e HEAD -- Tools/MultiRackSitkaP1Lab` passed. |
| `sha256sum .p0ref/SitkaLab.Core.dll` and `git check-ignore` | The copied ignored reference DLL matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the gates. |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, SDK 8.0.133, 0 warnings and 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, one module script. |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgebank.py --workshop <workshop> --check` | PASS. Read-only workshop input. Reproduced 4,161,028 bytes with SHA-256 `02188226990a842a1777272ecb08c7790224c237b2a1ded7cb4f2562ee43fce8`. |
| `node tests/view25d-slice/test-hedgerow-foundation.mjs` | PASS, 178 assertions. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/slice` | PASS, 26 of 26. |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` and `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 44 and 34 assertions. |
| `node tests/view25d-assets/test-asset-geometry.mjs`, `node tests/view25d-assets/test-asset-log-orientation.mjs`, `node tests/view25d-management-graphics/test-mg-units.mjs` on base and Repair 2 | All three reproduce the known failures. The two asset logs match after path normalization (render-path assertion at line 237 and null model reference at line 37). Management graphics logs match byte-for-byte, 4 of 119 failures. |
| `git archive` of the Repair 1 and base lab trees, `node <evidence>/delta-probe.mjs <lab> sweep\|witness\|drop`, `node <evidence>/convergence.mjs <lab>`, prior review's `node <prior-evidence>/road-envelope.mjs <lab>` | Independent revision comparisons, bank triangle and trunk witnesses, junction trajectories, deterministic extra clearance layouts and exact road envelope measurements. The witness probe ran on flat and sloped terrain. |
| `node <evidence>/u26-control.mjs <lab> repair1-planner\|repair1-ignore-plan-assertion\|ignore-far-trunks [<Repair-1 lab>]` | Exit codes 1, 1 and 0 respectively. The controls only changed copies in Node's loader. |
| `git diff --check bfef643f 538f0b6e`, `git diff --check`, Repair 2 write-fence audit and `ss` listener check | PASS. Repair 2 touches `surround.js`, U26 and the build handoff. The review uses no servers or protected ports. |

Full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity and `build-p0-core-ref.sh` were skipped per the packet. The rendered-geometry evidence comes from Three.js meshes and instance matrices in Node. Browser appearance and frame time were outside this run. Dashboard and coordination closeout remain with the integration owner.

## Delta re-review 3 of Repair 3 (54dce67b)

| Item | Reviewed value |
|---|---|
| Task and gates | `multi-2d-hedgerow-foundation-v1`, independent G2 acceptance and G3 measurement integrity |
| Reviewer | GPT-6.2 Sol, high reasoning effort, via T3 Code / Codex |
| Prior review and Repair 2 | `a7230b61c45af1d7bdb146dcc5a47eddb91a52d7` and `538f0b6e3a59949074e5a68ff91a514486213fad` |
| Repair 3 and tested review merge | `54dce67bd6958914919fe5cf69795eec1fd64537` and `e3c21c82519cea335e44d7c01c1f8d27ad93a015`. The two lab trees are byte-identical. |
| Integration target, protected main and context | `707fbd1a1a52e3c2a5056c147fdf5d801bd692d2`, `bdeb6a324acaf4129c10fb0846faac8b64974360` and `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Publication branch | `review/multi-2d-hedgerow-foundation-v1`. I used a local alias because the review branch name was checked out elsewhere. |

INTEGRATION DECISION: NEEDS CHANGES

### Repair 2 findings rechecked

| Finding | Independent result |
|---|---|
| R2-1 — The junction check accepts exposed flat ends | **NOT RESOLVED.** The reported centre-line miss is fixed. On the R1-1 fixture, the LOD2 run 12 end moves from `(-161.69930,62.98706)` to `(-160.59079,62.79095)`. On Repair 2 the centre is 1.126 m across run 25 and reaches 0.450 m above ground with zero covering Bank triangles. On Repair 3 the centre sits on the receiving bank axis, where its Bank surface is 0.377 m above ground. The remaining crest difference there is 0.073 m. On other fixtures a much larger part of the end profile is still exposed, including at a junction accepted inside the new band. See R3-1. |
| R2-2 — The final clearance guard can open a flat-ended perimeter gap | **RESOLVED.** On the reported rotated fixture, Repair 2 rejects one perimeter module at 0.993 m of stand clearance. The two drawn Bank profiles on either side are 3.185 m apart and rise 0.436 m and 0.380 m above ground. Repair 3 emits two Bank end-caps with noses near `(228.738,107.284)` and `(232.250,107.354)`, giving a 3.513 m nose-to-nose clearance break with both cap bases joined within 0.000008 m in 3D. Both entrance caps still draw. The nearest conservative bank rectangle is 1.377 m from the stand and 2.371 m from the 4 m road centre line. The two additional Repair 2 drop fixtures also split and cap with zero rejected modules. |

### Findings

1. **R3-1 MAJOR — A centre-line landing can leave a substantial part of an ordinary Bank end open.** Use two plots `[0,32] × [0,40]` and `[0,32] × [40,80]`, with the rack `(0,40) → (32,40)`, and rotate all points 45° about the origin. On Repair 3, field run 39's LOD2 `field_low` ends at `(-223.28920,31.17990)`. It lands 0.149 m across run 47's LOD2 cap at local x = 1.498 m, just inside the assumed 1.5 m full-width region. Transformed mesh triangles put the cap surface only 0.179 m above drawn ground at that point. The source cut profile reaches 0.449 m, leaving **0.270 m of the crest open**. Across 15 profile samples spanning 1.4 m, at least 0.087 m of height remains open at every sample. On flat and sloped ground, three horizontal rays cast outward from the cut at 0.30 m above ground hit zero neighbouring Bank triangles in the checked neighbourhood, including fillers. The source mesh has an open edge at its end plane. Repair 2 exposes 0.384 m at the related run 39 junction on this fixture. Repair 3 improves it and still leaves a decimetre-scale cut. On the regular east–west entrance fixture, run 27 has a separate half-profile left uncovered when it meets the very end of run 15 at an angle. At 0.20 m to one side, the source edge is 0.416 m above flat ground and no neighbouring Bank triangle covers it in plan. U26's rendered-end check transforms the centre point and tests its proximity to the planned band. Its acceptance misses both the cap height and the available overlap across the end profile. Check the actual Bank cross-section, or cap an end whose profile cannot be buried. These are geometric measurements. Foliage occlusion and final camera appearance were outside this run. [surround.js:1650](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1650) · [surround.js:1683](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js#L1683) · [test-hedgerow-foundation.mjs:356](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-hedgerow-foundation.mjs#L356)

### Regression and measurement checks

- The 74-layout comparison includes 60 rotated rectangular rack layouts, ten translated east–west entrances, R1-1, MA-1, two racks and a closed perimeter. I also ran three historical clearance witnesses and 140 seeded size, rotation, translation and rack-split variations, including 20 closed perimeters. All plans and traced snap sequences repeated identically. The 74 comparison layouts preserve the serialized tree, hedge and road records across revisions. Every planned Bank instance appeared in the draw. Repair 3 had zero final drops and no loss of an entrance cap across the tested layouts. The snap scan reached at most seven passes, including the final no-change scan. The fallback stopped in its first verification pass in these runs. Each endpoint snapped at most twice, with no return to its starting point observed. All tested splits terminated.
- A centre-only triangle check found 284 unmatched centres without above-ground Bank coverage on Repair 2 across the 74-layout comparison, including seven bases of caps without a paired module. Repair 3 reduced that count to three. Those three all had a receiving segment end within 0.09 mm in plan after a 1,000 m translation. The 140 extra layouts added two centre flags. One was 0.06 mm beyond a receiving segment end. The other fell approximately 5 mm beyond a receiving module's nominal end in the longitudinal direction and reproduced on both revisions. I did not count those centre flags as metre-scale gaps or use them as the verdict evidence. The R3-1 witnesses measure profile slices and distinguish these cases from substantial exposed earth.
- F1 remains resolved. MA-1 keeps both cap noses at `(-3.527,10.306)` and `(-4.857,22.800)` with 2.199 m exact rectangle-to-road centre clearance. The 60 rotated road-envelope checks found zero overlaps and a 2.054 m minimum for a 4 m road. Across the 214 broad samples the closest conservative stand-clearance sample was 1.001 m. F3 remains resolved. On `10 + 0.15x + 0.05z`, the shared two-rack joint at `(3.06365,-11)` differs in height by 0.000000224 m and the largest shared centre-line height difference in that draw is 0.000001772 m. R1-1 still draws the cap at `(-249.44844,-13.49775)` with its base within 0.000010 m of the adjacent `gappy` on both grounds. The R1-2 trunk at `(-199.09343,153.02456)` still sits on drawn run 23 at 169.795 m from the footprint. The R1-1 fixture improves from 78/81 to 81/81 in the boundary-trunk diagnostic. Every layout in the 74-layout comparison meets the 95% diagnostic threshold. One extra narrow rotated fixture has 64/68 with the same five trunks below the 0.03 m actual Bank coverage threshold on both revisions.
- Seven warm timing samples per revision and fixture gave Repair 3 median layout wall times of 164, 241, 219 and 503 ms on the four sampled layouts, versus 162, 237, 226 and 510 ms on Repair 2. These are Node CPU-side layout times from this host. U26 passes ready/failure cases, stand switch, remount and exactly-once disposal. The loader controls exited 1 when substituting the Repair 2 planner with the new constants, forcing the split count to zero, or shifting a rendered terminal sample away from its junction. Each reached the intended junction, split or drawn-end assertion.

### Commands and results

Run from `Tools/MultiRackSitkaP1Lab` unless noted. Node v26.15.0 used `NODE_OPTIONS=--no-warnings`. Logs, probe source and exact Git archives are in `/media/jer/Files/CCF/Verification/MultiRack2D-HedgerowFoundation-DeltaReview3-20261209/` on Files (ext4).

| Command or check | Result |
|---|---|
| `git fetch origin`, `git ls-remote --heads origin`, review checkout and `git merge --no-ff origin/feat/multi-2d-hedgerow-foundation-v1` | Clean checkout. All four refs matched the pins. The review merge has the exact previous review and Repair 3 as parents. `git diff --exit-code 54dce67b HEAD -- Tools/MultiRackSitkaP1Lab` passed. |
| `sha256sum .p0ref/SitkaLab.Core.dll` and `git check-ignore` | The copied ignored DLL matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the gates. |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, SDK 8.0.133, 0 warnings and 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, one module script. |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgebank.py --workshop <workshop> --check` | PASS, read-only workshop input. Reproduced 4,161,028 bytes with SHA-256 `02188226990a842a1777272ecb08c7790224c237b2a1ded7cb4f2562ee43fce8`. |
| `node tests/view25d-slice/test-hedgerow-foundation.mjs` | PASS, 205 assertions. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/slice` | PASS, 26 of 26. |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` and `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 44 and 34 assertions. |
| `node tests/view25d-assets/test-asset-geometry.mjs`, `node tests/view25d-assets/test-asset-log-orientation.mjs`, `node tests/view25d-management-graphics/test-mg-units.mjs` on base and Repair 3 | The three known failures reproduced with matching logs after checkout-path normalization. Render-path classification at line 237, null model reference at line 37 and 4 of 119 management graphics assertions. |
| `git archive` of both comparison lab trees, `node <evidence>/draw-probe.mjs <lab> sweep\|random\|witness\|drop`, `node <evidence>/detail-probe.mjs <lab> detail\|drop\|random-one`, prior review's `node <prior-evidence>/road-envelope.mjs <lab>`, and `node <evidence>/timing.mjs <Repair-2 lab> <Repair-3 lab>` | Repeat plans, transformed Bank triangles, cut profile heights, cap meshes, control terrain using `PROBE_FLAT=1`, road/stand clearance and timing data. See `sweep2.jsonl`, `sweep3.jsonl`, `random3.jsonl`, `detail-0.jsonl` to `detail-2.jsonl`, `detail-drop2.jsonl`, `detail-drop3.jsonl`, `road3.jsonl` and `timing.jsonl`. |
| `node <evidence>/u26-control.mjs <lab> old-junction\|hide-split\|render-shift <Repair-2 lab>` | All three expected assertion failures, exit 1 each. The Node loader modified only the in-memory source for the control. |
| `git diff --check 538f0b6e 54dce67b`, `git diff --check`, Repair 3 write fence and `ss` listener check | PASS. Repair 3 changed three permitted paths in view25d, U26 and the build handoff. The review used no servers or protected ports. |

Full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity and `build-p0-core-ref.sh` were skipped per the packet. The drawn geometry evidence comes from Three.js meshes and instance matrices in Node. Browser appearance and GPU frame time were outside this review. Dashboard and coordination closeout remain with the integration owner.
