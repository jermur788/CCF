# Independent review of Multi 2D UI controls and Sitka floor assets

OpenAI Codex, gpt-6.2-sol (high reasoning), 2026-12-04. Fresh independent non-author context on a different provider from the implementer. Review branch `review/multi-2d-ui-controls-and-floor-assets-v1`. Feature `feat/multi-2d-ui-controls-and-floor-assets-v1` at `d8546378417b9f78e240890249f97523954e1730`. Base and context `d3e8ec8602fc0428ffbe481739a09cec23a20377`. Scope is pre-integration acceptance of the specified feature HEAD.

## Verdict

**NEEDS CHANGES.** B3 is blocked. Every sampled Year 0 recipe lacks the requested clear corridor and draws no complete strip in the 900 stems/ha reference case. After the same 14 boundary stems are felled, the feature draws three modules and clears its 3.5 m test band, while six standing trunk envelopes overlap the actual 4.0 m strip. The review also reproduced a change of hovered tree during overhead snap, found that the rendered relief differs from the engine surface at stem bases despite a zero diagnostic, and found that the inspection screen's read-only policy rejects the new candidate and history reads.

## Blocking findings

Paths in the findings are relative to `Tools/MultiRackSitkaP1Lab/`.

| ID | Severity | Affected file and line | Observed and impact | Suggested fix |
| --- | --- | --- | --- | --- |
| B3-01 | blocking | `src/Ui/multi/map/view25d/geometry.js:2737` and `:4587` | Year 0 clears no module in any of four sampled Forest Maker recipes. The required Rack 1/2 track is absent. | Obtain owner approval for a Year 0 layout change that reserves a clear strip, or obtain an explicit acceptance amendment deferring the strip until clearance. A generator change requires a separate authorized lane because Core is protected here. |
| B3-02 | blocking | `src/Ui/multi/map/view25d/geometry.js:2710`, `:2740`, `:2808` and `tests/view25d-management-graphics/drive-ui-controls.mjs:412` | The renderer gates a 4.0 m strip with a 3.5 m band. The 900/22 case has six standing trunk envelopes intersecting rendered module footprints after the 14-stem clearance sequence. UC-23 checks the narrower band. | Use the actual rendered width and stem surfaces when gating each module, and test actual mesh overlap at the sides and ends with the independent case below. |

## Other findings

| ID | Severity | Affected file and line | Observed and impact | Suggested fix |
| --- | --- | --- | --- | --- |
| A5-01 | major | `src/Ui/multi/map/view25d/adapter.js:685` and `:864` | Camera updates hide the hover pill and the final pick uses the stationary screen pointer. In Chromium, the hover changed from `MA-A-0033` to `MA-A-0043` with the pointer at (347, 288). This fails A5's preserved-hover requirement even though the angle and coordinates work. | Keep the prior hover identity during the snap and reproject its pill. Resume hit-based hover on pointer movement. |
| B2-01 | major | `src/Ui/multi/map/view25d/geometry.js:2770` and `:3415` | The zero-offset diagnostic samples the continuous height function. The rendered triangle interpolates displaced vertices between samples. A vertical ray through an engine stem coordinate hit roughly 7 mm of displacement in the production mesh. Ground picks and tree base transforms remain authoritative. | Constrain the actual triangles at stem bases, or obtain an explicit tolerance, and assert the resulting mesh surface elevation in the diagnostic and test. |
| A2-01 | major | `src/Ui/MultiWoodlandInspection.cs:32`, `:95` and `src/Ui/MultiRoutes.cs:197` | The Donadea Year 0 survey rejects the candidate and tree-history read-only POSTs with 409 `WoodlandInspectionReadOnly`. On this normal read-only entry point the candidate and growth displays cannot get data. The mutation refusal also works as expected. | Admit the verified read-only reads through the survey policy. Keep Habitat mutations fenced and unavailable for read-only surveys. |
| A2-02 | minor | `src/Ui/multi/commands.js:258` and `src/Ui/multi/api.js:805` | Confirm issues an unmark followed by a separate add. If the first response cannot be published, another client changes the fence, or the active selection changes, a designation can be removed with no Fell order. Happy-path confirmation passed UC-07 at both viewports. | Use an atomic fenced operation, or make partial completion explicit and provide a recovery path. |
| A4-01 | minor | `src/Ui/multi/panels/work-plan.js:186` | The exclusion text hardcodes 12–22 cm and 6 m. They match Core today. A future engine rule change can make the displayed quote explanation stale. This is the exception to the instruction that every displayed value come from an engine field. | Send the engine-generated reason or its parameters with the quote. |
| R6-01 | note | `src/Ui/MultiRoutes.cs:194` and `:228` | R6 literally asks for no new route. Stage A adds six same-origin POST routes for habitat, candidates, history and batch pruning. There are zero new JavaScript modules or HTTP asset routes. | Record whether R6 means no new asset route, as the implementation handoff says. |

## Independent evidence

`E=/home/jer/.ccf-orch/evidence/independent-review-ui-floor-20261204` in commands below. I used the designated review checkout for Git and source inspection. To ensure build products and scratch files stayed outside the review worktree, I ran the builds and browser scripts from `$E/build-source/Tools/MultiRackSitkaP1Lab`, a shared clone of the exact feature HEAD. The legacy baseline was built from `$E/base-source` at the exact base SHA. I ran no package installation.

### R1 – revision integrity – PASS

| Command | Observed |
| --- | --- |
| `git status --porcelain=v1` before work and before adding the review | Empty. |
| `git rev-parse HEAD origin/main origin/integration/2d-sim` | `d8546378417b9f78e240890249f97523954e1730`, `bdeb6a324acaf4129c10fb0846faac8b64974360`, `d3e8ec8602fc0428ffbe481739a09cec23a20377`. |
| `git merge-base HEAD d3e8ec860` | `d3e8ec8602fc0428ffbe481739a09cec23a20377`. |
| `git branch -vv --list review/multi-2d-ui-controls-and-floor-assets-v1 feat/multi-2d-ui-controls-and-floor-assets-v1` | Both `d8546378`. Feature tracks its matching origin branch. Review had no upstream. |
| `git ls-remote origin refs/heads/integration/2d-sim refs/heads/main refs/heads/feat/multi-2d-ui-controls-and-floor-assets-v1 refs/heads/review/multi-2d-ui-controls-and-floor-assets-v1` | Integration, main and feature matched the local refs above. Review ref absent at preflight. |
| `git diff --name-only d3e8ec860..HEAD` | 24 paths. Zero matches for protected `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, or lab `src/Core/`, `build/`, `fixtures/` and `src/Ui/wwwroot/`. |
| `git diff --check d3e8ec860..HEAD` | Exit 0, no output. No dependency manifest or LFS change in the inventory. |
| `gh api -X GET repos/jermur788/CCF/contents/Docs/Project/coordination/active-tasks.md -f ref=main --jq .content \| base64 -d` | GitHub main delivered 1,132 lines. The task message specifies the review lane and write allowance. |

The independent anchor check compared source pins with `build/2d-gate/frozen-anchors.json`, runtime stdout regexes with the Core run below, and SHA-256 with the provided P0 DLL. Observed `anchor 1 PASS` through `anchor 9 PASS`, including the two matching Q6 hashes `776a68df…` and mixed fingerprint `93e9abda…`.

### R2 – builds, engine suites, graph and pack – PASS

The external clone first stopped with `P0 Core reference missing. Run Tools/MultiRackSitkaP1Lab/build/build-p0-core-ref.sh first.` I copied the existing ignored P0 DLL from the review checkout into the external snapshot. SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` matched the enforced pin. The completed rerun used .NET `8.0.134`, native Node `v26.13.1`, and the Python standard-library packer. Logs `$E/dotnet-retry.log` and `$E/node-packer.log`.

| Command from the lab root | Observed | Result |
| --- | --- | --- |
| `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` | PASS |
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` | PASS |
| `~/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | `395/395 passed, 0 failed` | PASS |
| `~/.dotnet/dotnet build tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release` | `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` | PASS |
| `~/.dotnet/dotnet tests/Core/Corridors/bin/Release/net8.0/SitkaP1.Corridors.Tests.dll` | `TOTAL: 75/75 passed, 0 failed`, fingerprint `0fa9079a1b5ec936` | PASS |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` | PASS |
| `python3 -I src/Ui/multi/map/view25d/assets/pack-ground.py --exports "/mnt/c/Users/hp/CCF-Asset-Workshop/Sitka-Ground-Litter-20261203/exports" --check` | `CHECK geometry.js generated GROUND block reproducible: PASS` and `CHECK ground-provenance.json matches (python/zlib ignored): PASS` | PASS |

### R3 – Debug build, browser and Node gates – PASS

After `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` printed `Build succeeded.`, `0 Warning(s)` and `0 Error(s)`, I ran the unmodified harness:

```bash
DOTNET="$HOME/.dotnet/dotnet" CHROME="$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome" \
  bash tests/view25d-management-graphics/run-mg-linux.sh "$E/mg"
```

Chromium reported `Google Chrome for Testing 159.0.8154.6` and the harness displayed the exact reviewed feature HEAD. `OVERALL: PASS (191 passed, 0 failed)`. MG 47/0 and 46/0, selection 26/0 and 25/0, UI controls 21/0 at each viewport. U01 and all four server teardown checks passed. MG12-05, SP-19 and UC-13 reported zero console/page errors, bad requests and CSP violations at both viewports. An additional controls-only run using the same command with `SKIP_MG_DRIVE=1 SKIP_SELECTION=1` and `"$E/ui-controls-retry"` ended `OVERALL: PASS (47 passed, 0 failed)`. See `$E/mg-stdout.log` and `$E/ui-controls-retry.log`.

| Independent command | Observed | Result |
| --- | --- | --- |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | `MG-UNITS PASS: 113 assertions` | PASS |
| `node tests/view25d-assets/test-asset-geometry.mjs` | `ASSET-GEOMETRY PASS: 38 assertions` | PASS |
| `node tests/view25d-assets/test-asset-log-orientation.mjs` | `ASSET-LOG-ORIENTATION PASS: 7 assertions` | PASS |

UC-03/04/06/07 verified inspector data, Habitat designation, Crop exclusivity and the warning's cancel/confirm behavior. UC-08/09 verified both halo renderers, non-pickability and stepping, with the camera/card checked in 2.5D. UC-10 quoted five trees, €15.00, and 0.33 hours, then queued exactly five IDs. UC-11 checked 50° to 89.99° elevation and return to 40° polar, selection and five Work Plan rings retained, zero view rereads and no reload. UC-11b tested typing and Work Plan focus. UC-12 displayed the engine DBH delta rounded to 0.0 cm and showed SimulationStart / PreThinning / Current. For retained trees, the at-thinning DBH is measured just before execution and is the same at execution, so it covers the requested starting and thinning comparison with a correctly labeled sample.

UC-20 decoded 6/6 textures and drew five scatter batches totaling 20,076 triangles on the two displayed Sitka racks. UC-21 recorded a 0.0754 m maximum visual offset, six picks at engine zero within floating-point noise and 40 matching asset tree base transforms. Its stem offset diagnostic uses the continuous height function, as tested separately in R8. UC-22 and UC-23 reproduced the omitted fresh strip and the three post-clearance modules. I inspected the Chromium overhead capture and saw the two parallel ruts after thinning. It is at `$E/mg/selection/uc-rack-strip-overhead-1920x1080.png`. R7 tests the outer strip footprint independently.

### R4 – thin JavaScript – FAIL on displayed rule literals

I reviewed added JavaScript using `git diff d3e8ec860..HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/'*.js'` and searched added lines for `eligible|DBH|dbhCm|money|[Cc]ost|[Mm]inutes|[Hh]ours|[Gg]rowth|delta|[Cc]andidates`. The batch quote displays `quote.eligibleCount` and the C# display DTO's currency and time strings directly. `commands.js:321` sends one fenced queue request. Core `QueueBatchPrune` applies the eligibility window and publishes atomically. No changed JavaScript recomputes money, minutes, hours, growth, the baseline delta or candidate membership. The exclusion label literals in A4-01 violate the stricter requirement for engine-supplied displayed values.

Presentation arithmetic observed includes `Math.max` across recorded growth checkpoints and `100 * dbhCm / largest` for the bar widths, `dbhCm / 200` with a 0.15 m fallback for render-only stem footprints, taper and height calculations for drawing, and the fraction of living Sitka stems against the visual floor threshold. The header formats the engine's `deltaDbhSinceLastThin` to one decimal, normalizes display negative zero and adds its sign and a C# thinning count. Candidate tags, list length, indices and marker radii are presentation arithmetic over engine membership. No modified financial arithmetic was found. An independent `python3 -I "$E/batch.py"` probe returned one eligible Crop Tree at €3.00 and 0.07 hrs (4 min), excluded a Crop Tree at 11.8 cm DBH and queued only `MA-A-0001`. The previously marked Habitat Tree was absent from the batch. A stale second queue returned `409 PlayerPlanStateStale` and the queue still contained only `MA-A-0001`. The header renders the DBH change, current basal area and no additional baseline measures.

### R5 – N-1 semantics – PASS

The statement that the fix is upstream is correct. `MultiApi.View.cs:170` normalizes both full Stage4 and ecology before tier selection. Tier 0 serializes the corrected readout directly, and budget projections carry the corrected flags. `MultiApi.Stand.cs:241` normalizes the source before lane filtering and compaction. `MultiApi.Commands.cs:50` and `:172` share the bounded view serializer for command replies. The Stage4 correction is limited to the exact living area/tree mark and ecology corrects the matching tree ID. The inspector prioritizes ecology and can fall back to Stage4. Both have the corrected eligibility.

I ran `python3 -I "$E/measure.py"` against a private Debug server and decoded replies with `node "$E/inspect-mesh.mjs"` using the production lane decoder. Initial `MA-A-0001` and non-habitat control `MA-A-0002` both returned `true/true` for Stage4/ecology. The marked tree returned `false/false` with `HabitatTreePruneExcluded` and null next eligible year on mark reply, ordinary view, stale command reply, explicit prune refusal and compact lane read. The compact lane reported `true/true/false` for view/Stage4/table compaction. The control stayed `true/true` throughout. Unmark restored the original target eligibility. Direct prune returned `409 HabitatTreePruneExcluded` and stale unmark returned `409 PlayerPlanStateStale`. I traced the higher full-view and column-table tiers in source without forcing their production thresholds.

### R6 – event isolation and route count – FAIL on literal route constraint

`main.js:1916` guards modifiers, open native dialogs and typing before executing the shortcut. `main.js:1955` guards the Work Plan overlay. Candidate toolbar buttons use direct listeners outside the map's pick handler. Candidate SVG has `pointer-events: none` at `multi.css:1525` and the 3D candidate meshes use the non-pickable overhead path. Growth bar width is assigned through CSSOM, which avoids the CSP failure of setting a style attribute string. Node's module graph is unchanged. The floor textures use data URIs inside the existing module. The six API endpoints are Habitat mark, Habitat unmark, candidates, tree history, batch quote and batch queue. The two read-only survey failures are independently observed with `python3 -I "$E/survey.py"`, while `competition` there returned HTTP 200.

### R7 – rack strip – FAIL, outcome (c)

The independent API probe `python3 -I "$E/measure.py"` generated pure Sitka Forest Maker v1 stands at 60 × 48 m, three lanes, seed 20261204, standing deadwood enabled. For every standing trunk in MA-A and MA-B, I measured left and right clearance to the trunk surface using half the engine DBH in metres. The centered clearance band is twice the smaller side clearance across the corridor length. I counted circle/rectangle overlaps for the three module rectangles with Z bounds 0–20, 20–40 and 40–47.5 m. Forest Maker applies a 0.50 m lane-edge margin to candidate stem centers. [ForestMakerGenerator.cs](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs#L574) · [ForestMakerRecipe.cs](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs#L43)

| Stems/ha and age | Min stem-center distance to x=20 | West/east surface clearance | Centered clear band | Standing overlaps by module at 3.5 m |
| --- | ---: | ---: | ---: | --- |
| 650 / 30 | 1.262 m | 1.166 / 1.124 m | 2.248 m | 3 / 6 / 2 |
| 900 / 22 | 1.113 m | 1.014 / 1.161 m | 2.029 m | 6 / 7 / 1 |
| 1100 / 20 | 1.021 m | 1.023 / 0.958 m | 1.916 m | 8 / 8 / 3 |
| 2500 / 12 | 0.616 m | 0.590 / 0.571 m | 1.142 m | 20 / 20 / 8 |

In the 900/22 case the renderer had zero fresh modules. I queued 14 Fell orders through the fenced engine API, approved and executed, then rebuilt the scene from the observed stem coordinates. Output `Felled 14; 3.5m overlaps=[0, 0, 0]; 4.0m overlaps=[2, 0, 4]` and `strip {"modules":3,"triangles":798}`. Each rack module spans x=18–22 m. For example, `MA-A-0004` stands at x=18.154, z=1.552 with radius 0.093 m, and `MA-B-0074` stands at x=21.874, z=41.302 with radius 0.095 m. Both centers lie inside the respective draw rectangles. All six IDs and distances are in `$E/measure.log`. The two ruts lie at x=19 and 21 m, 2 m apart along Z, per the pack and rendered mesh test. The overlap finding concerns the full width of the machine track, including its outer edges.

**B3 is a blocking failure, option (c). The Year 0 absence is a blocker under the current acceptance.** Verifying the spacing requirement correctly prevents drawing a track through trees in the tested fresh stand. That result confirms the missing required condition. The documented later-appearance behavior requires an explicit owner scope amendment, and any such amendment still leaves the 4.0 m overlap defect to repair. There is no authorization here to change Forest Maker's generator.

### R8 – display-only micro-relief – FAIL on exact rendered stem-base displacement

`geometry.js:3371` retains the undisplaced engine mesh in the pick list and `:3409` makes the display skin's raycast a no-op. `adapter.js:461` uses only pickable ground; the asset trunk placement uses engine elevation. GR-U12 passes. I separately used `node "$E/inspect-mesh.mjs"` to build the actual indexed meshes, restore Three.js raycast on the normally non-pickable display meshes inside the probe, and compare their triangle heights with the unchanged production pick mesh at every living engine stem coordinate. This changes neither game inputs nor repository code. The Node probe reports `fresh diagnostic offsets 0/0/0 triangulated stem hits 259 nonzero > 1 um 259`. The greatest difference was `MA-B-0012` at x=29.702, z=6.818. Pick y=0 m, display y=0.0069980193 m. After clearance, 245 of 245 living stem centers had nonzero offsets above 1 µm, with the same maximum in that probe. The diagnostic only checks the undiscretized fade function. The tree transform and pick elevation checks pass, the visible triangle zero test fails.

### Supplementary independent checks

- `node "$E/hover.mjs"` used a private Chromium page. It logged `{"point":[347,288],"before":{"tree":"MA-A-0033","visible":true,"hide":"invalidated","polar":40},"after":{"tree":"MA-A-0043","visible":true,"hide":"camera","polar":0.01}}`. A5 preserves general hover operation, with a different tree identity after the camera snap.
- `python3 -I "$E/survey.py"` opened `IPlus_Donadea_MHF_2` with `canAdvanceTime: False`. `candidates`, `tree/history`, `prune/batch/quote` and `habitat/mark` returned `409 WoodlandInspectionReadOnly`. The existing read-only `competition` returned 200. This is an admission-policy result with private in-memory data.

### R9 – handoff accuracy – FAIL on coverage claims

I reproduced implementation handoff rows 1–5, 6a–6d and 7, with the source snapshot and engine reference noted under R1–R3. I reran row 6e independently on both feature and base after Debug builds:

```bash
DOTNET="$HOME/.dotnet/dotnet" NODE="$HOME/.local/share/vite-plus/js_runtime/node/26.13.1/bin/node" \
  CHROME="$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome" PERF_GPU_MODES= \
  bash tests/view25d-assets/run-view25d-assets-linux.sh "$E/assets-candidate"
# The same command from $E/base-source/Tools/MultiRackSitkaP1Lab with "$E/assets-base".
```

Feature `OVERALL: FAIL (7 passed, 4 failed)` and base `OVERALL: FAIL (7 passed, 5 failed)`. Both asset viewports on both trees timed out waiting for the fresh 2D load. Both legacy viewports also failed on each tree. Feature 1280 legacy printed `Edge did not expose a CDP page target` without the runner's `FAIL` prefix, causing the one-count difference. U01 `test-species-geometry.mjs` failed in both with `AssertionError [ERR_ASSERTION]: deadwood + crop markers built (stumps=1, snags=1, logs=1, branches=3, cropHalos=1)`. This supports a pre-existing gate failure. The row should remain tested and failed. The handoff puts it in “NOT TESTED” as well as recording the failure in the matrix. The optional perf path was disabled for my two reruns.

UC-23's result correctly describes the inner 3.5 m test band but its reported “0 standing stems … inside a drawn module” overstates the 4.0 m geometry coverage. UC-21's conclusion about exact zero displacement at every displayed stem base also overstates the runtime assertion. The underlying browser gate ran and its tallies reproduce. The assertions miss the two independent geometry findings.

### Acceptance summary

| Item | Result | Basis |
| --- | --- | --- |
| A1 | PASS | N-1 across views and replies, fenced Habitat commands and one atomic batch queue. |
| A2 | PASS in a playable woodland, FAIL in read-only survey | Inspector and normal warning pass. History read fails on the survey. |
| A3 | PASS in a playable woodland, FAIL in read-only survey | Halos and stepper pass in normal mode. Candidate read fails on the survey. |
| A4 | PASS for quote/queue behavior | Engine-driven numbers and gates pass. Static exclusion copy identified in R4. |
| A5 | FAIL | Angle, selection, rings and header DBH delta pass. Same-hover identity fails. |
| B1 | PASS | Owner export pack and provenance reproduce. |
| B2 | PASS for ingestion and display, FAIL on exact stem-base offset | Floor textures, scatter and relief render. The separate mesh litmus fails under R8. |
| B3 | FAIL | Year 0 strip absent and remaining standing trunks overlap two of the three post-clearance modules. |

### Residual scope

**NOT TESTED** in this review are the optional MG-13 baseline performance comparison, real X11 input, hardware GPUs, Firefox or native Edge, the other tutorial/layout/fullscreen and phase UI suites, and Unity or Blender. The legacy runner used the supplied Chromium wrapper, so its result is not native Edge evidence. The owner has not signed off on the asset appearance. I did not force the largest full-view response budgets or table-compaction tier. The checks cover the sampled Forest Maker geometries and read-only survey reproduction. This review records no integration, dashboard sync or owner acceptance.

### Review publication

Only `Docs/Handoffs/MultiRack-Simulation-20261203/ui-controls-and-assets/INDEPENDENT-REVIEW-gpt62sol-20261204.md` is changed by the review. The feature, integration and main refs were read only. The review branch had no remote ref at preflight. The publication target is `refs/heads/review/multi-2d-ui-controls-and-floor-assets-v1` on `origin` via a normal one-file commit and push. The coordinator return records the commit SHA and remote readback after publication.
