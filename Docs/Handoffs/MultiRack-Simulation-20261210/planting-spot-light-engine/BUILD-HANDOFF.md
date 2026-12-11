# Planting Spot Light Engine (Part 1): build handoff

```text
IMPLEMENTATION HANDOFF
Task: PlantingSpotLightAnalyzer, a pure read-only engine query (part 1, no UI)
Worker: Claude Opus 5.5 (builder)
Role: Builder / implementer (exclusive writer of this worktree)
Branch: feat/multi-2d-planting-spot-light-engine-v1
Base: 17025bd3cf5bebcba1926284553d74c98d58a9aa
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
HEAD: d57ab860f979c8bab62f0615a7a6632684b86902 (code commit). This handoff is committed after it, and the final pushed
      HEAD is reported in the builder's reply. A commit cannot contain its own SHA.
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261210/planting-spot-light-engine/BUILD-HANDOFF.md
GITHUB HANDOFF COMMIT: the commit that adds this file, on the feature branch (see the builder's reply)
EXTERNAL EVIDENCE ARCHIVE: none. Local logs in /tmp/psl-base and /tmp/psl-new1 (not kept)
```

## What changed

- **`CanopyLightEvaluator`: one math path.** The per-tree factor of the existing light kernel is now the internal helper
  `ShadeAt(x, z, tree)` (distance, reach and influence, with the same float32 operation order). The private `Kernel` (so
  `LightIndexAt` and `LightFields` / `Evaluate`) and `ContributorsAt` now call it. The formula itself is unchanged and has
  no copy anywhere else.
- **New `PlantingSpotLightAnalyzer.Inspect`** (`src/Core/MultiArea/PlantingSpotLightAnalyzer.cs`). Given a stand, a
  ground point (x, z), optional preview fell IDs and an optional patch radius, it returns an immutable
  `PlantingSpotInspectionResult` with:
  - the containing rack;
  - the current and preview modelled light index, and the gain;
  - the page's light word for each value;
  - ranked shading trees;
  - the 2.5 m local light patch (current and preview light per cell);
  - plain-English European beech / Sessile oak guidance.
- **New tests** `PlantingSpotLightTests` PSL-01 to PSL-12, registered in `tests/Core.Tests/Program.cs`.

## Files changed (`git diff --name-only 17025bd3..HEAD`)

- `Tools/MultiRackSitkaP1Lab/src/Core/CanopyLightEvaluator.cs` (+32 / −14: `ShadeAt` extracted, two callers use it)
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/PlantingSpotLightAnalyzer.cs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/PlantingSpotLightTests.cs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` (+1 line: `PlantingSpotLightTests.Register();`)
- `Docs/Handoffs/MultiRack-Simulation-20261210/planting-spot-light-engine/BUILD-HANDOFF.md` (this file)

All files are inside the writable fence. Nothing was changed in src/Ui, Assets, Packages, ProjectSettings, Docs/Project,
`.p0ref`, other test projects, `.vscode` or any baseline. No packages or dependencies were added. No existing test
expectations were edited. No `routing-ledger.jsonl` was created in the repo.

## API (all `internal`, like the rest of `MultiArea`; visible to `SitkaP1.Core.Tests` and `sitkap1-ui`)

```csharp
// Input
internal sealed record PlantingSpotRack(string RackId, IReadOnlyList<MultiAreaVertex> Polygon, IReadOnlyList<AnnualTree> Trees)
{ IReadOnlyList<string> CropTreeIds { get; init; }  IReadOnlyList<string> HabitatTreeIds { get; init; } }

internal sealed record PlantingSpotStand(IReadOnlyList<PlantingSpotRack> Racks)
{
    IReadOnlyDictionary<string, string> TreeSpecies { get; init; }   // missing tree => "sitka-spruce"
    bool? CustomLanes { get; init; }                                 // the existing SimpleLanePolygon.ForOrigin rule
    static PlantingSpotStand FromView(MultiAreaSessionView view,
        IReadOnlyDictionary<string, string>? treeSpecies = null, bool? customLanes = null);
}

// Query
internal static class PlantingSpotLightAnalyzer
{
    const double DefaultPatchRadiusM = 12.0, MaximumPatchRadiusM = 50.0, PatchCellM = 2.5;
    const string ReadinessFullGrowth, ReadinessReducedGrowth, ReadinessShadeLosses, ReadinessNoGrowth;
    const string RefusalStandMissing, RefusalCoordinatesInvalid, RefusalPatchRadiusInvalid,
                 RefusalTreeIdNotUnique, RefusalOutsideStand, RefusalPreviewTreeNotLiving;   // "PlantingSpot…" codes
    static readonly IReadOnlyList<string> Notes;
    static PlantingSpotInspectionResult Inspect(PlantingSpotStand stand, double xM, double zM,
        IReadOnlyCollection<string>? previewFellTreeIds = null, double patchRadiusM = DefaultPatchRadiusM);
    static string LightBand(float lightIndex);
}

// Output (sealed, immutable records)
internal sealed record PlantingSpotInspectionResult(bool IsInsideStand, string? RackId, string? RefusalCode,
    string? RefusalMessage, double XM, double ZM, float? CurrentLightIndex, float? PreviewLightIndex, float? LightGain,
    string? CurrentLightBand, string? PreviewLightBand, IReadOnlyList<string> PreviewFellTreeIds,
    IReadOnlyList<PlantingSpotShadingTree> ShadingTrees, double PatchRadiusM, double PatchCellM,
    IReadOnlyList<PlantingSpotPatchCell> LocalLightPatch, IReadOnlyList<PlantingSpotSpeciesGuidance> SpeciesGuidance,
    string LightLabel, IReadOnlyList<string> Notes);
internal sealed record PlantingSpotShadingTree(string TreeId, string RackId, string Species, float XM, float ZM,
    float DistanceM, float DbhCm, float HeightM, float CrownRadiusM, float ShadeReachM, float ShadeInfluence,
    float MarginalLightIfRemoved, bool IsPreviewFelled, bool IsCropTree, bool IsHabitatTree);
internal sealed record PlantingSpotPatchCell(string RackId, int Column, int Row, float CentreXM, float CentreZM,
    double DistanceM, float CurrentLight, float PreviewLight);
internal sealed record PlantingSpotSpeciesGuidance(string SpeciesId, string CommonName, float CurrentGrowthResponse,
    float PreviewGrowthResponse, double CurrentLightSurvival, double PreviewLightSurvival, float FullGrowthLightIndex,
    float PromotionMinimumLight, bool CurrentMeetsPromotionLight, bool PreviewMeetsPromotionLight,
    string CurrentReadiness, string PreviewReadiness, string Guidance);

// Kernel helper (CanopyLightEvaluator)
internal static (float DistanceM, float ReachM, float Influence) ShadeAt(float x, float z, AnnualTree tree);
```

## How the kernel is reused (one math path)

- `src/Core/CanopyLightEvaluator.cs:221` `ShadeAt` holds the only per-tree formula: `reach = r × 1 + 2.5`,
  `lateral = clamp01(1 − d/reach)`, `vertical = clamp01(h/8)` and `influence = clamp01(lateral × vertical)`.
- `:208` `Kernel` (behind `LightIndexAt`, `LightFields` and `Evaluate`) and `:249` `ContributorsAt` call `ShadeAt`.
- Light at the spot, light in each patch cell and marginal light all call the public `CanopyLightEvaluator.LightIndexAt`.
  Each shading tree's distance, reach and influence come from `ShadeAt`.
- The living-tree predicate is the existing `AnnualTree.IsLiving`, used through `CrownModel.Woodland`. It is the same
  connected-woodland list, in ordinal TreeId order, that the light field uses. Stumps, natural-death snags and logs all
  carry `Death`, so they are excluded. Fallen deadwood records are not trees, so they cast no shade either.
- **Cross-rack shade** follows the existing hybrid edge rule. The shade neighbourhood is every living tree of every rack,
  and the answer is given for the one rack that contains the point.
- **Rack containment** uses the existing planting rule. Each polygon goes through `SimpleLanePolygon.ForOrigin`, then
  `Stage5Promotion.StrictlyInside`, the same test `Phase2Planting` uses.
- **Patch cells** use the light field's own lattice: anchored at the world origin, centre `(float)((c + 0.5) × 2.5)`, and
  the centre must be strictly inside a rack.
- **Preview fells** run the same kernel over the woodland without the previewed IDs. That is exactly the list a real
  Fell leaves behind, because a felled tree is no longer living.
- **Species guidance** reads the existing Phase 2 tables and rules: `Phase2Juvenile.LightResponse`, `LightSurvival`,
  `Phase2Species.PromotionMinimumLight` and `GrowthLight` / `GrowthFactor`. `FullGrowthLightIndex` is the first table
  light at which the growth factor reaches 1 (beech 0.35, oak 0.5). No biological constant was invented.

## Player-facing result

None yet: this is an engine query only, with no UI wiring. All result strings say "rack", never "lane" or "area" (PSL-12
checks this with a word regex). Light is labelled as a modelled index: `LightLabel` is `CanopyLightEvaluator.Label`
("… not calibrated PAR"), and the notes and guidance say "modelled light index". The guidance ends with "Guidance only;
planting is not blocked." It never grades the player. No personal name appears anywhere.

## Simulation / save impact

None. The query is pure over immutable records. It does not change the save schema, RNG, Work Plans or session state.
`ShadeAt` keeps the float operations in exactly the same order. The unchanged existing suites prove this bit for bit,
for example `light P-01`: Unity 5.0 m parity, every cell bit-identical, models 0 and 1.

## Verification run (pinned SDK `$HOME/.dotnet/dotnet` 8.0.134, in `Tools/MultiRackSitkaP1Lab`)

1. `dotnet build MultiRackSitkaP1Lab.sln -c Release` gives **0 warnings, 0 errors**, at base and on the feature commit.
2. `dotnet test tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release` gives **exit 0**. Important: this project is a
   console `Exe` with no test adapter, so `dotnet test` only builds it and prints **no counts**. The real runner is
   `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` (as in the README), and it was run as well:
   - **Base 17025bd3: `423/423 passed, 0 failed`** (exit 0).
   - **Feature d57ab860: `435/435 passed, 0 failed`** (exit 0, about 52 s). That is 423 existing plus **12 new**, with
     0 failures.
3. `git diff --check` is clean. The fence audit (`git diff --name-only 17025bd3..HEAD`) shows only the files listed
   above. `.p0ref/SitkaLab.Core.dll` SHA-256 is still
   `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
4. Skipped by instruction: browser, Playwright, Edge and Node tests, `selftest.sh`, `2d-gate.sh`, `Phase1.Save.Tests` and
   Unity.

### What the new tests prove (verbatim results from the run)

| Test | Proves |
|---|---|
| PSL-01 | On MA-1 (C2), the current light at **every one of 383** 2.5 m light-field cell centres is bit-identical to `ReadCanopyLight(2.5)`. Preview equals current and gain is 0. The shading set equals `ContributorsAt`. The cross-rack shading count equals the cell's `CrossBorderTrees` (8 cells have cross-rack shade). The product of (1 − influence) matches the light to within 1e-5. |
| PSL-02 | The local patch is exactly the light-field cells (of any rack) within the radius, bit for bit. Checked at 3 points: 59 cells across MA-A 42 / MA-B 17, 63, and 16. The default radius is 12 m and cells are 2.5 m. |
| PSL-03 | Rank order is near > wide > narrow > far > tie-a > tie-b. The exact tie is broken by ascending TreeId. A tree at d = r + 2.5 has influence exactly 0, and one beyond that is absent. A felled stump and a natural-death snag cast nothing. Crop / Habitat / species flags pass through. |
| PSL-04 | Marginal light equals the kernel without that tree minus current, bit for bit, and lies in (0, 1]. `LightGain == Preview − Current` bit for bit. Felling every shading tree gives 1.0. For a single tree, marginal = 1 − light ≈ its influence. |
| PSL-05 | A tree in the east rack shades a west-rack spot across the shared border (influence 1 − 3/5.5), and the patch spans both racks. A point exactly on the shared edge gets a clean refusal (the existing strict rule). |
| PSL-06 | Four trees are previewed at a spot in MA-A: light 0.0014 becomes 0.2638 (gain 0.2625). A twin session really fells the same 4 trees (Mark, Approve, Execute) and its light is **0.2638, bit-identical**. Every patch preview cell equals the twin's real cell. On the inspected session, the stand JSON, the view JSON, the canopy read-out and the canopy recompute count are all identical before and after. |
| PSL-07 | A session inspected 20 times with previews has the **same ten-year fingerprint** (fells, growth, mortality, RNG) as an untouched session. |
| PSL-08 | On the Phase 2 mixed session, broadleaf species are reported from `ReadPhase2View().TreeSpecies`. `CaptureSaveBytes` is **byte-identical** before and after the inspections. |
| PSL-09 | Each bad input gives a refusal and never throws: outside the stand (four points), NaN or infinity, a patch radius of 0, −1, NaN or 50.01, a repeated tree ID, and a null stand. Refusals carry null light values and empty lists, and their messages say "rack". |
| PSL-10 | With only dead stems, the light is **exactly 1.0f**, the preview is 1.0 and the gain is 0. There are no shading trees and every patch cell is 1.0. A stump cannot be previewed. Both species show FullGrowth. |
| PSL-11 | Repeated inspections, including reversed preview order and a freshly built stand, give identical canonical text with exact float bits. |
| PSL-12 | Guidance values equal `Phase2Juvenile` exactly, beech then oak. Readiness follows the stated rule, and all four flags occur on MA-1 for both species. Full growth is at 0.35 for beech and 0.5 for oak. The text is honest and never says lane or area. The light words match the page's. |

## Verified facts / assumptions / proposals

- **Verified:** everything in the table above, plus the build and runner counts, on this machine, in this session.
- **Assumption: preview fells.** Preview IDs must be living trees of the stand; any other ID gives a
  `PlantingSpotPreviewTreeNotLiving` refusal, not silence. There is no limit on how many can be previewed.
- **Assumption: marginal light.** `MarginalLightIfRemoved` is measured against the current stand only. It ignores the
  preview, so it is the same whether or not the tree is in the preview.
- **Assumption: the 50 m radius cap.** `MaximumPatchRadiusM = 50` limits the query size. It is not a biological value.
- **Assumption: light words.** Core has no light-word bands of its own; the words exist only in
  `src/Ui/multi/store.js` `LIGHT_WORDS`: < 0.10 Very shaded, < 0.35 Low, < 0.65 Moderate, otherwise Bright. They are
  repeated in Core with that citation, and the two copies must stay in step.
- **Assumption: readiness rule.** NoGrowth if the growth response is 0; else ShadeLosses if light survival is below 1;
  else FullGrowth at a response of 1; else ReducedGrowth. The wording is mine; the numbers are the engine's.

## Known limitations

- A point exactly on a rack edge, including a shared internal edge, is refused, because the existing strict containment
  rule puts it in no rack. Moving the point by 0.0001 m works.
- The analyzer does not report whether the planting rules would accept the point. For example, `Phase2Planting` refuses a
  point whose 2.5 m cell centre is outside the polygon (`Phase2PointWithoutGroundCell`), and it applies spacing,
  shelter and juvenile rules. None of these are evaluated here.
- Light is the only factor. Bramble and bracken cover, browsing and ground vegetation are not included (the notes say so).
- Species guidance covers only European beech and Sessile oak, as specified.
- Cost: each shading tree triggers one extra kernel pass. At MA-1 scale with a 12 m patch this is negligible
  (PSL-01 runs 383 inspections within the 52 s suite). It was not profiled separately.
- No UI or route wiring yet (part 2).

## Remaining verification gates

- Independent review of the kernel extraction and the analyzer.
- UI integration in part 2, with its own browser checks.

## Unrelated work preserved

The worktree was clean at the start. No other files were touched.

## Decisions needed

None blocking. Optional for the owner: whether a point exactly on a shared rack edge should resolve to a rack instead of
being refused.

## Worker assessment

Ready for review: Yes

## Recommended next step

- Independent review of `d57ab860`.
- Then part 2: wire `Inspect` into a read-only /multi route and the inspector panel.
