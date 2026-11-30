# Independent delta review — Custom Woodland Builder Part 2, Repair Cycle 1

## Integration decision

**NEEDS CHANGES.** The original legacy geometry regression is repaired, the deer presets control the live simulation, and all measured lane reads meet the soft budget with the expected player-visible data. Admission is blocked by the compact-response failure path and the loss of compatibility for prior None and Low custom saves. The geometry marker also leaves a fail-closed gap when a custom polygon loses its marker.

**D-030 state** — **IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES**. Integration and post-integration verification are pending.

| Revision | SHA |
| --- | --- |
| Reviewed feature HEAD | `6e2b09bb18f00e9befd2d0801c17c89527da9a91` |
| Prior reviewed feature HEAD | `79e5ff6676fe280f2481b5b8146e894fe40e621f` |
| Review branch parent | `e024cc2dc606cf44d382a30cc6160db428cfd61a` |
| Integration base and GitHub integration ref | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Protected GitHub main ref | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

[Reviewed commit](https://github.com/jermur788/CCF/commit/6e2b09bb18f00e9befd2d0801c17c89527da9a91) · [Prior review](SOL-INDEPENDENT-REVIEW-PART2-20261130.md)

## Reviewer provenance

| Stage | Evidence |
| --- | --- |
| Requested | Fresh top-level independent review without delegation. The dispatch requested `codex_3`, `gpt-6.2-sol`, medium effort. |
| Selected | T3 launch response confirmed `codex_3`, `gpt-6.2-sol`, medium effort. |
| Resolved | Active T3 thread and run reported `codex_3` and `gpt-6.2-sol`. No separate resolved-effort field was available. |
| Executed | The Codex harness identified `gpt-6.2-sol` at medium effort. T3's active run reported `executedModel: null` at readback and supplied no execution-effort field. |

T3 reviewer thread `mcp:2f6143bb-1bdf-442c-b7e6-6433fcb7a569`, run ordinal 1. T3 reported no parent thread or parent relationship. The branch's repair commits carry Claude Opus 5.5 co-author trailers. I ran the review without delegation. [Reviewer thread](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:2f6143bb-1bdf-442c-b7e6-6433fcb7a569)

## A. Live deer pressure passes. Prior None and Low saves fail.

I built exact base, prior and repaired source, used their real UI servers and made saves through the public woodland-create and save endpoints. On the repaired checkout, each immediate V3 capture read the option from the live session. I stopped the writer, started a new process over the same slot files, loaded each repaired save and captured the live option again. The committed Core suite also reads the live Stage 5 field directly, including Heavy after one year.

| Custom selection | Repaired live capture on create | Repaired capture after restart and load | Prior feature save at repaired load |
| --- | --- | --- | --- |
| None | `00000000` (0.0) | `00000000` | HTTP 409 `SaveOptionsMismatch` |
| Low | `3dcccccd` (0.1) | `3dcccccd` | HTTP 409 `SaveOptionsMismatch` |
| Standard | `3e4ccccd` (0.2) | `3e4ccccd` | HTTP 200, exact view and unchanged slot |
| Heavy | `3ecccccd` (0.4) | `3ecccccd` | HTTP 409 `SaveOptionsMismatch` |

The repaired Year 1 Heavy slot also loaded with identical tree and lane objects, moisture cells, scenes, recipe and source token, then captured the same 0.4. The base built-in V2 slot and base Forest Maker preset V3 slot both recorded 0.2, loaded with identical area/scene projections and retained identical file bytes. The existing V2 byte-identity checks passed. The repair changes the custom option value in the existing payload. Schema versions, block keys and the V2 codec are unchanged.

The prior feature wrote 0.2 for all four presets. Rejecting an inconsistent Heavy slot is honest and defensible if the Manager agrees to drop that unpublished branch's Heavy saves. Silently restarting such a woodland at 0.4 would change its future simulation. The refusal also covers valid prior None and Low slots, which the handoff omits. That wider break conflicts with the review's explicit non-Heavy compatibility requirement. Preserve those saves with an explicit legacy policy that respects the persisted simulation options, or obtain a decision that explicitly covers all three affected presets. All three refusals left slot bytes intact.

## B. Legacy rectangle and marked L pass. Missing-marker protection is incomplete.

Reflection against the three independently built Core assemblies measured both `CanopyLightEvaluator` and `Stage5Promotion`. For the counter-clockwise 30 m rectangle at `(1e-12 m, 10 m)`, both returned true at the integration base, false at the prior feature, and true after repair. On the base and repaired assemblies, both also excluded the west edge and a point 1e-12 m outside, and accepted the centre.

Both repaired consumers included points in both arms of a marked L and excluded its notch and inner edge. Canopy validation accepted the marked L and refused the same unmarked L with `PolygonInvalid`. The marker is attached from `MultiAreaExperiment.AllowSimplePolygons`, which the custom generator alone enables. Copies and canopy conversions preserve it, and the live tests assert its presence on generated custom lanes and absence on legacy presets.

Missing-marker control: Canopy still accepts an unmarked convex custom lane through the legacy path because the consumer has no separate record of custom origin. Stage 5's bare predicate also interprets an unmarked L as a legacy polygon and reports its valid arm point outside. Normal creation, advance and restore carried the marker. The specific requirement to refuse a custom lane whose marker was lost is only met where legacy convex validation rejects the shape. Check the marker against the custom stand's known capability at a boundary that still knows the stand's origin.

## C. Payload sizes and normal data reconstruction pass. Bad tables fail open into the UI.

The real server preview, create, lane reads and annual advance used a 120 × 120 m rectangle with five lanes, Heavy browsing and 2,083 planted stems/ha. It started with 3,000 living trees and 2,304 moisture cells. After one advance the live count was 2,745 and there were still 2,304 moisture cells. The measurements are raw HTTP body bytes. Every row below returned HTTP 200 in both years, with full history.

| Contiguous lanes | Year 0 | Year 1 |
| --- | ---: | ---: |
| A | 425,514 | 460,387 |
| B | 418,513 | 453,879 |
| C | 427,534 | 462,935 |
| D | 415,675 | 450,985 |
| E | 429,598 | 465,288 |
| A–B | 261,908 | 296,512 |
| B–C | 264,514 | 300,733 |
| C–D | 264,970 | 301,595 |
| D–E | 266,135 | 304,270 |
| A–C | 392,528 | 441,672 |
| B–D | 389,642 | 440,723 |
| C–E | 396,755 | 449,430 |
| Stand overview | 155,464 | 183,959 |
| Whole view | 2,663,453 | 2,726,521 |

All 24 lane responses were under 524,288 bytes and the 4,194,304-byte hard ceiling. The five individual lane replies stayed in the existing format. All multi-lane replies used the table. The largest lane read was 465,288 bytes. Normal-budget whole-view and maximum-field restart loads returned HTTP 200 at both years.

I ran the actual JavaScript decoder over each raw body and checked its second call was idempotent. All complete selected area objects, including every living tree, polygon and moisture cell, and all selected scene objects exactly matched the same year's authoritative whole response. Decoded Stage 4 objects, ecology rollups, species and prune maps, and compact ecology cells matched independently fetched one-lane replies after accounting for their response-local lane indexes. The repair JS reshapes server-authored columns, runs and strings. The full `/multi` JavaScript delta adds no forestry calculations, polygon clipping, moisture classification, crown or light evaluation. SVG coordinate transforms, builder request fields and server-authored overlay presentation remain in the browser.

**Required browser fix.** In Chromium I replaced one local lane response at a time after the normal player flow, preserving the real HTTP 200 and matching fence. A version-1 column with an invalid run descriptor rejected the refresh with `TypeError: Cannot read properties of undefined (reading 'length')`. With an unknown table version the decoder continued, the refresh changed `state.standOverview` and then threw `TypeError: lanesPayload.view.areas.some is not a function`. Validate the compact representation and the decoded frame before publishing any state. Report an ordinary read failure and retain the entire last good frame on malformed or unsupported data.

## Fences and verification

- The feature delta contains exactly 18 paths. The feature worktree was clean, and `git diff --check` passed. Paths under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/Phase1/`, `src/Core/Saves/`, `src/Ui/wwwroot/`, `Docs/Project/` and `.vscode/`, plus the strategic roadmap, were outside the diff. There were no package, npm, bundler, dependency or serialized Unity changes. Protected stands, fixtures and frozen baselines were unchanged.
- The delta leaves `build/2d-gate.sh`, the accepted G4 scanner, and the G5 runner and fixtures unchanged. Test entry points add registrations only. Existing whole-stand and non-custom budget paths retain their original logic. I checked the changed custom lane route and exercised whole reads against the real server. I did not rerun full G4 or G5.
- The 1920 × 1080 Chromium flow passed its 16 ordinary assertions, including clipped lanes, preview and live moisture, creation, advance, save and horizontal fit. There were no JavaScript exceptions or error-level console calls during the normal flow. Chromium did log two HTTP 409 preview responses as network errors during builder edits, so the literal zero-console-error criterion did not pass. Both compact negative controls failed as described above. I did not test 1280 × 720.
- Clean builds of Core, UI, Core.Tests, Phase1.Save.Tests and the Part 1 console project completed with zero warnings and zero errors, as did the base and prior UI control builds. WSL used .NET 8.0.133 and Linux Node v26.13.1. The external P0 DLL matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- Core.Tests passed **363/363**, including the live pressure and marker tests. The first archive-only run was 361/363 because two source-provenance tests required Git objects. The final run used the exact feature worktree’s read-only Git metadata while running the same compiled archive. The gate’s unchanged G3 stage then checked that run’s stdout and the external P0 seed and verified **9/9** frozen SHA-256 anchors with zero drift.
- Phase1.Save.Tests passed **101/101**. Two independent Part 1 processes passed **46/46** each with identical stdout and canonical digest `86db0555aaf41405995b4213ecb3cbcadd9c0bab8fa36ac58bc37412dce8cbf5`.
- The coordination file was fetched from the GitHub main ref. Main and integration matched the pinned refs. I did not run full selftest, Tier B, Unity, unrelated sweeps, or longer simulation years. The payload probe covers one maximum-size recipe over two years.

Durable evidence is under `/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review-20261130/`. See `fences.log`, `build-*.log`, `g2-core-tests.log`, `g2-save-tests.log`, `g3.log`, `g3-anchors.json`, `part1-{1,2}.log`, `slots.log`, `geometry.log`, `payload.log`, `fidelity.log`, `maximum-restart.log` and `browser.log`. The payload log records the live measurements before a diagnostic attempt to force larger plain replies via the test-only budget override. That override applies the existing strict 2.5 MiB whole-view ceiling and refused the diagnostic load. The separate normal-budget restart passed. The fidelity checks use the actual normal-budget responses.

INTEGRATION DECISION: NEEDS CHANGES — D-030: IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES — NOT merged to integration/2d-sim or main.
