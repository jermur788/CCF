# MULTI-2D-ENGINE-FOUNDATION-V1 — Independent Review (Neon)

**Reviewer:** Independent review sub-agent (non-author; read-only inspection plus independent rebuild/test reproduction).
**Date:** 2026-12-03 (UTC).
**Scope:** Independent verification and adjudication of `MULTI-2D-ENGINE-FOUNDATION-V1` (pure .NET 8 lab under `Tools/MultiRackSitkaP1Lab`).

---

## 1. Reviewed Revision & Git Verification

| Item | Verified Value |
|---|---|
| Review worktree | `/media/jer/Files/CCF-Multi-2D-EngineFoundation-Review-20261203` |
| Review branch | `review/multi-2d-engine-foundation-v1` (clean on arrival) |
| Candidate HEAD | `1e6483ac018ec4739268fdc28fa1e595a6499db1` (`docs(multi-2d): engine foundation implementation handoff`) |
| Implementation commit | `ae7fb50cf888c3b71c5b484dfc4730eef725caa1` (`feat(multi-2d): engine foundation — marteloscope, habitat trees, candidates, batch prune, thinning baselines`) |
| Base / merge-base | `4aa74016c134e4527628982646f6cdea01eb7f5d` (`origin/integration/2d-sim`) |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Diff vs base (`4aa74016..1e6483ac`) | `16 files changed, 1810 insertions(+), 63 deletions(-)` |
| Task specification | `/media/jer/Files/CCF/Orchestration/Multi-2D-EngineFoundation-20261203/TASK-PACKET-PRIMARY.md` |
| Coordinator reconciliation | `/media/jer/Files/CCF/Orchestration/Multi-2D-EngineFoundation-20261203/RECONCILIATION-PRIMARY.md` |
| Worker handoff | `Docs/Handoffs/MultiRack-Simulation-20261203/engine-foundation/IMPLEMENTATION-HANDOFF.md` |

---

## 2. Independently Reproduced Commands & Outputs

All commands were executed from `/media/jer/Files/CCF-Multi-2D-EngineFoundation-Review-20261203` (and `Tools/MultiRackSitkaP1Lab` for `.NET` builds/tests) with:

```bash
export TMPDIR=/tmp/opencode DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
```

| Check | Exact Command | Observed Output | Result |
|---|---|---|---|
| Git state | `git status --short --branch && git rev-parse HEAD && git merge-base HEAD 4aa74016c134e4527628982646f6cdea01eb7f5d && git rev-parse origin/main` | Branch `review/multi-2d-engine-foundation-v1` (clean); `HEAD=1e6483ac018ec4739268fdc28fa1e595a6499db1`; `MERGE_BASE=4aa74016c134e4527628982646f6cdea01eb7f5d`; `ORIGIN_MAIN=bdeb6a324acaf4129c10fb0846faac8b64974360` | PASS |
| Solution build | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | `Build succeeded. 0 Warning(s), 0 Error(s)` (2.53 s) | PASS |
| UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded. 0 Warning(s), 0 Error(s)` (2.13 s) | PASS |
| Core tests | `dotnet run --project tests/Core.Tests -c Release --no-build` | Exit code `0`; `395/395 passed, 0 failed` (375 pre-existing + 20 `EF-*` tests) | PASS |
| Save tests | `dotnet run --project tests/Phase1.Save.Tests -c Release --no-build` | Exit code `0`; `104/104 passed, 0 failed`, including `PASS golden: pinned SHA-256 of the fixed Phase 2 approved sample encoding` (`v2Golden` unchanged) | PASS |
| Anchor 8 DLL SHA | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` | PASS |
| Protected / gate diff | `git diff --stat 4aa74016c134e4527628982646f6cdea01eb7f5d..HEAD -- build/2d-gate .p0ref src/Core/Phase1 src/Core/Saves src/Core/RngSalts.cs src/Core/CcfSourcePins.cs tests/Core.Tests/Model0FingerprintTests.cs tests/Core.Tests/Stage4Tests.cs tests/Core.Tests/Stage5Tests.cs tests/Core.Tests/Stage5GridStudy.cs` | Empty output (0 files changed) | PASS |

---

## 3. Protected-Path Check

`git diff --name-only 4aa74016c134e4527628982646f6cdea01eb7f5d..HEAD` returns exactly 16 files:
- `Docs/Handoffs/MultiRack-Simulation-20261203/engine-foundation/IMPLEMENTATION-HANDOFF.md`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.BatchPrune.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Crop.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Fell.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Habitat.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Plan.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Prune.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContracts.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/StandRecords.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/WoodlandStandSummary.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/EngineFoundationTests.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs`

Filtered check against all protected subtrees (`Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, `CLAUDE.md`, `AGENTS.md`, `src/Ui/multi`, `src/Ui/wwwroot`, `build/2d-gate`, `.p0ref`, `src/Core/Phase1`, `src/Core/Saves`, `SaveV3*`, `RngSalts.cs`, `CcfSourcePins.cs`, `Model0FingerprintTests.cs`, `Fingerprint.Trees`, `MultiRoutes.cs`, `MultiSessionHost.cs`, `PlayerApi.cs`, growth/mortality/crown arithmetic): **0 violations (`PROTECTED_PATHS_CLEAN=YES`)**.

---

## 4. Frozen Anchors 1–9 Verification

Every anchor was independently checked against `Tools/MultiRackSitkaP1Lab/build/2d-gate/frozen-anchors.json` (source-pin regexes re-matched directly against disk, DLL SHA-256 recomputed, and stdout lines captured from the independent `Core.Tests` run):

| # | Anchor | Expected (`frozen-anchors.json`) | Independently Observed | Status |
|---|---|---|---|---|
| 1 | Single-area Model 0 (`Model0FingerprintTests.cs`) | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | Pin match + test stdout: `model0 single-area fingerprint 7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | MATCH |
| 2 | Multi-area 0/0/0/0 (`Model0FingerprintTests.cs`) | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | Pin match + test stdout: `model0 multi-area fingerprint a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | MATCH |
| 3 | Multi-area 0/0/1/0 Crown C2 (`Stage4Tests.cs`) | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | Pin match + test stdout: `model1 multi-area fingerprint 814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | MATCH |
| 4 | Stage 4 1/1/1/0 (`Stage5Tests.cs`) | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | Pin match + test stdout: `S4 stage4 run fingerprint 8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | MATCH |
| 5 | Stage 5 1/1/1/1 (`Stage5Tests.cs`) | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | Pin match + test stdout: `S5 1/1/1/1 full-run fingerprint c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | MATCH |
| 6 | Stage 5 5.0 m purity (`Stage5GridStudy.cs`) | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | Pin match + test stdout: `S5-07A 5.0 m purity fingerprint c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | MATCH |
| 7 | Phase 2 Q6 (1/1/1/1/0 vs 1/1/1/1/1) | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | Exact stdout: `P2-03 M-08 Q6 hash 1/1/1/1/0 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d \| 1/1/1/1/1 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | MATCH |
| 8 | P0 Core DLL `.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | `sha256sum` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; all 3 source pins (`SitkaP1.Core.csproj`, `Phase2Tests.cs`, `build-output-safety.sh`) match | MATCH |
| 9 | MA-1-MIXED 30-year fingerprint | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | Exact stdout: `P2-10 MA-1-MIXED-v1 30-year fingerprint 93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | MATCH |

`build/2d-gate` diff is empty; `v2Golden` (`Phase1.Save.Tests`) passes unchanged.

---

## 5. Per-Requirement Code Inspection & Verdicts

### R1 — Marteloscope Timber Quality & Crown Vigor: **PASS**
- **Files inspected:** `src/Core/MultiArea/Marteloscope.cs`, `src/Ui/MultiApi.View.cs`.
- **Determinism & order-independence:** Living stems are pooled across all areas and sorted by ordinal `TreeId` (`Marteloscope.cs:204`). `byDbh` breaks ties by ordinal `TreeId` (`Marteloscope.cs:212`). `CrownModel.Woodland` orders stems ordinally before calling `AnnualRules.Competition` (read-only). No RNG, clock, I/O, or state mutation; reading causes zero drift across subsequent annual advances.
- **Calibration documentation:** All thresholds live in `MarteloscopeCalibration` (`Marteloscope.cs:59-108`) with explicit `[FORESTRY CONVENTION]` (`TopHeightStemsPerHa = 100.0`) and `[GAMEPLAY CALIBRATION]` XML documentation on every vigor, defect, and percentile rule.
- **Reachability:** All 4 `CrownVigor` values, all 3 `TimberQualityClass` values, and all 5 `DefectNotes` (`Straight bole`, `Minor sweep`, `Forked stem`, `Coarse branching`, `Trunk cavity`) are reachable and asserted on MA-1 and `fm-064-sitka-edge-broadleaves-v1`.
- **Crown-ratio proxy assessment:** `AnnualTree` (`src/Core/AnnualEngine.cs:10-18`) stores `(TreeId, XM, ZM, AgeYears, DbhCm, HeightM, CrownRadiusM, Death)` and has no unpruned `CrownBaseHeightM` (Stage 4's `TreePruningState.CrownBaseHeightM` defaults to `0f` for all unpruned stems, so `(H - H_cb) / H` would collapse to `1.0` for every unpruned tree). Using crown spread ratio `2 * CrownRadiusM / HeightM` as a documented `[GAMEPLAY CALIBRATION]` proxy for crown fullness/squeeze is therefore defensible and honest.
- **Null / division safety:** `n == 0` short-circuits cleanly (`Marteloscope.cs:206-208`); `HeightM > 0f`, `DbhCm > 0f`, `topHeight > 0.0`, `medianCi > 0.0`, and `medianSlender > 0.0` are all guarded against division by zero. (See minor edge-case NOTE N-3 for `medianCi == 0.0`.)
- **Overrides:** `MarteloscopeOverride` is a pure optional parameter on `Assess`, validates unknown defect notes with `P1Refusal("MarteloscopeDefectUnknown")`, and is never persisted.

### R2 — Habitat Tree Designation: **PASS** (with non-blocking follow-up N-1, N-2)
- **Files inspected:** `StandRecords.cs`, `Commands.Habitat.cs`, `Commands.Crop.cs`, `Commands.Fell.cs`, `Commands.Prune.cs`, `Commands.Plan.cs`, `MultiAreaContinuation.cs`, `WoodlandStandSummary.cs`, `MultiAreaUiReadout.cs`, `MultiAreaEcology.cs`.
- **Mutual exclusivity:** Verified in both directions: `MarkHabitat` removes `treeId` from `area.CropTreeIds` (`Commands.Habitat.cs:34-39`); `MarkCrop` removes `treeId` from `StandRecords.HabitatTreeIdsByArea` (`Commands.Crop.cs:25-31`). Both publish atomically with exactly one `PlanStateRevision` bump.
- **Fell-plan refusal:** `AddPending` refuses with `HabitatTreeRetained` (`Commands.Fell.cs:30-31`, mirroring `CropTreeRetained`); `Execute` re-checks as defence in depth (`Commands.Plan.cs:150-151`); `MarkHabitat` refuses trees already in pending/approved Fell (`HabitatAlreadyPlannedForFell`) or Prune (`HabitatAlreadyPlannedForPrune`) plans (`Commands.Habitat.cs:23-28`).
- **Pruning exclusion:** Enforced in `AddPrune` (`Commands.Prune.cs:29-30`), `AddScheduledPrune` (delegates to `AddPrune`), `Execute` (`Commands.Plan.cs:168-169`), and `BatchPruneRefusal` (`Commands.BatchPrune.cs:161`) with `HabitatTreePruneExcluded`. **However**, see Finding **N-1** (`SHOULD FIX`): `MultiAreaUiReadout` and `MultiAreaEcologyDto.PruneStatusByTreeId` do not yet consult `area.HabitatTreeIds`, so they still report `PruneEligible = true` for marked Habitat Trees.
- **Death clearing & summary count:** `Advance` runs `KeepLivingHabitat(progress.NextAreas)` after all pipeline steps and bumps `PlanStateRevision` when a Habitat mark is lost (`MultiAreaContinuation.cs:852,861`). `HabitatTreeCount` is placed immediately after `CropTreeCount` in `WoodlandStandSummary` and mapped in DTOs. (See Finding **N-2** for test gap.)

### R3 — Stand-Wide Candidate Scouting (Location-Blind): **PASS**
- **Files inspected:** `Marteloscope.cs`, `Commands.Habitat.cs`, `MultiApi.View.cs`, `MultiApi.Stand.cs`.
- **Crop candidates:** `cropCut = Math.Max(1, (int)Math.Ceiling(0.20 * n)) - 1`, `cropMinDbh = rows[byDbh[cropCut]].Tree.DbhCm`, inclusive of ties at the cut (`tree.DbhCm >= cropMinDbh`), requiring `CrownVigor ∈ {Dominant, CoDominant}` and `TimberQualityClass == ClassA`. Independently verified that IEEE-754 `Math.Ceiling(0.20 * n)` equals exact `ceil(n / 5)` for every `n` in `1..5000` (0 discrepancies).
- **Habitat candidates:** `Quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(note)` (`Forked stem`, `Coarse branching`, `Trunk cavity`).
- **Location-blindness & determinism:** Pure queries over the committed root, ordinal `TreeId` output, area-order invariant (tested by reversing areas), and computed over the **whole root** before lane filtering in `MultiApi.Stand.cs:246` (`WoodlandExtrasOf(snap.View)`). Negative cases (top-20% low-vigor stem and top-20% ClassB stem excluded from crop candidates) are explicitly asserted across MA-1 and two Forest Maker presets.

### R4 — Batch Pruning Engine: **PASS**
- **Files inspected:** `Commands.BatchPrune.cs`, `Commands.Prune.cs`, `Economy/EconomyModels.cs`, `Economy/EconomyQuoteCalculator.cs`.
- **Eligibility boundaries:** `BatchPruneRefusal` (`Commands.BatchPrune.cs:157-178`) enforces `12f <= DbhCm <= 22f` and `HeightM >= 6.0f` using NaN-safe negated comparisons (`!(...)`), plus Crop-only iteration, non-Habitat, living, non-ClassC (adjudicated below), not in pending/approved plan (`WorkDuplicateTreeId`), non-NaN `ScheduledLiftTargetM` (`PruneMaxLiftsReached`), `CrownBaseHeightM < target` (`BatchPruneAtScheduledLift`), and species `RequirePrunable` guards. Boundaries `11.9/12/22/22.1 cm` and `5.9/6.0 m` are verified in `EF-R4`.
- **Quote arithmetic vs `EconomyQuoteCalculator`:** `BatchPruneRules.MinutesPerTree` uses `EconomyDefaults.CeilRatio(1L, PruneMinutesPerReference, PruneReferenceItems)` (= 4 min/tree) and `ContractorCentsPerTree` uses `EconomyDefaults.RoundRatio(4, rate, 60L)` (half away from zero; 300 cents at 4,500 cents/h), summed per tree — identical to `EconomyQuoteCalculator.cs:370,395`. Landowner eligibility reuses `EconomyDefaults.IsLandownerEligible(EconomyOrderKind.Prune, target)`. Verified exact parity against `QuoteWorkPlan` on `Phase2WithEconomy`.
- **Atomicity & approval gate:** `QueueBatchPrune` re-validates every candidate via `RequirePrunable` before a single root assignment with exactly one `PlanStateRevision` bump. Refuses cleanly without mutation on `WorkPlanAlreadyApproved`, `BatchPruneNothingEligible`, and `Stage4ModelRequired`. Existing `Approve` → `Execute` gate is preserved intact.

### R5 — Pre-Thinning Baseline Deltas & Tree Growth History: **PASS**
- **Files inspected:** `StandRecords.cs`, `WoodlandStandSummary.cs`, `Commands.Plan.cs`, `MultiAreaContinuation.cs`.
- **Baseline capture:** `Commands.Plan.cs:296-298` calls `root.Records.WithThinning(root, ...)` only when `plan.Orders.Count > 0` (Fell orders), capturing from `root` **before** execution inside the single publish assignment (after `beforePublish` fault seam protection). Prune-only, clear-only, planting-only, and salvage-only plans record nothing. Idempotent replay (`Commands.Plan.cs:114-120`) returns early before touching `StandRecords`, so replays never duplicate baselines or checkpoints.
- **Volume & delta math:** `StandFigures.Of` (`StandRecords.cs:60-79`) preserves the exact existing `AverageDbhCm` and `BasalAreaM2PerHa` formulas from base `WoodlandStandSummary.cs`, and sums `FallenDeadwoodRecord.StemVolumeM3(tree.DbhCm, tree.HeightM)` (total woodland m³, with `TimberVolumeM3PerHa` alongside). With no baseline, `HasThinningBaseline == false` and `DeltaDbhSinceLastThin`, `DeltaBaSinceLastThin`, `DeltaVolumeSinceLastThin` are explicit `null` (never `0`).
- **Growth history:** `Start` records `SimulationStart`; `WithThinning` appends `PreThinning` immutably; `HistoryOf` returns stored checkpoints in append order plus a computed `Current` row (`IsLiving` accurate for living and felled/dead stems, and safely skips checkpoints prior to recruitment for newly promoted trees).

### DTO / Payload Serialization & Save/Fingerprint Neutrality: **PASS**
- **Additive JSON & conventions:**
  - Core records `MultiAreaAreaView.HabitatTreeIds` and `MultiAreaSessionView.StandRecords` carry `[JsonIgnore]`, leaving Core's own JSON unchanged (`MultiAreaContracts.cs:96,118`).
  - `MultiFullTreeDto` (`MultiApi.View.cs:1221-1237`) reproduces `AnnualTree`'s exact field names, order, and omission attributes (`Death` un-ignored, `ElevationM` `WhenWritingDefault`), appending 6 trailing fields: `timberQualityClass`, `defectNote`, `crownVigor` (`WhenWritingNull`), `isHabitatTree`, `isCropCandidate`, `isHabitatCandidate` (`WhenWritingDefault`, matching `MultiProjectedMapItemDto.IsCrop`).
  - `MultiProjectedTreeDto` (`MultiApi.View.cs:1201-1218`) appends the identical 6 trailing fields. Dead trees set quality/defect/vigor to `null` (omitted) and habitat/candidate booleans to `false` (omitted) in both tiers (`FullTreeDto` checks `tr.IsLiving`; `ProjectViewForBudget` uses defaults on dead trees).
  - `MultiFullAreaViewDto`, `MultiProjectedAreaViewDto`, and `MultiStandOverviewAreaDto` append trailing `habitatTreeIds`.
  - `ResponseJson` (`PlayerApi.cs:56-61`) configures `PropertyNamingPolicy = JsonNamingPolicy.CamelCase` and `new JsonStringEnumConverter()`, serializing `TimberQualityClass?` and `CrownVigor?` as enum name strings (`"ClassA"`, `"Dominant"`, etc.) when non-null and omitting them when null.
  - `MultiLaneTableCompaction.TryTable` (`MultiLaneTableCompaction.cs:104-111`) rejects arrays containing explicit `null` property values; because all 3 nullable per-tree properties use `WhenWritingNull` and all 3 booleans use `WhenWritingDefault`, tree records emit no explicit `null` values, preserving custom-woodland table compaction.
- **Save & fingerprint neutrality:**
  - `StandRecords` is never read by `Phase1RootMapping.Capture`, `SaveV3Codec.Encode`, `AnnualPipeline`, or `Fingerprint.Trees`.
  - Both Load paths (`Restore` at `MultiAreaContinuation.cs:1091`, `RestoreVerifiedV3IntoFreshSession` at `MultiAreaContinuation.cs:1031`) reset `StandRecords = MultiAreaStandRecordsState.Start(candidate)`.
  - Verified by `EF-R2` save-byte equality test (`EngineFoundationTests.cs:228-251`), all 104 `Phase1.Save.Tests`, and unchanged Anchors 1–9.

---

## 6. Adjudication of Recorded Deviations

| # | Recorded Deviation | Adjudication | Reasoning |
|---|---|---|---|
| (a) | Tree growth history stores a `PreThinning` checkpoint rather than `PostThinning` (directive wording: "post-thinning interventions"; packet R5: "each executed thinning intervention"). | **APPROVED as-is** | Executing a Fell/Prune plan does not alter any retained stem's `DbhCm` or `HeightM` (`Commands.Plan.cs:213-233`, no clock advance), so stored values for all retained trees are bit-for-bit identical to a post-thinning snapshot. Capturing before execution additionally preserves each felled stem's last living size at that intervention, and the checkpoint is stamped with the post-execution `WorkRevision` and `PlanId`. Adding a second `PostThinning` checkpoint would duplicate identical numbers for retained stems without adding information. |
| (b) | `ClassC` stems are excluded from batch pruning (`BatchPruneClassC`) even though R4's eligibility bullet does not list quality. | **APPROVED as-is** | Task packet §5.7 (line 105) explicitly requires testing "habitat/ClassC exclusion", and R1 defines `ClassC` as major defects (forks, wolf branching, cavities) with low timber value — pruning such stems for clear sawlog timber contradicts commercial pruning intent. The check is a single isolated line (`Commands.BatchPrune.cs:163`) with a stable code, trivially reversible if the product owner ever overrides §5.7. |
| (c) | Batch pruning is an atomic queue (`QueueBatchPrune`) followed by the existing `Approve` → `Execute` flow rather than a one-call apply. | **APPROVED as-is** | Directly mandated by task packet R4 (line 83): *"then the existing Approve→Execute flow applies the lifts. Preserve the Work Plan commitment gate; do not add a bypass that fells/prunes without approval."* Preserves upfront-cash Economy checks and plan approval invariants. |
| (d) | New state (`StandRecords`: Habitat marks, baselines, growth checkpoints) is session-only and lost on Load. | **APPROVED as-is** | Explicitly required by task packet §2 (line 26) and R5 (line 91) to avoid modifying Save v2 (`v2Golden`), Save v3, or `Phase1` codecs in this slice. Verified save-byte neutral; both Load paths start a clean record set anchored to the loaded forest. |
| (e) | Habitat marks are cleared when a designated tree dies during `Advance` (mirroring `CropTreeIds`). | **APPROVED as-is** | Consistent with `CropTreeIds` (`LostCrop`), with `HabitatTreeCount` representing living designated habitat trees, with `MarkHabitat`/`UnmarkHabitat` requiring living trees, and with standing/fallen deadwood habitat already tracked by `MultiAreaDeadwoodLifecycleReadout`. Keeping or migrating dead Habitat Trees into deadwood snag designation is an open product question appropriately deferred to a future slice. |

---

## 7. New Findings

### BLOCKING
None.

### SHOULD FIX

1. **N-1 (`SHOULD FIX`) — Stage 4 & Ecology UI readouts still report `PruneEligible = true` for designated Habitat Trees**
   - **Location:**
     - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs:393-405` (`MultiAreaUiReadouts.TreeOf`)
     - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaEcology.cs:366-377` (`MultiAreaEcologyBuilder.Build`)
   - **Details:** Both builders receive `MultiAreaSessionView view` (including `area.HabitatTreeIds`), yet neither passes Habitat status into `MultiAreaSpeciesPruneHelper.Evaluate` nor overrides eligibility. Consequently, a living, otherwise-prunable tree designated via `MarkHabitat` reports `PruneEligible = true` / `PruneRefusalCode = null` in `stage4.areas[].trees[]` and `ecology.pruneStatusByTreeId`, contradicting `AddPrune`, `AddScheduledPrune`, `Execute`, and `QuoteBatchPrune` (all of which refuse with `HabitatTreePruneExcluded`) and violating `MultiAreaSpeciesPruneHelper`'s documented invariant (*"so UI readouts match Execute guards"*, `MultiAreaEcology.cs:195`).
   - **Why non-blocking here:** No HTTP route or frontend action exposes `MarkHabitat` in this slice, so `HabitatTreeIds` is empty on all current `/multi` runtime requests and existing payloads/anchors are unaffected. Must be wired before or alongside the UI/routes slice that exposes `MarkHabitat`.
   - **Minimal reproduction:** On `Ma1Stage4()`, call `MarkHabitat` on a living prunable stem (e.g., `MA-A-001`), then call `ReadUiReadout()` / `ReadCompositeUiSnapshot()`: `readout.Areas[0].Trees` shows `PruneEligible == true` and `PruneRefusalCode == null`, while `AddScheduledPrune` throws `P1Refusal("HabitatTreePruneExcluded")`.

2. **N-2 (`SHOULD FIX`) — Missing unit tests for Habitat death-clearing on `Advance` and idempotent `Execute` replay baseline non-duplication**
   - **Location:**
     - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs:852,861` (`KeepLivingHabitat` and `PlanStateRevision` bump)
     - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Plan.cs:114-120,296-298`
     - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/EngineFoundationTests.cs`
   - **Details:** Code inspection confirms both behaviours are implemented properly, but none of the 20 `EF-*` tests directly executes (a) a Habitat-marked tree dying during `Advance` (asserting mark removal, `HabitatTreeCount` decrement, and `PlanStateRevision + 1`), or (b) replaying `Execute` with the same `executionKey` (asserting `ReadThinningBaselines().Count` and per-tree `PreThinning` checkpoint count do not increment). Adding these two assertions in a follow-up hardens regression coverage.

### NOTE

3. **N-3 (`NOTE`) — `ciRatio` collapses to `0.0` when `medianCi == 0.0` (>50% of living stems have no neighbour within 8 m)**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs:244`
   - **Details:** `double ciRatio = medianCi > 0.0 ? ci[i] / medianCi : 0.0;` safely prevents division by zero, but in a sparse or very heavily thinned stand where >50% of living stems have `CI == 0` while a minority sit in a dense clump (`ci[i] > 0`), those clumped stems receive `ciRatio = 0.0` (avoiding crowded-CI demotion and qualifying as open-grown `ciRatio < 0.5` for `CoarseBranching`). Not triggered on stocked benchmark stands.

4. **N-4 (`NOTE`) — Uncached O(n²) `MarteloscopeRules.Assess` invoked on every view/stand read, including `GET api/multi/stand` overview**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs:349-363`, `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs:116`
   - **Details:** `WoodlandExtrasOf` computes the full O(n²) Hegyi pass on every read without caching, including `WriteStandOverviewAsync` (`MultiApi.Stand.cs:116`), which does not emit per-tree assessments (only `MinimapStems`, `WoodlandSummary`, and `DisplayLabel`). Acceptable at current preset stem counts, but worth making lazy or caching per `(AnnualRevision, WorkRevision)` before heavy use on 3,000-stem custom woodlands.

5. **N-5 (`NOTE`) — Guard-order asymmetry between `AddPrune` and `Execute` for Habitat Trees**
   - **Location:** `MultiAreaContinuation.Commands.Prune.cs:29-31` vs `MultiAreaContinuation.Commands.Plan.cs:167-169`
   - **Details:** `AddPrune` checks `IsHabitat` before `RequirePrunable`; `Execute` checks `RequirePrunable` before `IsHabitat`. Normally unreachable because `MarkHabitat` refuses trees already in `PendingPrunes`/`ApprovedPrunes`, and both paths refuse cleanly.

6. **N-6 (`NOTE`) — Minor tie/accumulation conventions in `MarteloscopeRules.Assess`**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs:196-198,246,290`
   - **Details:** `areaHa` is accumulated in `areas` input order (negligible 1-ULP theoretical sensitivity only if `100 * areaHa` sits on a `.5` midpoint across ≥3 distinct float areas), and `ForkedStem` uses ordinal-ID tie-breaking at the 25% DBH cut (`rank[i] / (double)n < 0.25`) while `CropCandidate` is tie-inclusive at the 20% DBH cut (`DbhCm >= cropMinDbh`). Both are deterministic.

---

## 8. Canonical Decision

- **Status:** `APPROVED`
- **Gate:** `G4 (integration/canon)` — cleared for integration into `origin/integration/2d-sim` (not `origin/main`).
- **Reasons:**
  1. All five requirements (`R1`–`R5`) are cleanly implemented in pure, deterministic .NET 8 Core code with additive, schema-safe DTO mappings.
  2. Independently verified `0 warnings / 0 errors` on both `MultiRackSitkaP1Lab.sln` and `SitkaP1.Ui.csproj` (Release), `395/395` passing `Core.Tests` (20 new `EF-*` tests), and `104/104` passing `Phase1.Save.Tests` (`v2Golden` unchanged).
  3. All 9 frozen anchors match `build/2d-gate/frozen-anchors.json` byte-for-byte, `.p0ref/SitkaLab.Core.dll` is untouched, save bytes are neutral, and zero protected paths were modified.
  4. All 5 recorded deviations (a–e) are sound and approved as-is; zero BLOCKING defects were found.
- **Required fixes (before integration):** None.
- **Recommended follow-ups (next slice, before exposing HTTP routes/UI):**
  1. Address **N-1**: propagate `area.HabitatTreeIds` into `MultiAreaUiReadouts.TreeOf` and `MultiAreaEcologyBuilder.Build` so `PruneEligible` / `PruneRefusalCode` match `AddPrune`/`Execute` (`HabitatTreePruneExcluded`) once `MarkHabitat` is exposed via HTTP routes.
  2. Address **N-2**: add explicit unit tests for Habitat death-clearing during `Advance` and idempotent `Execute` replay not duplicating R5 baselines/checkpoints.
- **Residual risks:**
  1. New state (`StandRecords`) is session-only and resets on Load (by specification; persistence deferred to a future save-schema slice).
  2. Uncached O(n²) Marteloscope computation on view/overview reads (N-4) may add latency on 3,000-stem custom woodlands until cached per `(AnnualRevision, WorkRevision)` or made lazy for overview reads.
  3. Open product question remains on whether a dead Habitat Tree should eventually transition to a designated standing-deadwood habitat snag rather than clearing its mark (deviation e).
