# Independent delta review — Custom Woodland Builder Part 2, Repair Cycle 4

INTEGRATION DECISION: NEEDS CHANGES — D-030: IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES — NOT merged to integration/2d-sim or main.

Gate G2, with a G3 test-integrity check. Finding C remains open. The Cycle 3 deadwood blocker and every named nested corruption now reject cleanly. Two additional renderer inputs still let a corrupt frame replace the last good one. The Money switch also takes the success path when its replacement frame is refused. Findings A and B retain their prior acceptance. Integration and integrated verification are pending.

| Revision | SHA |
| --- | --- |
| Candidate docs HEAD | `2d41cb21b300b39a15e4b859a661e73913ac4820` |
| Candidate code | `7e2d22b40a19b55101b6233dc31c042336234748` |
| Reviewed base | `aa61ab57ad0e3b4a130f77cca01ceb658bcbfe7a` |
| Review-branch parent | `6fcafb89cf29305b262fb1c679e8435eb2a315d3` |
| Integration base and GitHub integration ref | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Protected GitHub main ref | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Latest canonical-context source change in candidate ancestry | `62e39ec621e38a84030c08b35a171e297056c9ed` |

[Candidate](https://github.com/jermur788/CCF/commit/2d41cb21b300b39a15e4b859a661e73913ac4820) · [Cycle 3 review](SOL-DELTA-REVIEW-PART2-REPAIR3-20261130.md)

## Reviewer provenance

| Stage | Model and effort | Evidence |
| --- | --- | --- |
| Requested | GPT-6.2 Sol, medium | Owner routing instruction and coordinating ledger |
| Selected | `codex_3` / `gpt-6.2-sol`, medium | Routing decision `cwb-p2-r4-review-01`, dispatched attempt 02 |
| Resolved | `codex_3` / `gpt-6.2-sol` | Launch receipt and T3 run ordinal 1. T3 exposes no separate resolved-effort field here |
| Executed | GPT-6.2 Sol, medium | Active Codex harness. T3 `executedModel` was null while running |

T3 reported no parent or subagent relationship. I performed this review directly in the registered review lane without delegation. Thread ID `mcp:launch:86ba6af3f9f6f467debb86243fc23460ae65fb2d4fa5e8b7ca5b0e0f41caecc9`. [CWB Part 2 Repair Cycle 4 — independent delta review (Sol)](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:launch:86ba6af3f9f6f467debb86243fc23460ae65fb2d4fa5e8b7ca5b0e0f41caecc9)

## Verification

Commands below use Ubuntu WSL. The browser build ran in the candidate worktree and wrote to ignored build outputs. The negative control, mutation, capture scripts, fixture copy, save data and browser evidence stayed outside the Git worktrees.

| Criterion | Result | Command and evidence |
| --- | --- | --- |
| 1. Exact delta and protected refs | PASS | `git diff --name-status aa61ab57..HEAD`, `git diff --check aa61ab57..HEAD`, `git status --porcelain=v1 -b`, `git merge-base HEAD origin/integration/2d-sim` and `git ls-remote origin` for the four named refs. See `fences.log`, `refs-before.log`, `refs-pre-push.log` and `refs-after.log`. |
| 2. Original Finding C cases | PASS | Committed C12 and the independent Chromium controls below. The seven named variants passed on each of plain and native compact HTTP 200 replies. |
| 3. Node suite, prior assertions and negative control | PASS | Candidate **174 passed, 0 failed**, 158 walker node checks, 1,128 walker corruptions, 17 named cases. Cycle 3 negative control **10 passed, 4 failed, 1 skipped**, exit 1. C12 reproduced the deadwood-null `TypeError` on `filter`. C14 reproduced `busy === true`. C10 found no schema export and C13 found the old missing boolean return. C9 is deliberately skipped on this control because of its two-billion-row input. No C0–C9 assertion was removed or weakened. See `compact-frame.log`, `compact-negative.log`, `walker-control.log`. |
| 4a. Independent nested corruption | FAIL | `python3 -u launch_independent.py native` and `python3 -u launch_independent.py plain`. Native **9 passed, 2 failed**. Plain **9 passed, 3 failed**, including the Money caller. See `independent-{native,plain}.log`, raw `independent-*.json` HTTP bodies and the reproduction table. |
| 4b. Valid-frame acceptance | PASS | `python3 -u matrix.py`, `python3 -u matrix-extra.py`, then `node validate-matrix.mjs "$P/src/Ui/multi"` in the evidence directory. **270/270 accepted**, 252 plain and 18 natively compact, each checked twice. MA-1 and MA-1 Mixed, custom natural 2–5-lane woodlands, Money On and Off, every Year 0–8 and one-lane reads on larger stands. Custom woodland creation with one total lane returned HTTP 409 in both money modes. The server sets `ForestMakerBounds.MinLanes = 2`. No valid one-total-lane custom frame exists in this matrix. See `matrix-http.log`, `matrix-extra-http.log`, `matrix-validate.log` and `matrix-*.json`. |
| 5. Committed 1920 × 1080 run | PASS | SDK 8.0.133 build succeeded with 0 warnings and 0 errors. Linux Chromium browser **33 passed, 0 failed** (static 1, full 27, restart/load 5). Zero unexpected console, runtime or network errors and two expected preview HTTP 409s. All four corrupt controls had a clean Re-read clear the alert. See `ui-build.log`, `run.log` and screenshots. |
| 6a. Prepublication coverage and caller handling | FAIL | `git diff aa61ab57..HEAD -- "$P/src/Ui/multi"` plus the live controls. Both publication routes call the same recursive validator, but its declaration omits inputs the renderer dereferences. Command follow-up can proceed when a replacement frame is refused. See `production.diff`. |
| 6b. Busy release and Re-read lock by inspection | PASS | `takeBusy` captures the release in a closure and only its first call clears busy. A later `finally` cannot clear a successor's busy. `afterGoodReread` retains the `lockCount` comparison and unlocks only after a good read with the same generation. C14 and the live renderer exceptions confirm Re-read clears busy even when rendering throws. I did not force a concurrent lock generation or successor busy claim at runtime. |
| 6c. Queue and Money error paths | FAIL | Source inspection of `onPlantQueue`, `onSpotQueue` and `onEconomyToggleConfirmed` in `commands.js`. The queue's `finally` clears both flags, but its success branch ignores a failed refresh or `false` and can report an order from stale state and continue with a stale fence. Spot Clear similarly clears the draft and can display a placeholder success. Live Money control reproduced the reset and misleading announcement. Queue and Spot Clear outcomes were source-reviewed only. |
| 7. Implementation handoff | FAIL | Code/base SHAs, file fence, Node counts, browser counts and 44/44 captured-frame claim match. The handoff accurately recorded its pre-review state as IMPLEMENTED ON TASK BRANCH, NOT INDEPENDENTLY REVIEWED, NOT INTEGRATED and NOT MERGED. The whole-frame coverage claim fails the independent controls. I did not rerun the builder's eight-mutation batch. I ran a different, independent live-code mutation. |

### Main commands

```bash
W=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CustomWoodland-UI-V3-20261130
E=/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review4-20261130
P=Tools/MultiRackSitkaP1Lab
N=/home/jer/.local/share/vite-plus/bin/node
cd "$W"
PATH=/home/jer/.local/share/vite-plus/bin:$PATH node "$P/tests/custom-woodland-ui/compact-frame.test.mjs"
git archive aa61ab57 "$P/src/Ui/multi" | tar -x -C "$E/negative"
CWB_NEGATIVE_CONTROL=1 CWB_MULTI_ROOT="$E/negative/$P/src/Ui/multi" \
  "$N" "$P/tests/custom-woodland-ui/compact-frame.test.mjs"
CWB_MULTI_ROOT="$E/walker-control/$P/src/Ui/multi" "$N" "$P/tests/custom-woodland-ui/compact-frame.test.mjs"
cd "$W/$P"
/home/jer/.dotnet-8.0.133/dotnet build src/Ui/SitkaP1.Ui.csproj
B=/home/jer/.ccf-orch/evidence/custom-woodland-part2-sol-20261130/browser-bin
CWB_VIEWPORTS="1920 1080 vp1920" NODE="$N" \
  EDGE="$B/chrome-headless-shell-linux64/chrome-headless-shell" \
  LD_LIBRARY_PATH="$B/local-libs/usr/lib/x86_64-linux-gnu" \
  bash tests/custom-woodland-ui/run-custom-edge.sh "$E"
cd "$E"
python3 -u launch_independent.py native
python3 -u launch_independent.py plain
python3 -u matrix.py
python3 -u matrix-extra.py
"$N" validate-matrix.mjs "$W/$P/src/Ui/multi"
H=/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair4-20261130
"$N" "$H/tools/validate-captures.mjs" "$W/$P/src/Ui/multi" "$H/captures" \
  /home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review3-20261130
```

The test walker traverses the actual exported schema through fields, list items and dictionary values. Its test fixture is independent of the runtime decoder. An unexercised declared node fails C11, but the schema and tests can agree while missing a renderer input. The walker intentionally excludes the root and `any` nodes. For a spot check I exported the candidate modules and bypassed validation of the present ground-cell `centreU` value while retaining its schema declaration. The walker failed specifically on the plain wrong-primitive `centreU` case, and C11 failed (172 passed, 2 failed, exit 1).

### Exact independent corruption results

The probe passed the real fence and response through the actual Re-read button. Each test navigated to a fresh page with the last good frame already drawn. It intercepted a real HTTP 200 before JSON decoding and saved the original body. The separate Money test used the real command handler and server response. The compact Re-read body was 296,512 bytes and source `tablesCompacted === true`; the plain body was 749,426 bytes.

| Corruption | Plain | Native compact |
| --- | --- | --- |
| `stage4.areas[0].canopy.fallenDeadwood = null` | PASS | PASS |
| `stage4.areas[0].canopy = null` | PASS | PASS |
| Delete `stage4.areas[0].canopy` | PASS | PASS |
| Stage 4 lane `trees` as a dictionary | PASS | PASS |
| Per-lane `scenes` as a dictionary | PASS | PASS |
| `ecology.areas` as a dictionary | PASS | PASS |
| Delete a moisture cell's required `xm` coordinate or its compact column | PASS | PASS |
| Stage 4 ground collection as an object | PASS | PASS |
| `stage4.approvedPrunes` as an object | PASS | PASS |
| `ecology.birchAlder.species = null` | FAIL | FAIL |
| `view.events = [null]` | FAIL | FAIL |
| Money switch reply with `fallenDeadwood = null` | FAIL | NOT TESTED |

Each of the nine passing variant pairs kept all five frame object identities and the same JSON bytes, showed the ordinary read-failure alert, cleared busy and produced zero page errors. Both independently failing frame mutations changed identities and bytes, left the read-failure alert absent and produced one page TypeError per run. Busy cleared in every case.

The committed browser driver printed the following controls. The original tree-dictionary control starts from a plain HTTP reply and builds the malformed version-1 table in the page. The new deadwood case uses the real compact response directly.

```text
CORRUPT nested-dictionary {"settled":true,"applied":"lane MA-A trees is a valid version-1 table that decodes to a dictionary of 242 entries","server":{"status":200,"tablesCompacted":false,"lanes":["MA-A","MA-B"],"bytes":345605},"mapDiff":null,"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
CORRUPT native-deadwood-null {"settled":true,"applied":"stage4.areas[].canopy.fallenDeadwood = null on 3 lanes of a server-compacted reply","server":{"status":200,"tablesCompacted":true,"lanes":["MA-B","MA-C","MA-D"],"bytes":440723},"mapDiff":null,"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
NATIVE native-deadwood-null yes: server reply status 200, tablesCompacted true, lanes ["MA-B","MA-C","MA-D"], body bytes 440723 (not re-encoded in the page)
```

## Blocking findings

1. **Finding C — the validator still publishes invalid frames.** `SPECIES_SECTION` declares only `site` and `recruits`. With a present birch/alder section, the legend unconditionally calls `ba.species.find`. Setting its genuine array to null threw `Cannot read properties of null (reading 'find')`. `view.events` admits arbitrary items through `list(ANY)`. Replacing the list with `[null]` threw `Cannot read properties of null (reading 'workRevision')` in `renderReceipt`. Both faults reproduced through direct and composed publication. The validator needs to check the shape of the consumed event records and nested collections, and the species collection on the section that renders it. A consumer audit is needed beyond the currently declared nodes. [Species schema](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L294) · [Legend](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L1247) · [Events schema](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L222) · [Receipt](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js#L372)
2. **The Money switch proceeds after client frame refusal.** On a two-lane custom woodland I seeded a client planting draft and switched Money On via the real server. I changed only Stage 4 deadwood to null in the HTTP 200. `applyPayload` correctly refused the replacement and left the five frame refs and bytes intact. The caller had already run `resetSessionUiState`, so the draft was lost. It then announced “Started fresh Year-0 session with Money On (active).” while the prior frame and the read-failure alert remained, and sent a year-preview request that returned HTTP 409 against the old fence. Validate the replacement before resetting session UI, and handle refusal before success announcements or follow-up reads. In the lane-read branch, handle the failed refresh result as well. The queue and Spot Clear have analogous unchecked outcomes. [Money switch](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L303) · [Plant queue](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L67) · [Spot Clear](https://github.com/jermur788/CCF/blob/2d41cb21b300b39a15e4b859a661e73913ac4820/Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L135)

The normal direct Re-read and the direct paths in `api.run` honor the new boolean. Several other callers outside the repair fence still ignore it, as the implementation handoff notes. The renderer runs after publication, so `finally` can release busy but cannot restore a previous frame after an exception. The two repros above demonstrate that distinction.

## Fences and limits

- The feature diff is precisely `api.js`, `commands.js`, `compact-frame.test.mjs`, `drive-custom.mjs` and `IMPLEMENTATION-HANDOFF-PART2.md` (+1,047/−180). Zero C#, Assets, Packages, ProjectSettings, wwwroot, Docs/Project, roadmap or build edits. No server, wire format or forestry-calculation change. The feature worktree was clean at the candidate. The review worktree was clean at `6fcafb89` before writing this single handoff. The authoritative main coordination copy was fetched at task start and the supplied packet scoped this review.
- Both browser flows and the independent drivers used isolated temporary server/save data. No protected ports or listed stale processes were touched. All nine listed processes were still present after the runs. All review-owned browser and server processes exited.
- The full gate, S0c module/reconstruction checks, Core.Tests, Phase1.Save.Tests, Part 1 console suite, 1280 × 720 browser flow and Unity were NOT TESTED. Dashboard synchronization was not verified. These results apply to the pinned candidate only.
- Evidence directory `/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review4-20261130/`. The matrix and independent probe record HTTP bodies captured during this review. A file named `walker-control.log` records the out-of-repo validator mutation. The candidate UI build used the feature worktree's existing SDK and ignored build outputs. No source was edited.
