using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.Saves;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class BuilderAuditTests
{
    internal static void Register()
    {
        foreach (var (racks, seed) in new[] { (3, 26), (8, 9) })
            T.Add($"Builder seating: {racks} racks seed {seed}", () => CheckSeats(Recipe(80, racks, seed)));
        foreach (int racks in new[] { 2, 3, 5, 8 })
            T.Add($"Builder clearance: {racks} racks", () => CheckClearance(racks));
        foreach (int racks in new[] { 3, 5 })
            T.Add($"Builder Money On: {racks} racks quote, execute and reload", () => CheckMoney(racks));
    }

    private static ForestMakerRecipe Recipe(int width, int racks, int seed, bool clear = false)
    {
        var custom = CustomWoodlandLabels.DefaultRecipe with
        {
            Boundary = WoodlandShapeSpec.Rectangle(width, 60), LaneCount = racks, Seed = (ulong)seed,
        };
        return new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion,
            null, width, 60, racks, custom.StartAgeYears, custom.StockingStemsPerHectare, seed,
            ForestMakerSpeciesMix.CustomWoodland, 0, 0)
            { CustomWoodland = custom, ClearExtractionRackCorridors = clear };
    }

    private static void CheckSeats(ForestMakerRecipe recipe)
    {
        var first = ForestMakerGenerator.Generate(recipe);
        T.Eq(first.Experiment.ContentHash(), ForestMakerGenerator.Generate(recipe).Experiment.ContentHash(), "repeat");
        T.Eq(720, first.TotalStems, "no stems lost");
        var positions = new HashSet<(long, long)>();
        foreach (var rack in first.Experiment.Areas)
        foreach (var t in rack.Trees)
        {
            T.True(positions.Add((t.XMm, t.YMm)), "unique position");
            T.True(MultiAreaGeometry.StrictlyInsideSimple(rack.PolygonMm, new(t.XMm, t.YMm)), "inside own rack");
        }
    }

    private static void CheckClearance(int racks)
    {
        var recipe = Recipe(racks * 15, racks, 26, clear: true);
        var legacy = recipe with { ClearExtractionRackCorridors = false };
        var original = ForestMakerGenerator.Generate(legacy);
        var cleared = ForestMakerGenerator.Generate(recipe);
        var centres = Year0RackClearance.Demo1CorridorCentresMm(recipe.WidthMm, racks);
        var entrance = RectangularSurroundAnchors.CreateForRecipe(recipe).MainEntrance;
        T.True(centres.Any(x => x / 1000.0 == entrance.Centre.X), "gateway on cleared rack");
        var expected = original.Experiment.Areas.SelectMany(a => a.Trees)
            .Where(t => centres.All(x => Math.Abs(t.XMm - x) > 2000)).Select(t => (t.XMm, t.YMm)).ToHashSet();
        T.True(expected.Count < original.TotalStems, "fixture crosses the cleared racks");
        T.Eq(expected.Count, cleared.TotalStems, "actual count");
        T.True(expected.SetEquals(cleared.Experiment.Areas.SelectMany(a => a.Trees).Select(t => (t.XMm, t.YMm))),
            "only stems within 2 m of each centre removed");
        T.True(!ForestMakerRecipe.Decode(legacy.CanonicalBytes()).ClearExtractionRackCorridors, "old recipe stays uncut");
    }

    private static void CheckMoney(int racks)
    {
        var (_, session) = ForestMakerGenerator.CreateSession(Recipe(80, racks, 26, clear: true),
            MultiAreaModelSelection.Phase2WithEconomy);
        var v = session.ReadView();
        string tree = v.Areas[0].Trees.First().TreeId;
        v = session.AddPending(Fence(v), "MA-A", tree, "Builder test").View;
        var quote = session.QuoteWorkPlan(Fence(v));
        T.True(quote.IsEligible && quote.TotalExternalCostCents > 0, "eligible quote");
        long initial = session.ReadEconomyView().CashBalanceCents;
        v = session.Approve(Fence(v)).View;
        T.Eq(quote.TotalExternalCostCents, session.ReadEconomyView().ApprovedQuote!.Quote.TotalExternalCostCents, "frozen");
        var result = session.Execute(Fence(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
        T.True(result.RefusalCode is null && result.Execution?.Settlement is not null, "settled");
        long cash = initial - quote.TotalExternalCostCents + quote.TimberSaleRevenueCents;
        T.Eq(cash, session.ReadEconomyView().CashBalanceCents, "exact settlement");
        var (_, bytes) = session.CaptureSaveBytes(Fence(result.View), "Builder", 1);
        var (restored, _, load) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
        T.True(load.RefusalCode is null && restored.SelectedModels.IsEconomyEnabled, "Money restored");
        T.Eq(cash, restored.ReadEconomyView().CashBalanceCents, "cash restored");
        T.True(!restored.ReadView().Areas[0].Trees.Single(t => t.TreeId == tree).IsLiving, "fell persisted");
    }
}
