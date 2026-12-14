# Independent Review — Large-Stand Quick-Marking Helper, Part 1

## Review Provenance

- **Reviewed branch**: `feat/multi-2d-quick-mark-helper-core-20261214`
- **Reviewed HEAD SHA**: `98f9971875ce4ebcb601a53911a53b719283a4f0` (code commit `5a1d56b7a514497da8b817b826a722884406adce`)
- **Base SHA (`origin/integration/2d-sim`)**: `11d7467fe5ff89c5af345b418d0a4a2e293ddc67` (verified unchanged)
- **Protected `origin/main` SHA**: `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified unchanged)
- **Review branch**: `review/multi-2d-quick-mark-helper-core-20261214`
- **Reviewer conversation ID**: `1b9a9955-a37e-4c76-a7d0-77ef24d093bd` (parent T3 thread ID: not observable inside reviewer runtime; dispatch sender thread `thread:delegated-task:command%3Amcp%3A0c73d1b4-31cf-4705-b63f-b2415cc1a857%3Adelegate-task%3A5b1d7804-ae8d-4935-a284-641a0f6eece4`)
- **Reviewer model / effort**:
  - Requested: Gemini 4 Neon, high
  - Selected: Gemini 4 Neon, high (observable via harness settings)
  - Resolved: not observable
  - Executed: Gemini 4 Neon, high

## Gate Reproduction Results

Environment: .NET SDK `8.0.133` (pinned by `Tools/MultiRackSitkaP1Lab/global.json`), Linux Node `v26.15.0` with `NODE_OPTIONS=--no-warnings`. Pinned `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` copied read-only (uncommitted, gitignored) and verified before runs.

| Gate | Exact command | Result |
|---|---|---|
| 1a. Solution Release build | `cd Tools/MultiRackSitkaP1Lab && dotnet build MultiRackSitkaP1Lab.sln -c Release` | **PASS** — 0 warnings, 0 errors |
| 1b. UI Release build | `cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 warnings, 0 errors |
| 2. Core.Tests Quick-Mark + anchors | `cd Tools/MultiRackSitkaP1Lab && dotnet run --project tests/Core.Tests -c Release --no-build -- --quick-mark` | **FLAKY / FAIL on Run 1 (17/18 passed, 1 failed); PASS on Run 2 (18/18 passed, 0 failed)** — Run 1 failed on `Quick-Mark deterministic preview preserves committed state, RNG and history` (`assertion failed: root and save bytes unchanged`); see F-02. `multi MA-E01` (10 frozen annual digests) and all 12 `extrapolation:` tests passed on both runs. |
| 3. Quick-Mark API harness | `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/quick-mark/quick-mark-api.mjs` | **PASS** — 8/8 passed on ephemeral port `37805` (server stopped cleanly by PID; reserved ports untouched) |
| 4a. Diff fence check | `git diff --name-only 11d7467fe5ff89c5af345b418d0a4a2e293ddc67..98f9971875ce4ebcb601a53911a53b719283a4f0` | **PASS** — 10 files changed, all strictly inside writable paths; zero edits to `src/Ui/multi/**`, `src/Ui/wwwroot/**`, frozen baselines, Unity assets, `Docs/Project/**`, or `.p0ref` |
| 4b. Whitespace / conflict check | `git diff --check 11d7467fe5ff89c5af345b418d0a4a2e293ddc67..98f9971875ce4ebcb601a53911a53b719283a4f0` | **PASS** — 0 issues |
| 4c. Pinned DLL SHA-256 | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| 4d. Privacy / host-path / wording audit | Added-line grep for host paths, usernames, personal names, and player-facing `"lane"`/`"lanes"` | **PASS** — 0 matches; player-facing copy uses `"rack"` / `"racks"` |

**Skipped per review packet**: browser/Chromium, `Phase1Save.Tests`, `view25d-slice`, `selftest.sh`, full `2d-gate.sh`, Unity.

## Targeted Audit Summary

1. **`ProposalGenerator.cs` modification**: Verified line-by-line. `RackRemovalBudget` preserves identical IEEE-754 summation order and expressions for `preCutBa`, `scheduledBa`, `Exceeds(...)`, and `Share(...)`. Widening `ProtectionOf` from `private` to `internal` is visibility-only. No existing behaviour or frozen outputs changed (12/12 `extrapolation:` tests and `multi MA-E01` pass).
2. **Stage recomputation vs. preview divergence**: For an identical `{fence, scope, rackIndex}` payload, `StageQuickMark` recomputes under `lock (sync)` via `PreviewQuickMark` after `RequireFence(fence)`. All operations in `QuickMark.Propose` are pure and deterministic (no RNG, no clock, total ordinal tie-breaks; `HashSet` `retained` feeds only commutative `Max` aggregation before ordinal sorting). Any state mutation bumps `PlanStateRevision`, `Token(root)`, or `SessionId` and is refused with `409`. However, `stage` does not carry a preview key/digest, so a caller bug that changes `scope` or `rackIndex` between preview and stage on the same fence is not detected server-side (see F-04).
3. **Cap accounting correctness**: `RackRemovalBudget.Of(rack.Stems)` over `ExtrapolationSessionAdapter.FromView` correctly counts current-year executed Work Plan harvest (`FelledThisYear`), `ApprovedFell`, and `PendingFell` against the pre-cut rack basal area (`ExtrapolationCalibration.BasalAreaRemovalCap = 0.40`), excludes natural deaths and earlier-year cuts, excludes Prune orders from basal-area removal, stops before exceeding in descending Hegyi contribution (ordinal TreeId tie-break), and leaves already-over-limit racks untouched while reporting their actual percentage.
4. **Math reuse vs. duplication**: No forestry math is duplicated. `MarteloscopeRules.Assess`, `PlayerCompetitionDiagnostics.Measure` (including `"Strong"` classification), `ExtrapolationSessionAdapter.FromView`, `ProposalGenerator.ProtectionOf`, `ExtrapolationStem.BasalAreaM2`, and `ExtrapolationCalibration.BasalAreaRemovalCap` are all reused directly. However, `QuickMark.Propose` misuses `MarteloscopeRules.Assess(...).CropCandidates` as a single-shot simultaneous batch mark rather than honouring `CropCandidateSpacing`'s `5.5 m` hard spacing floor between newly chosen Crop Trees (see F-01).
5. **Test strength**: One new unit test is flaky across UTC second boundaries (F-02, reproduced live), and several contract edge cases lack direct regression assertions (F-03).

## Findings

### F-01 [Major] — Single-shot batch marking of all `CropCandidates` bypasses the authoritative 5.5 m Crop Tree spacing floor and creates mutually crowding Crop Trees

- **Location**: `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/QuickMark.cs:23-24, 43-44` (and `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/QuickMarkTests.cs:34`)
- **Failure scenario**: `CropCandidateSpacing.Select` deliberately retains up to `MaxContendersPerPocket = 3` closely matched alternative contenders inside each `5.0 m` pocket (`CropCandidateSpacing.cs:22-28, 150-167`) so a human player can choose one in that pocket, and enforces the `5.5 m` hard spacing floor (`CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM = 5.5`, `CropCandidateSpacing.cs:37, 138-140`) only against designated Crop Trees. Because `QuickMark.Propose` calls `MarteloscopeRules.Assess` once and marks **every** candidate returned in that snapshot simultaneously, it marks all 2–3 competing contenders in each 5 m pocket as Crop Trees at once.
- **Empirical reproduction (read-only probe against built `sitkap1-ui.dll`)**:
  - `sitka-plantation-5` (5 racks, unmarked Year 0): proposes **148 Crop Trees** with **125 pairs <= 5.5 m**, **93 pairs <= 5.0 m**, **33 pairs <= 3.0 m**, and **7 pairs <= 2.0 m** (minimum **1.35 m**, e.g. `MA-D-0157`/`MA-D-0159` at 1.68 m, `MA-B-0083`/`MA-B-0085` at 1.69 m). **12** proposed Crop Trees are Strong Hegyi competitors of other proposed Crop Trees (`skippedCount = 12` on a blank stand), preventing either from being felled and leaving only 62 Fells (~6.6% BA, 0.42 Fells/Crop Tree).
  - `mixed-showcase-3`: 92 Crops, **42 pairs <= 5.5 m** (min **1.44 m**), 2 Strong-competitor self-conflicts.
  - `practice-wood-2`: 40 Crops, **26 pairs <= 5.5 m** (min **1.91 m**), 2 Strong-competitor self-conflicts.
  - `scenario-1-replica`: 34 Crops, **21 pairs <= 5.5 m** (min **1.97 m**).
- **Recommended fix**: Reuse `CropCandidateSpacing.Select` iteratively over the single marteloscope base assessment (marking one deterministic eligible candidate `IsDesignated = true` at a time and letting `CropCandidateSpacing.Select` apply its authoritative `5.5 m` floor and `7.0 m` coverage fallback) so Quick-Mark produces a properly spaced Crop Tree framework without duplicating any forestry math. Update `QuickMarkTests.cs:34` to verify the spacing floor and coverage invariants instead of raw snapshot set-equality.

### F-02 [Major] — Flaky wall-clock `CaptureSaveBytes` assertion in Core.Tests fails across UTC second boundaries

- **Location**: `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/QuickMarkTests.cs:20-24` (via `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs:910`)
- **Failure scenario**: `CaptureSave` stamps `Phase1SaveHeader.FormatUtc(DateTime.UtcNow)` (1-second resolution) into the encoded save bytes. `QuickMarkTests.cs:20-24` captures save bytes before two `PreviewQuickMark` calls and again afterward, asserting `before.SequenceEqual(Save())`. Whenever the system UTC clock crosses a second boundary between line 21 and line 24, the save timestamp changes and the test fails non-deterministically. Reproduced live on reviewer Run 1 (`17/18 passed, 1 failed`: `FAIL Quick-Mark deterministic preview preserves committed state, RNG and history — assertion failed: root and save bytes unchanged`); immediate Run 2 passed (`18/18`).
- **Recommended fix**: Compare deterministic state without wall-clock metadata (e.g., `CaptureSave` with normalized `SavedAtUtc`, or serialized view/root state plus advancing a previewed vs. un-previewed twin session by one year to verify RNG stream invariance directly).

### F-03 [Minor] — Regression test coverage gaps for key Quick-Mark guards and cap branches

- **Location**: `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/QuickMarkTests.cs:50-115` and `Tools/MultiRackSitkaP1Lab/tests/quick-mark/quick-mark-api.mjs`
- **Failure scenarios**:
  1. `QuickMarkTests.cs:56` puts the manual Habitat mark on a Fell rival (`r.FellTreeIds[0]`) rather than a Crop candidate. Because `MarteloscopeRules.Assess` keeps base-eligible Habitat-marked stems in `CropCandidates` (`CropCandidatePocketTests.cs:395`), removing `ProtectionOf` from `QuickMark.cs:43` would overwrite a manual Habitat Tree with a Crop mark without failing any test.
  2. `QuickMarkTests.cs:98-110` pre-fills rack 0 to >39% BA (`r.FellTreeIds.Length == 0`, `!budget.Exceeds(0)`), leaving both the **partial-cap prefix-stop** path (`fell.Count > 0 && capped > 0`) and the **already-over-40%** branch (`budget.Exceeds(0)` at `QuickMark.cs:66-68`) untested.
  3. Pending Prune exclusion (`ProtectionOf` -> `PendingPrune`) is untested; a regression proposing a Fell on a pruned stem would stage an un-executable plan (`WorkDuplicateTreeId`).
  4. Shared-competitor single-order deduplication/max-contribution ranking and post-stage `Approve` + `Execute` are not explicitly tested.

### F-04 [Minor] — `POST /api/multi/quick-mark/stage` does not bind to a preview fingerprint (`previewKey`)

- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.QuickMark.cs:14-15, 47-58` and `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/QuickMark.cs:88-113`
- **Failure scenario**: Recomputing under `lock (sync)` with `RequireFence(fence)` guarantees zero divergence when the caller sends the same `{fence, scope, rackIndex}` as `/preview`. However, unlike `MultiApi.ExtendTreatment.cs:103` (which verifies a `previewKey` hash of the previewed proposal), `/stage` cannot detect a Part 2 UI caller bug that sends a different `scope` or `rackIndex` than the one the player previewed on the same `fence`.

### F-05 [Nit] — Singular/plural grammar in cap note when `capped == 1`

- **Location**: `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/QuickMark.cs:71`
- **Failure scenario**: When `capped == 1`, `$"The 40% basal-area limit left out {capped} removals in rack {index + 1}..."` renders `"left out 1 removals"`. Use `"1 removal"` vs. `"{capped} removals"`.

---

```
INTEGRATION DECISION: NEEDS CHANGES
Blockers: 0  Majors: 2  Minors: 2  Nits: 1
```
