# Independent delta review — Custom Woodland Builder Part 2, Repair Cycle 2

## Integration decision

**NEEDS CHANGES.** Findings A and B pass. Finding C handles the two failures reproduced in Cycle 1, but still publishes a malformed compact lane frame when a nested tree table decodes to a dictionary. A real Chromium re-read replaced the last good frame, threw `TypeError: area.trees is not iterable` and left the page busy. Validate the nested data consumed by the UI before publishing the frame and include this case in the regression tests.

**D-030 state** — **IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES**. This review records branch-level evidence. Integration and post-integration verification are pending.

| Revision | SHA |
| --- | --- |
| Repaired feature HEAD | `696f1ea5e7816fdf35b66a300a4b6f070617ffcd` |
| Previously reviewed feature HEAD | `6e2b09bb18f00e9befd2d0801c17c89527da9a91` |
| Historical custom-save writer | `79e5ff6676fe280f2481b5b8146e894fe40e621f` |
| Review branch parent | `fc0bf6ee3a33fd7ad654cd325761524a2f0e7f7e` |
| Integration base and GitHub integration ref | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Protected GitHub main ref | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

[Reviewed commit](https://github.com/jermur788/CCF/commit/696f1ea5e7816fdf35b66a300a4b6f070617ffcd) · [Cycle 1 review](SOL-DELTA-REVIEW-PART2-REPAIR1-20261130.md)

## Reviewer provenance

| Stage | Evidence |
| --- | --- |
| Requested | The dispatch specified a fresh, independent top-level reviewer, GPT-6.2 Sol at medium effort, with no delegation. |
| Selected | The dispatch records the Sol reviewer launch. The resulting T3 thread reports `codex_3` and `gpt-6.2-sol`. No separate selected-effort field was available in thread readback. |
| Resolved | T3 run ordinal 1 reports `codex_3` and `gpt-6.2-sol`. T3 supplied no resolved-effort field. |
| Executed | The active Codex harness identifies GPT-6.2 Sol at medium effort. T3 exposed `executedModel: null` during the run and supplied no execution-effort field. |

T3 reports no parent thread or subagent relationship. I used no delegates and ran the checks from clean archives of the exact revisions under a separate evidence directory. The feature worktree supplied read-only Git metadata for provenance checks. [CWB Part 2 repair2 delta review (Sol)](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:b3bd50eb-6d2f-4a55-8697-9b77ffedf19d)

## A. Saves and deer pressure — PASS

I built and ran three versions of the real local UI server. The `79e5ff66` server created and saved four custom woodlands through the public endpoints, all recording 0.2. A process running `696f1ea5` wrote new slots, stopped, and another process running the same candidate loaded both sets from disk. I compared original slot bytes across each load and checked pressure by saving the loaded session into a separate slot. Successful loads also preserved the compared tree and area, scene, recipe and source projections.

| Deer preset | Exact prior writer slot at candidate load | Candidate slot before and after fresh-store load |
| --- | --- | --- |
| None | HTTP 409 `SaveOptionsMismatch`, identical bytes | `00000000` (0.0) |
| Low | HTTP 409 `SaveOptionsMismatch`, identical bytes | `3dcccccd` (0.1) |
| Standard | HTTP 200, `3e4ccccd` (0.2), identical bytes | `3e4ccccd` (0.2) |
| Heavy | HTTP 409 `SaveOptionsMismatch`, identical bytes | `3ecccccd` (0.4) |

Heavy also round-tripped at Year 1 with 0.4. A built-in V2 and a non-custom preset V3 written by `523e2e59` both loaded with unchanged slot bytes and matching projections. The existing V2 byte-identity assertions also passed. The delta changes neither the save schema version nor the block keys or codecs. The Cycle 2 handoff explicitly documents the Manager ruling and all three affected presets. [Builder handoff at candidate](https://github.com/jermur788/CCF/blob/696f1ea5e7816fdf35b66a300a4b6f070617ffcd/Docs/Handoffs/MultiRack-Simulation-20261116/custom-woodland-builder/IMPLEMENTATION-HANDOFF-PART2.md#L309)

The new in-process tests reproduce the old 0.2 option mismatch and exercise the current loader through a fresh store. They are adequate regression coverage for that rule. Alone they leave a historical-writer evidence gap because they serialize with the current code. The actual `79e5ff66` executable and fresh slots close that gap for the four tested Year 0 saves.

## B. Missing custom marker and legacy geometry — PASS

The separate geometry probe stripped the marker from a convex rectangle and from a concave L. Both known-custom rings failed at Canopy Evaluate, Canopy LightFields, Stage 5 containment and Stage 5 placement. The committed live-session test also stripped the generated markers, verified `PolygonInvalid` from a fresh canopy evaluation and annual advance, and confirmed the refused advance left Year 0 active.

I measured the original half-plane behavior directly on the `523e2e59` build. Both original predicates excluded `(-1e-12, 10)` and `(0, 10)`, and accepted `(1e-12, 10)` and `(15, 10)`, in metres in the same 30 m CCW square. The candidate gave the identical four results in both consumers with legacy origin, for both marked and unmarked polygons.

The session's readonly `customLanes` comes from its experiment definition. Only the custom generator enables `AllowSimplePolygons`. The session constructs its geometry from that definition and supplies the origin explicitly to canopy, ground, planting and Stage 5 inputs. Annual and species consumers forward it, and V3 restore reconstructs the definition from the saved recipe. I found no marker-only route in those live paths. The nullable default remains relevant to future callers: omitting the origin delegates the choice to the marker, so an origin-blind caller with an unmarked convex custom lane could still take the legacy path. The fail-closed guarantee applies at boundaries that supply the origin.

## C. Compact-frame publication — FAIL

The committed Node test imports the real `api.js` and `store.js`. It passed all five groups under plain Linux Node v26.13.1 with built-in modules. Substituting the exact `6e2b09bb` API reproduced three failing groups, including the uncaught TypeErrors for the invalid run descriptor and unknown table version.

In 1920 × 1080 headless Chromium, I changed one lane reply at a time after an actual server HTTP 200 and preserved the matching fence. The normal `reread` handler displayed its ordinary read error for both original inputs. The previous frame serialized byte-for-byte identically, its references and rendered map stayed intact and the busy flag cleared.

A third input used a syntactically valid version-1 table with dictionary keys in `view.areas[].trees`, where the renderer requires an array. `tableColumns` accepted the table and `requireLaneFrame` accepted the area because it verifies the area's object type and `areaId` but leaves `trees` unchecked. The composer published the overview and `applyPayload` replaced the frame before the renderer threw. Frame identity and bytes changed, the already rendered map stayed visible, the normal error alert did not appear, and `state.busy` remained true. The test caught the rejection only to record the resulting state. The table checks also bound run lengths to the advertised row count without bounding that row count independently. The observed blocker is the nested schema failure. [Decoder and validator](https://github.com/jermur788/CCF/blob/696f1ea5e7816fdf35b66a300a4b6f070617ffcd/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L99) · [Frame publication](https://github.com/jermur788/CCF/blob/696f1ea5e7816fdf35b66a300a4b6f070617ffcd/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L326)

I inspected the browser JavaScript across `523e2e59..696f1ea5` under `/multi`. It expands columns, run lengths and string indexes, collects player settings and displays server-authored data. SVG coordinate transforms, colours and legend assembly are presentation. I found no forestry, lane clipping, moisture classification, crown or light calculations.

## Payload measurements

I created a 120 × 120 m Heavy, five-lane woodland at 2,083 planted stems/ha. Preview and initial live state held 3,000 living trees and 2,304 moisture cells. After one advance there were 2,745 living trees and 2,304 cells. These are the largest raw HTTP 200 bodies for each contiguous lane count.

| Lanes | Largest selection | Year 0 bytes | Year 1 bytes |
| --- | --- | ---: | ---: |
| 1 | E | 429,598 | 465,288 |
| 2 | D–E | 266,135 | 304,270 |
| 3 | C–E | 396,755 | 449,430 |

All 24 reads were under the 524,288-byte soft budget and 4,194,304-byte hard ceiling, with full history. Single-lane responses stayed plain. The actual decoder reproduced the same trees, area polygons, moisture cells and scenes as the authoritative whole view for every selection. Stage 4, ecology rollups, species and pruning maps and ecology cells matched independent single-lane reads after adjusting the response-local lane index. Repeat decode was idempotent.

## Fences, test results and open items

- The feature worktree was clean. The four-commit cycle delta is exactly **17 files, +773/−48**, and `git diff --check` passed. Both `Program.cs` changes add one test registration. Existing test expectations are untouched. The delta stays outside the specified protected paths, fixtures, stands, frozen baselines, roadmap, dependencies, npm, bundler and LFS. The accepted G4 scanner fix `609ea94d` is an ancestor and the cycle delta leaves its files untouched.
- The GitHub main, integration, feature and review refs matched the stated SHAs at preflight. I fetched the authoritative main coordination copy. The review branch was clean at the exact parent.
- Clean final builds of Core, UI, Core.Tests, Phase1.Save.Tests, the Part 1 console project and the two control UI versions each produced **0 warnings and 0 errors** using Linux .NET **8.0.133**. The P0 DLL SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- Core.Tests passed **367/367** with the full provenance inputs. The initial archive runs lacked files required by source-provenance checks. Adding the exact committed inputs resolved those setup failures. The unchanged G3 stage from the gate script verified the final Core stdout and the P0 seed at **9/9 frozen SHA-256 anchors, zero drift**.
- Phase1.Save.Tests yielded **103/104**, then **104/104** twice. The only failure was the documented intermittent NB1c generation check, `expected 1, got 3`. The exact-head run is therefore intermittently red. The unchanged gate selftest already recognizes this exact pre-existing race, and neither the test nor Phase1 slot code changed in the repair. I found no Cycle 2 save regression in the independent slot checks. The intermittency remains relevant when interpreting a single red run.
- Part 1 console suite **46/46**, with validated canonical digest `86db0555aaf41405995b4213ecb3cbcadd9c0bab8fa36ac58bc37412dce8cbf5`.
- The 1920 × 1080 ordinary Chromium flow passed 17 checks, including layout, preview and paint, clipped-lane creation, annual advance, replace confirmation and save. There were zero unexpected console, network or runtime errors. Two known preview HTTP 409 validation responses were counted separately. The three corrupt replies tested afterward passed two controls and failed one as documented above, giving 19/20 overall.
- The independent runtime matrix covers the above recipes and two years. I did not run the full `build/2d-gate/selftest.sh`, full G4/G5, Tier B, 1280 × 720, Unity or unrelated sweeps. Dashboard publisher synchronization was outside this one-file review and remains unverified.

Durable evidence is under `/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review2-20261130/`. See `refs-before.log`, `fences.log`, `build-*.log`, `g2-core-tests.log`, `g2-save-tests-{1,2,3}.log`, `g3.log`, `g3-anchors.json`, `part1.log`, `slots.log`, `geometry.log`, `geometry-base.log`, `compact-frame.log`, `compact-negative.log`, `payload-verified.log`, `fidelity.log` and `browser.log`.

INTEGRATION DECISION: NEEDS CHANGES — D-030: IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES — NOT merged to integration/2d-sim or main.
