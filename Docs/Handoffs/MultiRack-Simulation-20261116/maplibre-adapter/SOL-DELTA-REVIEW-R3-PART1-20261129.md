**INTEGRATION DECISION: APPROVED** for the Part 1 repair 3 delta. G4 remains pending. Part 1 cannot merge alone.

# MapLibre Display Adapter Part 1 independent delta review, repair 3

- Reviewed feature `5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa`. Repair code `eb3769e6219dc23bd3f848f088ba144640be3084`. The feature tip adds only the implementation handoff and tracked evidence summary to the repair code. [Reviewed feature](https://github.com/jermur788/CCF/commit/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa) · [Repair code](https://github.com/jermur788/CCF/commit/eb3769e6219dc23bd3f848f088ba144640be3084)
- Prior reviewed head `c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd`. Original base `b2006767cbe70fa2c822497470908251a0fd6ffd`. Locked context `bdeb6a324acaf4129c10fb0846faac8b64974360`. I fetched the authoritative live coordination file from GitHub and used the review packet for the exact scope and publication authority. [Prior review](./SOL-DELTA-REVIEW-R2-PART1-20261129.md) · [Live coordination](https://github.com/jermur788/CCF/blob/main/Docs/Project/coordination/active-tasks.md)
- This document is the sole file in the review publication commit on `review/multi-2d-maplibre-adapter-v1`, with sole parent `7c1651bd3e14f0887c1af603debd5cca6d819060`. The file history identifies the publication commit. [Publication commit history](https://github.com/jermur788/CCF/commits/review/multi-2d-maplibre-adapter-v1/Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/SOL-DELTA-REVIEW-R3-PART1-20261129.md)
- D-030 state is **IMPLEMENTED ON TASK BRANCH and REVIEWED**. Live `/multi` wiring and integration verification are pending. [D-030](https://github.com/jermur788/CCF/blob/bdeb6a324acaf4129c10fb0846faac8b64974360/Docs/Project/decision-log.md#L76)

## Gate decisions and findings

- **G2 acceptance PASS for standalone Part 1, including AC-3.** AC-1 and AC-2 passed the vendor and geo checks. B01–B32 passed in one run. B10 verified the eight-layer order and four empty reserved slots. B14–B15 verified the 65% default and imagery-only opacity. B04, B16 and B17 verified the fallback messages, with selection retained and zero modals in the failure cases. B03 and B20 verified the fresh Clean Woodland default, zero vendor requests and zero storage writes or cookies. AC-4 passed both file fences and the clean-tree/protected-ref checks. B32 passed AC-3b staging. [Acceptance criteria](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/specs/multi-2d-maplibre-adapter-v1/spec.md#L154)
- **G3 measurement integrity PASS.** The prior blocking finding is resolved. A worker-session cancellation now reaches the page-announced attempt and fails AC-3 accounting when its own receipt completed. The shared lookup preserves the previous response lookup, prefers the event's own session and allows page fallback only for an attached worker. An unattached session still records a setup failure. A page event looks only in the page. Same-session failures still derive `endWallMs` from the same clock, while the replayed split-session failure leaves it null. For a non-cancel failure the generic failure diagnostic remains; an attributed failure can satisfy the existing answered-or-failed check. Response orphan handling, receipt pairing, `reconcileAttempts`, `accountingClean` and the B24 decision expression are unchanged. [Shared lookup](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L206) · [Failure event](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L321) · [B24 accounting](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L1886)
- **G4 PENDING.** B32 verified seven modules and the staging simulation. The standalone check reported zero Part 1 problems and 27 pending Part 2 registrations. The live module-graph source on `71cfb473` hashes to `baf9c9be5e3f7adfdddfa5ce0f3b7ff34ab840815653d9fb77367edfaff935d3` and requires the routes, embedded resources and static reachability. Part 2 remains queued. [Staging contract](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/specs/multi-2d-maplibre-adapter-v1/integration-staging.md#L8) · [Live module-graph gate](https://github.com/jermur788/CCF/blob/71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5/Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs#L141)

No blocking or non-blocking defects were found in the candidate. The shared fallback relies on Chromium's request-ID identity. The shipped own-session control proves a tracked worker attempt wins if both sessions have the same ID. A malformed stream with a colliding ID and no worker record could mark a page attempt because the fallback has no independent URL or target check. The captured Edge trace had 226 request records, zero cross-session attempt-ID overlaps and 26 page-announced worker responses, each matched once. The independent live run also had zero cross-session attempt-ID overlaps. Chromium uses the worker's DevTools token for its main resource and a process-prefixed ID for ordinary resources. [Own-session control](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/test-split-session-cancel.mjs#L155) · [Chromium request IDs](https://chromium.googlesource.com/chromium/src/+/53d980758e045d7aa124a0d488f174cc85701a5d/third_party/blink/renderer/core/inspector/identifiers_factory.cc#53)

## Independent verification

| Gate | Passed | Failed | Detail |
|---|---:|---:|---|
| Vendor integrity | 18 | 0 | Four files hashed |
| Geo oracle | 38 | 0 | Max round trip 7.3065e-8 m. Vincenty 30/80/120 m errors 3.9981e-7 / 4.4374e-7 / 3.3160e-7 m |
| Offline B24 attempts | 31 | 0 | C4, C7, replays and withholding |
| Offline split-session cancellation | 16 | 0 | Split and same session, non-cancel failure, worker-internal, combined, own-session wins |
| Independent captured #20 replay | 6 | 0 | Three variants against each driver. Old worker-session variant reproduced the defect |
| Own-session-only mutation | 9 | 7 expected | Exit 1 and names #20 in the failed assertion. Control before and restored copy both exit 0, 16/0 |
| Initial browser invocation | 0 run | 0 run | Exit 1 before B01. Relay never exposed a CDP page target |
| Strict-CSP Edge B01–B32 rerun | 32 | 0 | `run.sh` exit 0. 226 browser requests, 221 browser responses, 224 server-written responses plus the node-side 404, 225 receipts and 26 worker targets |
| B24 same-URL scenarios, withholding, completed-write replay | 5 / 10 / 2 | 0 | Withholding B named #218, #219, #220, #222 and #224. Withholding A produced zero false failures. The post-header replays named #221 and #223 |
| Staging | 1 | 0 | PASS, 27 Part 2 registrations pending |
| Summary exit-code sensitivity | 6 | 0 | A nonzero exit code for each individual check produces overall FAIL |

The successful browser run recorded zero console errors, CSP violations, failed or non-loopback requests, header mismatches, setup failures, unanswered requests, skipped self-tests, orphan responses or live cancellations on completed writes. The 225 receipts were 220 completed and 5 aborted, with zero pending. Of five canceled browser attempts, three matched their own aborted write and two occurred before the server saw them. Both post-header cancellations matched their own aborted write.

### Receipt #20 replay

The replay used the raw R2 browser requests, browser responses and server receipt log. The actual CDP request ID was `121A4D1EB3388B151CE91DAEBA3EE287` and its response was recorded in worker CDP session `987D5D20D742EE110A6F8CE30F17B7C4`. The regression's shorter `20` is a fixture ID. I reconstructed the request and response events for receipt #20, then injected the same synthetic `Network.loadingFailed` in the page or worker session. I ran the drivers' own accounting predicate against the single receipt and the full 226-request, 225-receipt inputs, including the node-side 404. The clean replay preserved the original request records and full accounting result. All six variants had zero other reconciliation or audit gaps.

| Driver | Clean captured trace | Page cancel | Worker cancel |
|---|---|---|---|
| `5ad9d8b5` | 0 flagged, accounting true | #20 only, accounting false | #20 only, accounting false |
| `c57dcdc9` | 0 flagged, accounting true | #20 only, accounting false | 0 flagged, accounting true |

Each flagged entry identified the page attempt, receipt #20, status 200 and outcome `completed`. For the old comparison I wrote the Git blob to external evidence and appended only an export for the otherwise private `createAudit`. The mutation used a separate copy of the new driver and reverted only the loading-failure lookup. I restored and byte-compared that copy. Both the detached checkout and its tracked summary stayed clean.

### Summary and handoff

The tracked summary names code commit `eb3769e6`, has `testedTreeDirty: false` and schema 11, and reports `splitSessionCancelOffline: PASS` at 16/0. The fresh external summary names the candidate `5ad9d8b5` and has the same split gate result. The runner captures the split exit code through `PIPESTATUS[0]` and includes it in both the final shell condition and the summary writer's six-code condition. Individual failing-code runs verified all six conditions. The implementation handoff names #20, gives both builder mutation counts, says the split-session path was exercised offline only and records that its own run preceded independent review. [Tracked summary](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/evidence/summary.json#L68) · [Runner](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/run.sh#L59) · [Writer](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/write-summary.mjs#L28) · [Handoff](https://github.com/jermur788/CCF/blob/5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa/Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/IMPLEMENTATION-HANDOFF-PART1.md#L44)

### Environment and reproduction

Ubuntu WSL2, Linux `6.18.58.1-microsoft-standard-WSL2` x86-64, Linux ELF Node `v26.13.1`, Windows headless Edge `158.0.4370.33`, ANGLE with SwiftShader Vulkan 1.3. The owner-approved relay copy matched the prior review's SHA-256 `de3ef6cee40c6168f4e6652b10a0e3a51242814d6dde0336b3a5eb84fd473f7c` byte for byte. The first invocation failed at CDP startup, before any case ran. The rerun launched the same relay and harness from a WSL script file, completed every case, and produced the qualifying summary. I stopped eight tagged Edge processes after the first invocation and removed the two specific tagged Windows profiles left by the invocations. Postflight found zero tagged Edge, relay, driver or server processes and no scratch directories from either invocation. Ports 33767, 43649 and 46593 were free on Windows and WSL before and after. The rerun used relay ports 46015 and 60035 and harness port 33127. Those ports were also free afterwards.

Both requested worktree paths were already occupied. I used fresh sparse worktrees with the full lab, spec and handoff directory present in the detached candidate lane. The external runner's Node preload redirected only the summary write destination, so executing the candidate's `run.sh` left its tracked summary byte-identical. Evidence is under `/home/jer/.ccf-orch/evidence/maplibre-part1-r3-sol-review-20261129/recheck/`. The key files are `run-sh.log` (initial launch), `run-retry.log`, `run-20261129T072042Z/cdp-matrix-report.json`, `independent-summary-retry.json`, `replay-captured-20.log`, `mutation/result.log`, `summary-integrity.log` and `windows-postflight-clean.json`.

```bash
export PATH="/home/jer/.local/share/vite-plus/bin:$PATH"
ev=/home/jer/.ccf-orch/evidence/maplibre-part1-r3-sol-review-20261129/recheck
prior=/home/jer/.ccf-orch/evidence/maplibre-part1-r2-sol-review-20261129/browser
cd /home/jer/Development/CCF-HP-Worktrees/CCF-MapLibre-R3-Sol-Exact-20261129-sparse
git rev-parse HEAD
git status --short
t=Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter
for gate in verify-vendor test-geo-anchor test-b24-attempts test-split-session-cancel; do
  node "$t/$gate.mjs"
done
node "$ev/replay-captured-20.mjs" "$PWD/$t/drive-maplibre-cdp.mjs" \
  "$ev/old-driver/drive-maplibre-cdp.mjs" "$prior"
bash "$ev/run-independent.sh"
```

**NOT TESTED** A real Edge worker abort. The split-session cancellation is covered offline through the shipped regression and captured-data replay. Combined Part 2 candidate gates, .NET Core.Tests, Phase1Save.Tests, `build/2d-gate.sh`, `build/2d-gate/selftest.sh` and Unity were outside this review.

## File fence and refs

Both `git diff --check` ranges passed. Both have zero mode changes to existing files, zero `.meta` paths and zero out-of-fence paths. The delta under `Tools/MultiRackSitkaP1Lab/src` and `specs` is empty, including vendored bytes. The original base and R2 head are ancestors of the reviewed feature.

| Prefix | Full feature from `b2006767` | Delta from `c57dcdc9` |
|---|---:|---:|
| `specs/multi-2d-maplibre-adapter-v1/` | 6 | 0 |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/maplibre/` | 14 | 0 |
| `Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/` | 16 | 4 |
| `Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/` | 2 | 2 |
| Total | 38 | 6 |

| Remote ref | Verified prepublication SHA | Candidate ancestry |
|---|---|---|
| `main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` | Absent. GitHub diverged, 311 ahead and 238 behind |
| `integration/2d-sim` | `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` | Absent. GitHub diverged, 26 ahead and 27 behind |
| `feat/multi-2d-maplibre-adapter-v1` | `5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa` | Exact candidate |
| `review/multi-2d-maplibre-adapter-v1` | `7c1651bd3e14f0887c1af603debd5cca6d819060` | Sole publication parent |

Git ancestry and GitHub compare agree on both protected refs. [Main comparison](https://github.com/jermur788/CCF/compare/bdeb6a324acaf4129c10fb0846faac8b64974360...5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa) · [Integration comparison](https://github.com/jermur788/CCF/compare/71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5...5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa)

## Reviewer provenance

| Stage | Model and provider | Evidence |
|---|---|---|
| Requested | GPT-6.2 Sol, high | Review packet |
| Selected and resolved | `gpt-6.2-sol`, `codex_3` | Packet launch metadata |
| Executed | `gpt-6.2-sol`, Codex harness, high | Runtime metadata |

The packet identifies this as a fresh, top-level reviewer with no parent. I used Git, shell and file operations for the review and did not query T3 thread metadata.
