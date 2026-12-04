# Independent R4 review of the Scots pine 2.5D driver

| Field | Value |
|---|---|
| Task | `mrk-multi-2d-scots-pine-25d-v1` |
| Reviewed branch | `feat/multi-2d-scots-pine-25d-v1` |
| Reviewed HEAD and Repair 3 commit | `370bcb6b8a50277f84206d1f7c40b76e9e44fcd4` |
| Pinned parent | `1574a28d3e79cc401fb36d9037182124eb2b7b16` |
| Feature base | `610d9296f3b1d4fa39750d4bd8776a3fe650557d` |
| Prior review HEAD | `e9f312901e74a32a67122108109e88de5e84e73f` (R3, NEEDS CHANGES) |
| Review branch | `review/multi-2d-scots-pine-25d-v1-r4` |
| Review worktree | `/media/jer/Files/CCF/Operations/CCF-Multi-2D-ScotsPine25d-Review-R4-20261204` |
| Author route | `claudeAgent / claude-sonnet-5-5 / medium` (Repair 3 trailer) |
| Reviewer route | `codex / gpt-6.2-sol / medium` (separate review context) |
| R4 criteria | **8 PASS / 0 FAIL / 3 NOT TESTED** |

INTEGRATION DECISION: APPROVE

## Criteria

Commands ran from the pinned R4 worktree. The exact Node and probe commands follow the table.

| # | Criterion | Result |
|---|---|---|
| 1 | Target and parent. `git rev-parse HEAD`, `git rev-parse HEAD^`, `git rev-parse --abbrev-ref HEAD`, `git status --porcelain=v1`, `git rev-parse refs/heads/feat/multi-2d-scots-pine-25d-v1`, `git merge-base --is-ancestor 610d9296f3b1d4fa39750d4bd8776a3fe650557d HEAD`. | **PASS.** Candidate, review branch and direct parent matched. Feature branch pointed at the candidate. Clean initial worktree. Feature base is an ancestor. |
| 2 | Change scope. `git diff --name-status 1574a28d..HEAD`, `git diff --stat 1574a28d..HEAD`, `git diff --check 1574a28d..HEAD` and the exclusion check below. | **PASS.** Only the driver and `REPAIR-HANDOFF-3.md` changed, with 118 insertions and 5 deletions. Whitespace check clean. Zero changes outside the fence, including runtime source, other tests, build paths, Unity assets, packages, project settings and project docs. |
| 3 | Driver parse. | **PASS.** `node --check` exited 0. |
| 4 | E08 propagation. Inspected both catches and the E08 predicate in [the driver](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs#L978). Ran the new and old probes. | **PASS.** The initial invalid gate, second invalid gate and second invalid remount each returned E08 FAIL with the corresponding stage. The valid gate case returned E08 PASS. Old-driver controls reproduced the second-gate and remount false passes. Source inspection confirms the E10 throw and E14 final-gate throw reach the phase catch, and U07 exercises the E10 throw. |
| 5 | E13 comparability. Inspected [the sampling loop](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs#L473) and [the adapter hook](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1298). Ran the new and old probes. | **PASS.** Shared warm-up applies fit, draws forced LOD0/1/2, releases the override and restores fit before the baseline and all three remount samples. The adapter draws synchronously on each call. Three post-orbit samples remain in 2.5D. The stable mock passed with geometries `[20,20,20,20,20,20,20]`. The orbit-growth mock failed with `[20,24,20,24,20,24,20]`. The old stable mock reproduced the false mismatch with `[20,20,6,6,6,6,6]`. |
| 6 | U06 adapter readiness. | **PASS.** 14 assertions, including independent asset-group completion and stale callback handling across remount. U06 tests the mounted adapter with a fake renderer. |
| 7 | U07 driver guard. | **PASS.** 10 assertions, including E10 abort, remount abort, seven correctly placed E13 samples and detection of geometry growth in the orbit mock. The added warm-up does not break the assertions. |
| 8 | Repair handoff accuracy. Compared [the Repair 3 handoff](REPAIR-HANDOFF-3.md) against the full delta and the observed results above. | **PASS.** The scope, verdicts, counter sequences and mock evidence limits matched. See the diagnostic wording note below. The historical U06/U07 omission was superseded by this review's reruns. |
| 9 | Edge/CDP E08 and E10–E14 on both viewports. | **NOT TESTED.** `command -v node node.exe microsoft-edge microsoft-edge-stable msedge msedge.exe chromium chromium-browser` found Linux Node and Chromium only. The runner's configured Windows Node path and the driver's Edge executable were unavailable. |
| 10 | Actual WebGL geometry and texture counters. | **NOT TESTED.** The targeted probe models registration. U06 uses a fake renderer, and U07 mocks diagnostics. |
| 11 | Wider verification. | **NOT TESTED.** The owner's scope deferred .NET, U01–U05, Core/Save, `selftest.sh`, the mutation matrix and Unity. |

```bash
git diff --exit-code 1574a28d..HEAD -- . \
  ':(exclude)Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs' \
  ':(exclude)Docs/Handoffs/MultiRack-Simulation-20261204/scots-pine-25d/**'

driver=Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs
probe=/media/jer/Files/CCF/Operations/CCF-Multi-2D-ScotsPine25d-Repair3-Probe-20261204
node --check "$driver"
git show "1574a28d:$driver" | cmp - "$probe/driver-old.mjs"
node "$probe/probe.mjs" "$driver" . new
node "$probe/probe.mjs" "$probe/driver-old.mjs" . old
node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs
node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-driver-guard.mjs
```

## Findings and residual risks

- **Low, diagnostic wording.** The new E14 throw reaches the inherited generic abort message at [drive-view25d-slice.mjs:1018](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs#L1018). On that path, “remaining E1x pine checks not run” is misleading because E14 already logged its verdict and is the last check in the phase. E14 and E08 still record failures with the final-gate stage. The handoff's description of the preserved valid case applies to its E08 verdict. The rendered log also drops the space after the semicolon at [drive-view25d-slice.mjs:1025](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs#L1025).
- The R3 blockers are closed for the driver delta under the inspected control flow and mock evidence. Live renderer counters and the rest of the two-viewport Edge/CDP qualification remain open. No fixes are required for the scoped R4 decision.
