using SitkaP1.Core.Corridors;
using static SitkaP1.Core.Scenario2.Tests.Support;
using static SitkaP1.Core.Scenario2.Tests.WorkingWoodlandTests;

namespace SitkaP1.Core.Scenario2.Tests;

internal static class RackCutTests
{
    private static MultiAreaContinuation Start() => WorkingMixedForestPreset.CreateThreeSpeciesSession().Session;

    internal static void Register()
    {
        T.Add("Full-length rack selection and grouped contractor quote are deterministic and read-only", Assessment);
        T.Add("Rack orders save, approve, execute and replay without duplicate awards", Settlement);
        T.Add("Rack geometry and eligibility fail without changing the woodland", Refusals);
        T.Add("Protected trees block the whole rack and invalidate an earlier assessment", Protection);
        T.Add("Cancelled and partial cuts do not register a completed rack", Partial);
    }

    private static void Assessment()
    {
        var c = Start();
        var before = Root(c);
        var cut = c.AssessExtractionRack(Fence(c), 20);
        T.Eq(4d, cut.Geometry.WidthM, "width");
        T.Eq(80d, cut.Geometry.LengthM, "length");
        T.True(cut.NearestRackSpacingM == null && cut.Spacing == null, "un-racked");
        var expected = before.Areas.SelectMany(a => a.State.Trees)
            .Where(t => t.IsLiving && t.XM >= 18 && t.XM <= 22).Select(t => t.TreeId).Order(StringComparer.Ordinal);
        T.True(expected.SequenceEqual(cut.Orders.Select(o => o.TreeId)), "exact stable tree set");
        T.Eq(2, cut.Orders.Select(o => o.AreaId).Distinct().Count(), "crosses management boundary");
        var job = cut.Quote.HarvestJob!;
        T.Eq(cut.Orders.Count, job.FelledStemCount, "all trees priced");
        T.Eq(3, job.Stems.Select(s => s.SpeciesId).Distinct().Count(), "species-aware yield");
        T.Eq(job.TotalStemVolumeCm3, job.SaleVolumeCm3 + job.ResidualVolumeCm3, "volume balance");
        T.Eq(job.SaleVolumeCm3, job.Stems.Sum(s => s.SaleVolumeCm3), "sale volume");
        T.True(job.SaleVolumeCm3 > 0 && job.TimberSaleRevenueCents > 0, "positive yield");
        T.Eq(Math.Max(job.VariableHarvestCostCents, job.MinimumJobFloorCents), cut.Quote.TotalExternalCostCents, "single minimum");
        T.Eq(job.TimberSaleRevenueCents - cut.Quote.TotalExternalCostCents, cut.Quote.NetCashDeltaCents, "net");
        T.True(ReferenceEquals(before, Root(c)), "pure assessment");
        var second = Start();
        var repeat = second.AssessExtractionRack(Fence(second), 20);
        T.True(repeat.Orders.SequenceEqual(cut.Orders), "repeated orders");
        T.Eq(job.TotalStemVolumeCm3, repeat.Quote.HarvestJob!.TotalStemVolumeCm3, "repeated yield");
        T.Eq(cut.Quote.NetCashDeltaCents, repeat.Quote.NetCashDeltaCents, "repeated net");
        Console.WriteLine($"  Rack X=20 stems {job.FelledStemCount} sale cm3 {job.SaleVolumeCm3} cost cents {cut.Quote.TotalExternalCostCents} revenue cents {job.TimberSaleRevenueCents}");
    }

    private static void Settlement()
    {
        var c = Start();
        var cut = c.AssessExtractionRack(Fence(c), 20);
        var before = Root(c);
        c.QueueExtractionRack(Fence(c), 20);
        T.True(cut.Orders.SequenceEqual(Root(c).Pending), "queued exact set");
        T.Refuses("RackRequiresEmptyPlan", () => c.QueueExtractionRack(Fence(c), 20));
        T.Eq(cut.Quote.NetCashDeltaCents, c.QuoteWorkPlan(Fence(c)).NetCashDeltaCents, "actual pending quote");
        c.Approve(Fence(c));
        T.True(ReferenceEquals(before.Areas, Root(c).Areas), "no cutting before execution");
        T.Eq(before.Economy!.CashBalanceCents, Root(c).Economy!.CashBalanceCents, "no early award");
        c = Reload(c);
        T.True(Root(c).Approved == null && Root(c).Pending.SequenceEqual(cut.Orders), "restored as draft");
        var plan = c.Approve(Fence(c)).View.Approved!;
        var fence = Fence(c);
        var receipt = c.Execute(fence, plan.PlanId, plan.ExecutionKey).Execution!.Settlement!;
        var after = Root(c);
        T.Eq(cut.Quote.HarvestJob!.SaleVolumeCm3, receipt.HarvestJob!.SaleVolumeCm3, "settled yield");
        T.Eq(cut.Quote.TotalExternalCostCents, receipt.TotalExternalCostCents, "settled external cost");
        T.Eq(cut.Quote.TimberSaleRevenueCents, receipt.TimberSaleRevenueCents, "settled proceeds");
        T.Eq(before.Economy.CashBalanceCents + cut.Quote.NetCashDeltaCents, after.Economy!.CashBalanceCents, "cash");
        var removed = after.Areas.SelectMany(a => a.State.Trees).Where(t => !t.IsLiving).Select(t => t.TreeId);
        T.True(removed.ToHashSet().SetEquals(cut.Orders.Select(o => o.TreeId)), "only selected trees cut");
        T.Eq(0, c.ReadDeadwoodLifecycle()!.Active.Count, "no snags from sold trees");
        T.True(c.Execute(fence, plan.PlanId, plan.ExecutionKey).Execution!.Replayed, "retry replays");
        T.True(ReferenceEquals(after, Root(c)), "no duplicate payment");
        c = Reload(c);
        T.Eq(1, Root(c).Economy!.Settlements.Count, "one saved settlement");
        T.Eq(new ExecutedExtractionRack(20, 4, 80, 0, 1, cut.Orders.Count),
            c.ReadExecutedExtractionRacks().Single(), "executed geometry survives reload");
        foreach (double x in new[] { 20, 23, 33.999 })
            T.Refuses("RackSpacingTooClose", () => c.AssessExtractionRack(Fence(c), x));
        T.Eq(SpacingAdvisory.BelowRecommendedBand, c.AssessExtractionRack(Fence(c), 34).Spacing, "14 m permitted");
        var second = c.AssessExtractionRack(Fence(c), 40);
        T.Eq(20d, second.NearestRackSpacingM, "saved spacing");
        T.Eq(SpacingAdvisory.WithinRecommendedBand, second.Spacing, "20 m recommended");
        T.Eq(SpacingAdvisory.AboveRecommendedBand, c.AssessExtractionRack(Fence(c), 41).Spacing, "21 m advisory");
    }

    private static void Refusals()
    {
        var c = Start();
        var before = Root(c);
        foreach (double x in new[] { double.NaN, double.PositiveInfinity, -1, 1.999, 58.001 })
            T.Refuses("RackOutsideBlock", () => c.QueueExtractionRack(Fence(c), x));
        foreach (double width in new[] { 0, 3.99, 4.01, double.NaN, double.PositiveInfinity })
            T.Refuses("RackWidthInvalid", () => c.QueueExtractionRack(Fence(c), 20, width));
        T.True(ReferenceEquals(before, Root(c)), "invalid cuts change nothing");
        var poor = WorkingMixedForestPreset.CreateThreeSpeciesSession(new EconomyOptions { OpeningCashCents = 0 }).Session;
        T.True(!poor.AssessExtractionRack(Fence(poor), 20).Quote.IsEligible, "costs visible when unaffordable");
        T.Refuses("EconomyInsufficientCash", () => poor.QueueExtractionRack(Fence(poor), 20));
        T.True(!Root(poor).HasUnexecutedWork, "no unaffordable draft");
        var off = ForestMakerGenerator.CreateSession(WorkingMixedForestPreset.ThreeSpeciesRecipe).Session;
        T.Refuses("EconomyModelRequired", () => off.AssessExtractionRack(Fence(off), 20));
        var cleared = ForestMakerGenerator.CreateSession(WorkingMixedForestPreset.ThreeSpeciesRecipe with
        {
            PresetId = null, RectangularBoundaryCellOwnership = true, ClearExtractionRackCorridors = true,
        }, MultiAreaModelSelection.Phase2WithEconomy).Session;
        T.Refuses("RackAlreadyCleared", () => cleared.AssessExtractionRack(Fence(cleared), 20));
    }

    private static void Protection()
    {
        var c = Start();
        var old = Fence(c);
        var tree = c.AssessExtractionRack(old, 20).Orders.First();
        T.Refuses("RackReasonReserved", () => c.AddPending(old, tree.AreaId, tree.TreeId, tree.Reason));
        c.MarkCrop(old, tree.AreaId, tree.TreeId);
        T.Refuses("PlayerPlanStateStale", () => c.QueueExtractionRack(old, 20));
        T.Refuses("CropTreeRetained", () => c.QueueExtractionRack(Fence(c), 20));
        c.UnmarkCrop(Fence(c), tree.AreaId, tree.TreeId);
        c.MarkHabitat(Fence(c), tree.AreaId, tree.TreeId);
        T.Refuses("HabitatTreeRetained", () => c.QueueExtractionRack(Fence(c), 20));
        T.True(!Root(c).HasUnexecutedWork, "no partial clearance");
    }

    private static void Partial()
    {
        var c = Start();
        c.QueueExtractionRack(Fence(c), 20);
        c.Approve(Fence(c));
        c.CancelApproved(Fence(c));
        var keep = c.QueueExtractionRack(Fence(c), 20).View.Pending.First();
        c.RemovePending(Fence(c), keep.AreaId, keep.TreeId);
        var plan = c.Approve(Fence(c)).View.Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
        T.Eq(keep.TreeId, c.AssessExtractionRack(Fence(c), 20).Orders.Single().TreeId, "only living tree left");
    }
}
