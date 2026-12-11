# INDEPENDENT REVIEW — MULTI-2D-BUILDER-PHYSICAL-RACKS-CORE-V1

| Field | Value |
|---|---|
| Reviewer | Independent read-only reviewer — Gemini 4 Neon (High), Google / Antigravity harness (fresh context; did not author the candidate) |
| Review branch | `review/multi-2d-builder-physical-racks-and-entrance-core-v1` |
| Reviewed revision | `6da2e65b42b92ab7ca6a013883f15251dae0a460` (`origin/feat/multi-2d-builder-physical-racks-and-entrance-core-v1`) |
| Candidate commits | Code `0c818a906b14ec48167c2cbd7dfea63d9527037d`; handoff/evidence `6da2e65b42b92ab7ca6a013883f15251dae0a460` |
| Candidate base | `0a051f7c912d2e6762fcdd7fa8848306eeb09b25` (`git merge-base 6da2e65b origin/integration/2d-sim`) |
| Current `origin/integration/2d-sim` | `086148f06d5e971f077a55196a6f51046982b8da` (advanced by 1 unrelated UI/SVG preview merge; zero overlapping files with `0a051f7c..6da2e65b`) |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (gitignored, not committed) |

## 1. Gate Matrix (Independently Executed)

All .NET commands were run with `/usr/bin/dotnet` (SDK 8.0.133) from `Tools/MultiRackSitkaP1Lab` under `timeout 180`. Browser, Playwright, Node, UI suites, `module-graph.mjs`, `selftest.sh`, `2d-gate.sh`, and Unity were skipped as directed.

| Gate | Exact Command | Observed Result |
|---|---|---|
| 1. Solution build | `timeout 180 /usr/bin/dotnet build MultiRackSitkaP1Lab.sln -c Release` | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| 2. Core test suite | `cd tests/Core.Tests/bin/Release/net8.0 && timeout 180 /usr/bin/dotnet SitkaP1.Core.Tests.dll` | **PASS** — `463/463 passed, 0 failed` (450 existing + 13 new `DXC-01`..`DXC-13`) |
| 3. Save test suite | `timeout 180 /usr/bin/dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release` then `timeout 180 /usr/bin/dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll` | **PASS (Retry 1)** — Build `0 Warning(s), 0 Error(s)`. Run 1: `103/104` (only known `NB1c` generation-race flake: `expected 1, got 3`). Retry 1: **`104/104 passed, 0 failed`** |
| 4a. Whitespace/patch check | `git diff --check 0a051f7c 6da2e65b` | **PASS** — clean (exit 0, no output) |
| 4b. Write-scope & PII/path check | `git diff --name-only 0a051f7c..6da2e65b` + commit/diff regex scan | **PASS** — only `Tools/MultiRackSitkaP1Lab/src/Core/**`, `tests/Core.Tests/**`, `Docs/Handoffs/MultiRack-Simulation-20261211/builder-physical-racks-core/**`. No forbidden paths (`src/Ui/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`), no personal names or home paths |
| 4c. Ports free | `ss -ltn \| grep -E ':(33767\|43649\|46593)\b'` | **PASS** — all three ports free |
| Extra A. Corridors suite (candidate vs base `0a051f7c`) | `timeout 180 /usr/bin/dotnet run --project tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release` | **PASS** — `75/75 passed, 0 failed`, `fingerprint=0fa9079a1b5ec936` (identical to clean `git archive 0a051f7c` export) |
| Extra B. Demo1Rectangular suite (candidate vs base `0a051f7c`) | `timeout 180 /usr/bin/dotnet run --project tests/Core/Demo1Rectangular/SitkaP1.Demo1Rectangular.Tests.csproj -c Release` | **FAIL 15/29 on candidate** (`14/29 passed, 15 failed`) vs **PASS 29/29** on clean `0a051f7c` export (expected consequence of opt-in default + 7.0 m refusal; suite is outside builder write scope — see F-02) |
| Extra C. UI compile check (build only) | `timeout 180 /usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — `0 Warning(s)`, `0 Error(s)` |

## 2. Focus-Area Assessment

- **Corridor geometry vs Demo 1 cell-ownership boundaries:** Verified exact. `Year0RackClearance.Demo1CorridorCentresMm` queries `ForestMakerGenerator.LaneBoundaryMm(widthMm, laneCount, i, westernRackOwnsCentredCells: true)` for interior boundaries `1 .. laneCount - 1`, passing `centreMm / 1_000.0` via the additive `Year0RackLayoutRequest.CentrelineOffsetsM` field into `Year0RackLayoutGenerator.Generate` (`WidthM = 4.0`, `OrientationDegrees = 0.0`). Default `CentrelineOffsetsM == null` leaves the regular Year-0 path byte-for-byte unchanged (`Corridors` fingerprint `0fa9079a1b5ec936`).
- **Clearance across 2–8 racks:** Verified across all accepted `(width, racks)` sizes. `Year0RackLayoutGenerator.IsInsideUnplantedRack` uses `CorridorTolerances.GeometryEpsilonM = 1e-9` m, matching integer millimetre `|XMm - centreMm| <= 2_000` exactly. Stems inside any corridor are dropped before ID assignment without shifting, resizing, or replacing retained stems; all 8 mature edge broadleaves (at `1.25 m` from outer edges) survive.
- **Readout schema & non-corridor byte-identity:** `MultiAreaUiReadout.ExtractionCorridors` is a trailing nullable property annotated with `[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]` carrying `corridorIndex`, `corridorId`, `westAreaId`, `eastAreaId`, `centreXM`, `westXM`, `eastXM`, `southZM`, `northZM`, `widthM` in stand metres (X east, Z north) directly from `CorridorRecord.Geometry`. Populated in both `CompositeSnapshotOf` and `ReadoutOf`, preserved across `MultiAreaUiReadouts.ApplyElevation`, and `null`/omitted on every non-corridor stand (pre-change Demo 1, Scenario 1 starter, presets, custom woodlands, MA-1). See F-01 regarding `ProjectStage4ForBudget` in `src/Ui` and F-04 regarding the empty-list edge case.
- **Entrance selection rule & shipped call path:** `RectangularSurroundAnchors.EntranceCorridorIndex` implements odd corridor count → `count / 2` (exact centre), even corridor count → `argmin |2 * centreMm - widthMm|` with strict `<` so exact ties select the lower index. `CreateForRecipe` places the gateway centre on the selected corridor centreline with `openingWidthMetres = 4.0`, zero standing trees inside the gateway span, and preserves rack-centre placement when `ClearExtractionRackCorridors == false`. However, the shipped UI path still calls `Create(...)` instead of `CreateForRecipe(...)` (see F-01).
- **Persisted opt-in & save byte-identity:** `ForestMakerRecipe.ClearExtractionRackCorridors` defaults to `false`, appends `"clearExtractionRackCorridors":true` last only when `true`, refuses `false` with `ForestMakerRecipeNotCanonical` and non-boolean with `SchemaInvalid`, and requires `RectangularBoundaryCellOwnership == true`. `seed-20261130` (252 living trees, pinned hash), legacy 288-tree starter genesis, pre-change Demo 1 pins (`60x80/3`, `80x80/5`, `40x40/2`), and all 104 `Phase1Save.Tests` checks remain intact.
- **Newly refused recipe sizes:** `Demo1MinRackWidthMm = 7_000` refuses 62 of 637 previously accepted `(30..120 m × 2..8 racks)` combinations (`5 racks < 35 m`, `6 < 42 m`, `7 < 49 m`, `8 < 56 m`); see F-02.
- **External suites & test quality:** `Corridors` (75/75) is identical to base; `Demo1Rectangular` fails 15/29 as expected until updated (F-02). `Demo1ExtractionCorridorTests` is well structured overall (verified with 6/6 mutants killed in handoff), with targeted test gaps noted in F-03 and F-05.
- **Ecology labelling:** Compliant throughout code comments, tests, and handoff (`Year0RackClearance.cs`, `ForestMakerRecipe.cs`, `Demo1RectangularWoodland.cs`, `MultiAreaUiReadout.cs`, `Demo1ExtractionCorridorTests.cs`): corridors and the 7.0 m threshold are explicitly labelled as gameplay/management representation and calibration, never ecological claims.

## 3. Findings

### F-01 — Major (Co-landing UI dependency, outside Core write scope): Shipped UI call path still invokes rack-centre `Create(...)` and budget compaction drops `extractionCorridors`
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/RectangularSurroundAnchors.cs:73-93`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs:76-88,118-135,215-216`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs:479-544`
- **Detail:** Keeping `RectangularSurroundAnchors.Create(int, int, int, ...)` on rack-centre placement and adding `CreateForRecipe(ForestMakerRecipe, ...)` is the right backward-compatible Core design (otherwise pre-change Demo 1 saves without corridors would get gateways moved onto standing trees). Because `src/Ui/**` was forbidden to this Core lane, however, `SurroundAnchorsFor` in `src/Ui/MultiApi.Demo1Builder.cs:127` still calls `Create(...)`, `BuildDemo1Preview`'s `ForestMakerStemCapExceeded` fallback (`MultiApi.Demo1Builder.cs:76-83`) builds `overCap` without `ClearExtractionRackCorridors = true`, and `ProjectStage4ForBudget` (`src/Ui/MultiApi.View.cs:540-543`) constructs `MultiProjectedStage4Dto` without `stage4.ExtractionCorridors`.
- **Concrete failure scenario:** If this Core branch is integrated and run in the browser before the companion UI lane lands: (1) creating a 60×80 m 3-rack Demo 1 woodland clears 4.0 m extraction corridors at X = 20 m and X = 40 m, while the shipped gateway anchor remains at X = 30 m (centre of Rack 2, opening straight into standing trees); (2) on a large Demo 1 woodland that exceeds Tier 0 payload budget, Tier 1–3 compaction silently drops `stage4.extractionCorridors` from the HTTP response.

### F-02 — Major (Owner decision + external test-suite follow-up): New 7.0 m minimum rack width refusal rejects 62 of 637 previously valid Demo 1 sizes and breaks `tests/Core/Demo1Rectangular` (15/29 failing)
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs:72-90`
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs:323-327`
  - `Tools/MultiRackSitkaP1Lab/tests/Core/Demo1Rectangular/Demo1RectangularTests.cs:29-39,88,159-166,174,210-267,285-324,476-486`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs:44-89`
- **Detail:** Adding `Demo1MinRackWidthMm = 7_000` refuses 5 racks below 35 m, 6 below 42 m, 7 below 49 m, and 8 below 56 m (62/637 combinations in `[30..120] m × [2..8] racks`). While some floor is geometrically unavoidable at 4.0 m corridor width (30–31 m / 8 racks physically overlap and racks below ~6.2 m can lose every stem under `cols = 2`), the 7.0 m refusal was not pre-approved by the owner (flagged as I-1 in `BUILD-HANDOFF.md`), and `tests/Core/Demo1Rectangular` (outside this lane's write scope) regresses from `29/29` on base `0a051f7c` to `14/29` (`15 failed`) on candidate `6da2e65b`.
- **Concrete failure scenario:** (1) Running `dotnet run --project tests/Core/Demo1Rectangular/SitkaP1.Demo1Rectangular.Tests.csproj -c Release` immediately fails 15/29 tests after merge; (2) in the Demo 1 Builder UI, `Demo1Options()` still offers `30–120 m × 2–8 racks`, and `BuildDemo1Preview` only catches `ForestMakerStemCapExceeded`, so selecting e.g. 40×40 m with 6 racks returns an unhandled `ForestMakerRackCorridorsTooNarrow` refusal instead of a guided builder message. Owner should confirm I-1 (keep 7.0 m at 4.0 m corridors vs narrower 3.5 m corridors) before/with the UI and `Demo1Rectangular` follow-up lane.

### F-03 — Minor: `DXC-13` does not verify that `ExtrapolationSessionAdapter` flags stems inside Demo 1 corridors
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Demo1ExtractionCorridorTests.cs:394-399`
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Extrapolation/ExtrapolationSessionAdapter.cs:38-42`
- **Detail:** `DXC-13` only checks `T.True(input is not null, "input built")` on a fresh Year-0 Demo 1 session where zero stems stand inside any corridor.
- **Concrete failure scenario:** Reverting the entire edit to `ExtrapolationSessionAdapter.cs:38-42` (leaving `inYear0Rack = null` for Demo 1 corridor stands) still passes `DXC-13` and all 463/463 Core tests; a stem recruited or planted inside a Demo 1 extraction corridor in a later year would silently fail to be marked `InExtractionCorridor = true` and would lose corridor protection in extrapolation proposals.

### F-04 — Minor: `ExtractionCorridorReadouts.For` returns `[]` rather than `null` for a zero-corridor layout, and `CreateForRecipe` does not enforce rack-width validity on unvalidated corridor recipes
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs:288-304`
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/RectangularSurroundAnchors.cs:87-93,153-163`
- **Detail:** (a) When `layout.Records.Count == 0`, `ExtractionCorridorReadouts.For` returns an empty `ReadOnlyCollection<MultiAreaExtractionCorridor>` (`"extractionCorridors":[]`) instead of `null` (omitted), contrary to `BUILD-HANDOFF.md:125-126` (unreachable on validated recipes because `MinLanes = 2`). (b) `RectangularSurroundAnchors.CreateForRecipe` does not invoke `Year0RackClearance.RequireDemo1RacksWideEnough` when `recipe.ClearExtractionRackCorridors` is `true`.
- **Concrete failure scenario:** Calling `RectangularSurroundAnchors.CreateForRecipe` with an unvalidated narrow corridor recipe (e.g., `widthM = 30, laneCount = 8, ClearExtractionRackCorridors = true` constructed via `with` or a preview fallback) succeeds and returns a 4.0 m gateway anchored on overlapping 3.75 m racks rather than refusing `ForestMakerRackCorridorsTooNarrow`.

### F-05 — Minor: Targeted coverage gaps in `DXC-09` and `DXC-07`
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Demo1ExtractionCorridorTests.cs:271-287,312-332`
- **Detail:** `DXC-09` does not test swapped canonical key order (`"clearExtractionRackCorridors":true` before `"rectangularBoundaryCellOwnership":true`), `Decode(JNode)` with `"clearExtractionRackCorridors":false`, or a `CustomWoodland` recipe with both `RectangularBoundaryCellOwnership = true` and `ClearExtractionRackCorridors = true`. `DXC-07` checks `!json.Contains("extractionCorridors")` for legacy Demo 1, starter, and preset, but does not include a built-in `MA-1` (`GenesisRecipe == null`) readout or compare full serialized non-corridor readout bytes against a base pin.
- **Concrete failure scenario:** A future refactor that weakens key-order validation in `ForestMakerRecipe.Decode` or alters an unrelated property on non-corridor `MultiAreaUiReadout` payloads would pass `DXC-07` and `DXC-09` undetected.

### F-06 — Nit: Doc comment overstates the 7.0 m non-empty guarantee for non-Demo-1 stocking densities, and `EffectiveEdgeOffsetM` ignores `CentrelineOffsetsM`
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs:67-70`
  - `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs:181,285`
- **Detail:** (a) The doc comment on `Demo1MinRackWidthMm` states that a 3.0 m planted band guarantees stems survive regardless of seed; for Demo 1's fixed `2_100 stems/ha` this holds because `cols = ISqrt(quota * W / L) >= 3` at `W >= 7.0 m`, but `ForestMakerRecipe` permits `ClearExtractionRackCorridors = true` on `CustomSplit` recipes down to `500 stems/ha` (at `1_000 stems/ha` and `7.0 m`, `cols = 2` places both columns within jitter of the 2.0 m corridor edges, relying on the backstop at `ForestMakerGenerator.cs:206-208`). (b) `Year0RackLayoutGenerator.Generate` populates `EffectiveEdgeOffsetM` from `request.EdgeOffsetM ?? spacing / 2.0` even when `CentrelineOffsetsM` is supplied.
- **Concrete failure scenario:** A future caller inspecting `layout.EffectiveEdgeOffsetM` on a `CentrelineOffsetsM` layout receives the unused `spacing / 2` advisory offset rather than the first explicit centreline offset.

## 4. Verdict Rationale

Within its authorised Core-only write scope, candidate `6da2e65b` satisfies all four owner requirements cleanly, passes every required build, unit, save, diff, scope, and port gate, preserves all frozen/legacy baselines byte-identically, and keeps ecological/management labelling accurate. No Blocker defects exist in Core.

Integration onto `integration/2d-sim` is approved as the Core foundation on the explicit understanding that **F-01** (UI wiring of `CreateForRecipe`, `overCap` flag, and `ProjectStage4ForBudget`) and **F-02** (owner confirmation of the 7.0 m minimum rack width policy I-1, `BuildDemo1Preview` refusal handling, and updating `tests/Core/Demo1Rectangular` from 14/29 back to green) must land before user-facing release or declaring `integration/2d-sim` end-to-end green; Minor hardening items **F-03**..**F-06** can be folded into that follow-up pass.

INTEGRATION DECISION: APPROVED
