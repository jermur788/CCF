# MapLibre Display Adapter Part 1 independent delta re-review, repair 2

**INTEGRATION DECISION: NEEDS CHANGES**

- **Reviewed feature** `feat/multi-2d-maplibre-adapter-v1` at [c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd](https://github.com/jermur788/CCF/commit/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd).
- **Repair code** [fa6ea8271bd04ba4aea281e6bf903683902d8c0a](https://github.com/jermur788/CCF/commit/fa6ea8271bd04ba4aea281e6bf903683902d8c0a).
- **Prior reviewed head** `aac275f3dd57f68437fd1324238a52ea9c7ac428`. **Original base** `b2006767cbe70fa2c822497470908251a0fd6ffd`.
- **Locked context ref** `bdeb6a324acaf4129c10fb0846faac8b64974360`. I read the live GitHub coordination file and used the review packet for the bounded assignment and publication authority. [Live coordination source](https://github.com/jermur788/CCF/blob/main/Docs/Project/coordination/active-tasks.md)
- **Review publication** One Markdown addition on `review/multi-2d-maplibre-adapter-v1`, with sole parent `3a7935a64c5b96df363ac368894aad9ac5e83376`. [Review commit history](https://github.com/jermur788/CCF/commits/review/multi-2d-maplibre-adapter-v1/Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/SOL-DELTA-REVIEW-R2-PART1-20261129.md)
- **D-030** IMPLEMENTED ON TASK BRANCH and REVIEWED. NOT merged to integration/2d-sim or main.

## Gate decisions

### G2 acceptance

**Part 1 standalone behavior passed. AC-3 remains open.** B10 verified the eight-layer stack and four empty reserved slots. B14–B15 verified the 65% default and that opacity changes affect only imagery. B04, B16 and B17 verified the three exact fallback messages, selection retention and zero modals. B03 and B20 verified Clean Woodland at fresh load, zero vendor requests and zero storage writes or cookies. Adapter source, vendored files and specs have identical Git contents to the prior reviewed SHA. AC-1, AC-2 and AC-4 passed. B32 passed the standalone AC-3b staging checks. AC-3's whole-run requirement remains open on the G3 finding below. [Locked defaults](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/specs/multi-2d-maplibre-adapter-v1/spec.md#L31) · [Acceptance criteria](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/specs/multi-2d-maplibre-adapter-v1/spec.md#L154)

### G3 measurement integrity

**The repair 1 finding is resolved for recorded cancellations.** A canceled attempt with headers keeps its exact receipt pairing. If that write completed, the new gap names the session, request ID, receipt seq, status and outcome. The whole-run predicate requires an empty gap list, and B24 includes the named entries in its failure detail. Replaying both captured post-header cases with A's own receipt changed to a completed 200 failed accounting solely on that gap. Each B retained its own receipt. Offline C4 and C7 passed. The browser matrix with just the new predicate term removed in memory failed B24, with both replay controls reporting `NOT DETECTED`. The evidence writer and tracked summary use schema v10 and report the completed-write cancellation count. [Pair and gap](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L429) · [Predicate](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L1727) · [Self-test 9](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L1828) · [B24 pass condition and detail](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L1864) · [Summary field](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/write-summary.mjs#L78)

**Blocking finding | A worker-session cancellation can leave B24 accounting clean.** The audit supports a worker startup request announced in the page session and answered in its worker session under the same CDP request ID. The response handler finds the page record on this path, but `Network.loadingFailed` only looks in the event's session. When that session is the worker and only the page has the attempt, the cancellation is dropped. The event is also excluded from the generic failed-request list because it is marked canceled. The completed receipt then pairs with a request that appears to have responded normally. [Response lookup](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L290) · [Cancellation lookup](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L302) · [AC-3 whole-run requirement](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/specs/multi-2d-maplibre-adapter-v1/spec.md#L158)

I replayed the captured Edge worker startup for receipt **#20, status 200, completed**, with one synthetic `Network.loadingFailed` event marked `canceled: true`. The event in the page session flagged #20 and made whole-run accounting fail. The identical event in its worker session left the full captured accounting inputs unchanged and the predicate true, with zero audit or reconciliation gaps. The clean Edge run supplied the real request, response, worker session and receipt. It recorded zero live completed-write cancellations. Chromium source confirms that the worker main-script body loader reports a terminal abort via the same worker-side observer and inspector request identity used for its response. This supports the event route used in the replay. An actual worker abort was outside the permitted browser checks. [Worker main-script terminal abort](https://chromium.googlesource.com/chromium/src/+/53d980758e045d7aa124a0d488f174cc85701a5d/third_party/blink/renderer/platform/loader/fetch/url_loader/worker_main_script_loader.cc#292) · [Worker observer](https://chromium.googlesource.com/chromium/src/+/53d980758e045d7aa124a0d488f174cc85701a5d/third_party/blink/renderer/core/loader/resource_load_observer_for_worker.cc#136) · [Worker request identity](https://chromium.googlesource.com/chromium/src/+/53d980758e045d7aa124a0d488f174cc85701a5d/third_party/blink/renderer/core/inspector/identifiers_factory.cc#53) · [CDP cancellation flag](https://chromium.googlesource.com/chromium/src/+/53d980758e045d7aa124a0d488f174cc85701a5d/third_party/blink/renderer/core/inspector/inspector_network_agent.cc#1877)

Required for G3 approval is a regression for the split-session event path. It must resolve the cancellation by the already linked worker session and CDP request ID, preserve exact receipt ownership, and fail accounting with #20's identity in the replay. The clean abort and withholding controls must continue to pass.

### G4 integration

**Pending.** B32 verified all seven modules, detected all four staging mutations and reduced the simulated manifest's pending registrations from 27 to zero. The live integration gate at `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` still requires an allow-listed route and embedded resource for each module and a static path from `main.js`. Its source SHA-256 is `baf9c9be5e3f7adfdddfa5ce0f3b7ff34ab840815653d9fb77367edfaff935d3`. Part 2 needs separate approval before the combined candidate's live wiring and shared gates can be verified on `integration/2d-sim`. Part 2 remains QUEUED and Part 1 alone fails the registration contract. [Staging contract](https://github.com/jermur788/CCF/blob/c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd/specs/multi-2d-maplibre-adapter-v1/integration-staging.md#L8) · [Live module-graph gate](https://github.com/jermur788/CCF/blob/71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5/Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs#L141)

## Independent verification

| Check | Passed | Failed | Detail |
|---|---:|---:|---|
| Vendor integrity | 18 | 0 | Four files checked |
| Geo oracle | 38 | 0 | Max round trip `7.3065e-8 m`. Vincenty errors at 30/80/120 m `3.9981e-7` / `4.4374e-7` / `3.3160e-7 m`. All below 0.01 m |
| Shipped offline B24 attempts | 31 | 0 | C4 and C7 enforce the completed-write gap |
| Strict-CSP Edge B01–B32 | 32 | 0 | 221 browser responses, 224 server-written responses, 225 receipts, 26 worker targets. Zero console errors, CSP violations, unexpected outbound requests, failed requests, header mismatches, audit setup failures, unanswered requests, skipped self-tests or live completed-write cancellations |
| B24 post-header scenarios | 2 | 0 | Sequential and concurrent, with exact live attribution |
| B24 post-header withholding controls | 4 | 0 | Withhold B twice and withhold A twice |
| B24 in-run completed-write cancellation controls | 2 | 0 | Both synthetic controls flag exactly A's completed receipt |
| Independent replay of captured post-header traces and 404 exception | 18 | 0 | Includes two completed-200 controls, completed 206, pre-header cancellation, cache flags, exclusive IDs and additional 404 receipts |
| Worker startup cancellation replay | 1 | 1 | Same-session control flags #20. Worker-session event is lost and accounting passes |
| Browser matrix with the predicate term removed in memory | 31 | 1 (expected) | B24 alone failed, with both completed-write controls reporting `NOT DETECTED`. Exit 1 |

| Real Edge trace | Live attribution | Withhold B | Withhold A | Replay A as completed |
|---|---|---|---|---|
| Sequential, B sent 112 ms after A's CDP cancellation | A #221 aborted/after-write, B #222 completed | Names #222 status 200 completed | Zero gaps, #221 unmatched aborted | Fails naming #221 status 200 completed |
| Concurrent, B finished 2 ms before A's server-side close | A #223 aborted/after-write, B #224 completed | Names #224 status 200 completed | Zero gaps, #223 unmatched aborted | Fails naming #223 status 200 completed |

Both A requests got 200 headers, read the first body chunk `partial`, and got `AbortError`. Each B got the body `ok`. The original three same-URL scenarios and their six withholding controls also passed. Withholding B named the completed receipts #218, #219 and #220. Withholding A produced zero false failures. The report had zero cache hits in the clean run, so the cache checks used the captured traces with synthetic inputs.

I ran the four direct entry points in a clean detached sparse checkout of the exact feature SHA, with the full lab and staging fixture paths present. The main checkout supplied read-only Git objects. Node was Linux ELF v26.13.1. The browser was Windows headless Microsoft Edge 158.0.4370.33 with ANGLE/SwiftShader, reached through the inspected owner-approved WSL relay. The direct entry points preserved the tracked evidence summary. .NET Core.Tests, Phase1Save.Tests, `build/2d-gate.sh`, `build/2d-gate/selftest.sh` and Unity were skipped per packet.

```bash
export PATH="$HOME/.local/share/vite-plus/bin:$PATH"
cd "$HOME/Development/CCF-HP-Worktrees/CCF-MapLibre-R2-Sol-Exact-20261129/Tools/MultiRackSitkaP1Lab"
tests=tests/maplibre-adapter
evidence="$HOME/.ccf-orch/evidence/maplibre-part1-r2-sol-review-20261129"
node "$tests/verify-vendor.mjs"
node "$tests/test-geo-anchor.mjs"
node "$tests/test-b24-attempts.mjs"
scratch=$(mktemp -d /tmp/mlr2sr.XXXXXX)
TMPDIR="$scratch" CHROMIUM="$evidence/relay/edge" CCF_EDGE_WRAP_LOG="$evidence/relay/wrapper.log" \
  node "$tests/drive-maplibre-cdp.mjs" --out "$evidence/browser"
rmdir -- "$scratch"
node "$evidence/replay-b24.mjs" "$PWD" "$evidence"
node "$evidence/replay-worker-cancel.mjs" "$PWD" "$evidence"
```

Raw evidence is under `/home/jer/.ccf-orch/evidence/maplibre-part1-r2-sol-review-20261129/`. The key files are `03-browser.log`, `browser/cdp-matrix-report.json`, `05-b24-raw-replay.log`, `06-browser-predicate-mutation.log` and `09-worker-cancel-audit-replay.log`. Both temporary servers and relays stopped. Both unique Edge profiles and scratch directories were removed and the postflight found no tagged Edge or review driver processes. Ports 33767, 43649 and 46593 were untouched.

## File fence and refs

Both `git diff --check` ranges passed, and there were zero mode changes. The full feature diff contains 37 paths, with zero outside the allow-list. The original base is an ancestor of the reviewed feature.

| Prefix | Full feature | Repair delta |
|---|---:|---:|
| `specs/multi-2d-maplibre-adapter-v1/` | 6 | 0 |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/maplibre/` | 14 | 0 |
| `Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/` | 15 | 3 |
| `Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/` | 2 | 2 |

```text
.../IMPLEMENTATION-HANDOFF-PART1.md                | 63 ++++++++++++++++++++--
.../maplibre-adapter/evidence/summary.json         | 31 ++++++-----
.../tests/maplibre-adapter/drive-maplibre-cdp.mjs  | 62 ++++++++++++++++-----
.../tests/maplibre-adapter/test-b24-attempts.mjs   | 51 ++++++++++++++++--
.../tests/maplibre-adapter/write-summary.mjs       |  3 +-
5 files changed, 173 insertions(+), 37 deletions(-)
```

The review worktree and detached feature checkout each returned empty `git status --short` before publication. The live feature tip matched the reviewed commit. The feature SHA is absent from both protected branches, confirmed by Git ancestry and GitHub comparisons. The protected refs were `main` at `bdeb6a324acaf4129c10fb0846faac8b64974360` and `integration/2d-sim` at `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5`. [Comparison with main](https://github.com/jermur788/CCF/compare/bdeb6a324acaf4129c10fb0846faac8b64974360...c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd) · [Comparison with integration](https://github.com/jermur788/CCF/compare/71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5...c57dcdc92e6afefa2b636d5e4dbb0300a6115dbd)

## Reviewer provenance

| Stage | Model and provider | Effort and evidence |
|---|---|---|
| Requested | OpenAI GPT-6.2 Sol | High in the reviewer setup |
| Selected | `gpt-6.2-sol`, `codex_3` | T3 top-level launch |
| Resolved | `gpt-6.2-sol`, `codex_3` | T3 thread and run readback. Separate resolver effort field unavailable |
| Executed | `gpt-6.2-sol`, Codex harness | High in runtime metadata. T3 `executedModel` was null during the active run |

Reviewer thread ID `mcp:launch:35d87eed51d2f0cb9e27c5461b6530069f032e4b4508604e5a585582e29fc45a`. T3 recorded a top-level reviewer thread with no parent or subagent relationship. The builder's completed T3 run reports Anthropic `claudeAgent` / `claude-opus-5-5`. [MapLibre Part 1 Delta Re-Review R2](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:launch:35d87eed51d2f0cb9e27c5461b6530069f032e4b4508604e5a585582e29fc45a) · [MapLibre Part 1 repair 2 (AC-3 completed-write gap)](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/thread:delegated-task:command%3Amcp%3Aea590577-2a05-4b24-b888-9212545ff70d%3Adelegate-task%3A760404fb-b2cb-47b0-8c22-50e8b2d36e39)
