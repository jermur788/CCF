# Independent review: planting spot light engine, Part 1

Reviewer: GPT-6.1 Sol / OpenAI, high reasoning effort, independent of the Claude implementation thread. Source was read-only; no subagents were used.

Reviewed feature branch: `feat/multi-2d-planting-spot-light-engine-v1`
Reviewed HEAD: `50cba4287021dd1c1ab63d92045103d093ffcd37`
Base: `17025bd3cf5bebcba1926284553d74c98d58a9aa`
Context commit: `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
Review branch: `review/multi-2d-planting-spot-light-engine-v1`

The review worktree started clean at the requested HEAD. The external reviewer brief, AGENTS.md, workflow review gates/decision format, current milestone and relevant teaching/handoff instructions were read. The build handoff was treated as claims, not verification evidence. This review changes only this document.

## Independent verification

Commands below ran in `Tools/MultiRackSitkaP1Lab`, except Git commands at the repository root. SDK: `$HOME/.dotnet/dotnet --version` returned `8.0.134`.

| Command / check | Observed result |
|---|---|
| `git diff --stat 17025bd3cf5bebcba1926284553d74c98d58a9aa..HEAD` and complete source/test/handoff diff inspection | Exactly five files, all inside the authorised fence: two Core files, two Core.Tests files and BUILD-HANDOFF.md; 1,018 insertions, 14 deletions. |
| `git diff --check 17025bd3cf5bebcba1926284553d74c98d58a9aa..HEAD` | Exit 0, no output. |
| `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, matches required hash. |
| `$HOME/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release` | Exit 0; build succeeded, **0 warnings, 0 errors**. |
| `$HOME/.dotnet/dotnet test tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release` | Exit 0, restore up to date; no test counts. Console project, so this is not the test execution. |
| `$HOME/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll`, run 1 | Exit 0; **435/435 passed, 0 failed**: 423 existing plus 12 new. |
| Same console command, run 2 | Exit 1; **434/435 passed, 1 failed**. All 423 existing tests passed; 11/12 new passed. **PSL-08 failed** its canonical-save-byte equality assertion. |
| Added-text and feature-commit-message owner-name token scan, plus manual inspection | No personal-name occurrence found. Player-facing guidance, notes and refusal messages use rack; implementation identifiers retain existing engine terminology. |

Local run logs: `/tmp/psl-review-build.log`, `/tmp/psl-review-dotnet-test.log`, `/tmp/psl-review-tests-1.log`, `/tmp/psl-review-tests-2.log`. These are temporary supporting evidence; the observed outcomes and failure are recorded here durably.

An independent scratch console project outside the repository, `/tmp/psl-independent-probe-20261211/Probe.csproj`, referenced the freshly built Core and pinned P0 assemblies. It was run with `$HOME/.dotnet/dotnet run --project /tmp/psl-independent-probe-20261211/Probe.csproj -c Release`. No source was copied back or modified. Observations:

- A separately written oracle using the original inline float operations matched the refactored light kernel bit for bit in **10,000/10,000** deterministic varied cases.
- At radius 50 m on the generated 244-tree stand, the query returned **342 cells**. The final warmed sample of 20 queries took **153.28 ms**, mean **7.66 ms** per query. This is a bounded local observation, not large-stand performance qualification.
- Returned patch, shading, guidance and preview-ID collections report read-only. NaN, both infinities and both extreme finite doubles in either coordinate refused cleanly on a valid stand.
- A marked custom concave rack correctly accepted its interior and refused its notch; **46 patch cells** matched the existing evaluator bit for bit.
- Two save captures **without any inspection between them**, separated by 1.1 seconds, differed only at `header.savedUtc` and `checksum.value`. This reproduces the false failure mechanism independently of analyzer execution.
- On the same mixed-species fixture recipe used by PSL-08, **12 successful preview inspections** left canonical save bytes identical when both captured envelopes were encoded with the same header, including across a clock boundary. No production save code was altered.

## Findings

### PSL-R01 — major — PSL-08 compares wall-clock metadata and intermittently fails

Location: `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/PlantingSpotLightTests.cs:251` and `:266` (comparison at `:267`). Supporting implementation: `src/Core/MultiArea/MultiAreaContinuation.cs:902`; format: `src/Core/Phase1/Phase1SaveEnvelope.cs:13`.

Each `CaptureSaveBytes` call generates a fresh UTC timestamp at second precision. If the twelve inspections cross a second boundary, the save header and its checksum differ despite identical simulation state. This occurred on the second required full test run: **434/435**, PSL-08 failed. Passing on the first run does not establish a reliable gate. The scratch idle-save reproduction isolates the clock dependency, and the fixed-header mixed-session probe supports that the analyzer itself is read-only.

Required fix: compare canonical encodings with a common, deterministic header (or an equivalently strict state comparison), retaining all state and checksum validation. Do not remove the byte/state-equality assertion, sleep until two calls happen within one second, or weaken production save validation. Prove the repaired assertion across an intentional clock boundary, then rerun the complete console suite twice. Correct the handoff's unconditional save-byte/determinism evidence claim.

### PSL-R02 — minor — promotion-height wording duplicates an existing species field

Location: `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/PlantingSpotLightAnalyzer.cs:344` and `:345`.

Both guidance branches hard-code 3.5 m, although `Phase2Species.PromotionHeightM` already owns this value (`Phase2Models.cs:97`, current values at `:130` and `:152`). Current text is correct for both supported species, so this does not block the current engine behavior. A later authorised threshold change would make the explanation disagree with the engine. Format the species field when this code is next touched.

### PSL-R03 — minor — patch-parity test can silently skip its intended cases

Location: `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/PlantingSpotLightTests.cs:68`.

PSL-02 continues when an intended valid point is refused and does not assert how many cases were exercised. If containment regresses specifically at those points, its principal parity assertions can disappear while the remaining metadata checks pass. On this HEAD it was **not vacuous**: all three cases ran, returning 59, 63 and 16 cells, with the first spanning both racks. Prefer asserting successful inspection and nonempty expected cells for every declared case. This is nonblocking test hardening; other tests also cover parity and cross-rack behavior.

## Requirement disposition

| Brief requirement | Result | Evidence / qualification |
|---|---|---|
| 1. One authoritative light math path; living predicate; cross-rack rule; tree-ID ties | **PASS** | Both old evaluator call sites now use ShadeAt; arithmetic and multiply order are preserved. CrownModel.Woodland supplies living trees in ordinal order. Independent 10,000-case oracle, existing parity suites, PSL-01/03/05. No calibration change. |
| 2. Immutable result and specified spot/tree/patch/guidance output | **PASS** | Returned collections are read-only and records expose immutable values. Marginal is documented and computed as current-light gain from removing that tree alone. Preview reuses the kernel without selected living trees. Patch uses the same world lattice and strict containment. Existing tables supply growth/survival/promotion-light thresholds. PSL-01/02/03/04/05/06/09/10/12 plus custom-concave and finite-input probes. See nonblocking R02. |
| 3. No mutation, save-schema changes or existing-output/baseline drift | **PASS, with evidence caveat** | Source contains no mutation/RNG/work-plan/save writes; save schema and baseline files are unchanged. Existing 423 tests passed in both runs; PSL-06/07 passed, and the independent fixed-header mixed-session save comparison passed. The author's PSL-08 raw-byte evidence is unreliable (R01); it must be repaired. |
| 4. Player-facing rack wording; no owner personal name | **PASS** | Manual added-text/commit inspection, owner-name token scan and PSL-12. Refusal codes and existing internal identifiers are not player prose. |
| 5. File fence | **PASS** | Only the five permitted implementation/handoff files differ from base. Reference hash preserved; no UI, project settings, packages, frozen assets or canonical project-document edits. Reviewer adds only this file. |
| 6. Required observable tests and repeatability | **FAIL** | The required scenarios ran and have real assertions, including a tree physically in the other rack and an executed fenced Fell on a twin. First run 435/435; second 434/435 due to R01. Repeatable full-suite acceptance is not established. See nonblocking R03. |

The UI light-word bands are currently repeated in Core with an explicit citation. No prior Core light-word table was found. This is acceptable within the engine-only fence: these are presentation bands, not new biological thresholds. The later UI integration should establish a common contract to avoid drift, including float-versus-JavaScript boundary representation. Readiness values come directly from the existing Phase2Juvenile tables; the four readiness categories were actually observed for both species in both full runs. No new biological calibration was introduced.

## Decision

```text
INTEGRATION DECISION: NEEDS CHANGES
Status: NEEDS CHANGES
Gate: G2 ACCEPTANCE — engine-only source and offline behavior review
Reviewed branch: feat/multi-2d-planting-spot-light-engine-v1
Reviewed HEAD: 50cba4287021dd1c1ab63d92045103d093ffcd37
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Required second console run failed PSL-08: 434/435 passed, 1 failed.
- Save-byte equality depends on wall-clock metadata; the gate must be deterministic.
- Kernel, output, preview, side-effect and fence checks otherwise passed within this scope.
Required fixes / remaining gates:
- Fix PSL-R01 without weakening state verification, update the build handoff and obtain a fresh review.
- Demonstrate the repaired save comparison across a clock boundary; full Core.Tests console suite must pass twice.
- PSL-R02 and PSL-R03 are nonblocking maintenance/test-hardening notes.
Integration target: Manager-controlled integration only after approval; no integration performed.
Integrated HEAD: not integrated
Post-integration verification: NOT TESTED; remains the integrator's gate.
```

G3 was not triggered for this review: no calibration, protected expectations, existing harness thresholds or baselines were changed or waived. The failed new assertion is reported, not waived. G4 integration and final Manager acceptance remain outstanding.

## Not tested / operational limits

Browser, Playwright, Node/UI tests, selftest.sh, 2d-gate.sh, Phase1.Save.Tests and Unity were intentionally **NOT TESTED**, as instructed. No rendered/player or post-integration claim is made. The optional source mutation probe was **NOT TESTED**; the independent original-math and save-clock probes above were run instead. Malformed stand graphs/tree dimensions outside the engine's validated input contract and arbitrary large-stand profiling were not exhaustively tested.

Dashboard ingestion/publication synchronization was **NOT TESTED** and remains a Manager operational follow-up: this packet authorises only this review document and its review-branch publication, not coordination/canonical/dashboard edits. No merge or main/integration push was performed.
