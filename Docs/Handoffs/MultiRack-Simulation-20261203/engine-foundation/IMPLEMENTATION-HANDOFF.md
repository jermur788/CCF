# MULTI-2D-ENGINE-FOUNDATION-V1 — implementation handoff

Role: Primary (implementation). Author: Claude Opus 5.5. **Not self-reviewed.** This needs an independent, non-author review.

| Item | Value |
|---|---|
| Branch | `feat/multi-2d-engine-foundation-v1` (local only; not pushed, not merged) |
| Base (merge-base) | `4aa74016c134e4527628982646f6cdea01eb7f5d` (`origin/integration/2d-sim`) |
| Context commit | `62e39ec621e38a84030c08b35a171e297056c9ed` (read-only) |
| Implementation commit | `ae7fb50cf888c3b71c5b484dfc4730eef725caa1` |
| This document | committed in the next commit on the same branch (its SHA is in the final report) |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched |
| Task packet | `/media/jer/Files/CCF/Orchestration/Multi-2D-EngineFoundation-20261203/TASK-PACKET-PRIMARY.md` |

## 1. What changed

All five requirements are implemented as one slice in the pure .NET lab. All new state is **session-only**. It lives in
the one commit root, so it is published atomically with the trees, but it is never saved, hashed, put in a source token or
read by the annual pipeline.

### `git diff --stat 4aa74016..ae7fb50c`

```
 .../src/Core/MultiArea/Marteloscope.cs             | 312 +++++++++++++
 .../MultiAreaContinuation.Commands.BatchPrune.cs   | 179 +++++++
 .../MultiAreaContinuation.Commands.Crop.cs         |   5 +
 .../MultiAreaContinuation.Commands.Fell.cs         |   3 +
 .../MultiAreaContinuation.Commands.Habitat.cs      | 124 +++++
 .../MultiAreaContinuation.Commands.Plan.cs         |  11 +
 .../MultiAreaContinuation.Commands.Prune.cs        |  22 +-
 .../src/Core/MultiArea/MultiAreaContinuation.cs    |  25 +-
 .../src/Core/MultiArea/MultiAreaContracts.cs       |  17 +-
 .../src/Core/MultiArea/StandRecords.cs             | 188 ++++++++
 .../src/Core/MultiArea/WoodlandStandSummary.cs     |  62 ++-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs |   5 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs  |  89 +++-
 .../tests/Core.Tests/EngineFoundationTests.cs      | 512 +++++++++++++++++++++
 .../tests/Core.Tests/Program.cs                    |   1 +
 15 files changed, 1492 insertions(+), 63 deletions(-)
```

### Files (all under `Tools/MultiRackSitkaP1Lab/`)

New:
- `src/Core/MultiArea/Marteloscope.cs`: the `TimberQualityClass` and `CrownVigor` enums, the `DefectNotes` vocabulary, `MarteloscopeCalibration` (every threshold), `MarteloscopeRules.Assess` (R1 + R3) and the assessment records.
- `src/Core/MultiArea/StandRecords.cs`: `MultiAreaStandRecordsState` (Habitat sets, thinning baselines, growth checkpoints), `PreThinningBaseline`, `StandFigures`, and the checkpoint records.
- `src/Core/MultiArea/MultiAreaContinuation.Commands.Habitat.cs`: `MarkHabitat` / `UnmarkHabitat` and the read-only queries `ReadMarteloscope`, `GetCropTreeCandidates`, `GetHabitatTreeCandidates`, `ReadStandSummary`, `ReadThinningBaselines` and `ReadTreeGrowthHistory`.
- `src/Core/MultiArea/MultiAreaContinuation.Commands.BatchPrune.cs`: `BatchPruneQuote`, `BatchPruneRules`, `QuoteBatchPrune` and `QueueBatchPrune`.
- `tests/Core.Tests/EngineFoundationTests.cs`: 20 named tests, registered in `tests/Core.Tests/Program.cs`.

Modified:
- `MultiAreaContinuation.cs`: adds a trailing optional `MultiAreaRoot.StandRecords` (default null) and a `Records` accessor. The constructor and both Load paths start a fresh record set. Advance drops Habitat marks on trees that died, in the same publish. That bumps PlanStateRevision exactly as a lost Crop mark does, and only when a mark was actually lost. `ViewOf` passes Habitat IDs and records to the view.
- `MultiAreaContracts.cs`: adds init-only `[JsonIgnore]` `MultiAreaAreaView.HabitatTreeIds` and `MultiAreaSessionView.StandRecords`. Neither Core record's own JSON shape changes.
- `Commands.Crop.cs`: `MarkCrop` now clears a Habitat mark (exclusivity, Crop → Habitat direction).
- `Commands.Fell.cs`: `AddPending` now refuses a Habitat Tree with `HabitatTreeRetained`.
- `Commands.Prune.cs`: `AddPrune` now refuses a Habitat Tree with `HabitatTreePruneExcluded`. The scheduled-target selection moved into the `ScheduledLiftTargetM` helper. Its behaviour is unchanged.
- `Commands.Plan.cs`: Execute re-checks Habitat as defence in depth. When the plan has at least one Fell order, it records the R5 baseline and checkpoint from the root *before* the thinning, inside the same single root assignment.
- `WoodlandStandSummary.cs`: adds trailing summary fields (listed in §2 R2 and R5) and a `Compute(IReadOnlyList<WoodlandStandArea>, PreThinningBaseline?)` overload. The original overload's five existing fields are computed with the same summation order and formulas.
- `src/Ui/MultiApi.View.cs` and `src/Ui/MultiApi.Stand.cs`: DTO and snapshot mapping only. No route, host or frontend change. See §4.

## 2. Derivation rules and calibration labels

The rules are pure. They use no RNG and no clock, and they read only the committed stand (DBH, height, crown radius, age, positions). They have no effect on growth or mortality. Every living stem of the **whole woodland** is pooled, so the rules are location-blind: positions enter only through the Hegyi competition index. Medians are taken over living stems; for an even count the median is the mean of the two middle values.

### R1: crown vigor (`CrownVigor`)

- **Top height** `H_top` = mean height of the `round(100 × total ha)` largest-DBH living stems (at least 1, at most n). DBH ties are broken by ordinal tree ID. **[FORESTRY CONVENTION]**: 100 largest-diameter trees per hectare.
- **Relative height** `relH = h / H_top`.
  - `relH ≥ 0.95` → Dominant
  - `relH ≥ 0.85` → CoDominant
  - `relH ≥ 0.70` → Subdominant
  - otherwise Suppressed

  **[GAMEPLAY CALIBRATION]**
- **Demotion**: the class drops one step, and never below Suppressed, when either:
  - Hegyi CI ≥ 1.5 × the stand median CI (crowded crown), or
  - crown spread `2r / h` < 0.15 (squeezed crown).

  **[GAMEPLAY CALIBRATION]** CI is the growth model's own `AnnualRules.Competition` (8 m cut-off), read-only, over `CrownModel.Woodland`.

### R1: defect note and quality (`DefectNote`, `TimberQualityClass`)

Slenderness = `100·h / DBH` (m/m). The first matching rule wins. **[GAMEPLAY CALIBRATION]**

| # | Note | Rule | Class |
|---|---|---|---|
| 1 | Trunk cavity | age ≥ 60 years and DBH ≥ 40 cm (veteran decay-pocket proxy) | ClassC |
| 2 | Forked stem | DBH rank in the top 25 % and slenderness < 0.80 × median (height lagging a large diameter) | ClassC |
| 3 | Coarse branching | CI < 0.5 × median **and** crown spread ≥ 0.22 **and** slenderness < median (open-grown wolf form) | ClassC |
| 4 | Minor sweep | CI ≥ 1.25 × median, **or** slenderness ≥ 1.15 × median, **or** slenderness < 0.90 × median, **or** crown spread ≥ 1.15 × median spread | ClassB |
| 5 | Straight bole | otherwise | ClassA |

`MarteloscopeOverride` is an optional authored per-tree override for test fixtures. It is a function parameter only; it is not stored in the session or saved.

**Reachability on the benchmark stands** (asserted by test `EF-R1 … every vigor class, quality class and defect note is reachable`):
- MA-1 (Stage 4, year 0): all four vigor classes; Straight bole, Minor sweep, Forked stem and Coarse branching.
- `fm-064-sitka-edge-broadleaves-v1` (year 0): Trunk cavity, on the age-60 veterans.

From the calibration probe on Stage 4 MA-1 and the Phase 2 Forest Maker presets:
- MA-1 year 0: 36 Dominant / 16 CoDominant / 14 Subdominant / 178 Suppressed. Notes: 71 Straight, 139 Sweep, 3 Fork, 31 Coarse. Cavities appear from about year 20, when the older cohort reaches 60 years.

### R2: Habitat Trees

- **State**: a per-area ordinal Habitat ID set, mirroring `CropTreeIds`. It is exposed as `HabitatTreeIds` on the area view and as a per-tree `isHabitatTree` flag in the DTOs.
- **Exclusivity, both directions**:
  - `MarkHabitat` on a Crop Tree clears the Crop mark.
  - `MarkCrop` on a Habitat Tree clears the Habitat mark.
  - Each is one publish with one PlanStateRevision bump.
- **Fell plan, documented behaviour: refusal.** `AddPending` refuses a Habitat Tree with the stable code `HabitatTreeRetained`, following the `CropTreeRetained` precedent. Execute refuses the same as defence in depth. `MarkHabitat` refuses a tree already in the pending or approved Fell plan (`HabitatAlreadyPlannedForFell`) or Prune plan (`HabitatAlreadyPlannedForPrune`).
- **Pruning exclusion**:
  - Manual `AddPrune`/`AddScheduledPrune` refuse a Habitat Tree with `HabitatTreePruneExcluded`.
  - Execute re-checks the same.
  - Batch eligibility excludes it.
  - The Economy quote therefore never prices a Habitat-tree prune.
- **Death**: a Habitat mark on a tree that dies is cleared in the same annual publish, mirroring Crop. `HabitatTreeCount` therefore counts living designated trees.
- **Summary**: `HabitatTreeCount` sits immediately after `CropTreeCount` in `WoodlandStandSummary`, and appears as `habitatTreeCount` in the `woodlandSummary` JSON.

### R3: location-blind candidates

- **`GetCropTreeCandidates()`**: a candidate must meet all three conditions:
  - DBH ≥ the DBH of the `ceil(0.20·n)`-th largest living stem (DBH descending, ties by ordinal ID). This is the **top 20 %, inclusive of ties at the cut**.
  - vigor ∈ {Dominant, CoDominant}.
  - quality ClassA.

  **[GAMEPLAY CALIBRATION]**
- **`GetHabitatTreeCandidates()`**: a candidate meets either condition:
  - quality ClassC, or
  - note ∈ {Forked stem, Trunk cavity, Coarse branching}.
- Both are pure queries over the committed root, in ordinal tree-ID order, with no mutation. They are independent of area order; a test reverses the area inputs to check this.
- **DTOs**: per-tree `isCropCandidate` / `isHabitatCandidate`.

### R4: batch pruning

**Eligibility.** Only Crop Trees are considered. A Crop Tree is eligible only if every check below passes. The checks run in this order; the first failure gives the stable exclusion code shown.

| # | Check | Exclusion code |
|---|---|---|
| 1 | Not a Habitat Tree | `HabitatTreePruneExcluded` |
| 2 | Living | `PruneTreeNotLiving` |
| 3 | Not ClassC | `BatchPruneClassC` (see §5 I-1) |
| 4 | 12 ≤ DBH ≤ 22 cm, inclusive | `BatchPruneDbhOutOfRange` |
| 5 | Height ≥ 6.0 m | `BatchPruneTooShort` |
| 6 | No order in the pending or approved plan | `WorkDuplicateTreeId` |
| 7 | A scheduled next lift exists (not NaN) | `PruneMaxLiftsReached` |
| 8 | Crown base < scheduled target | `BatchPruneAtScheduledLift` |
| 9 | The existing species pruning guards pass in the current year | the guard's own code, e.g. `PruneIntervalTooShort`, `PruneTargetOutOfRange` |

The scheduled target is the same as single-tree scheduled prune: the Sitka 2.5 / 5.0 / 6.5 m schedule, or the Phase 2 or Scots pine schedule where those apply.

**`QuoteBatchPrune()`** returns:
- the eligible list, with each tree's target and landowner eligibility, and the excluded list with codes;
- `MinutesPerTree` = `ceil(1 × 60 / 15)` = 4, using `EconomyDefaults.PruneMinutesPerReference` / `PruneReferenceItems`;
- `ContractorCostCentsPerTree` = `RoundRatio(4, rate, 60)`, half away from zero (300 cents at 4,500 cents per hour);
- `ContractorCostCents` = n × per-tree cents;
- `TotalPersonMinutes` = 4n;
- `LandownerMinutes` = 4 × (trees whose target ≤ 6.5 m, the `IsLandownerEligible` rule), and `LandownerHours` = LandownerMinutes / 60;
- `BlockedCode`.

The rate is the session's Economy option, or `EconomyDefaults.ContractorHourlyRateCents` (€45.00/h) when Economy is off. Rounding per tree and then summing is exactly how `EconomyQuoteCalculator` prices Prune lines. The test queues the batch on a `Phase2WithEconomy` session and asserts that the Work Plan quote's Prune labour cents and contractor minutes equal the batch quote.

**`QueueBatchPrune(fence)`** is atomic:
- It adds one scheduled Prune order per eligible tree, with one PlanStateRevision bump.
- Each order is re-checked with the single-order guards before anything is published.
- It refuses, changing nothing, with:
  - `WorkPlanAlreadyApproved` when an approved plan awaits execution;
  - `BatchPruneNothingEligible` when nothing is eligible;
  - `Stage4ModelRequired` on a non-Stage-4 session.
- Nothing is pruned at queue time. The existing Approve → Execute flow applies the lifts. There is no bypass.

### R5: baselines, deltas and history

**Baseline.** On every Execute whose plan has at least one Fell order, a `PreThinningBaseline` is recorded from the root **before** the thinning. A prune-only, clear-only or salvage-only plan is not a thinning. The baseline is pooled over all areas and covers living stems only:

| Field | Definition |
|---|---|
| Average DBH | arithmetic mean, cm (the `WoodlandStandSummary` convention) |
| Basal area | m²/ha over the total area |
| Stems/ha | living stems over the total area |
| Timber volume | **total m³ for the whole woodland** = Σ `FallenDeadwoodRecord.StemVolumeM3(DbhCm, HeightM)` over living stems, with `TimberVolumeM3PerHa` beside it |

No second volume formula was added. The existing expression uses form-height ratio 0.5 for every species.

**Summary fields.** `WoodlandStandSummary` adds `StemsPerHa`, `TimberVolumeM3`, `TimberVolumeM3PerHa`, `HasThinningBaseline` and `LastThinningBaseline`, plus three deltas against the last baseline (current − baseline):

| Field | Unit |
|---|---|
| `DeltaDbhSinceLastThin` | cm |
| `DeltaBaSinceLastThin` | m²/ha |
| `DeltaVolumeSinceLastThin` | total m³ |

With no baseline, `HasThinningBaseline` = false and all three deltas are **null**, never 0. Each delta includes the immediate effect of the removal as well as growth since.

**Per-tree history.** `ReadTreeGrowthHistory(treeId)` returns, in order:
1. the `SimulationStart` checkpoint;
2. one `PreThinning` checkpoint per executed thinning that recorded the tree (every living tree before that thinning);
3. a `Current` row computed on read, with the living tree's size or its size at death and `IsLiving`.

Checkpoint sets are appended and never rewritten. A test checks that earlier rows are unchanged after a second thinning.

## 3. Verification (exact outputs, on `ae7fb50c`)

Environment: `TMPDIR=/tmp/opencode DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1`, run from `Tools/MultiRackSitkaP1Lab`. The worktree was clean.

**Baseline before any change** (untouched base `4aa74016`):
- solution Release build: 0 warnings / 0 errors;
- Core.Tests: **375/375 passed, 0 failed**.

**After the change:**

| Gate | Command | Result |
|---|---|---|
| Solution build | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | **0 Warning(s), 0 Error(s)** |
| Ui build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 Warning(s), 0 Error(s)** |
| Core tests | `dotnet run --project tests/Core.Tests -c Release --no-build` | **395/395 passed, 0 failed** (375 existing + 20 new `EF-*`) |
| Extra: save tests | `dotnet run --project tests/Phase1.Save.Tests -c Release` | **104/104 passed**, including `golden: pinned SHA-256 of the fixed Phase 2 approved sample encoding` (v2Golden unchanged) |
| Gate config | `git diff --stat 4aa74016..HEAD -- build/2d-gate` | empty |

### Anchors

Source pins were re-read with the `frozen-anchors.json` regexes. Stdout anchors were taken from the run above.

| # | Anchor | Observed | Result |
|---|---|---|---|
| 1 | Single-area Model 0 | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | MATCH |
| 2 | Multi-area 0/0/0/0 | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | MATCH |
| 3 | Multi-area 0/0/1/0 | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | MATCH |
| 4 | Stage 4 1/1/1/0 | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | MATCH |
| 5 | Stage 5 1/1/1/1 | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | MATCH |
| 6 | Stage 5 5.0 m purity | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | MATCH |
| 7 | Phase 2 Q6 | `P2-03 M-08 Q6 hash 1/1/1/1/0 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d \| 1/1/1/1/1 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | MATCH |
| 8 | P0 Core DLL | `sha256sum .p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (the csproj, `Phase2Tests.cs` and `build-output-safety.sh` pins are equal) | MATCH |
| 9 | MA-1-MIXED 30-year | `P2-10 MA-1-MIXED-v1 30-year fingerprint 93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | MATCH |

Anchors 1–6: the pinned constants are unchanged in source, and the tests that recompute them and compare against the pins all pass within the 395.

### New tests

| Requirement | Test |
|---|---|
| R1 determinism (repeat calls; two identical sessions; after 5 years) | `EF-R1 quality/vigor: repeat calls and two identical sessions classify identically …` |
| R1 no side effects | `EF-R1 quality/vigor: reading the assessment changes no root, revision or later growth` |
| R1 reachability | `EF-R1 quality/vigor: every vigor class, quality class and defect note is reachable …` |
| R1 thresholds and precedence | `EF-R1 rules: documented vigor thresholds, one-step demotion and defect precedence` |
| R1 override | `EF-R1 override: …` |
| R2 Habitat clears Crop | `EF-R2 habitat: marking a Crop Tree as Habitat clears Crop …` |
| R2 Crop clears Habitat | `EF-R2 habitat: marking a Habitat Tree as Crop clears Habitat …` |
| R2 Fell plan refusal | `EF-R2 habitat: the Fell plan refuses a Habitat Tree (HabitatTreeRetained) …` (includes the Execute defence-in-depth refusal with no publish) |
| R2 pruning exclusion | `EF-R2 habitat: excluded from pruning …` |
| R2/R5 session-only | `EF-R2 habitat: marks and baselines are session-only …` (save bytes identical with and without stand records; a load starts fresh) |
| R3 candidate precision | `EF-R3 candidates: crop/habitat filters are exact on MA-1 and two Forest Maker stands, with negative cases` (asserts a top-20 % low-vigor stem and a top-20 % ClassB stem are not crop candidates) |
| R3 location-blind | `EF-R3 candidates: location-blind and independent of marks and reads …` |
| R4 boundaries | `EF-R4 eligibility: DBH 11.9/12/22/22.1 cm and height 5.9/6.0 m boundaries are exact` |
| R4 quote | `EF-R4 quote: 4 min/tree, €3.00/tree at €45.00/h, landowner hours, and equal to the Economy Work Plan quote` |
| R4 atomic queue | `EF-R4 queue: atomic …` |
| R4 execution | `EF-R4 execution: Approve then Execute applies one scheduled lift …` |
| R4 exclusions | `EF-R4 exclusion: Habitat Trees and ClassC stems never enter the batch …` |
| R5 no baseline | `EF-R5 baseline: no thinning yet means no baseline and null deltas (never 0)` |
| R5 baseline and deltas | `EF-R5 baseline: a real thinning records the pre-thinning stand, and the three deltas …` |
| R5 history | `EF-R5 history: start, pre-thinning and current checkpoints …` |

## 4. /multi payload impact

This was measured, not browser-tested. A throwaway probe outside the repo built the base `4aa74016` Ui from `git archive` into `/tmp` and called the real `SerializeBoundedMultiView` with `MultiViewBudget.ForStand`, base versus new.

- **Compaction tiers are unchanged everywhere.** `projectionCompacted`, `stage4Compacted` and `exceeded` were all false before and after for every case.
- **Changes are strictly additive.** After removing the new keys (listed below) and `sessionId`, the new JSON equals the base JSON for all 9 snapshots.
  - Per tree: `timberQualityClass`, `defectNote`, `crownVigor`, `isHabitatTree`, `isCropCandidate`, `isHabitatCandidate`.
  - Per area: `habitatTreeIds`.
  - In `woodlandSummary`: the new summary fields.
- **Field shape.** Living trees carry `timberQualityClass`, `defectNote` and `crownVigor` as enum names and strings. Dead trees omit them. The booleans are omitted when false, the same convention as the existing `isCrop`. The full-tier tree DTO mirrors `AnnualTree`'s JSON field order and omissions exactly.
- **Size grows by about 5–7.5 %**:

| Woodland | Base bytes | New bytes |
|---|---|---|
| MA-1 Phase 2, year 0 | 389,744 | 411,777 |
| `fm-064-pure-sitka-v1`, year 0 | 1,592,008 | 1,713,229 |
| `fm-064-sitka-edge-broadleaves-v1`, year 10 | 1,648,792 | 1,766,568 |

- **Performance.** The marteloscope assessment, including an O(n²) Hegyi pass, is computed on every view or stand read in `WoodlandExtrasOf`. This is acceptable at the current stem counts (about 1,344 on the 0.64 ha presets) but is not cached.

## 5. Interpretations, known limitations and open points

- **I-1 ClassC excluded from the batch.** R4's eligibility list does not mention quality, but packet §5.7 requires tests of "habitat/ClassC exclusion". I added the `BatchPruneClassC` exclusion: a forked, wolf or cavity stem is not pruned for timber. If the owner wants a ClassC Crop Tree to stay eligible, remove the one line in `BatchPruneRefusal` and the matching test assertions.
- **I-2 "plan is approved/pending".** I read this as "an approved plan pending execution", giving the refusal `WorkPlanAlreadyApproved`. Unapproved pending orders do not block the batch. Trees already in the pending plan are excluded with `WorkDuplicateTreeId`.
- **I-3 Manual pruning of Habitat Trees is refused**, not only batch pruning, because R2 says Habitat Trees are excluded from every commercial pruning.
- **I-4 Session-only state is lost on Load.** Habitat marks, baselines and checkpoints are not saved. A Load starts a fresh record set whose `SimulationStart` checkpoint is the **loaded** forest, at its loaded year, not the original genesis. Persisting them would need a save-schema change, which is outside this slice. No HTTP route or frontend exists yet for the new commands; they are engine APIs only, as scoped.
- **I-5 Calibration, not evidence.** Quality, defect and vigor are stand-relative state proxies. They are not measured timber grading: real forks and cavities are tree traits, and this model derives them from current state. On uniform Forest Maker plantations most of the top 20 % read as Dominant/CoDominant ClassA, so crop candidates are about 17–19 % of stems; on MA-1 they are 15 of 244. The volume figure uses the existing Sitka form-height ratio 0.5 for every species.
- **I-6 Habitat marks are cleared when the tree dies**, mirroring Crop. Whether a dead Habitat Tree should stay designated as standing deadwood habitat is an open product question.

## 6. Protected paths: confirmation

`git diff --name-only 4aa74016..HEAD` touches only:
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/**` (none under `Phase1/` or `Saves/`, and not `RngSalts.cs` or `CcfSourcePins.cs`);
- `src/Ui/MultiApi.View.cs` and `src/Ui/MultiApi.Stand.cs` (DTO and snapshot mapping only);
- `tests/Core.Tests/**`;
- this document.

There are zero changes to:
- `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `CLAUDE.md`, `AGENTS.md`;
- `src/Ui/multi/**`, `src/Ui/wwwroot/**`, `MultiRoutes.cs`, `MultiSessionHost.cs`, `PlayerApi.cs`;
- `build/2d-gate/**`, `.p0ref/**`;
- growth, mortality, crown or competition arithmetic, RNG salts, the fingerprint writer, and the save codec.

The P0 DLL was not rebuilt. `origin/main` is untouched (`bdeb6a32…`), and nothing was pushed, merged or rebased.

**Not run, as instructed:** Unity, browser or UI smoke suites, `build/2d-gate.sh`.

## 7. How to reproduce

```bash
export TMPDIR=/tmp/opencode DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
cd Tools/MultiRackSitkaP1Lab
dotnet build MultiRackSitkaP1Lab.sln -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet run --project tests/Core.Tests -c Release --no-build | grep -E "^PASS EF-|^FAIL|passed"
```

Expected: 0/0 for both builds, 20 `PASS EF-…` lines, and `395/395 passed, 0 failed`.
