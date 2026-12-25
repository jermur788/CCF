using System.Globalization;
using SitkaP1.Core.Corridors;
using SitkaP1.Core.Corridors.Planning;

namespace SitkaP1.Core;

/// <summary>
/// A full-length north-south cut. Distances are stand metres. All quantities and prices come from the Work Plan.
/// <c>Access</c> is terrain advice only (null on flat and display-only ground): it never blocks the cut or changes the quote.
/// </summary>
internal sealed record ExtractionRackAssessment(
    CorridorGeometry Geometry,
    double? NearestRackSpacingM,
    SpacingAdvisory? Spacing,
    IReadOnlyList<MultiAreaWorkOrder> Orders,
    EconomyWorkPlanQuote Quote,
    ExtractionRackAccess? Access = null);

internal sealed record ExecutedExtractionRack(double CentreXM, double WidthM, double LengthM,
    int EcologicalYear, int WorkRevision, int FellCount);

internal sealed partial class MultiAreaContinuation
{
    internal IReadOnlyList<ExecutedExtractionRack> ReadExecutedExtractionRacks()
    {
        lock (sync) return Array.AsReadOnly(ExecutedRacks(root).ToArray());
    }

    internal ExtractionRackAssessment AssessExtractionRack(MultiAreaFence fence, double centreXM,
        double widthM = CorridorKindRules.ExtractionRackDefaultWidthM)
    {
        lock (sync)
        {
            RequireFence(fence);
            return AssessRackCut(centreXM, widthM);
        }
    }

    /// <summary>Recompute under the same fence. Publish ordinary pending Fell orders together, without settling anything.</summary>
    internal MultiAreaCommandResult QueueExtractionRack(MultiAreaFence fence, double centreXM,
        double widthM = CorridorKindRules.ExtractionRackDefaultWidthM)
    {
        lock (sync)
        {
            RequireFence(fence);
            var cut = AssessRackCut(centreXM, widthM);
            EconomyQuoteCalculator.RequireEligible(cut.Quote);
            root = root with
            {
                Pending = cut.Orders,
                // The save validator counts each staged order, even when published atomically.
                PlanStateRevision = checked(root.PlanStateRevision + cut.Orders.Count),
            };
            return WithView(null, null);
        }
    }

    private ExtractionRackAssessment AssessRackCut(double centreXM, double widthM)
    {
        RequireEconomy();
        if (root.HasUnexecutedWork)
            throw new P1Refusal("RackRequiresEmptyPlan", "finish or cancel existing work before pricing a new rack");
        if (root.GenesisRecipe?.Recipe is not { CustomWoodland: null } recipe)
            throw new P1Refusal("RackRequiresRectangle", "this cut needs a rectangular Forest Maker block");
        if (!AllowsRackCuts(recipe))
            throw new P1Refusal("RackAlreadyCleared", "the block already has extraction racks at creation");
        if (widthM != CorridorKindRules.ExtractionRackDefaultWidthM)
            throw new P1Refusal("RackWidthInvalid", "the extraction rack must be 4.0 m wide");
        if (!double.IsFinite(centreXM) || centreXM < widthM / 2 || centreXM > recipe.WidthM - widthM / 2)
            throw new P1Refusal("RackOutsideBlock", "the entire 4.0 m strip must fit inside the block");

        // Gameplay calibration: retain the builder's minimum between cuts. The recommended band remains advisory.
        // Racks cleared at creation count exactly like racks the player has cut.
        double? nearest = CreationRackCentresM(recipe).Concat(ExecutedRacks(root).Select(r => r.CentreXM))
            .Select(x => (double?)Math.Abs(x - centreXM)).Min();
        if (nearest < Year0RackClearance.Demo1MinManagementRackWidthM)
            throw new P1Refusal("RackSpacingTooClose", "leave at least 14 m between extraction rack centres");

        var boundary = CorridorBoundaryPolygon.TryCreate([
            new(0, 0), new(recipe.WidthM, 0), new(recipe.WidthM, recipe.LengthM), new(0, recipe.LengthM)]).Boundary!;
        var areas = new Dictionary<string, MultiAreaAreaState>(StringComparer.Ordinal);
        var stems = new List<LivingStem>();
        foreach (var area in root.Areas)
        foreach (var tree in area.State.Trees.Where(t => t.IsLiving))
        {
            areas.Add(tree.TreeId, area);
            stems.Add(new LivingStem(tree.TreeId, tree.XM, tree.ZM, tree.DbhCm, root.Phase2!.SpeciesIdOf(tree.TreeId),
                area.CropTreeIds.Contains(tree.TreeId, StringComparer.Ordinal)));
        }
        var draft = ExtractionRackPlan.Create(boundary, stems).AddRack(
            [new(centreXM, 0), new(centreXM, recipe.LengthM)], widthM, root.EcologicalYear);
        var confirmed = draft.Plan.ConfirmPlan(root.EcologicalYear);
        if (!draft.Succeeded || !confirmed.Succeeded)
            throw new P1Refusal("RackGeometryInvalid", "the rack could not be confirmed inside this block");
        var delta = confirmed.Delta.Corridors.Single();
        if (delta.CropTreeConflictTreeIds.Count > 0)
            throw new P1Refusal("CropTreeRetained", "a retained Crop Tree blocks the rack");
        var ids = delta.PendingFellTreeIdsToAdd;
        if (ids.Any(id => root.Records.IsHabitat(areas[id].AreaId, id)))
            throw new P1Refusal("HabitatTreeRetained", "a retained Habitat Tree blocks the rack");
        if (ids.Count == 0)
            throw new P1Refusal("RackNoLivingStems", "no living stems need cutting here");

        string reason = RackReason(centreXM, ids.Count);
        var orders = Array.AsReadOnly(ids.Select(id => new MultiAreaWorkOrder(areas[id].AreaId, id, WorkAction.Fell, reason)).ToArray());
        var quote = EconomyQuoteCalculator.ComputePending(root with { Pending = orders }, Token(root));
        return new ExtractionRackAssessment(confirmed.Plan.Corridors.Single().Geometry, nearest,
            nearest.HasValue ? RecommendedRackSpacing.Classify(nearest.Value) : null, orders, quote,
            TerrainFor(root)?.Ecology?.RackAccess(centreXM, 0, recipe.LengthM));
    }

    // Existing work history persists the reason on each Fell. Count complete executed groups only:
    // removing an order before approval turns the partial cut into ordinary thinning. No second rack ledger.
    private const string RackPrefix = "Extraction rack v1 at X=";
    private static string RackReason(double x, int count) =>
        FormattableString.Invariant($"{RackPrefix}{x:R} m ({count} stems)");

    // A woodland created with cleared racks takes no more, except Scenario 2 version 2, whose creation racks take part in the
    // spacing rule instead.
    private static bool AllowsRackCuts(ForestMakerRecipe recipe) =>
        !recipe.ClearYear0RackCorridor && (!recipe.ClearExtractionRackCorridors || ScenarioTwo.IsHillside(recipe));

    private static IEnumerable<ExecutedExtractionRack> ExecutedRacks(MultiAreaRoot current)
    {
        if (current.GenesisRecipe?.Recipe is not { CustomWoodland: null } recipe || !AllowsRackCuts(recipe) ||
            current.Economy is null) yield break;

        // The note alone is insufficient. Verify against the actual executed trees, which remain
        // in the roster after felling. In particular, never infer a cut just from a gap in the stand.
        Dictionary<string, AnnualTree>? roster = null;
        foreach (var work in current.Events)
        foreach (var group in work.Areas.SelectMany(a => a.Fells)
                     .Where(f => f.Reason.StartsWith(RackPrefix, StringComparison.Ordinal))
                     .GroupBy(f => f.Reason, StringComparer.Ordinal))
        {
            int end = group.Key.IndexOf(' ', RackPrefix.Length);
            if (end < 0 || !double.TryParse(group.Key[RackPrefix.Length..end], NumberStyles.Float,
                    CultureInfo.InvariantCulture, out double x)) continue;
            const double half = CorridorKindRules.ExtractionRackDefaultWidthM / 2;
            if (!double.IsFinite(x) || x < half || x > recipe.WidthM - half || group.Key != RackReason(x, group.Count()))
                continue;
            roster ??= current.Areas.SelectMany(a => a.State.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
            var strip = CorridorGeometry.TryCreate([new(x, 0), new(x, recipe.LengthM)], 2 * half).Geometry!;
            if (group.All(f => roster.TryGetValue(f.TreeId, out var tree) && !tree.IsLiving &&
                    strip.ContainsPoint(new(tree.XM, tree.ZM))))
                yield return new ExecutedExtractionRack(x, strip.WidthM, strip.LengthM, work.EcologicalYear,
                    work.WorkRevision, group.Count());
        }
    }
}
