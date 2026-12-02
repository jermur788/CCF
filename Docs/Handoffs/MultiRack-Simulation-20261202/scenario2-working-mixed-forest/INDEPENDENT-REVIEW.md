# INDEPENDENT REVIEW — Scenario 2 Working Mixed Forest (Part 1)

## Review Metadata & Scope

| Field | Value |
|---|---|
| Candidate SHA | `1ef732f4b63d6065184a5eec1550bb6cf19c3a16` (`feat/multi-2d-scenario2-mixed-forest-core-20261202-v1`) |
| Base SHA | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Review Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Scenario2-MixedForest-Review-20261202` |
| Review Branch | `review/multi-2d-scenario2-mixed-forest-core-20261202-v1` |
| Reviewer Provider / Model | T3 Code via Antigravity / Gemini 4 Neon (High) |
| Freshness & Independence | Started in a fresh reviewer session with read-only review instructions (no edits to product/test/engine files; no subagents spawned). Inputs received: owner review brief, acceptance criteria, and direct read access to the clean review worktree. |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches frozen anchor 8; untracked, not committed) |
| .NET SDK Used | `8.0.134` (`DOTNET_ROOT=/home/jer/.dotnet`; `global.json` pins `8.0.133` with `rollForward: "latestPatch"`; .NET 10 not selected) |

### Authorised Diff & Fence Verification

`git diff --name-status origin/integration/2d-sim...HEAD` returns **exactly the 10 authorised paths** (0 fence violations, 0 generated files, 0 `.meta` files, 0 UI/2.5D/Unity edits, 0 edits to existing presets/modes/test assertions/`build/2d-gate/**`):

1. `M Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs`
2. `M Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs`
3. `A Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPockets.cs`
4. `A Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestClustering.cs`
5. `A Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPreset.cs`
6. `M Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs`
7. `M Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs`
8. `A Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Scenario2Tests.cs`
9. `M Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` (single added line: `Scenario2Tests.Register();` at line 484)
10. `A Docs/Handoffs/MultiRack-Simulation-20261202/scenario2-working-mixed-forest/BUILDER-RESULT.md`

`git diff origin/integration/2d-sim...HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh` is **empty**.

---

## Owner Acceptance Criteria Verification

| # | Criterion | Status | Evidence (Command / File:Line) |
|---|---|---|---|
| 1 | Preset identity/title/experimentId; 60 m × 80 m (0.48 ha); 3 equal 20 × 80 m racks; outer perimeter open grassland while racks touch for competition/shade/seed rain | **PASS** | `WorkingMixedForestPreset.cs:23-35,41-53` (`working-mixed-forest-v1`, `"Scenario 2 — Working Mixed Forest"`, `mad-fm-working-mixed-forest-v1`, 60×80 m, 3 racks); `ForestMakerRecipe.cs:526,539,550`; `ForestMakerGenerator.cs:417-437` (touching edges `0..20`, `20..40`, `40..60 m`, open exterior, `NearbyOakWoodland: false`); `Scenario2Tests.cs:134-172` (`PASS S2-02`). |
| 2 | Age 30, 1,500 stems/ha, seed 20261202, 720 living stems | **PASS** | `WorkingMixedForestPreset.cs:30-35,48-50` (`StartAgeYears = 30`, `StemsPerHa = 1_500`, `Seed = 20_261_202`); `Scenario2Tests.cs:161-164` (`PASS S2-02`: 720 stems, 240/rack, all age 30). |
| 3 | Shares Sitka 50%, Scots pine 20%, oak 15%, beech 15%, each within ±3 pp (Sitka 338–382, pine 122–166, oak 86–130, beech 86–130) | **PASS** | `WorkingMixedForestPockets.cs:24-26,120-122`; `Scenario2Tests.cs:174-203` (`PASS S2-03`): observed Sitka `356` (49.44%), Scots pine `139` (19.31%), oak `112` (15.56%), beech `113` (15.69%), total `720`; engine `Phase2.TreeSpecies` and `ScotsPineGenesis` agree on all 720 stems. |
| 4 | Pockets, not salt-and-pepper: pine on dry strip, oak/beech on fresh mineral, Sitka matrix across all racks; deterministic clustering metric beats fixed shuffled-label control | **PASS** | `WorkingMixedForestPockets.cs:19-263` (12×16 5 m mosaic, 3 pockets per minority species, SplitMix64 seeding/tie-breaks, pure integer mm); `WorkingMixedForestClustering.cs:8-91` (integer squared-mm `k=6` k-NN + 8 deterministic Fisher-Yates shuffled controls); `Scenario2Tests.cs:205-238` (`PASS S2-04`: `3579/4320 (0.828)` vs max control `1477/4320 (0.342)`, pine `0.861` vs `0.218`, oak `0.790` vs `0.189`, beech `0.805` vs `0.187`, `139/139` pine on `x < 15 m`, 100% oak/beech on `x >= 15 m`, Sitka present in all 3 racks). |
| 5 | Moisture: `DryFreeDraining` for `x < 15 m` (25% of 60 m), `FreshMoistMineral` for rest; `SiteMoistureField.At` boundary at 15 m; `ZoneAreas` 25/75 summing to stand area; pine share materially higher on dry strip; existing 50/50 mode unchanged | **PASS** | `SiteMoistureSetting.cs:31,44-45,52-53,70,80,110,129,136-139,162-171,289,322`; `ScotsPineReadout.cs:124-129`; `ForestMakerGenerator.cs:81`; `Scenario2Tests.cs:240-290` (`PASS S2-05`: `At(14.999, 40) = DryFreeDraining`, `At(15.0, 40) = FreshMoistMineral`, `ZoneAreas = 1200 m² / 3600 m²` = `4800 m²`, pine share `0.818` dry vs `0.000` moist, 50/50 `DryRidgeMoistSlope` and `Neutral` unchanged). |
| 6 | Feature switches: economy enabled, standing deadwood on, browse 0.25, jay acorn dispersal on with no nearby oak woodland, storm model 0 | **PASS** | `WorkingMixedForestPreset.cs:38,56-72`; `ForestMakerGenerator.cs:259-262,276-277`; `NaturalProcessContracts.cs:209` (`StormFree = 0`). Verified in `Scenario2Tests.cs:292-364` (`PASS S2-06`, `PASS S2-07`: `Phase2WithEconomy`, `SnagDecayV1`, browse `0.25f`, `JayAcornDispersal: true`, `NearbyOakWoodland: false`, `StormFree`). |
| 7 | No new biology: existing Sitka/Oak/Beech/Scots pine growth, mortality, regeneration, deadwood and timber-grading rules reused verbatim; no duplicated coefficients | **PASS** | Inspected full diff and all 3 new Core files: zero duplicated biological coefficients; species IDs reference `Phase2Species.*` and `ScotsPineLive.SpeciesId`; `[Calibration]` tags and synthetic-stand disclosures present (`WorkingMixedForestPreset.cs:18,27-28,37`, `WorkingMixedForestPockets.cs:23`); no invented ecological claims. |
| 8 | V3 save: encode → decode → equal state; re-save byte-identical; old saves unaffected; no schema change | **PASS** | `Scenario2Tests.cs:292-335` (`PASS S2-06`: `SchemaVersionV3`, existing block keys only, `siteMoisture` block version 1, equal post-restore fingerprint, byte-identical re-save, identical 2-year continuation); `Phase1.Save.Tests` `104/104 passed, 0 failed` (standalone and in G2). |
| 9 | Determinism: identical recipe/content/manifest/fingerprint across two separate processes | **PASS** | Ran `dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` twice in separate processes: `diff -u` of all `S2-` lines empty; identical `recipeHash` (`a51cf10c690eb92005c3fe3268ea6d79d5d6f2aace19b8201da274494b5e7d12`), `contentHash` (`7819503be15e8e62dcd273e717c7fca206f0b2b39d9e7bf919ef38564873fa7d`), and 30-year fingerprint (`cd20e2b7b3b0210434f2d651d522f929de275f10713defd68773336a2e133c22`); `S2-01` checks manifest bytes and canonical recipe round-trip. |
| 10 | 30-year run: zero exceptions/NaN, live stems > 0, at least 3 species alive, contractor `QuoteWorkPlan` finite and non-negative | **PASS** | `Scenario2Tests.cs:337-364` (`PASS S2-07`): year 30 completes cleanly with zero exceptions/NaN/Infinity; `363` living stems across 4 species (`beech 73, scots-pine 60, sessile-oak 42, sitka-spruce 188`); `QuoteWorkPlan` returns `TotalExternalCostCents = 250000`, `UpfrontCashRequiredCents = 250000`, `HarvestJob != null`. |
| 11 | Zero drift: 9 frozen anchors unchanged (1–7 & 9 via `Core.Tests` pin tests; 8 via `.p0ref` hash) and all pre-existing tests still pass | **PASS** *(direct verification; gate stage G3 **NOT RUN**)* | Direct checks: anchors 1–6 source pins verified intact (`Model0FingerprintTests.cs:16-17`, `Stage4Tests.cs:12`, `Stage5Tests.cs:13,19`, `Stage5GridStudy.cs:49`); anchor 7 stdout verified (`776a68df...` both arms); anchor 8 `.p0ref` SHA-256 (`9a99f781...`) and source pins (`SitkaP1.Core.csproj:7`, `Phase2Tests.cs:16`, `build-output-safety.sh:14`) verified; anchor 9 stdout verified (`93e9abda...`); all 375 pre-existing `Core.Tests` + 104 `Phase1.Save.Tests` pass; `S2-08` verifies all 4 pre-existing presets unchanged. **Gate G3–G7 did not execute (see below).** |
| 12 | Builds: solution, `src/Ui/SitkaP1.Ui.csproj` and `tests/Phase1.Save.Tests` at 0 warnings / 0 errors | **PASS** | All three built independently with `dotnet build ... -c Debug --disable-build-servers` on SDK `8.0.134`: `0 Warning(s), 0 Error(s)` each. |

---

## Build, Test, and Official Gate Results

### Independent Builds (SDK `8.0.134`)

| Command | Warnings | Errors | Result |
|---|---:|---:|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Debug --disable-build-servers` | 0 | 0 | **PASS** |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --disable-build-servers` | 0 | 0 | **PASS** |
| `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Debug --disable-build-servers` | 0 | 0 | **PASS** |

### Independent Test Runs

| Suite | Run 1 | Run 2 | Notes |
|---|---|---|---|
| `dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` | **383/383 passed, 0 failed** | **383/383 passed, 0 failed** | All 375 pre-existing + 8 new `S2-01..S2-08` pass; all deterministic outputs/hashes identical across both processes (only concurrency read counters in `PS-01`/`MA-W10` differed, as expected). |
| `dotnet tests/Phase1.Save.Tests/bin/Debug/net8.0/Phase1Save.Tests.dll` | **104/104 passed, 0 failed** | — | Clean pass (`scratch removed: True`). |

### Official Headless Gate (`2d-gate.sh`)

Command executed on the clean review worktree:
```bash
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --headless-only \
  --p0ref-dir /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-20261125/Tools/MultiRackSitkaP1Lab/.p0ref \
  /home/jer/.ccf-orch/evidence/scenario2-mixed-forest-core-20261202/review-gate
```

Evidence directory: `/home/jer/.ccf-orch/evidence/scenario2-mixed-forest-core-20261202/review-gate/` (`gate-summary.json`, `g2-core-tests.log`, `g2-ui-smoke-multiarea.log`).

| Stage | Status | Details |
|---|---|---|
| G0 | **PASS** | Preflight, clean tree, SDK `8.0.134` accepted under `global.json` (`8.0.133` + `latestPatch`). |
| G1 | **PASS** | Isolated `unshare -rn` netns; pre-seeded `.p0ref/SitkaLab.Core.dll` verified `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |
| G2 | **FAIL** | Inside G2: `Core.Tests PASS (383/383 passed, 0 failed)` and `Phase1.Save.Tests PASS (104/104 passed, 0 failed)`, then `tests/ui-smoke-multiarea.sh` failed: `OVERALL: FAIL (300 passed, 2 failed)`. |
| G3 | **NOT RUN** | Blocked by G2 failure. |
| G4 | **NOT RUN** | Blocked by G2 failure. |
| G5 | **NOT RUN** | Blocked by G2 failure. |
| G6 | **NOT RUN** | Blocked by G2 failure. |
| G7 | **NOT RUN** | Blocked by G2 failure. |
| B | **NOT RUN** | `--headless-only` (and blocked by G2). |
| **Exit Code / Verdict** | **Exit `1`** | **`VERDICT: FAIL (exit=1)`** (expected `5` PARTIAL if G2–G7 had passed). **The official gate did NOT pass.** |

#### Independent Adjudication of the G2 `#area-switch` Failure

1. `git diff origin/integration/2d-sim...HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh` is **empty** — the candidate did not touch UI or smoke files.
2. `git grep -n area-switch` on `Tools/MultiRackSitkaP1Lab/src/Ui` returns **zero matches** at both base (`19a35db0`) and candidate (`1ef732f4`).
3. `git grep -n area-switch` on `Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh` returns identical references at both base and candidate on lines **1634**, **1968**, and **1988**:
   - line 1634: `check(byId('area-switch').querySelectorAll('[data-area]').length === 2 ...)`
   - line 1968: `click(byId('area-switch').querySelector('[data-area="MA-B"]'));`
   - line 1988: `click(byId('area-switch').querySelector('[data-area="MA-A"]'));`
4. Exact G2 failure lines from our independent run:
   - `FAIL J01 timed out waiting for the first view (Area A, 171 rows)`
   - `FAIL J99 the page witness ran to the end (exit 1) with nothing on stderr`
   - `TypeError: Cannot read properties of null (reading 'querySelectorAll') at page-witness.mjs:438:26`
5. Base commit `19a35db0` itself shows `"owner G2 waiver"` in git history (`19a35db0 merge(2d-sim): softer crop-tree gold ring 0.46 opacity (owner G2 waiver; G3 closed 7c26a40e)`).
6. **Conclusion:** The G2 failure is **pre-existing drift outside this candidate's write fence**, not a defect introduced by the candidate. However, because `2d-gate.sh` halted at G2, stages **G3–G7 did not run** and the official gate cannot be described as passed; integration requires either repairing `tests/ui-smoke-multiarea.sh` under a separate authorised task or applying an owner G2 waiver plus running/closing the remaining gate stages.

---

## Code Review & Findings

No **BLOCKING** defects were found in the candidate's code. All changes to existing files are strictly additive, preserve existing presets and modes without behavioural change, use pure integer millimetre maths and deterministic SplitMix64 keying (without modifying `RngSalts.cs`), duplicate zero biological coefficients, and avoid any UI/2.5D/Unity dependency. Tests in `Scenario2Tests.cs` genuinely exercise every criterion with deterministic shuffled controls and non-overfitted thresholds (`+0.25` overall vs `+0.486` observed; `+0.30` per-species vs `+0.60+` observed).

### BLOCKING

None.

### MAJOR

1. **[F-01] Official headless gate halts at G2 due to pre-existing `#area-switch` smoke drift; G3–G7 unexecuted**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh:1634,1968,1988` (untouched by candidate; pre-existing at base `19a35db0`).
   - **Impact:** `2d-gate.sh --headless-only` exits `1` (`VERDICT: FAIL`) after `Core.Tests` (`383/383`) and `Phase1.Save.Tests` (`104/104`) pass, leaving gate stages `G3–G7` `NOT RUN`.
   - **Disposition:** Not caused by candidate (outside write fence; builder correctly stopped rather than breaching the fence). Requires owner G2 waiver or a separate authorised smoke repair before integration of `feat/multi-2d-scenario2-mixed-forest-core-20261202-v1`.

### MINOR

2. **[F-02] Deliberate omission from `ForestMakerPresets.All` leaves Part 2 UI/API coupling and raw-API edge behaviour**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs:510-528`, `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Woodland.cs:40-62,147-148,209-211`, `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Scenario2Tests.cs:160,368`.
   - **Details:** Omitting `working-mixed-forest-v1` from `ForestMakerPresets.All` while registering it in `FindByPresetId`/`ByPresetId` correctly keeps the New Woodland UI byte-identical and preserves V3 save round-trip. Consequence for Part 2:
     - Today, a raw HTTP `POST api/multi/woodland/preview` or `/new` naming `working-mixed-forest-v1` is accepted via `ByPresetId`, but `MultiApi.Woodland.cs:59-61,147-148` only checks `IsTwoZone || IsWetValley` (so `SiteLabel` returns `null` instead of `SiteMoistureLabels.DryRidgeQuarterTwoZoneLabel`), and `/new` uses the request's economy/jay/deadwood flags rather than `WorkingMixedForestPreset`'s scenario defaults.
     - When Part 2 wires the preset into `ForestMakerPresets.All`, Part 2 must update `MultiApi.Woodland.cs` (title, `SiteFixed`, `SiteLabel`, scenario defaults), verify JS rendering of `DryRidgeQuarterMoistSlope` zone rectangles, and update the Part-1-only list assertions at `Scenario2Tests.cs:160` and `Scenario2Tests.cs:368`.
   - **Disposition:** Expected Part 1/Part 2 boundary (transparently noted by builder in `BUILDER-RESULT.md:154-159`).

3. **[F-03] `SiteMoistureField` does not validate `StandBounds` for `DryRidgeQuarterMoistSlope`**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs:110,129`.
   - **Details:** Unlike `DryRidgeMoistSlope` (which calls `SiteMoistureEngine.CreateDryRidgeAndMoistSlope(bounds)` and validates finite non-degenerate bounds), `DryRidgeQuarterMoistSlope` computes `bounds.MinX + (bounds.MaxX - bounds.MinX) / 4.0` directly. Unreachable from any valid `MultiAreaExperiment` or `ForestMakerRecipe`, so low risk; worth mirroring the bounds guard if `DryRidgeQuarterMoistSlope` is later exposed to arbitrary callers.

4. **[F-04] Informational notes on builder deviations & test tolerances (not defects)**
   - **SDK `8.0.134` vs `8.0.133`:** `Tools/MultiRackSitkaP1Lab/global.json:2` pins `"8.0.133"` with `"rollForward": "latestPatch"`; `8.0.134` is legitimately selected and passes G0.
   - **Composition band in `Scenario2Tests.cs:182`:** `int band = TotalStems * 3 / 100` truncates `21.6` to `21` (`339..381`, `123..165`, `87..129`, `87..129`), which is strictly tighter than the owner ±3 pp bands (`338..382`, `122..166`, `86..130`, `86..130`). All four counts sit comfortably inside both.

---

## What I Did Not Run

- **Official gate stages `G3`, `G4`, `G5`, `G6`, `G7`, and `B`:** Could not be executed via `2d-gate.sh` because `G2` halted on the pre-existing `#area-switch` UI smoke failure (and `--headless-only` skips `B`).
- **Base-commit A/B run of `tests/ui-smoke-multiarea.sh`:** Verified instead via `git diff` (empty on `src/Ui` and `tests/ui-smoke-multiarea.sh`) and `git grep` confirming `#area-switch` is absent from `src/Ui` and present at identical lines `1634/1968/1988` of `tests/ui-smoke-multiarea.sh` at both base `19a35db0` and candidate `1ef732f4`.
- **Browser / UI / 2.5D / Unity runtime checks:** Out of scope for Part 1 (pure `.NET` core preset and generator only).
- **Simulation beyond 30 years or non-canonical seeds:** Out of scope for the pinned preset `working-mixed-forest-v1`.

---

## Verdict

APPROVED WITH NON-BLOCKING FINDINGS
