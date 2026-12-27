using System.Text.Json.Serialization;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;

namespace SitkaP1.Core;

// /multi Stage 1–4 UI catch-up (spec multi-stage4-ui-catchup-v1, owner packet 2026-11-23, D-095, D-020): the read-out the
// page draws. Every number here is computed by the engine from ONE committed root: life states, pruning history and
// eligibility (with the engine's own refusal code and reason), per-rack RD, natural deaths, fallen deadwood, geometric
// canopy cover and the 2.5 m modelled light cells. The page only formats these values; it computes none of them. These are
// NEW internal records: no existing view record changes shape. Session-only: nothing here is saved or enters a token.

/// <summary>Model versions and the honesty text shown with every Stage 4 / light value.</summary>
internal sealed record MultiAreaUiModels(
    int CrownModelVersion,
    int AdultModelVersion,
    int MortalityModelVersion,
    string LightModelVersion,
    string LightLabel,
    bool CalibratedPar,
    string NotCalibratedCaveat,
    string SyntheticStandDisclaimer,
    double LightCellM,
    double ShadeBufferM,
    IReadOnlyList<string> EvidenceLabels,
    IReadOnlyList<string> LightUncertainties,
    IReadOnlyDictionary<string, string> DeathCauseLabels);

/// <summary>
/// One tree's Stage 4 read-out. Prune eligibility is the engine's guard result for the next scheduled lift in the current
/// year (<see cref="PruningRules.ScheduledRefusalCode"/>); plan conflicts (an order already queued) are reported separately
/// in <see cref="PrunePlanState"/> and by the engine's refusal when a command is sent.
/// </summary>
internal sealed record MultiAreaUiTree(
    string TreeId,
    LifeState LifeState,
    string? DeathCause,
    int? DeathYear,
    int PruningLifts,
    int MaxPruningLifts,
    float CrownBaseHeightM,
    int LastPruningYear,
    bool PruneEligible,
    string? PruneRefusalCode,
    string? PruneRefusalReason,
    float? NextPruneTargetM,
    int? NextPruneEligibleYear,
    string? PrunePlanState);

/// <summary>One fallen-deadwood record with its engine position and the same position in the area's map metres (U east, V south).</summary>
internal sealed record MultiAreaUiDeadwood(
    string DeadwoodId,
    string TreeId,
    float XM,
    float ZM,
    double U,
    double V,
    int DeathYear,
    string Cause,
    float DbhCm,
    float HeightM,
    float EstimatedVolumeM3)
{
    /// <summary>
    /// The record's standing-deadwood lifecycle (posture, decay stage and remaining volume) when the woodland records it; null
    /// (and omitted from the page payload) on every other woodland, whose deadwood records are unchanged.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public MultiAreaUiDeadwoodLife? Life { get; init; }
    /// <summary>Ground height (metres) at the stem's base on a hilly woodland; 0.0 and omitted on flat ground.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public double ElevationM { get; init; }
}

/// <summary>
/// One dead stem's lifecycle as the map and inspector draw it. <see cref="Stage"/> is one of the five active stages while the
/// stem stands or lies decaying, and <see cref="DeadwoodDecayStage.CompleteBreakdown"/> once it has decayed into the forest floor
/// (<see cref="DecayedYear"/> is then set, <see cref="RemainingVolumeM3"/> is zero and <see cref="ReturnedToFloorVolumeM3"/> is
/// the volume that returned to the floor). <see cref="FallYear"/> is set only when the stem actually fell; for a
/// <see cref="DeadwoodEntryKind.NaturalDeath"/> it is the year the standing snag came down.
/// </summary>
internal sealed record MultiAreaUiDeadwoodLife(
    DeadwoodEntryKind EntryKind,
    DeadwoodPosture Posture,
    DeadwoodDecayStage Stage,
    double RemainingVolumeM3,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? FallYear,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? DecayedYear,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] double ReturnedToFloorVolumeM3)
{
    public double HabitatPoints => Posture == DeadwoodPosture.Standing
        ? DeadwoodReadout.HabitatPoints(RemainingVolumeM3, 0)
        : DeadwoodReadout.HabitatPoints(0, RemainingVolumeM3);
}

/// <summary>
/// The Habitat lens deadwood summary of one scope (the whole woodland or one area), computed by the Part 1 engine readout
/// (<see cref="DeadwoodReadout.From"/>) over the active stems, plus the decayed-into-forest-floor ledger. Every count and volume
/// is engine output; the page formats it and computes none of it.
/// </summary>
internal sealed record MultiAreaDeadwoodHabitatSummary(
    int StandingCount,
    double StandingVolumeM3,
    int FallenCount,
    double FallenVolumeM3,
    int TotalCount,
    double TotalVolumeM3,
    int LargeDiameterCount,
    double LargeDiameterVolumeM3,
    IReadOnlyList<int> StageCounts,
    int DecayStageCount,
    int DecayedThisYearCount,
    double DecayedThisYearVolumeM3,
    int DecayedTotalCount,
    double DecayedTotalVolumeM3)
{
    public double HabitatPoints => DeadwoodReadout.HabitatPoints(StandingVolumeM3, FallenVolumeM3);
}

internal sealed record MultiAreaDeadwoodAreaSummary(string AreaId, MultiAreaDeadwoodHabitatSummary Summary);

/// <summary>
/// The standing-deadwood and gradual-decay read-out of one committed root, present only when the woodland records it. The
/// label tables carry the plain wording the page shows, so the page invents none of its own.
/// </summary>
internal sealed record MultiAreaDeadwoodLifecycleReadout(
    DeadwoodModelVersion Model,
    int EcologicalYear,
    double LargeDiameterThresholdCm,
    MultiAreaDeadwoodHabitatSummary Woodland,
    IReadOnlyList<MultiAreaDeadwoodAreaSummary> Areas,
    IReadOnlyList<DeadwoodDecayStage> ActiveStages,
    IReadOnlyDictionary<string, string> PostureLabels,
    IReadOnlyDictionary<string, string> StageLabels,
    IReadOnlyDictionary<string, string> CauseLabels,
    string DecayedLabel);

/// <summary>
/// Plain natural wording for standing deadwood (no evidence tags or calibration terms). Posture and stage wording comes from
/// the Part 1 engine's <see cref="DeadwoodText"/>; the cause and completion wording is added here.
/// </summary>
internal static class DeadwoodLifecycleText
{
    public const string DecayedIntoForestFloor = "Decayed into forest floor";
    public const string DiedOfOldAge = SenescenceText.PlayerCauseOldAge;
    public const string DiedFromOvercrowding = "Died from overcrowding";
    public const string BlownDownByStorm = "Blown down by a storm";
    public const string FelledAndLeft = "Felled and left as deadwood";

    internal static IReadOnlyDictionary<string, string> CauseLabels { get; } = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        [LifeStates.DensitySuppression] = DiedFromOvercrowding,
        [AnnualRules.LegacyDeathCause] = DiedFromOvercrowding,
        [SenescenceText.CauseOldAge] = DiedOfOldAge,
        [StormAdapter.WindthrowCause] = BlownDownByStorm,
        [FellCause.Harvest] = FelledAndLeft,
    };

    internal static IReadOnlyDictionary<string, string> PostureLabels { get; } = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        [nameof(DeadwoodPosture.Standing)] = DeadwoodText.PostureLabel(DeadwoodPosture.Standing),
        [nameof(DeadwoodPosture.Fallen)] = DeadwoodText.PostureLabel(DeadwoodPosture.Fallen),
    };

    internal static IReadOnlyDictionary<string, string> StageLabels { get; } =
        Enum.GetValues<DeadwoodDecayStage>().ToDictionary(stage => stage.ToString(), DeadwoodText.StageLabel, StringComparer.Ordinal);

    internal static IReadOnlyList<DeadwoodDecayStage> ActiveStages { get; } = Array.AsReadOnly(new[]
    {
        DeadwoodDecayStage.Fresh, DeadwoodDecayStage.Early, DeadwoodDecayStage.Moderate, DeadwoodDecayStage.Advanced,
        DeadwoodDecayStage.VeryAdvanced,
    });
}

/// <summary>Builds the standing-deadwood read-out and per-record lifecycle from one lifecycle state. Pure; keeps no state.</summary>
internal static class DeadwoodLifecycleReadouts
{
    internal static MultiAreaDeadwoodLifecycleReadout Build(MultiAreaDeadwoodLifecycleState state, int ecologicalYear,
        IReadOnlyList<string> areaIds)
    {
        var areas = areaIds.Select(areaId => new MultiAreaDeadwoodAreaSummary(areaId,
            Summary(state.Active.Where(stem => stem.AreaId == areaId).ToArray(),
                state.Completed.Where(done => done.AreaId == areaId).ToArray(), ecologicalYear))).ToArray();
        return new MultiAreaDeadwoodLifecycleReadout(state.Model, ecologicalYear, DeadwoodDecay.LargeDiameterThresholdCm,
            Summary(state.Active, state.Completed, ecologicalYear), Array.AsReadOnly(areas), DeadwoodLifecycleText.ActiveStages,
            DeadwoodLifecycleText.PostureLabels, DeadwoodLifecycleText.StageLabels, DeadwoodLifecycleText.CauseLabels,
            DeadwoodLifecycleText.DecayedIntoForestFloor);
    }

    /// <summary>
    /// One scope's summary: the Part 1 readout of the active stems, and the ledger entries that decayed into the forest floor
    /// this year and in total. Volumes are summed in ledger order, which within a year is the engine's own DeadwoodId order.
    /// </summary>
    internal static MultiAreaDeadwoodHabitatSummary Summary(IReadOnlyList<DeadwoodStem> active,
        IReadOnlyList<DeadwoodLifecycleCompletion> completed, int ecologicalYear)
    {
        var engine = DeadwoodReadout.From(active, completed: null);
        int thisYear = 0, total = 0;
        double thisYearVolume = 0.0, totalVolume = 0.0;
        foreach (var done in completed)
        {
            total++;
            totalVolume += done.ReturnedToFloorVolumeM3;
            if (done.CompletionYear != ecologicalYear) continue;
            thisYear++;
            thisYearVolume += done.ReturnedToFloorVolumeM3;
        }
        return new MultiAreaDeadwoodHabitatSummary(engine.StandingCount, engine.StandingVolumeM3, engine.FallenCount,
            engine.FallenVolumeM3, engine.TotalCount, engine.TotalVolumeM3, engine.LargeDiameterCount, engine.LargeDiameterVolumeM3,
            engine.StageCounts, engine.DecayStageCount, thisYear, thisYearVolume, total, totalVolume);
    }

    /// <summary>The lifecycle of one Stage 4 record, or null when the record has no lifecycle stem.</summary>
    internal static MultiAreaUiDeadwoodLife? LifeOf(string deadwoodId, IReadOnlyDictionary<string, DeadwoodStem> active,
        IReadOnlyDictionary<string, DeadwoodLifecycleCompletion> completed)
    {
        if (active.TryGetValue(deadwoodId, out var stem))
            return new MultiAreaUiDeadwoodLife(stem.EntryKind, stem.Posture, stem.DecayStage, stem.RemainingVolumeM3, stem.FallYear,
                null, 0.0);
        if (completed.TryGetValue(deadwoodId, out var done))
            return new MultiAreaUiDeadwoodLife(done.EntryKind, done.Posture, DeadwoodDecayStage.CompleteBreakdown, 0.0, done.FallYear,
                done.CompletionYear, done.ReturnedToFloorVolumeM3);
        return null;
    }
}

/// <summary>Per-rack canopy summary: geometric cover (crown union), open ground, largest opening, RD, natural deaths and deadwood.</summary>
internal sealed record MultiAreaCanopySummary(
    double PolygonAreaM2,
    double GeometricCoverFraction,
    double GeometricCoveredM2,
    double GeometricUncoveredM2,
    int OpeningCount,
    double LargestOpeningAreaM2,
    double LargestOpeningWidthM,
    double RelativeDensity,
    int AnnualNaturalDeaths,
    int CumulativeNaturalDeaths,
    int FallenDeadwoodCount,
    double MeanLightIndex,
    float MinLightIndex,
    float MaxLightIndex,
    IReadOnlyList<MultiAreaUiDeadwood> FallenDeadwood);

/// <summary>A vertex of a drawn ground cell, in engine metres and in the area's map metres.</summary>
internal sealed record MultiAreaGroundVertex(double XM, double ZM, double U, double V,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] double ElevationM = 0.0);

/// <summary>
/// One 2.5 m modelled light cell of one rack: the polygon-clipped cell shape, its light index (Unity k10a10 proxy — not
/// calibrated PAR), the geometric crown cover of its clipped area and the living trees that shade its centre.
/// </summary>
internal sealed record MultiAreaGroundCell(
    int Column,
    int Row,
    float CentreXM,
    float CentreZM,
    double CentreU,
    double CentreV,
    double ClippedAreaM2,
    IReadOnlyList<MultiAreaGroundVertex> Polygon,
    float LightIndex,
    double GeometricCoveredFraction,
    int CrossBorderTrees,
    IReadOnlyList<string> ContributingTreeIds,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] double ElevationM = 0.0);

internal sealed record MultiAreaUiArea(string AreaId, MultiAreaCanopySummary Canopy, IReadOnlyList<MultiAreaUiTree> Trees,
    IReadOnlyList<MultiAreaGroundCell> Ground);

/// <summary>
/// One Year-0 extraction corridor (an unplanted extraction rack strip, a gameplay and management representation, not an
/// ecological claim) in stand metres in the engine frame: X east from the western stand edge, Z north from the southern stand
/// edge, the same frame as every tree's XM / ZM. The corridor is the rectangle WestXM..EastXM by SouthZM..NorthZM, centred on
/// CentreXM between west/east racks, or CentreZM between south/north custom racks. A renderer
/// draws the strip without computing any geometry itself.
/// </summary>
internal sealed record MultiAreaExtractionCorridor(
    int CorridorIndex,
    string CorridorId,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? WestAreaId,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? EastAreaId,
    double CentreXM,
    double WestXM,
    double EastXM,
    double SouthZM,
    double NorthZM,
    double WidthM,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double? CentreZM = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SouthAreaId = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? NorthAreaId = null);

/// <summary>Builds the extraction corridor read-out of a woodland from its genesis recipe. Pure; keeps no state.</summary>
internal static class ExtractionCorridorReadouts
{
    /// <summary>
    /// Extraction racks in rack order (west to east for Demo 1, south to north for custom), or null
    /// for every other woodland (no recipe, no opt-in, or the Scenario 1 starter strip), so their read-out payload is
    /// byte-for-byte unchanged.
    /// </summary>
    internal static IReadOnlyList<MultiAreaExtractionCorridor>? For(ForestMakerRecipe? recipe)
    {
        if (recipe is null || !recipe.ClearExtractionRackCorridors) return null;
        var layout = Year0RackClearance.LayoutFor(recipe)!;
        var corridors = new MultiAreaExtractionCorridor[layout.Records.Count];
        for (int i = 0; i < corridors.Length; i++)
        {
            var record = layout.Records[i];
            var centreline = record.Geometry.Centreline;
            double centreX = centreline[0].X;
            double half = record.Geometry.HalfWidthM;
            string first = "MA-" + (char)('A' + i), next = "MA-" + (char)('A' + i + 1);
            if (recipe.CustomWoodland is not null)
            {
                double z = centreline[0].Z;
                double west = Math.Min(centreline[0].X, centreline[^1].X);
                double east = Math.Max(centreline[0].X, centreline[^1].X);
                corridors[i] = new MultiAreaExtractionCorridor(i, record.Id, null, null, (west + east) / 2,
                    west, east, z - half, z + half, record.Geometry.WidthM, z, first, next);
                continue;
            }
            corridors[i] = new MultiAreaExtractionCorridor(i, record.Id, first, next,
                centreX, centreX - half, centreX + half, Math.Min(centreline[0].Z, centreline[^1].Z),
                Math.Max(centreline[0].Z, centreline[^1].Z), record.Geometry.WidthM);
        }
        return Array.AsReadOnly(corridors);
    }
}

/// <summary>The whole read-out of one committed root (its token and plan-state revision name that root).</summary>
internal sealed record MultiAreaUiReadout(
    string SessionId,
    int EcologicalYear,
    int PlanStateRevision,
    MultiAreaSourceToken Source,
    MultiAreaUiModels Models,
    IReadOnlyList<MultiAreaUiArea> Areas,
    IReadOnlyList<MultiAreaPruneOrder> PendingPrunes,
    IReadOnlyList<MultiAreaPruneOrder> ApprovedPrunes,
    IReadOnlyList<MultiAreaPruneRecord> PruneLog,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] JayWindstormsReadout? JayWindstorms = null,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] MultiAreaDeadwoodLifecycleReadout? DeadwoodLifecycle = null,
    // Demo 1 extraction corridors (ExtractionCorridorReadouts.For); null and omitted on every other woodland.
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<MultiAreaExtractionCorridor>? ExtractionCorridors = null);

/// <summary>A session view and the read-out of the same root, taken under one lock.</summary>
internal sealed record MultiAreaUiSnapshot(MultiAreaSessionView View, MultiAreaUiReadout Readout);

/// <summary>Builds the read-out from values the engine has already computed for one root. Pure; keeps no state.</summary>
internal static class MultiAreaUiReadouts
{
    internal const string Stage4ModelRequiredReason =
        "pruning needs AdultModelVersion 1, MortalityModelVersion 1 and CrownModelVersion 1; this session is not Stage 4";

    internal static MultiAreaUiModels Models(MultiAreaModelSelection models, LightModelMetadata light) => new(
        (int)models.Crown, (int)models.Adult, (int)models.Mortality, light.Version, light.Label, light.CalibratedPar,
        light.Caveat, Stage4Evidence.SyntheticStands, light.GridCellM, light.ShadeBufferM, Stage4Evidence.All,
        light.Uncertainties, DeadwoodLifecycleText.CauseLabels);

    /// <param name="lifecycle">
    /// The woodland's reconciled standing-deadwood lifecycle, or null (Disabled): then no record carries a lifecycle and the
    /// read-out has no deadwood lifecycle section, so its payload is exactly as before.
    /// </param>
    internal static MultiAreaUiReadout Build(MultiAreaSessionView view, MultiAreaStage4View stage4, CanopyLightReport canopy,
        MultiAreaModelSelection models, IReadOnlyList<IReadOnlyList<MultiAreaGroundCell>> ground,
        MultiAreaPhase2State? phase2 = null, MultiAreaDeadwoodLifecycleState? lifecycle = null)
    {
        var activeById = lifecycle?.Active.ToDictionary(stem => stem.DeadwoodId, StringComparer.Ordinal);
        var completedById = lifecycle?.Completed.ToDictionary(done => done.DeadwoodId, StringComparer.Ordinal);
        var areas = new MultiAreaUiArea[view.Areas.Count];
        for (int i = 0; i < areas.Length; i++)
        {
            var area = view.Areas[i];
            var s4 = stage4.Areas[i];
            var report = canopy.Areas[i];
            if (s4.AreaId != area.AreaId || report.AreaId != area.AreaId)
                throw new InvalidOperationException("read-out areas are not in view order");
            var deadwood = s4.Deadwood.Select(d => new MultiAreaUiDeadwood(d.DeadwoodId, d.TreeId, d.XM, d.ZM,
                MapU(area.Extent, d.XM), MapV(area.Extent, d.ZM), d.DeathYear, d.Cause, d.DbhCm, d.HeightM, d.EstimatedVolumeM3)
            {
                Life = activeById is null ? null : DeadwoodLifecycleReadouts.LifeOf(d.DeadwoodId, activeById, completedById!),
            }).ToArray();
            var summary = new MultiAreaCanopySummary(report.PolygonAreaM2, report.Cover.CoverFraction, report.Cover.CoveredM2,
                report.Cover.UncoveredM2, report.Cover.OpeningCount, report.Cover.LargestOpeningAreaM2, report.Cover.LargestOpeningWidthM,
                s4.RelativeDensity, s4.AnnualNaturalDeaths, s4.CumulativeNaturalDeaths, deadwood.Length, report.Light.MeanLightIndex,
                report.Light.MinLightIndex, report.Light.MaxLightIndex, Array.AsReadOnly(deadwood));
            var trees = area.Trees.Select((tree, t) => TreeOf(tree, s4.Trees[t], stage4, models.IsStage4,
                phase2?.BroadleafOf(tree.TreeId), phase2 is not null && ScotsPineLive.IsPine(phase2.SpeciesIdOf(tree.TreeId)),
                phase2 is not null && BirchAlderLive.IsBirchAlder(phase2.SpeciesIdOf(tree.TreeId)) ? phase2.SpeciesIdOf(tree.TreeId) : null))
                .ToArray();
            areas[i] = new MultiAreaUiArea(area.AreaId, summary, Array.AsReadOnly(trees), ground[i]);
        }
        return new MultiAreaUiReadout(view.SessionId, view.Source.EcologicalYear, view.PlanStateRevision, view.Source,
            Models(models, canopy.Metadata), Array.AsReadOnly(areas), stage4.PendingPrunes, stage4.ApprovedPrunes, stage4.PruneLog,
            DeadwoodLifecycle: lifecycle is null ? null
                : DeadwoodLifecycleReadouts.Build(lifecycle, view.Source.EcologicalYear, view.Areas.Select(a => a.AreaId).ToArray()));
    }

    /// <summary>The ground cells of one rack: one per light cell of the canopy report, in its order.</summary>
    internal static IReadOnlyList<MultiAreaGroundCell> GroundOf(MultiAreaAreaView area, CanopyAreaReport report,
        IReadOnlyList<AnnualTree> woodland, bool? customLane = null)
    {
        var lightCells = report.Light.Cells;
        if (lightCells.Count == 0) return Array.Empty<MultiAreaGroundCell>();
        int minC = int.MaxValue, maxC = int.MinValue, minR = int.MaxValue, maxR = int.MinValue;
        for (int i = 0; i < lightCells.Count; i++)
        {
            var lc = lightCells[i];
            if (lc.Column < minC) minC = lc.Column;
            if (lc.Column > maxC) maxC = lc.Column;
            if (lc.Row < minR) minR = lc.Row;
            if (lc.Row > maxR) maxR = lc.Row;
        }
        var grid = CanopyLightGrid.Build(woodland, report.Light.CellM, minC, maxC, minR, maxR, includeCellCorners: true);
        return GroundOf(area, report, woodland, grid, customLane);
    }

    internal static IReadOnlyList<MultiAreaGroundCell> GroundOf(MultiAreaAreaView area, CanopyAreaReport report,
        IReadOnlyList<AnnualTree> woodland, CanopyLightGrid lightGrid, bool? customLane = null)
    {
        var polygon = SimpleLanePolygon.ForOrigin(SimpleLanePolygon.ToCanopy(area.Polygon), customLane, area.AreaId);
        double cell = report.Light.CellM;
        var cells = new MultiAreaGroundCell[report.Light.Cells.Count];
        var coverScratch = new List<AnnualTree>(32);
        for (int i = 0; i < cells.Length; i++)
        {
            var light = report.Light.Cells[i];
            var shape = CanopyLightEvaluator.ClippedSquare(polygon, light.Column * cell, light.Row * cell,
                (light.Column + 1) * cell, (light.Row + 1) * cell);
            var (covered, _) = CanopyLightEvaluator.CellCover(polygon, woodland, lightGrid, light.Column, light.Row, cell, coverScratch);
            cells[i] = new MultiAreaGroundCell(light.Column, light.Row, light.CentreXM, light.CentreZM,
                MapU(area.Extent, light.CentreXM), MapV(area.Extent, light.CentreZM), light.ClippedAreaM2,
                Array.AsReadOnly(shape.Select(p => new MultiAreaGroundVertex(p.XM, p.ZM, MapU(area.Extent, p.XM), MapV(area.Extent, p.ZM))).ToArray()),
                light.LightIndex, light.ClippedAreaM2 > 0 ? Math.Min(1.0, covered / light.ClippedAreaM2) : 0.0, light.CrossBorderTrees,
                CanopyLightEvaluator.ContributorsAt(light.CentreXM, light.CentreZM, woodland, lightGrid, light.Column, light.Row));
        }
        return Array.AsReadOnly(cells);
    }

    /// <summary>Projects read-only ground elevation onto ground cells and vertices without altering horizontal geometry or light.</summary>
    internal static IReadOnlyList<MultiAreaGroundCell> ApplyElevation(IReadOnlyList<MultiAreaGroundCell> ground,
        GroundElevationProfile? elevation)
    {
        if (elevation is null || !elevation.CellsCarryElevation) return ground;
        var elevated = new MultiAreaGroundCell[ground.Count];
        for (int i = 0; i < ground.Count; i++)
        {
            var cell = ground[i];
            var poly = new MultiAreaGroundVertex[cell.Polygon.Count];
            for (int p = 0; p < cell.Polygon.Count; p++)
            {
                var v = cell.Polygon[p];
                poly[p] = v with { ElevationM = elevation.SampleM(v.XM, v.ZM) };
            }
            elevated[i] = cell with
            {
                Polygon = Array.AsReadOnly(poly),
                ElevationM = elevation.SampleM(cell.CentreXM, cell.CentreZM),
            };
        }
        return Array.AsReadOnly(elevated);
    }

    /// <summary>Projects read-only ground elevation onto every area's ground cells in a read-out; no-op when flat.</summary>
    internal static MultiAreaUiReadout ApplyElevation(MultiAreaUiReadout readout, GroundElevationProfile? elevation)
    {
        if (elevation is null || elevation.IsFlat) return readout;
        var areas = new MultiAreaUiArea[readout.Areas.Count];
        for (int i = 0; i < readout.Areas.Count; i++)
        {
            var area = readout.Areas[i];
            var logs = area.Canopy.FallenDeadwood.Select(d => d with { ElevationM = elevation.SampleM(d.XM, d.ZM) }).ToArray();
            areas[i] = area with
            {
                Ground = ApplyElevation(area.Ground, elevation),
                Canopy = area.Canopy with { FallenDeadwood = Array.AsReadOnly(logs) },
            };
        }
        return readout with { Areas = Array.AsReadOnly(areas) };
    }

    // The area's map metres, in the same convention as the single-area map scene: U east from the extent's west edge, V south
    // from its north edge.
    internal static double MapU(PlayerMapExtent extent, double xM) => xM - extent.MinXM;

    internal static double MapV(PlayerMapExtent extent, double zM) => extent.MinZM + extent.SideM - zM;

    private static MultiAreaUiTree TreeOf(AnnualTree tree, MultiAreaStage4TreeView s4, MultiAreaStage4View stage4, bool isStage4,
        Phase2Species? broadleaf, bool scotsPine = false, string? nativeBroadleafId = null)
    {
        if (s4.TreeId != tree.TreeId) throw new InvalidOperationException("read-out trees are not in view order");
        string? planState = stage4.PendingPrunes.Any(o => o.TreeId == tree.TreeId) ? "PendingPrune"
            : stage4.ApprovedPrunes.Any(o => o.TreeId == tree.TreeId) ? "ApprovedPrune" : null;
        var status = MultiAreaSpeciesPruneHelper.Evaluate(tree,
            new TreePruningState(s4.PruningLifts, s4.CrownBaseHeightM, s4.LastPruningYear),
            stage4.EcologicalYear, broadleaf, isStage4, planState, scotsPine, nativeBroadleafId);
        return new MultiAreaUiTree(tree.TreeId, s4.LifeState, s4.DeathCause, s4.DeathYear, s4.PruningLifts, status.MaxLifts,
            s4.CrownBaseHeightM, s4.LastPruningYear, status.Eligible, status.RefusalCode, status.RefusalReason,
            status.NextTargetM, status.NextEligibleYear, planState);
    }
}
