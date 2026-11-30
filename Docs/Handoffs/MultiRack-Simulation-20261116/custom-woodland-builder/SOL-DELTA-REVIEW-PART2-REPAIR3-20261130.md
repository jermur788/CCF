# Independent delta review — Custom Woodland Builder Part 2, Repair Cycle 3

## Integration decision

**NEEDS CHANGES.** The exact Cycle 2 tree-dictionary case now fails cleanly, and the advertised row counts are bounded. Finding C remains open. On the repaired HEAD, a real compact lane response with `stage4.areas[].canopy.fallenDeadwood` changed to null passed validation, replaced the last good frame, threw in the renderer, and left Re-read busy with no ordinary read-failure alert.

**D-030 state** — **IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES**. Findings A and B retain their Cycle 2 review results. Integration and post-integration verification are pending.

| Revision | SHA |
| --- | --- |
| Cycle 3 feature HEAD | `aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a` |
| Cycle 3 fix and tests | `81f7972f7583260bdc5122cff4b8254cbb0b84bf` |
| Previously reviewed feature HEAD | `696f1ea5e7816fdf35b66a300a4b6f070617ffcd` |
| Review branch parent | `7ad23046976b1e0de85728edcba77c71a1335a1c` |
| Integration base and GitHub integration ref | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Protected GitHub main ref | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

[Reviewed feature commit](https://github.com/jermur788/CCF/commit/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a) · [Cycle 2 review](SOL-DELTA-REVIEW-PART2-REPAIR2-20261130.md)

## Reviewer provenance

| Stage | Evidence |
| --- | --- |
| Requested | The dispatch requested a fresh top-level independent reviewer, without delegation or self-review. The thread was designated Sol. The supplied task text gave no separate requested effort. |
| Selected | T3 thread metadata reports provider `codex_3` and model `gpt-6.2-sol`. T3 supplied no separate selected effort. |
| Resolved | T3 run ordinal 1 reports `codex_3` and `gpt-6.2-sol`. T3 supplied no resolved effort. |
| Executed | The active Codex harness reports GPT-6.2 Sol at medium effort. T3 had `executedModel: null` during the run and supplied no execution effort. |

T3 reported no parent or subagent relationship. I used no delegates and ran verification from Git archives outside both worktrees. I used the feature worktree for read-only Git inspection. [CWB Part 2 repair3 delta review (Sol)](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:88bfdf41-eb86-40ce-bfae-12d707ced7f9)

## C. Compact-frame publication — FAIL

### Nested schema and publication

The validator checks `view.areas` and its lane records, string area IDs, finite extents and polygon vertices, tree arrays with string IDs, and the shape of present crop-tree IDs. It checks the container and basic element shape of non-null moisture lists. Compact decode stages the decoded members in a temporary object before validation. Fence-matched refresh catches decode and schema errors before publishing the frame, and the composer validates again before assigning the overview or invoking `applyPayload`. Re-read still sets its busy flag and refresh increments the request counter before validation. Frame publication is the state boundary protected for rejected inputs. [Validator](https://github.com/jermur788/CCF/blob/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L188) · [Composer](https://github.com/jermur788/CCF/blob/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L391)

**Blocking reproduction.** In Linux Chromium 158.0.8127.88 at 1920 × 1080, the ordinary Re-read button fetched a fence-matched HTTP 200 lane body at Year 1. I intercepted its response in-page before decode. The server had already emitted a compact frame. I changed only `fallenDeadwood` to null under each Stage 4 lane's canopy. The validator explicitly accepts null here, but the live renderer uses `records.map` on this value. After Re-read, the frame references and serialized bytes had changed, the old map markup was still visible, the ordinary alert was absent, and `state.busy` was true. Chromium reported one runtime exception, `TypeError: Cannot read properties of null (reading 'map')`, from `buildDeadwoodNodes` at line 780. The alert strip held an unrelated annual mortality event. There were zero HTTP failures, zero console errors, and zero expected preview HTTP 409s on this run. [Stage 4 validator](https://github.com/jermur788/CCF/blob/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L208) · [Renderer](https://github.com/jermur788/CCF/blob/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L771)

In the same browser session the original tree-dictionary control passed. I added distinct dictionary keys to the native 601-row version-1 tree table in a real HTTP 200 lane response while preserving its fence. The prior overview, view, scenes, Stage 4 and ecology kept their object identities and serialized bytes. The rendered map was unchanged, the ordinary read-failure alert appeared, and busy cleared. The browser recorded zero unexpected console, network or runtime errors during this control, with zero preview HTTP 409s. A subsequent unmodified Re-read cleared the read-failure alert.

My separate Node probe started from captured HTTP data and confirmed additional gaps in accepted shapes. A Stage 4 trees dictionary, a per-lane scenes dictionary, an ecology areas dictionary and a moisture record with no coordinates all passed compact decoding and schema validation. I ran the real renderer through the deadwood case above. The other cases are decoder observations. Required render inputs need validation at the publication boundary, including the distinction between an absent optional section and a present section with required collections.

### Row-count checks and Node regression tests

The patch enforces 100,000 rows per table and a shared 1,000,000-row total for compact tables throughout view, scenes, Stage 4 and ecology. For each table it verifies explicit column lengths and run descriptors and totals before expanding any of that table's columns or allocating its rows. An overlong run fails as soon as its count exceeds the remaining rows. The aggregate cap is checked incrementally, so earlier valid tables can have been expanded locally when a later table exceeds the total. [Decoder](https://github.com/jermur788/CCF/blob/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L99)

The committed test passed all 10 top-level checks under plain Linux Node v26.13.1 with built-in modules. It imports the real `api.js`, `store.js`, and `commands.js`. It drives refresh, composition, and the same `commands.reread` function bound to the browser button. It replaces the renderer hook and supplies a fetch and DOM stand-in. The browser control exercises the real renderer and alert strip. The suite covers the original invalid-run descriptor and unknown version, the dictionary-tree frame, the row-count mismatch, and both ceilings. The dictionary and row-count mismatch also drive Re-read in the suite. My separate probe independently confirmed that the repaired decoder refused all four corruption cases and a 100,001-row compact table with matching runs, preserving the input bytes in each case.

Running the same test against the exact Cycle 2 modules produced four failing groups, including the original tree error through refresh and Re-read and acceptance of a table with 100,001 rows. The five existing groups passed. I used the test's documented skip for the two-billion-row negative-control case to avoid attempting that pre-fix allocation. I found no prior test expectation weakened. The harness and valid fixture were updated to run the new assertions.

### Builder browser evidence and residual risk

Headless Windows Edge through the relay is adequate corroboration for the original tree-dictionary browser case. Re-encoding a small, genuine HTTP 200 reply in the page is adequate for exercising the real decoder and Re-read under this injected fault. That setup leaves native server compaction and other malformed shapes outside its coverage. The independent Chromium control used a natively compacted response. The builder's reported 25/25 browser checks do not establish that the unchecked Stage 4 collections are safe.

`commands.js` Re-read has no `try/finally` for unexpected renderer exceptions and is outside this repair's write scope. The claimed residual is an active blocker for this cycle because the malformed deadwood value escapes the current validator and triggers the failure today. Clearing busy alone would still leave the invalid frame published. The demonstrated Stage 4 case requires rejection before publication. [Re-read handler](https://github.com/jermur788/CCF/blob/aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a/Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L527)

## Payload measurements

I created a Heavy five-lane 120 × 120 m rectangle at 2,083 planted stems/ha in the candidate server. Year 0 held 3,000 living trees and 2,304 moisture cells. Year 1 held 2,745 living trees and 2,304 cells. I measured all 24 contiguous selections on the same server used for browser verification. Each raw HTTP 200 response byte count matched its Cycle 2 capture and stayed within the 524,288-byte soft budget. The values below are body lengths for the largest selection in each group.

| Lanes | Largest selection | Year 0 bytes | Year 1 bytes |
| --- | --- | ---: | ---: |
| 1 | E | 429,598 | 465,288 |
| 2 | D–E | 266,135 | 304,270 |
| 3 | C–E | 396,755 | 449,430 |

The producer and wire format are unchanged. The production JavaScript diff adds validation and reorders checks before expansion. I found no added forestry, geometry, lane-clipping, moisture-classification, crown or light calculations. The browser still decodes the wire format and presents server-authored data.

## Fences, evidence and limits

- The feature worktree was clean at the pinned HEAD. The review worktree was clean at the pinned parent. GitHub feature, review, main and integration refs matched the dispatch before the review. I fetched the authoritative main coordination copy.
- The feature diff is exactly five files, +547/−37, and `git diff --check` passed. The paths are `src/Ui/multi/api.js` under the lab, the three files under `tests/custom-woodland-ui/`, and `IMPLEMENTATION-HANDOFF-PART2.md`. The diff includes zero C# files and zero changes to Assets, Packages, ProjectSettings, wwwroot, Docs/Project, roadmap, .vscode, or the build gate.
- I ran the committed Linux Node test, the Cycle 2 negative control, the captured-body probes, the HTTP payload census and byte measurements, and the scoped 1920 × 1080 Chromium check. The first Chromium attempt passed the original case and timed out on a review-script assertion that expected the entire alert strip to disappear. I corrected the assertion to wait for the read-failure text to clear and repeated the same check. The final run reached both cases. I built the exact-head UI server with Linux .NET 8.0.133 and the pinned P0 reference from the previous review. The build had zero warnings and errors. The isolated server exited cleanly.
- I did not rerun Core.Tests, Phase1.Save.Tests, the Part 1 console suite, the 1280 × 720 browser flow, `build/2d-gate/selftest.sh`, the full gate, Unity, or the builder's full acceptance harness. I did not verify dashboard synchronization.

Durable evidence is under `/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review3-20261130/`. See `refs-before.log`, `refs-after.log`, `active-tasks-live.md`, `fences.log`, `feature.diff`, `compact-frame.log`, `compact-negative.log`, `schema-probe.mjs`, `schema-probe.log`, `browser.mjs`, `browser.py`, `browser-and-payload.log`, `browser-and-payload-first.log`, `browser-server.log`, `ui-build.log`, and the 24 `y{0,1}-n*.json` HTTP captures.

INTEGRATION DECISION: NEEDS CHANGES — D-030: IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES — NOT merged to integration/2d-sim or main.
