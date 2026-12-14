# Large-stand Quick-Mark, Part 1

Repair 1 ready for independent recheck. No integration, PR or merge.

- Branch `feat/multi-2d-quick-mark-helper-core-20261214`
- Integration base `11d7467fe5ff89c5af345b418d0a4a2e293ddc67`
- Initial code HEAD `5a1d56b7a514497da8b817b826a722884406adce`
- The following documentation-only commit contains this handoff. Resolve the published tip with `git rev-parse origin/feat/multi-2d-quick-mark-helper-core-20261214`.

## Changes

Paths relative to `Tools/MultiRackSitkaP1Lab`

- `src/Core/MultiArea/QuickMark.cs` contains the pure proposal, result records and single-publication staging command.
- `src/Core/MultiArea/Extrapolation/ProposalGenerator.cs` shares its existing protection check and extracted RackRemovalBudget with Quick-Mark.
- `src/Ui/MultiApi.QuickMark.cs` and `src/Ui/MultiRoutes.cs` handle requests and registration.
- `tests/Core.Tests/QuickMarkTests.cs`, `tests/Core.Tests/Program.cs` and `tests/Core.Tests/Runner.cs` add focused tests and a focused runner option. Default invocation still runs all tests.
- `tests/quick-mark/quick-mark-api.mjs` exercises the built server with isolated data.
- This directory adds `BUILD-HANDOFF.md` and `routing-ledger.jsonl`.

## Contract and decisions

POST JSON to `/api/multi/quick-mark/preview` or `/api/multi/quick-mark/stage`. Both require the current `fence` with sessionId, source and planStateRevision, and either `"scope":"stand"` or `"scope":"rack","rackIndex":0`. Indices follow the zero-based areas array. Omit rackIndex for stand scope.

Preview returns previewKey, fence, scope, racks, cropTreeIds, fellTreeIds, skippedCount, cappedCount and notes. Each rack includes rackIndex, areaId, both ID lists, projectedRemovalPercent, both counts and capNote. Skipped counts distinct protected Strong rivals. Capped counts the remaining eligible suffix starting with the first rival that would breach the limit. Existing over-limit orders remain unchanged and the percentage reflects them.

Stage repeats the calculation under the session lock, accepts no client tree list, and returns the standard multi-command view. Send the same scope, rack index (if applicable), fence and previewKey. A missing or mismatched key on an otherwise valid request returns 409 QuickMarkPreviewStale. The server stores no preview. A changed plan publishes once with one revision increment. Approval, execution and year advancement remain separate. Stale fences, invalid scopes, approved plans and unavailable woodlands return 409 with a refusal. Malformed requests follow the normal parser. The Demo 1 rectangle marker and IsScenarioOneReplicaState identify free play. Guided and other sessions are refused.

MarteloscopeRules.Assess over MarteloscopeInputsOf calls CropCandidateSpacing.Select once across the woodland. The proposal chooses a spaced subset of the eligible candidates in diameter rank order. PlayerCompetitionDiagnostics.Measure on MultiAreaProjection.Of supplies the inspector's rack-local Strong neighbours for existing and proposed Crop Trees. Each rival ranks by maximum individual contribution, then ordinal ID. ExtrapolationSessionAdapter.FromView reconstructs current-year cuts and scheduled orders. ProposalGenerator.ProtectionOf excludes protected stems including prune orders. RackRemovalBudget uses ExtrapolationStem.BasalAreaM2 and ExtrapolationCalibration.BasalAreaRemovalCap. No new ecological calibration, save fields, assets, UI controls or baseline changes.

## Initial verification

Run from the lab with SDK 8.0.133 and Linux Node v26.15.0.

```sh
dotnet build MultiRackSitkaP1Lab.sln -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet run --project tests/Core.Tests -c Release --no-build -- --quick-mark
NODE_OPTIONS=--no-warnings "$(node -p process.execPath)" tests/quick-mark/quick-mark-api.mjs
sha256sum .p0ref/SitkaLab.Core.dll
```

Both builds passed with zero warnings and errors. Core passed 18/18 (five Quick-Mark, twelve extrapolation, one MA-E01 covering ten frozen annual digests). API passed 8/8 on ephemeral port 46239. The three- and five-rack stands matched their previews, with unchanged biology and no automatic execution. Stale requests and guided Scenario 1 were refused. Replica preview succeeded. The initial API assertion included a derived candidate flag that legitimately changes after marking. The final check excludes that flag and compares all other tree fields. All spawned servers exited.

The missing pinned binary was copied read-only from another checkout and verified as `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. It remains ignored. Audit from the repository root with `git diff --name-only 11d7467fe5ff89c5af345b418d0a4a2e293ddc67..HEAD` and `git diff --check 11d7467fe5ff89c5af345b418d0a4a2e293ddc67..HEAD`. Check added lines for host paths and personal identifiers before push.

No browser, Phase1Save.Tests, view25d-slice, selftest, full 2d-gate, Unity or full baseline qualification. Large-stand performance beyond five racks was not measured. The independent review of the initial commit found five issues, detailed below.

## Initial routing

Model and effort are recorded together. Owner and coordinator execution details come from dispatch. The builder runtime reports its executed model and effort. Thread metadata supplies selected models only. No separate resolution trace was available.

| Role and thread | Requested | Selected | Resolved | Executed |
|---|---|---|---|---|
| Owner dispatch `6a727fa8-1d5f-4d56-af98-aa0f5f92ea59` | not observable | not observable | not observable | GPT-6.3 Astra medium |
| Coordinator `thread:delegated-task:command%3Amcp%3A0c73d1b4-31cf-4705-b63f-b2415cc1a857%3Adelegate-task%3A5b1d7804-ae8d-4935-a284-641a0f6eece4` | not observable | Claude Opus 5.5, effort not observable | not observable | Claude Opus 5.5 medium |
| Builder `thread:delegated-task:command%3Amcp%3A2a2cb7d3-9745-4ba2-96b1-9c2a019bf32e%3Adelegate-task%3A8909ac39-8b07-4b94-924a-13d70ba73d4f` | GPT-6.3 Astra medium | GPT-6.3 Astra, effort not observable | not observable | GPT-6.3 Astra medium |
| Reviewer `pending` | Gemini 4 Neon high | pending | pending | pending |

Owner dispatch relayed routing. The coordinator verified refs. The builder implemented and tested. The ledger records the subsequent independent review and repair separately.

## Repair 1

Independent review `fad37a6615c57fc2f3bd4f61d1e42bf4cf4e47ef` requested changes on `98f9971875ce4ebcb601a53911a53b719283a4f0`. Repair code HEAD is `17864d243a6be0446f21f8dcd57175be568f7a3d`. The two appended ledger entries identify the reviewer and returning builder. Independent recheck remains pending.

| Finding | Change | Evidence |
|---|---|---|
| F-01 | Extracted WithinMarkedFloor in `src/Core/MultiArea/CropCandidateSpacing.cs` and reused it against woodland-wide existing Crop and Habitat marks and earlier selections. QuickMark uses the initial coverage candidates in DbhRank order (largest first, ordinal ID for ties), rejecting Strong neighbours in either direction between new choices. | Unmarked three-rack and five-rack presets proposed 65 and 81 crops. Minimum separations were 5.521 m and 5.918 m respectively. Both had zero skipped rivals, zero Strong conflicts and disjoint Crop and Fell sets. With one Crop and one Habitat mark the minima stayed above 5.5 m. |
| F-02 | The test fixes only SavedUtc in the captured envelope before encoding and still checks committed root identity and history. Production save code is unchanged. | Three consecutive passes including the preview state check. |
| F-03 | Added Habitat-on-candidate, partial prefix stop, already-over-limit, pending Prune snapshot and shared maximum-pressure rival checks. The API test now follows Pending-only staging with explicit approval and execution. | Both stands kept all trees alive at stage and felled exactly the ordered trees after explicit commands. |
| F-04 | Preview returns a SHA-256 previewKey over the fence, scope and ordered rack results. Stage verifies it under the same lock before publication. | Missing, altered, wrong-scope and wrong-index keys refused without mutation. A changed Prune snapshot on the same fence also changed the key. |
| F-05 | The cap note uses singular for one removal. | Partial-cap test reached and checked the singular case. |

The initial coverage list is filtered once. The proposal does not recompute coverage fallback after each new mark. The fingerprint detects mismatches and stores no session data. A preliminary API invocation launched before the UI build finished and saw the prior binary without previewKey. Both subsequent runs against the rebuilt UI passed.

From the lab, using SDK 8.0.133 and Linux Node v26.15.0, both Release builds above passed with 0 warnings and 0 errors. Repeat the focused command with

```sh
for run in 1 2 3; do dotnet run --project tests/Core.Tests -c Release --no-build -- --quick-mark || exit 1; done
NODE_OPTIONS=--no-warnings "$(node -p process.execPath)" tests/quick-mark/quick-mark-api.mjs
```

Core runs 1, 2 and 3 passed 26/26, 26/26 and 26/26. Each included ten Quick-Mark cases, three existing spacing checks, twelve extrapolation cases and MA-E01 with 10/10 frozen annual digests. Final API run passed 12/12 on ephemeral port 33923. The harness stopped its own process. Initial exclusions still apply.
