# MapLibre display adapter Part 1 — independent delta re-review

**INTEGRATION DECISION: NEEDS CHANGES**

- **Reviewed feature** `feat/multi-2d-maplibre-adapter-v1` at `a57505e8861f83b72f79367df9ead468e2c6c724`.
- **Comparison base** `b2006767cbe70fa2c822497470908251a0fd6ffd`.
- **Context** `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- **Gates** G2 standalone Part 1 behaviour passed. G3 response measurement integrity failed the focused cancellation check below. G4 requires the combined Part 2 candidate.
- **Spec** `SPEC-multi-2d-maplibre-adapter-V1`, APPROVED / IMPLEMENTING. Part 1 AC-3 per-attempt accounting fails the independent check. Part 2 remains QUEUED.
- **D-030** reviewed on isolated branch; NOT merged to integration/2d-sim or main.

[Pinned feature commit](https://github.com/jermur788/CCF/commit/a57505e8861f83b72f79367df9ead468e2c6c724) · [Approved Part 1 spec](https://github.com/jermur788/CCF/blob/a57505e8861f83b72f79367df9ead468e2c6c724/specs/multi-2d-maplibre-adapter-v1/spec.md)

## Authority and independence

The owner's 2026-11-28 request authorises this exact review and one Markdown handoff commit on `review/multi-2d-maplibre-adapter-v1`. The current request supersedes the earlier stop-review direction recorded at closeout for this single review. I used the locked project context above and fetched the authoritative `main` coordination file from GitHub twice. The live board and local dirty coordination copy supplied no separate MapLibre review assignment. The explicit owner packet supplies the bounded review assignment.

The cycle-7 implementation dispatch selected Anthropic `claudeAgent` / `claude-opus-5-5` high. The tracked implementation handoff records the completed run's executed model, and the coordinator's activity records the dispatch and returned implementation result for code `63e405a77a5462860c12ee4f5bbb49e6704b2b34`. The direct historical child lookup returned `thread_not_found`. The tracked receipt and coordinator activity supplied the provider evidence used here. The final feature SHA differs from that code commit only in specs and handoff documentation. The T3 reviewer receipt has null parent and relationship fields, a different provider, and a single run.

| Reviewer provenance | Model / provider | Effort |
|---|---|---|
| Requested | GPT-6.2 Sol, OpenAI | Unspecified by owner |
| Selected | `gpt-6.2-sol`, `codex`, explicit launch | `high` |
| Resolved | `gpt-6.2-sol`, `codex`, T3 thread readback | Separate resolver effort field unavailable |
| Executed | `gpt-6.2-sol`, Codex harness runtime. T3's live `executedModel` field was null while the run was active | High, harness runtime. Separate T3 executed-effort field unavailable |

Reviewer thread ID: `mcp:launch:8d9c06d48272280c1c832d3cee910fb203218c58bbc9730c98ed122e0f675a46`.

[Review MapLibre Adapter Milestone](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/6bbe81b1-cd6b-43ee-b24d-56e9174200c4) · [CCF MapLibre Part 1 independent delta re-review](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/mcp:launch:8d9c06d48272280c1c832d3cee910fb203218c58bbc9730c98ed122e0f675a46) · [Build MapLibre Display Adapter](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/85366a07-bf07-4cef-ab59-d1c8118c08dc) · [Implementation handoff](https://github.com/jermur788/CCF/blob/a57505e8861f83b72f79367df9ead468e2c6c724/Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/IMPLEMENTATION-HANDOFF-PART1.md)

## Prior findings

### G3 — B24 receipt matching remains blocking

The three shipped controls passed. The original concurrent and sequential cases cancel A before A receives any headers. The mixed duplicate also cancels A before headers, after the server records its arrival. Withholding B's events was detected in all three cases and named completed 200 receipts #219, #220 and #218 respectively. Withholding A alone caused zero false failures and zero skips.

A loopback Chromium witness demonstrated that the same failure class remains when A has received response headers. The witness used the pinned driver routines for Chromium launch, CDP capture and reconciliation. A fixture sent A a 200 and one body chunk, then held the response open. The page read the chunk and aborted A. The server recorded receipt #1 as `aborted/after-write`, status 200. Chromium reported both `Network.responseReceived` and canceled `Network.loadingFailed` for A. Roughly 100 ms after the abort, B requested the same exact URL and completed with 200, receipt #2.

With both requests observed, the reconciler reported B as missing its server receipt. After I withheld B's CDP events from the same captured trace, the reconciler reported **zero** missing completed server receipts, missing browser receipts or pending receipts. It left receipt #1 as an allowed unmatched abort. The `responded` loop lets A take the earliest eligible completed 200 before considering an aborted 200. A's canceled flag is consulted only in the loop for requests without response headers. A therefore claims B's completed write even though A's cancellation preceded B's send.

Require per-attempt matching to distinguish a response whose body was canceled from a completed response. Preserve the existing cases and add this case with both controls. With both attempts observed, reconciliation should pair A with its own aborted receipt and B with its own completed receipt. With B's events withheld, it should report B's completed receipt as missing. This finding concerns audit evidence for AC-3. The browser witness and normal matrix used isolated loopback servers.

[CDP request outcome handling](https://github.com/jermur788/CCF/blob/a57505e8861f83b72f79367df9ead468e2c6c724/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L257-L306) · [Receipt matching](https://github.com/jermur788/CCF/blob/a57505e8861f83b72f79367df9ead468e2c6c724/Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/drive-maplibre-cdp.mjs#L366-L430)

### G4 — staging contract resolves the Part 1 finding

I read the live module-graph source at integration tip `135b8561b595219b1b54ac547c94ea8d1f371be2` (SHA-256 `baf9c9be5e3f7adfdddfa5ce0f3b7ff34ab840815653d9fb77367edfaff935d3`). It requires each discovered JavaScript module to have a route, an embedded resource, and a static path from `main.js`. The seven Part 1 modules conform to the per-module syntax rules. B07 observed the external, same-origin module loader, followed by the vendor bundle and same-origin worker, under the exact strict CSP. B32 detected all four test mutations and checked the staging manifest on a disposable shell copy.

B32 reports 27 pending registrations on Part 1: seven routes, seven resources, five asset routes, five asset resources, one import edge, one stylesheet link and one CSP change. The disposable simulation reported zero pending. The integration target is a combined Part 1 + approved Part 2 candidate on `integration/2d-sim`, with its real staging and shared gates. **DO NOT MERGE PART 1 ALONE.** The shared module-graph gate was inspected as source.

[Staging contract](https://github.com/jermur788/CCF/blob/a57505e8861f83b72f79367df9ead468e2c6c724/specs/multi-2d-maplibre-adapter-v1/integration-staging.md) · [Live gate source](https://github.com/jermur788/CCF/blob/135b8561b595219b1b54ac547c94ea8d1f371be2/Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs)

## Standalone verification

Linux Node v26.13.1 (ELF) and Chromium 156.0.8078.79 with ANGLE/SwiftShader. Each command below exited 0 in the recorded successful run. The initial browser invocation exited 1 before any cases because Chromium failed to expose a CDP page target with the long evidence-directory scratch path. Retrying the same pinned driver with a short private `/tmp` directory succeeded. The combined wrapper overwrites a tracked summary, so I invoked the three standalone entry points.

```bash
export PATH="$HOME/.local/share/vite-plus/bin:$PATH"
tests=Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter
evidence=/media/jer/Files/CCF/Verification/Multi2DMapLibreAdapterPart1-20261128/SolDeltaReview-20261128.dTO84s
node "$tests/verify-vendor.mjs"
node "$tests/test-geo-anchor.mjs"
scratch=$(mktemp -d /tmp/ccf-sol-ml.XXXXXX)
TMPDIR="$scratch" CHROMIUM=/usr/bin/chromium \
  CCF_CHROMIUM_PIDFILE="$evidence/chromium-retry.pid" \
  node "$tests/drive-maplibre-cdp.mjs" --out "$evidence/browser-retry"
```

| Check | Passed | Failed | Detail |
|---|---:|---:|---|
| Vendor integrity | 18 | 0 | SHA-256 and sizes matched provenance for all four upstream files |
| Geo oracle | 38 | 0 | Max round-trip `7.3065e-8 m`. Independent Vincenty errors at 30 / 80 / 120 m were `3.9981e-7` / `4.4374e-7` / `3.3160e-7 m`, all below 0.01 m |
| Strict-CSP offline Chromium B01–B32 | 32 | 0 | 217 browser and 220 server-written responses, 221 server receipts, 26 worker targets. Zero console errors, CSP violations, unexpected outbound or failed requests, header mismatches, audit setup failures, unanswered requests or skipped checks |
| Focused B24 after-headers cancellation | 0 | 1 | Real Chromium trace. Withholding B is incorrectly accepted by the reconciler |

The exact no-location message appeared quietly over Clean Woodland SVG on all six invalid-anchor Satellite attempts. Selection was kept, with no modals and no vendor requests (B03–B04). Imagery validation required same-origin HTTP(S), local bounds and attribution, with ineligible imagery dropped (B09, B16, B29). A fresh session reset to Clean Woodland, with zero storage writes or cookies, and adapter copy had no calibration tags or disclaimers (B20). Default raster opacity was 65%, and 0%/100% affected imagery alone (B14–B15). The actual `/multi` style and opacity controls and real woodland imagery remain Part 2.

Raw receipts are in the evidence directory above. Primary files are `01-vendor.log`, `02-geo.log`, `browser-retry/cdp-matrix-report.json`, `b24-after-headers-chromium.log`, `b24-after-headers-reconciliation.log` and `cleanup-and-fence.log`. The shared 2D gates, .NET Core.Tests, Phase1Save.Tests and Unity were outside this review run.

## File fence, refs and physical state

`git diff --name-only b2006767cbe70fa2c822497470908251a0fd6ffd a57505e8861f83b72f79367df9ead468e2c6c724` produced 36 changed paths. `git diff --check` passed. The pinned base is an ancestor of both the feature and the current integration tip, with zero changed-path overlap between their deltas from that base.

| Allowed prefix | Paths |
|---|---:|
| `specs/multi-2d-maplibre-adapter-v1/` | 6 |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/maplibre/` | 14 |
| `Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/` | 14 |
| `Docs/Handoffs/MultiRack-Simulation-20261116/maplibre-adapter/` | 2 |
| Outside fence | 0 |

The protected-path checks returned zero changes under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/`, `src/Ui/wwwroot/`, shared `/multi` shell or other shared UI/route files, `Docs/Project/`, and `2D_Simulator_Strategic_Roadmap.md`. Before publication, live feature and review refs both pointed to the pinned feature SHA, integration to `135b8561b595219b1b54ac547c94ea8d1f371be2`, and main to `bdeb6a324acaf4129c10fb0846faac8b64974360`. The feature SHA was absent from integration and main ancestry.

The Primary coordination checkout had unrelated modified and untracked files at entry and exit and was inspected read-only. The feature checkout and historical review checkout were clean and read-only here. The T3 worktree was clean before adding this handoff. The CCF-Ops physical Unity `state/unity/lock.json`, the review worktree index lock and the review-ref lock were absent before publication. The permanent Unity guard file was preserved. No Unity editor PID was present or lease acquired. The review's servers and Chromium processes exited, and their disposable profiles and residual singleton sockets were removed. Protected ports 33767, 43649 and 46593 were untouched and had no listener at the preflight and postflight snapshots.

The authorised publication is one Markdown addition on the isolated review ref. Dashboard publication was outside that file fence and remains unverified.
