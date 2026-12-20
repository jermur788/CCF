using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using Species = SitkaP1.Core.SpeciesWave2.SpeciesMoistureTable;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class BuilderAuditTests
{
    internal static void Register()
    {
        foreach (var (racks, seed) in new[] { (3, 26), (8, 9) })
            T.Add($"Builder seating: {racks} racks seed {seed}", () => CheckSeats(Recipe(80, racks, seed)));
        // Valid builder recipes the pre-1e596e84 seat search refused with "cannot seat tree" (found by the opt-in
        // --builder-seat-fuzz probe, cases 2942, 2963 and 2976). Every stem must be seated, unique and inside its own rack.
        // 2942 asked for cleared racks, but a 75.5 m depth is not eligible (not a whole metre), so it is generated uncleared.
        T.Add("Builder seating: refused recipe 2942 (47 x 75.5 m, 6 racks, 94 edge seed trees)", () => CheckAllSeated(
            Refused(47, 75.5, 6, 2_500, 94, 46, 62_861_598, MoisturePatternSpec.Uniform(SiteMoistureClass.FreshMoistMineral),
                clear: false, oak: 46, birch: 30, alder: 24)));
        T.Add("Builder seating: refused recipe 2963 (108 x 119 m, 6 racks, stream corridor, cleared)", () => CheckAllSeated(
            Refused(108, 119, 6, 1_750, 0, 48, 14_446_565, MoisturePatternSpec.StreamCorridor(),
                clear: true, sitka: 15, oak: 24, beech: 28, pine: 3, birch: 12, alder: 18)));
        T.Add("Builder seating: refused recipe 2976 (116 x 99 m, 5 racks, 127 edge seed trees)", () => CheckAllSeated(
            Refused(116, 99, 5, 650, 127, 22, 97_006_370, MoisturePatternSpec.Uniform(SiteMoistureClass.FreshMoistMineral),
                clear: false, sitka: 7, oak: 53, birch: 40)));
        foreach (int racks in new[] { 2, 3, 5, 8 })
            T.Add($"Builder clearance: {racks} racks", () => CheckClearance(racks));
        T.Add("Builder clearance: wide shallow racks stay planted", () =>
            T.True(!Recipe(112, 8, 26, depth: 40).CanClearCustomRacks, "5 m deep"));
        T.Add("Builder clearance: narrow long field qualifies", () =>
            T.True(Recipe(40, 3, 26, depth: 120).CanClearCustomRacks, "40 m deep"));
        foreach (int racks in new[] { 3, 5 })
            T.Add($"Builder Money On: {racks} racks quote, execute and reload", () => CheckMoney(racks));
    }

    private static ForestMakerRecipe Recipe(int width, int racks, int seed, bool clear = false, int depth = 60)
    {
        var custom = CustomWoodlandLabels.DefaultRecipe with
        {
            Boundary = WoodlandShapeSpec.Rectangle(width, depth), LaneCount = racks, Seed = (ulong)seed,
        };
        return new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion,
            null, width, depth, racks, custom.StartAgeYears, custom.StockingStemsPerHectare, seed,
            ForestMakerSpeciesMix.CustomWoodland, 0, 0)
            { CustomWoodland = custom, ClearExtractionRackCorridors = clear };
    }

    private static ForestMakerRecipe Refused(double width, double depth, int racks, int stocking, int edge, int age, int seed,
        MoisturePatternSpec pattern, bool clear, double sitka = 0, double oak = 0, double beech = 0, double pine = 0,
        double birch = 0, double alder = 0)
    {
        var custom = new CustomWoodlandRecipe(WoodlandShapeSpec.Rectangle(width, depth), racks, pattern,
            Array.Empty<MoisturePaintOverride>(), DeerBrowsePreset.Standard, new[]
            {
                new SpeciesMixEntry(Species.SitkaSpruce, sitka),
                new SpeciesMixEntry(Species.SessileOak, oak),
                new SpeciesMixEntry(Species.EuropeanBeech, beech),
                new SpeciesMixEntry(Species.ScotsPine, pine),
                new SpeciesMixEntry(Species.DownyBirch, birch),
                new SpeciesMixEntry(Species.CommonAlder, alder),
            }, age, stocking, edge, (ulong)seed);
        T.Eq(0, CustomWoodlandBuilder.CustomWoodlandBuilder.Validate(custom).Count, "valid builder input");
        var build = CustomWoodlandBuilder.CustomWoodlandBuilder.Build(custom);
        var recipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            (int)Math.Ceiling(build.Boundary.WidthM), (int)Math.Ceiling(build.Boundary.LengthM), racks, age, stocking, seed,
            ForestMakerSpeciesMix.CustomWoodland, 0, 0) { CustomWoodland = custom };
        if (clear)
        {
            T.True(recipe.CanClearCustomRacks, "eligible for cleared racks");
            recipe = recipe with { ClearExtractionRackCorridors = true };
        }
        return recipe.RequireValid();
    }

    private static void CheckAllSeated(ForestMakerRecipe recipe)
    {
        var first = ForestMakerGenerator.Generate(recipe);
        T.Eq(first.Experiment.ContentHash(), ForestMakerGenerator.Generate(recipe).Experiment.ContentHash(), "repeat");
        var trees = first.Experiment.Areas.SelectMany(a => a.Trees).ToArray();
        T.True(trees.Length > 0, "stems");
        T.Eq(first.TotalStems, trees.Length, "every retained stem seated");
        T.Eq(first.Custom!.Stand.LivingTreeCount, trees.Length, "build and stand agree");
        var positions = new HashSet<(long, long)>();
        foreach (var rack in first.Experiment.Areas)
        foreach (var t in rack.Trees)
        {
            T.True(positions.Add((t.XMm, t.YMm)), "unique position");
            T.True(MultiAreaGeometry.StrictlyInsideSimple(rack.PolygonMm, new(t.XMm, t.YMm)), "inside own rack");
        }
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
        var recipe = Recipe(racks * 15, racks, 26, clear: true, depth: Math.Max(50, racks * 14));
        var legacy = recipe with { ClearExtractionRackCorridors = false };
        var original = ForestMakerGenerator.Generate(legacy);
        var cleared = ForestMakerGenerator.Generate(recipe);
        var strips = ExtractionCorridorReadouts.For(recipe)!;
        T.Eq(racks - 1, strips.Count, "one strip per shared boundary");
        var centres = new long[strips.Count];
        for (int i = 0; i < strips.Count; i++)
        {
            var strip = strips[i];
            long boundary = original.Experiment.Areas[i].PolygonMm.Max(p => p.YMm);
            T.Eq(boundary, original.Experiment.Areas[i + 1].PolygonMm.Min(p => p.YMm), "shared edge");
            centres[i] = boundary;
            T.True(strip.WestXM == 0 && strip.EastXM == recipe.WidthM, "runs along entire shared edge");
            T.True(Math.Abs(strip.SouthZM * 1000 - (boundary - 2000)) < 1e-6 &&
                Math.Abs(strip.NorthZM * 1000 - (boundary + 2000)) < 1e-6, "2 m on each side");
        }
        var entrance = RectangularSurroundAnchors.CreateForRecipe(recipe).MainEntrance;
        T.True(entrance.CorridorIndex is int index && entrance.Centre.Y == centres[index] / 1000.0 &&
            entrance.Centre.X == 0 && entrance.OutwardUnitNormal == new RectangularSurroundPoint(-1, 0),
            "west gateway on cleared rack");
        var expected = original.Experiment.Areas.SelectMany(a => a.Trees)
            .Where(t => centres.All(z => Math.Abs(t.YMm - z) > 2000)).Select(t => (t.XMm, t.YMm)).ToHashSet();
        T.True(expected.Count < original.TotalStems, "fixture crosses the cleared racks");
        T.Eq(expected.Count, cleared.TotalStems, "actual count");
        T.True(expected.SetEquals(cleared.Experiment.Areas.SelectMany(a => a.Trees).Select(t => (t.XMm, t.YMm))),
            "only stems within 2 m of each centre removed");
        T.True(!ForestMakerRecipe.Decode(legacy.CanonicalBytes()).ClearExtractionRackCorridors, "old recipe stays uncut");
    }

    private static void CheckMoney(int racks)
    {
        var (_, session) = ForestMakerGenerator.CreateSession(Recipe(80, racks, 26, clear: true, depth: 70),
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
