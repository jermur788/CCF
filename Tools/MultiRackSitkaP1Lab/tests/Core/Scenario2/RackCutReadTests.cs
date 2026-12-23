using static SitkaP1.Core.Scenario2.Tests.Support;
using static SitkaP1.Core.Scenario2.Tests.WorkingWoodlandTests;

namespace SitkaP1.Core.Scenario2.Tests;

// The read seam behind the Scenario 2 "Cut New Extraction Rack" screen (WorkingMixedForestRackCutReads.cs): which woodland
// it serves, the positions it offers, and how it reads a staged rack back out of the Work Plan. Every read is pure.
internal static class RackCutReadTests
{
    // The Starting Menu's Scenario 2 woodland: the engine preset with Economy on and standing deadwood (the server builds the
    // same recipe and switches through MultiSessionHost.BuildForestMaker).
    private static MultiAreaContinuation Start() => WorkingMixedForestPreset.CreateSession().Session;

    internal static void Register()
    {
        T.Add("Scenario 2 read seam serves only the Working Mixed Forest preset", Identity);
        T.Add("Offered rack positions sit whole inside each 20 m management rack and are read-only", Sections);
        T.Add("A staged rack reads back from the Work Plan through approval, partial removal and execution", Staged);
    }

    private static void Identity()
    {
        T.True(Start().IsWorkingMixedForest, "Scenario 2 preset");
        T.True(!WorkingMixedForestPreset.CreateThreeSpeciesSession().Session.IsWorkingMixedForest, "three-species preset is not Scenario 2");
        var other = ForestMakerGenerator.CreateSession(WorkingMixedForestPreset.ThreeSpeciesRecipe with { PresetId = null },
            MultiAreaModelSelection.Phase2WithEconomy).Session;
        T.True(!other.IsWorkingMixedForest, "a Forest Maker woodland without the preset id");
        T.True(Reload(Start()).IsWorkingMixedForest, "a saved Scenario 2 woodland stays Scenario 2");
    }

    private static void Sections()
    {
        var c = Start();
        var before = Root(c);
        var sections = c.ReadExtractionRackSections();
        T.Eq(3, sections.Count, "three management racks");
        double[][] expected = { new[] { 6d, 10d, 14d }, new[] { 26d, 30d, 34d }, new[] { 46d, 50d, 54d } };
        for (int i = 0; i < 3; i++)
        {
            var s = sections[i];
            T.Eq(i + 1, s.Index, "index");
            T.Eq(before.Areas[i].AreaId, s.AreaId, "area id");
            T.Eq(20d * i, s.WestXM, "west edge");
            T.Eq(20d * (i + 1), s.EastXM, "east edge");
            T.True(s.CandidateCentresXM.SequenceEqual(expected[i]), "candidates of rack " + (i + 1));
            foreach (double x in s.CandidateCentresXM)
            {
                T.True(x - 2 >= s.WestXM && x + 2 <= s.EastXM, "whole 4 m strip inside rack " + (i + 1));
                var cut = c.AssessExtractionRack(Fence(c), x); // the engine accepts every offered centre on a fresh woodland
                T.True(cut.Orders.Count > 0 && cut.Orders.All(o => o.AreaId == s.AreaId), "strip stays in its own rack at " + x);
            }
        }
        T.True(c.ReadStagedExtractionRack() is null, "nothing staged");
        T.True(ReferenceEquals(before, Root(c)), "reads change nothing");
    }

    private static void Staged()
    {
        var c = Start();
        var queued = c.QueueExtractionRack(Fence(c), 30).View.Pending;
        var staged = c.ReadStagedExtractionRack()!;
        T.Eq(30d, staged.CentreXM, "centre");
        T.Eq(80d, staged.LengthM, "full block length");
        T.Eq(queued.Count, staged.ExpectedCount, "expected");
        T.Eq(queued.Count, staged.StagedCount, "staged");
        T.True(staged.IsComplete && !staged.Approved, "complete and pending");
        T.True(staged.Orders.SequenceEqual(queued), "the queued orders");
        var root = Root(c);
        T.True(ReferenceEquals(root, Root(c)) && ReferenceEquals(c.ReadStagedExtractionRack()!.Orders[0], queued[0]), "pure read");

        c.Approve(Fence(c));
        T.True(c.ReadStagedExtractionRack()!.Approved, "approved plan reads as approved");
        c.CancelApproved(Fence(c));
        T.True(c.ReadStagedExtractionRack() is null && c.ReadExecutedExtractionRacks().Count == 0, "cancel clears the rack, none recorded");
        queued = c.QueueExtractionRack(Fence(c), 30).View.Pending;

        var drop = queued[0];
        c.RemovePending(Fence(c), drop.AreaId, drop.TreeId);
        var partial = c.ReadStagedExtractionRack()!;
        T.True(!partial.IsComplete && partial.StagedCount == queued.Count - 1 && partial.ExpectedCount == queued.Count, "partial");
        foreach (var o in Root(c).Pending.ToArray()) c.RemovePending(Fence(c), o.AreaId, o.TreeId);
        T.True(c.ReadStagedExtractionRack() is null, "empty plan reads nothing");

        c.QueueExtractionRack(Fence(c), 30);
        var plan = c.Approve(Fence(c)).View.Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
        T.True(c.ReadStagedExtractionRack() is null, "nothing staged after Execute");
        T.Eq(30d, c.ReadExecutedExtractionRacks().Single().CentreXM, "the engine records the executed rack");
        var reloaded = Reload(c);
        T.Eq(30d, reloaded.ReadExecutedExtractionRacks().Single().CentreXM, "executed rack survives Save and Load");
        T.True(reloaded.ReadExtractionRackSections()[1].CandidateCentresXM.All(x =>
            RefusalOf(() => reloaded.AssessExtractionRack(Fence(reloaded), x)) is "RackSpacingTooClose" or "RackNoLivingStems"),
            "every other Rack 2 position is refused by the engine");
    }

    private static string? RefusalOf(Action a)
    {
        try { a(); }
        catch (P1Refusal e) { return e.Code; }
        return null;
    }
}
