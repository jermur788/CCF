# MapLibre Display Adapter Part 1 independent delta re-review, repair 1

**INTEGRATION DECISION: NEEDS CHANGES**

- **Reviewed feature** `feat/multi-2d-maplibre-adapter-v1`, [aac275f3dd57f68437fd1324238a52ea9c7ac428](https://github.com/jermur788/CCF/commit/aac275f3dd57f68437fd1324238a52ea9c7ac428).
- **Repair code** [fa5d947c5ea0d5f65cab92adbe9e8d12bd45de8e](https://github.com/jermur788/CCF/commit/fa5d947c5ea0d5f65cab92adbe9e8d12bd45de8e).
- **Prior reviewed head** `a57505e8861f83b72f79367df9ead468e2c6c724`. **Original base** `b2006767cbe70fa2c822497470908251a0fd6ffd`.
- **Locked context** `bdeb6a324acaf4129c10fb0846faac8b64974360`. I fetched the authoritative live coordination file from GitHub twice. The 2026-11-28 owner packet supplies the bounded review assignment and the docs-only publication authority.
- **Review publication** One Markdown addition on `review/multi-2d-maplibre-adapter-v1`, with sole parent `1316908b24b97414e719c736be291c3141009960`. [Review commit history](https://github.com/jermur788/CCF/commits/review/multi-2d-maplibre-adapter-v1/Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/SOL-DELTA-REVIEW-R1-PART1-20261128.md)
- **D-030** IMPLEMENTED ON TASK BRANCH and REVIEWED. NOT merged to integration/2d-sim or main.

## Gate decisions

### G2 acceptance

The standalone adapter behavior and four locked owner defaults passed. B10 verified all eight layers and the empty reserved slots. B14–B15 verified 65% default imagery opacity and 0%/100% isolation to the imagery layer. B04, B16 and B17 verified the three exact quiet fallback messages, preserved selection and zero modals. B03 and B20 verified a fresh session starts in Clean Woodland with zero vendor requests and zero storage writes or cookies. Adapter source, vendor bytes and the approved specs match the prior reviewed commit. AC-1, AC-2 and AC-4 passed. AC-3 remains open because of the G3 finding below. [Locked defaults](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/specs/multi-2d-maplibre-adapter-v1/spec.md#L31) · [Acceptance criteria](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/specs/multi-2d-maplibre-adapter-v1/spec.md#L154)

### G3 measurement integrity

The original cross-request attribution failure is resolved. The harness server attaches `X-CCF-Receipt-Seq` before sending each response. CDP records it on the same request that got headers. The reconciler validates exact target, receipt identity, exclusivity, status, terminal write outcome and timing. Both live traces and their replays showed that A could claim only its own aborted receipt and that withholding B exposed precisely B's completed 200. In the original three cases, withholding B still exposed receipts #218, #219 and #220, and withholding A produced zero false failures. [Server receipt and header](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/server.mjs#L101) · [CDP capture](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L288) · [Matching](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L422) · [Fixture and withholding controls](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L1756)

**Blocking finding: a post-header cancellation on its own completed write can pass B24.** Approved AC-3 explicitly requires a loud failure when the server finishes the write before the browser abandons it. The repaired reconciler pairs this case at `drive-maplibre-cdp.mjs:438` and increments `canceledAfterHeadersOnCompleted` at line 442. The whole-run B24 predicate at lines 1830–1831 leaves that count diagnostic only. Offline C4 at `test-b24-attempts.mjs:99` explicitly asserts that this case has zero gaps.

I independently replayed the captured sequential trace with only A's server receipt changed to a completed 200 just before A's recorded cancellation. At the original receipt ID #221 the reconciler returned a completed pair, `canceledAfterHeadersOnCompleted=1`, and zero server, browser or pending gaps. This was a synthetic policy control using captured browser events. The clean browser run had zero instances of the completed-write race. The owner packet authorises correcting attribution and preserving the existing gate. The completed-write exception requires either restoring a failing whole-run B24 condition with a negative regression or an explicit owner-approved AC-3 change. Keep the exact receipt identity and both passing abort controls. [Approved AC-3](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/specs/multi-2d-maplibre-adapter-v1/spec.md#L158) · [Completed pair handling](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L438) · [B24 predicate](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L1830) · [C4 assertion](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/test-b24-attempts.mjs#L99)

### G4 integration

Part 1 staging shape passed B32. The seven modules were checked, all four staging mutations were detected, and the disposable manifest application reduced the pending count from 27 to zero. The live module-graph source at integration tip `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` still requires each module's allow-listed route, embedded resource and static path from `main.js`. Its SHA-256 is `baf9c9be5e3f7adfdddfa5ce0f3b7ff34ab840815653d9fb77367edfaff935d3`, matching the live gate source checked in the prior review. G4 remains pending for the combined Part 1 plus separately approved Part 2 candidate on `integration/2d-sim`, including actual routes, resources, shell wiring, CSP and shared gates. Part 2 remains QUEUED. Part 1 alone fails the registration contract. [Staging contract](https://github.com/jermur788/CCF/blob/aac275f3dd57f68437fd1324238a52ea9c7ac428/specs/multi-2d-maplibre-adapter-v1/integration-staging.md#L8) · [Live route and resource gate](https://github.com/jermur788/CCF/blob/71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5/Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs#L141)

## Independent verification

| Check | Passed | Failed | Detail |
|---|---:|---:|---|
| Vendor integrity | 18 | 0 | Sizes and SHA-256 for all four vendored upstream files |
| Geo oracle | 38 | 0 | Max round trip `7.3065e-8 m`. 30/80/120 m Vincenty errors `3.9981e-7` / `4.4374e-7` / `3.3160e-7 m`, all below 0.01 m |
| Shipped offline B24 attempts | 24 | 0 | Includes C4, whose expected result conflicts with AC-3 |
| Strict-CSP offline Edge B01–B32 | 32 | 0 | 221 browser responses, 224 server-written responses, 225 receipts, 26 worker targets. Zero console/CSP errors, unexpected outbound or failed requests, header mismatches, setup errors, unanswered requests or skipped self-tests |
| B24 post-header scenarios in the browser | 2 | 0 | Sequential and concurrent. Each checks live attribution and both withholding controls |
| Independent replay of browser post-header traces | 6 | 0 | Three controls for each ordering |
| Separate AC-3 completed-write cancellation policy control | 0 | 1 | Exact completed pair counted with zero gaps |

| Real Edge trace | Live attribution | Withhold B | Withhold A |
|---|---|---|---|
| Sequential, B sent 106 ms after A's CDP cancellation | A #221 aborted/after-write, B #222 completed | Exactly #222 completed 200 reported missing | Zero gaps, #221 counted as unmatched aborted |
| Concurrent, B finished 2 ms before A's server-side close | A #223 aborted/after-write, B #224 completed | Exactly #224 completed 200 reported missing | Zero gaps, #223 counted as unmatched aborted |

For both traces A got 200 headers, read the first body chunk `partial` and then got `AbortError`. B used the same exact target, returned 200 and completed body `ok`. The raw trace replay used the pinned reconciler directly on the independent browser run's CDP request records and server receipts.

I ran the four standalone entry points from the clean detached feature checkout with Linux ELF Node `v26.13.1` on DESKTOP-DL1BQI7. The owner-approved browser was Windows headless Microsoft Edge `158.0.4370.33` with ANGLE/SwiftShader, reached through the inspected external WSL CDP relay. I found no usable Linux Chromium binary, installed Playwright cache or mounted `/media/jer/Files`. The `chromium-browser` apt listing was the snap transition package. Using the direct entry points preserved the tracked evidence summary. .NET Core.Tests, Phase1Save.Tests, `build/2d-gate.sh`, `build/2d-gate/selftest.sh` and Unity were skipped per packet.

```bash
export PATH="$HOME/.local/share/vite-plus/bin:$PATH"
tests=Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter
evidence="$HOME/.ccf-orch/evidence/maplibre-part1-r1-sol-review-20261128"
node "$tests/verify-vendor.mjs"
node "$tests/test-geo-anchor.mjs"
node "$tests/test-b24-attempts.mjs"
scratch=$(mktemp -d /tmp/mlsr.XXXXXX)
TMPDIR="$scratch" CHROMIUM="$evidence/relay/edge" CCF_EDGE_WRAP_LOG="$evidence/relay/wrapper.log" \
  node "$tests/drive-maplibre-cdp.mjs" --out "$evidence/browser"
node "$evidence/replay-b24.mjs"
rmdir -- "$scratch"
```

Raw evidence is under `/home/jer/.ccf-orch/evidence/maplibre-part1-r1-sol-review-20261128/`. The main files are `01-vendor.log`, `02-geo.log`, `03-browser.log`, `04-b24-offline.log`, `05-b24-raw-replay.log` and `browser/cdp-matrix-report.json`. The relay stopped and its ports closed. I removed the review's leftover unique Edge profile after confirming the tagged processes had exited. Postflight showed zero `ccf-mlr1-edge-*` profiles and zero tagged processes. Ports 33767, 43649 and 46593 were untouched.

## File fence and refs

`git diff --check` passed for both the full feature range and the repair delta. The original base is an ancestor of the repaired branch. The full feature diff contains 37 paths, with zero outside the allow-list.

| Prefix | Paths |
|---|---:|
| `specs/multi-2d-maplibre-adapter-v1/` | 6 |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/maplibre/` | 14 |
| `Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/` | 15 |
| `Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/` | 2 |

```text
$ git diff --stat a57505e8861f83b72f79367df9ead468e2c6c724..aac275f3dd57f68437fd1324238a52ea9c7ac428
 .../IMPLEMENTATION-HANDOFF-PART1.md                |  73 ++++++++-
 .../maplibre-adapter/evidence/summary.json         |  63 ++++++--
 .../tests/maplibre-adapter/drive-maplibre-cdp.mjs  | 177 ++++++++++++++++-----
 .../tests/maplibre-adapter/run.sh                  |  10 +-
 .../tests/maplibre-adapter/server.mjs              |  36 ++++-
 .../tests/maplibre-adapter/test-b24-attempts.mjs   | 153 ++++++++++++++++++
 .../tests/maplibre-adapter/write-summary.mjs       |  12 +-
 7 files changed, 454 insertions(+), 70 deletions(-)
```

The T3 review worktree and detached feature worktree both returned empty `git status --short` before publication work. The docs commit contains only this handoff. The live prepublication feature, integration and main refs were respectively `aac275f3dd57f68437fd1324238a52ea9c7ac428`, `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` and `bdeb6a324acaf4129c10fb0846faac8b64974360`. The repaired feature SHA is absent from integration and main ancestry.

## Reviewer provenance

| Stage | Model and provider | Effort and evidence |
|---|---|---|
| Requested | OpenAI GPT-6.2 Sol | High in reviewer dispatch |
| Selected | `gpt-6.2-sol`, Codex `codex_3` | High, explicit T3 top-level launch |
| Resolved | `gpt-6.2-sol`, `codex_3` | T3 thread/run readback. Separate resolver effort field unavailable |
| Executed | `gpt-6.2-sol`, Codex harness | High in runtime metadata. T3 `executedModel` was null while the run was active |

Reviewer thread ID `mcp:launch:09c1c57051cde18ae4ba14cfdaf5a9447b8e1e418993e43d707d1a95dbb41393`. T3 recorded a fresh top-level thread with no parent or subagent relationship. The repair builder was Anthropic `claudeAgent` / `claude-opus-5-5`, confirmed by the builder thread's completed run record.

[MapLibre Part 1 Delta Re-Review R1](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:launch:09c1c57051cde18ae4ba14cfdaf5a9447b8e1e418993e43d707d1a95dbb41393) · [MapLibre Post-Header Cancellation Fix](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/accbdb6e-c28d-4a49-bddc-908c786c3abe)
